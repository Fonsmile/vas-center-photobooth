/**
 * Cloudflare Pages Function — GET /api/media/[id]/[type]
 * Serves JPG / Live Motion GIF in <15ms from Cloudflare Edge Cache / KV,
 * seamlessly falling back to permanent Google Drive storage for older archived sessions.
 */

async function resolveSessionMeta(env, sessionId) {
  if (env.VAS_SESSIONS) {
    const cached = await env.VAS_SESSIONS.get(`session:${sessionId}`, 'json');
    if (cached && cached.status === 'ready') return cached;
  }
  const bridgeUrl =
    env.GDRIVE_BRIDGE_URL ||
    'https://script.google.com/macros/s/AKfycbwf3Zr6q8uTrK3wp7WEvRc1YnaBDW1p9bHVEE-6XNtxjIhCKwCEYm3j66P6VX2VAX95/exec';
  if (bridgeUrl) {
    const url = new URL(bridgeUrl);
    url.searchParams.set('action', 'status');
    url.searchParams.set('sessionId', sessionId);
    const res = await fetch(url.toString());
    const data = await res.json();
    if (data && data.status === 'ready') return data;
  }
  return null;
}

export async function onRequestGet(context) {
  const { request, env, params } = context;
  const sessionId = String(params.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const type = params.type === 'gif' ? 'gif' : 'jpg';
  const mimeType = type === 'gif' ? 'image/gif' : 'image/jpeg';

  const cache = caches.default;
  const cacheKey = new Request(new URL(request.url).toString(), { method: 'GET' });
  const hit = await cache.match(cacheKey);
  if (hit) return hit;

  // 1. Ultra-fast <15ms Edge KV binary hit
  if (env.VAS_SESSIONS) {
    const kvBytes = await env.VAS_SESSIONS.get(`media:${sessionId}:${type}`, 'arrayBuffer');
    if (kvBytes) {
      const response = new Response(kvBytes, {
        headers: {
          'Content-Type': mimeType,
          'Content-Disposition': `inline; filename="${sessionId}.${type}"`,
          'Cache-Control': 'public, max-age=604800, immutable'
        }
      });
      context.waitUntil(cache.put(cacheKey, response.clone()));
      return response;
    }
  }

  // 2. Permanent Google Drive storage fetch
  const meta = await resolveSessionMeta(env, sessionId);
  const fileId = type === 'gif' ? meta?.gifFileId : meta?.jpgFileId;
  if (!fileId) {
    return new Response('Media still syncing', { status: 404 });
  }

  const driveDownloadUrl = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`;
  const upstream = await fetch(driveDownloadUrl, { redirect: 'follow' });
  if (!upstream.ok) {
    return new Response('Upstream Google Drive fetch failed', { status: 502 });
  }

  const response = new Response(upstream.body, {
    headers: {
      'Content-Type': mimeType,
      'Content-Disposition': `inline; filename="${sessionId}.${type}"`,
      'Cache-Control': 'public, max-age=604800, immutable'
    }
  });

  context.waitUntil(cache.put(cacheKey, response.clone()));
  return response;
}
