import { json, getCurrentUser, getFiles, saveFiles } from '../../lib/store.js';

export async function onRequestGet({ request, env, params }) {
  const user = await getCurrentUser(request, env);
  if (!user) return json({ error: 'Non autorisé.' }, 401);
  const meta = (await getFiles(env)).find((f) => f.id === params.id);
  if (!meta) return json({ error: 'Fichier introuvable.' }, 404);
  if (user.role !== 'admin' && meta.userId !== user.userId) {
    return json({ error: 'Non autorisé.' }, 403);
  }
  const data = await env.DB.get('file:' + params.id);
  if (!data) return json({ error: 'Fichier introuvable.' }, 404);
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  return new Response(bytes, {
    headers: {
      'Content-Type': meta.type || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${meta.name.replace(/"/g, '')}"`,
      'Content-Length': String(bytes.byteLength),
      'X-Content-Type-Options': 'nosniff'
    }
  });
}

export async function onRequestDelete({ request, env, params }) {
  const user = await getCurrentUser(request, env);
  if (!user) return json({ error: 'Non autorisé.' }, 401);
  const files = await getFiles(env);
  const meta = files.find((f) => f.id === params.id);
  if (!meta) return json({ error: 'Fichier introuvable.' }, 404);
  if (user.role !== 'admin' && meta.userId !== user.userId) {
    return json({ error: 'Non autorisé.' }, 403);
  }
  await env.DB.delete('file:' + params.id);
  await saveFiles(env, files.filter((f) => f.id !== params.id));
  return json({ ok: true });
}
