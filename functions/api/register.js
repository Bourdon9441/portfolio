import { json, validUsername, findUser, createUser } from '../lib/store.js';

export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: 'Requête invalide.' }, 400);
  }
  const username = String((body && body.username) || '').trim();
  const password = String((body && body.password) || '');
  if (!validUsername(username)) {
    return json({ error: "Le nom d'utilisateur doit contenir entre 3 et 20 caractères (lettres, chiffres, _ . -)." }, 400);
  }
  if (password.length < 6) {
    return json({ error: 'Le mot de passe doit contenir au moins 6 caractères.' }, 400);
  }
  if (await findUser(env, username)) {
    return json({ error: "Ce nom d'utilisateur est déjà pris." }, 409);
  }
  const user = await createUser(env, username, password, 'user');
  return json({ ok: true, username: user.username, role: user.role }, 201);
}
