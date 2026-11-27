import { json, getCurrentUser, getUsers, saveUsers, getMessages, saveMessages, getFiles, saveFiles } from '../../lib/store.js';

export async function onRequestDelete({ request, env, params }) {
  const user = await getCurrentUser(request, env);
  if (!user || user.role !== 'admin') return json({ error: 'Non autorisé.' }, 401);
  const users = await getUsers(env);
  const target = users.find((u) => u.id === params.id);
  if (!target) return json({ error: 'Compte introuvable.' }, 404);
  if (target.role === 'admin') return json({ error: 'Le compte administrateur ne peut pas être supprimé.' }, 400);
  await saveUsers(env, users.filter((u) => u.id !== params.id));
  await saveMessages(env, (await getMessages(env)).filter((m) => m.userId !== params.id));
  const files = await getFiles(env);
  for (const f of files.filter((f) => f.userId === params.id)) {
    await env.DB.delete('file:' + f.id);
  }
  await saveFiles(env, files.filter((f) => f.userId !== params.id));
  return json({ ok: true });
}
