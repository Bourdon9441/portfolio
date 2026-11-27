import { json, getCurrentUser } from '../lib/store.js';
import { DEFAULT_CONTENT } from '../lib/defaults.js';

export async function getContent(env) {
  const raw = await env.DB.get('content');
  if (!raw) return { ...DEFAULT_CONTENT };
  try {
    return { ...DEFAULT_CONTENT, ...JSON.parse(raw) };
  } catch (e) {
    return { ...DEFAULT_CONTENT };
  }
}

export async function onRequestGet({ env }) {
  if (!env.DB) {
    return json({ content: { ...DEFAULT_CONTENT }, notConfigured: true });
  }
  return json({ content: await getContent(env) });
}

export async function onRequestPut({ request, env }) {
  const user = await getCurrentUser(request, env);
  if (!user || user.role !== 'admin') return json({ error: 'Non autorisé.' }, 401);
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: 'Requête invalide.' }, 400);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return json({ error: 'Contenu invalide.' }, 400);
  }
  const current = await getContent(env);
  const merged = { ...current };
  for (const section of Object.keys(DEFAULT_CONTENT)) {
    if (body[section] && typeof body[section] === 'object' && !Array.isArray(body[section])) {
      merged[section] = { ...DEFAULT_CONTENT[section], ...body[section] };
    }
  }
  await env.DB.put('content', JSON.stringify(merged));
  return json({ content: merged });
}
