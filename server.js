/**
 * Local Preview & Kiosk Server (Mirrors Cloudflare Pages Functions 1:1)
 * Automatically syncs JPG + Live Motion GIF to the connected Google Drive (`gdrive` CLI)
 * or GDRIVE_BRIDGE_URL, and serves the instant /p/:id QR pickup page.
 */

import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { renderPickupHtml } from './functions/_shared/pickupPage.js';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const PORT = Number(process.env.PORT || 3000);
const SAVED_DIR = path.join(__dirname, 'saved_sessions');
const DIST_DIR = path.join(__dirname, 'dist');

app.use(express.json({ limit: '25mb' }));
app.use((req, _res, next) => {
  console.log(`[HTTP] ${req.method} ${req.url}`);
  next();
});

// In-memory fast session registry (mirrors Cloudflare KV)
const sessionStore = new Map();
let cachedDriveRootFolderId = process.env.GDRIVE_ROOT_FOLDER_ID || '10UVEz-T48GSmI1Nq1OQgdkFI4FNL3saC';

function extractDriveId(jsonStr, rawOut = '') {
  try {
    const parsed = JSON.parse(jsonStr);
    if (parsed?.id) return parsed.id;
    if (parsed?.file?.id) return parsed.file.id;
    if (Array.isArray(parsed) && parsed[0]?.id) return parsed[0].id;
    if (Array.isArray(parsed?.files) && parsed.files[0]?.id) return parsed.files[0].id;
  } catch {
    // Fallback regex for ID extraction
  }
  const m = String(rawOut || jsonStr).match(/([a-zA-Z0-9_-]{25,45})/);
  return m ? m[1] : null;
}

async function ensureDriveRootFolder() {
  if (cachedDriveRootFolderId) return cachedDriveRootFolderId;

  const { stdout } = await execFileAsync('gdrive', [
    'readonly',
    'search',
    '--name-exact',
    'VAS_PhotoBooth',
    '--max',
    '5',
    '--json'
  ]);

  try {
    const parsed = JSON.parse(stdout);
    const items = Array.isArray(parsed) ? parsed : parsed?.files || [];
    const folder = items.find((f) => f.mimeType === 'application/vnd.google-apps.folder' || f.type === 'folder');
    if (folder?.id) {
      cachedDriveRootFolderId = folder.id;
      return cachedDriveRootFolderId;
    }
  } catch {
    // Will create below
  }

  const mk = await execFileAsync('gdrive', ['mutate', 'mkdir', 'VAS_PhotoBooth', '--json']);
  cachedDriveRootFolderId = extractDriveId(mk.stdout, mk.stderr);
  return cachedDriveRootFolderId;
}

async function syncToGoogleDriveViaCli(sessionId, jpgPath, gifPath) {
  const rootId = await ensureDriveRootFolder();

  const mkSub = await execFileAsync('gdrive', [
    'mutate',
    'mkdir',
    sessionId,
    ...(rootId ? ['--parent', rootId] : []),
    '--json'
  ]);
  const folderId = extractDriveId(mkSub.stdout, mkSub.stderr);
  if (!folderId) throw new Error('Could not parse created Google Drive session folder ID');

  const [upJpg, upGif] = await Promise.all([
    execFileAsync('gdrive', ['mutate', 'upload', jpgPath, '--parent', folderId, '--mime-type', 'image/jpeg', '--json']),
    execFileAsync('gdrive', ['mutate', 'upload', gifPath, '--parent', folderId, '--mime-type', 'image/gif', '--json']),
    execFileAsync('gdrive', ['mutate', 'share', folderId, '--type', 'anyone', '--role', 'reader'])
  ]);

  const jpgFileId = extractDriveId(upJpg.stdout, upJpg.stderr);
  const gifFileId = extractDriveId(upGif.stdout, upGif.stderr);

  await Promise.all([
    jpgFileId ? execFileAsync('gdrive', ['mutate', 'share', jpgFileId, '--type', 'anyone', '--role', 'reader']) : Promise.resolve(),
    gifFileId ? execFileAsync('gdrive', ['mutate', 'share', gifFileId, '--type', 'anyone', '--role', 'reader']) : Promise.resolve()
  ]);

  const { stdout: urlOut } = await execFileAsync('gdrive', ['readonly', 'url', folderId]);
  const folderUrl = urlOut.trim() || `https://drive.google.com/drive/folders/${folderId}`;

  return {
    status: 'ready',
    sessionId,
    folderId,
    folderUrl,
    jpgFileId,
    gifFileId,
    jpgPath,
    gifPath,
    createdAt: Date.now()
  };
}

// 1. Instant QR Smartphone Pickup Page (/p/:id)
app.get('/p/:id', (req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(renderPickupHtml(req.params.id));
});

// 2. Session Status Poll (/api/session/:id)
app.get('/api/session/:id', (req, res) => {
  const sessionId = String(req.params.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const entry = sessionStore.get(sessionId);
  if (!entry) {
    return res.json({ status: 'uploading', sessionId });
  }
  return res.json(entry);
});

// 3. Same-Origin Media Stream (/api/media/:id/:type)
app.get('/api/media/:id/:type', async (req, res) => {
  const sessionId = String(req.params.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const type = req.params.type === 'gif' ? 'gif' : 'jpg';
  const filePath = path.join(SAVED_DIR, sessionId, `${sessionId}.${type}`);

  try {
    await fs.access(filePath);
    res.setHeader('Content-Type', type === 'gif' ? 'image/gif' : 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
    return res.sendFile(filePath);
  } catch {
    return res.status(404).send('Media still syncing');
  }
});

// 4. Save Both JPG + Live Motion GIF & Sync to Google Drive (/api/save-session)
app.post('/api/save-session', async (req, res) => {
  try {
    const sessionId = String(req.body?.sessionId || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const { jpgBase64, gifBase64 } = req.body || {};

    if (!sessionId || !jpgBase64 || !gifBase64) {
      return res.status(400).json({ ok: false, error: 'Missing sessionId, jpgBase64, or gifBase64' });
    }

    sessionStore.set(sessionId, { status: 'uploading', sessionId, createdAt: Date.now() });

    const sessionDir = path.join(SAVED_DIR, sessionId);
    await fs.mkdir(sessionDir, { recursive: true });

    const cleanJpg = jpgBase64.includes(',') ? jpgBase64.split(',')[1] : jpgBase64;
    const cleanGif = gifBase64.includes(',') ? gifBase64.split(',')[1] : gifBase64;

    const jpgPath = path.join(sessionDir, `${sessionId}.jpg`);
    const gifPath = path.join(sessionDir, `${sessionId}.gif`);

    await Promise.all([
      fs.writeFile(jpgPath, Buffer.from(cleanJpg, 'base64')),
      fs.writeFile(gifPath, Buffer.from(cleanGif, 'base64'))
    ]);

    let meta;
    if (process.env.GDRIVE_BRIDGE_URL) {
      const bridgeRes = await fetch(process.env.GDRIVE_BRIDGE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'upload', sessionId, jpgBase64: cleanJpg, gifBase64: cleanGif })
      });
      const bridgeJson = await bridgeRes.json();
      if (!bridgeJson.ok) throw new Error(bridgeJson.error || 'Bridge upload failed');
      meta = {
        status: 'ready',
        sessionId,
        folderId: bridgeJson.folderId,
        folderUrl: bridgeJson.folderUrl,
        jpgFileId: bridgeJson.jpgFileId,
        gifFileId: bridgeJson.gifFileId,
        createdAt: Date.now()
      };
    } else {
      meta = await syncToGoogleDriveViaCli(sessionId, jpgPath, gifPath);
    }

    sessionStore.set(sessionId, meta);
    return res.json({ ok: true, ...meta });
  } catch (err) {
    console.error('[VAS Booth Save Error]', err);
    return res.status(500).json({ ok: false, error: err?.message || 'Google Drive upload failed' });
  }
});

export { syncToGoogleDriveViaCli };

// Serve built static assets from dist/
app.use(express.static(DIST_DIR));
app.get('*', async (_req, res) => {
  res.sendFile(path.join(DIST_DIR, 'index.html'));
});

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  app.listen(PORT, () => {
    console.log(`VAS Center Photo Booth running at http://localhost:${PORT}`);
  });
}
