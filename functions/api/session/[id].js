/**
 * Cloudflare Pages Function — GET /api/session/[id]
 * Resolves session status & Google Drive metadata from Cloudflare KV (<15ms)
 * or falls back to querying GDRIVE_BRIDGE_URL when KV is not bound.
 */

export async function onRequestGet(context) {
  const { env, params } = context;
  const sessionId = String(params.id || '').replace(/[^a-zA-Z0-9_-]/g, '');

  if (!sessionId) {
    return Response.json({ status: 'not_found' }, { status: 404 });
  }

  if (env.VAS_SESSIONS) {
    const cached = await env.VAS_SESSIONS.get(`session:${sessionId}`, 'json');
    if (cached) {
      return Response.json(cached, { headers: { 'Cache-Control': 'no-store' } });
    }
  }

  if (env.GDRIVE_BRIDGE_URL) {
    try {
      const url = new URL(env.GDRIVE_BRIDGE_URL);
      url.searchParams.set('action', 'status');
      url.searchParams.set('sessionId', sessionId);
      const res = await fetch(url.toString());
      const data = await res.json();
      if (data && data.status === 'ready') {
        if (env.VAS_SESSIONS) {
          await env.VAS_SESSIONS.put(`session:${sessionId}`, JSON.stringify(data), {
            expirationTtl: 60 * 60 * 24 * 14
          });
        }
        return Response.json(data, { headers: { 'Cache-Control': 'no-store' } });
      }
    } catch {
      // Still uploading
    }
  }

  return Response.json({ status: 'uploading', sessionId }, { headers: { 'Cache-Control': 'no-store' } });
}
