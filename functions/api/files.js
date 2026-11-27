import { json, getCurrentUser, getFiles, saveFiles, MAX_FILE_SIZE } from '../lib/store.js';

export async function onRequestGet({ request, env }) {
  const user = await getCurrentUser(request, env);
  if (!user) return json({ error: 'Non autorisé.' }, 401);
  const files = await getFiles(env);
  const list = (user.role === 'admin' ? files : files.filter((f) => f.userId === user.userId)).sort(
    (a, b) => (b.at || '').localeCompare(a.at || '')
  );
  return json({ files: list });
}

export async function onRequestPost({ request, env }) {
  const user = await getCurrentUser(request, env);
  if (!user) return json({ error: 'Non autorisé.' }, 401);
  let form;
  try {
    form = await request.formData();
  } catch (e) {
    return json({ error: 'Envoi invalide.' }, 400);
  }
  const file = form.get('file');
  if (!file || typeof file === 'string') return json({ error: 'Aucun fichier reçu.' }, 400);
  if (file.size > MAX_FILE_SIZE) {
    return json({ error: 'Fichier trop lourd (15 Mo maximum).' }, 413);
  }
  const note = String(form.get('note') || '').trim().slice(0, 300);
  const buffer = await file.arrayBuffer();
  if (buffer.byteLength > MAX_FILE_SIZE) {
    return json({ error: 'Fichier trop lourd (15 Mo maximum).' }, 413);
  }
  const id = crypto.randomUUID();
  const meta = {
    id,
    userId: user.userId,
    username: user.username,
    name: String(file.name || 'fichier').slice(0, 120),
    size: buffer.byteLength,
    type: String(file.type || 'application/octet-stream').slice(0, 100),
    note,
    at: new Date().toISOString()
  };
  await env.DB.put('file:' + id, Buffer.from(buffer).toString('base64'));
  const files = await getFiles(env);
  files.push(meta);
  await saveFiles(env, files);
  return json({ file: meta }, 201);
}
