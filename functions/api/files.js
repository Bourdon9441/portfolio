import { json, getCurrentUser, getFiles, saveFiles, MAX_FILE_SIZE, toBase64 } from '../lib/store.js';

const MAX_USER_FILES = 10;
const MAX_USER_TOTAL = 30 * 1024 * 1024;
const BLOCKED_EXTENSIONS = ['.html', '.htm', '.svg', '.exe'];

function isAllowedType(type, name) {
  const lower = String(name || '').toLowerCase();
  if (BLOCKED_EXTENSIONS.some((ext) => lower.endsWith(ext))) return false;
  const t = String(type || 'application/octet-stream');
  if (t === 'image/svg+xml') return false;
  if (t === 'application/pdf') return true;
  if (t === 'application/zip' || t === 'application/x-zip-compressed') return true;
  if (t.startsWith('image/')) return true;
  if (t.startsWith('text/')) return true;
  return false;
}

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
  if (!isAllowedType(file.type, file.name)) {
    return json({ error: 'Type de fichier non autorisé (pdf, images, texte et zip uniquement).' }, 415);
  }
  const note = String(form.get('note') || '').trim().slice(0, 300);
  const files = await getFiles(env);
  const mine = files.filter((f) => f.userId === user.userId);
  if (mine.length >= MAX_USER_FILES) {
    return json({ error: 'Quota atteint : 10 fichiers maximum par compte.' }, 403);
  }
  const totalBytes = mine.reduce((sum, f) => sum + (f.size || 0), 0);
  if (totalBytes + file.size > MAX_USER_TOTAL) {
    return json({ error: 'Quota atteint : 30 Mo maximum par compte.' }, 413);
  }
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
  await env.DB.put('file:' + id, toBase64(buffer));
  files.push(meta);
  await saveFiles(env, files);
  return json({ file: meta }, 201);
}
