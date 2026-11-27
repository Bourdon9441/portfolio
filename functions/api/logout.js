import { json, destroySession, clearCookie } from '../lib/store.js';

export async function onRequestPost({ request, env }) {
  await destroySession(request, env);
  const response = json({ ok: true });
  response.headers.append('Set-Cookie', clearCookie());
  return response;
}
