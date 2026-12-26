import { renderPickupHtml } from '../_shared/pickupPage.js';

export async function onRequestGet(context) {
  const sessionId = context.params.id;
  return new Response(renderPickupHtml(sessionId), {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}
