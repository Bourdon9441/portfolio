import { json, isAdmin, getSettings, saveSettings, setPassword } from '../lib/store.js';

export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(request, env))) return json({ error: 'Non autorisé.' }, 401);
  const settings = await getSettings(env);
  return json({
    hasMistralKey: !!(settings.mistralKey && settings.mistralKey.length > 0),
    hasEnvKey: !!env.MISTRAL_API_KEY,
    hasWorkersAi: !!env.AI
  });
}

export async function onRequestPost({ request, env }) {
  if (!(await isAdmin(request, env))) return json({ error: 'Non autorisé.' }, 401);
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: 'Requête invalide.' }, 400);
  }
  const settings = await getSettings(env);
  if (body.mistralKey !== undefined) {
    settings.mistralKey = String(body.mistralKey).trim();
    await saveSettings(env, settings);
  }
  if (body.newPassword) {
    if (String(body.newPassword).length < 8) {
      return json({ error: 'Le nouveau mot de passe doit faire au moins 8 caractères.' }, 400);
    }
    await setPassword(env, String(body.newPassword));
  }
  return json({ ok: true });
}
