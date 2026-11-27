import { json, findUser, verifyPassword, createSession, sessionCookie } from '../lib/store.js';

export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: 'Requête invalide.' }, 400);
  }
  const user = await findUser(env, (body && body.username) || '');
  const ok = user && (await verifyPassword(user, String((body && body.password) || '')));
  if (!ok) {
    return json({ error: "Nom d'utilisateur ou mot de passe incorrect." }, 401);
  }
  const token = await createSession(env, user);
  const response = json({ ok: true, username: user.username, role: user.role });
  response.headers.append('Set-Cookie', sessionCookie(token));
  return response;
}
