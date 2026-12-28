/**
 * Cloudflare Pages Function — POST /api/save-session
 * Free-Tier Hybrid Architecture:
 *   1. Caches JPG & Live Motion GIF in Cloudflare KV Free Tier (48h TTL) for ultra-fast <15ms QR pickup
 *      and 100% launch-event resilience even if Google Drive has a momentary delay.
 *   2. Permanently uploads both JPG (1200x1800) and GIF (560x840) to Google Drive (VAS_PhotoBooth/<sessionId>).
 */

async function getGoogleAccessToken(env) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.GDRIVE_CLIENT_ID,
      client_secret: env.GDRIVE_CLIENT_SECRET,
      refresh_token: env.GDRIVE_REFRESH_TOKEN,
      grant_type: 'refresh_token'
    })
  });
  if (!res.ok) throw new Error('Failed to refresh Google Drive access token');
  const data = await res.json();
  return data.access_token;
}

function stripDataPrefix(b64) {
  return b64.includes(',') ? b64.split(',')[1] : b64;
}

function base64ToUint8Array(b64) {
  const clean = stripDataPrefix(b64);
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function uploadMultipartToDrive(accessToken, { name, mimeType, parentId, bytes }) {
  const boundary = 'vas_booth_' + crypto.randomUUID().replace(/-/g, '');
  const meta = JSON.stringify({
    name,
    parents: parentId ? [parentId] : undefined
  });

  const enc = new TextEncoder();
  const preamble = enc.encode(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`
  );
  const epilogue = enc.encode(`\r\n--${boundary}--`);

  const body = new Uint8Array(preamble.length + bytes.length + epilogue.length);
  body.set(preamble, 0);
  body.set(bytes, preamble.length);
  body.set(epilogue, preamble.length + bytes.length);

  const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`
    },
    body
  });
  if (!res.ok) throw new Error(`Drive upload failed: ${res.status}`);
  return res.json();
}

async function shareAnyoneReader(accessToken, fileId) {
  await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}/permissions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ role: 'reader', type: 'anyone' })
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const payload = await request.json();
    const sessionId = String(payload.sessionId || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const { jpgBase64, gifBase64 } = payload;

    if (!sessionId || !jpgBase64 || !gifBase64) {
      return Response.json({ ok: false, error: 'Missing sessionId, jpgBase64, or gifBase64' }, { status: 400 });
    }

    const jpgBytes = base64ToUint8Array(jpgBase64);
    const gifBytes = base64ToUint8Array(gifBase64);

    // 1. Store fast edge pickup binaries in Cloudflare Free KV (48-hour rolling cache) if bound
    let kvCached = false;
    if (env.VAS_SESSIONS) {
      await Promise.all([
        env.VAS_SESSIONS.put(`media:${sessionId}:jpg`, jpgBytes.buffer, { expirationTtl: 60 * 60 * 48 }),
        env.VAS_SESSIONS.put(`media:${sessionId}:gif`, gifBytes.buffer, { expirationTtl: 60 * 60 * 48 })
      ]);
      kvCached = true;
    }

    let driveMeta = null;
    const bridgeUrl =
      env.GDRIVE_BRIDGE_URL ||
      'https://script.google.com/macros/s/AKfycbwf3Zr6q8uTrK3wp7WEvRc1YnaBDW1p9bHVEE-6XNtxjIhCKwCEYm3j66P6VX2VAX95/exec';

    // 2. Permanent Storage on Clinic's Google Drive
    if (bridgeUrl) {
      const bridgeRes = await fetch(bridgeUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'upload',
          sessionId,
          jpgBase64: stripDataPrefix(jpgBase64),
          gifBase64: stripDataPrefix(gifBase64)
        })
      });
      const bridgeJson = await bridgeRes.json();
      if (!bridgeJson.ok && !kvCached) {
        throw new Error(bridgeJson.error || 'Google Drive bridge error');
      }
      if (bridgeJson.ok) {
        driveMeta = {
          folderId: bridgeJson.folderId,
          folderUrl: bridgeJson.folderUrl,
          jpgFileId: bridgeJson.jpgFileId,
          gifFileId: bridgeJson.gifFileId
        };
      }
    } else if (env.GDRIVE_CLIENT_ID && env.GDRIVE_CLIENT_SECRET && env.GDRIVE_REFRESH_TOKEN) {
      const accessToken = await getGoogleAccessToken(env);
      const folderRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,webViewLink', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: sessionId,
          mimeType: 'application/vnd.google-apps.folder',
          parents: [env.GDRIVE_ROOT_FOLDER_ID || '10UVEz-T48GSmI1Nq1OQgdkFI4FNL3saC']
        })
      });
      const folder = await folderRes.json();

      const [jpgFile, gifFile] = await Promise.all([
        uploadMultipartToDrive(accessToken, {
          name: `${sessionId}.jpg`,
          mimeType: 'image/jpeg',
          parentId: folder.id,
          bytes: jpgBytes
        }),
        uploadMultipartToDrive(accessToken, {
          name: `${sessionId}.gif`,
          mimeType: 'image/gif',
          parentId: folder.id,
          bytes: gifBytes
        }),
        shareAnyoneReader(accessToken, folder.id)
      ]);

      await Promise.all([
        shareAnyoneReader(accessToken, jpgFile.id),
        shareAnyoneReader(accessToken, gifFile.id)
      ]);

      driveMeta = {
        folderId: folder.id,
        folderUrl: folder.webViewLink || `https://drive.google.com/drive/folders/${folder.id}`,
        jpgFileId: jpgFile.id,
        gifFileId: gifFile.id
      };
    } else if (!kvCached) {
      return Response.json(
        { ok: false, error: 'Bind VAS_SESSIONS KV or configure GDRIVE_BRIDGE_URL in Cloudflare Pages' },
        { status: 500 }
      );
    }

    const resultMeta = {
      status: 'ready',
      sessionId,
      kvCached,
      ...(driveMeta || {}),
      createdAt: Date.now()
    };

    if (env.VAS_SESSIONS) {
      await env.VAS_SESSIONS.put(`session:${sessionId}`, JSON.stringify(resultMeta), {
        expirationTtl: 60 * 60 * 24 * 14
      });
    }

    return Response.json({ ok: true, ...resultMeta });
  } catch (err) {
    return Response.json({ ok: false, error: err?.message || 'Upload error' }, { status: 500 });
  }
}
