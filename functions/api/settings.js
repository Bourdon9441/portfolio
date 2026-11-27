import { json, getCurrentUser, setPasswordFor } from '../lib/store.js';

export async function onRequestPost({ request, env }) {
  const user = await getCurrentUser(request, env);
  if (!user || user.role !== 'admin') return json({ error: 'Non autorisé.' }, 401);
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: 'Requête invalide.' }, 400);
  }
  if (body.newPassword) {
    if (String(body.newPassword).length < 8) {
      return json({ error: 'Le nouveau mot de passe doit faire au moins 8 caractères.' }, 400);
    }
    await setPasswordFor(env, user, String(body.newPassword));
  }
  return json({ ok: true });
}
