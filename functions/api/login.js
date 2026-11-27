import { json, verifyPassword, createSession, sessionCookie } from '../lib/store.js';

export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: 'Requête invalide.' }, 400);
  }
  const ok = body && body.password && (await verifyPassword(env, body.password));
  if (!ok) {
    return json({ error: 'Mot de passe incorrect.' }, 401);
  }
  const token = await createSession(env);
  const response = json({ ok: true });
  response.headers.append('Set-Cookie', sessionCookie(token));
  return response;
}
