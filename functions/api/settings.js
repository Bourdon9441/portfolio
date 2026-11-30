import { json, getCurrentUser, setPasswordFor, getSessionToken, destroySessionsFor } from '../lib/store.js';

export async function onRequestPost({ request, env }) {
  const user = await getCurrentUser(request, env);
  if (!user || user.role !== 'admin') return json({ error: 'Non autoris\u00e9.' }, 401);
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: 'Requ\u00eate invalide.' }, 400);
  }
  const userId = user.id || user.userId;
  if (body.logoutAll) {
    await destroySessionsFor(env, userId, null);
    return json({ ok: true, loggedOut: true });
  }
  if (body.newPassword) {
    if (String(body.newPassword).length < 8) {
      return json({ error: 'Le nouveau mot de passe doit faire au moins 8 caract\u00e8res.' }, 400);
    }
    await setPasswordFor(env, user, String(body.newPassword));
    // Securite : invalide toutes les autres sessions de ce compte.
    await destroySessionsFor(env, userId, getSessionToken(request));
  }
  return json({ ok: true });
}
