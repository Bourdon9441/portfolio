import { json, getCurrentUser, getMessages, saveMessages } from '../../lib/store.js';

export async function onRequestPost({ request, env }) {
  const user = await getCurrentUser(request, env);
  if (!user || user.role !== 'admin') return json({ error: 'Non autorisé.' }, 401);
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: 'Requête invalide.' }, 400);
  }
  const text = String((body && body.text) || '').trim();
  const userId = String((body && body.userId) || '');
  if (!text) return json({ error: 'Le message est vide.' }, 400);
  if (text.length > 2000) return json({ error: 'Le message est trop long (2000 caractères maximum).' }, 400);
  const messages = await getMessages(env);
  const thread = messages.find((m) => m.userId === userId);
  if (!thread) return json({ error: 'Conversation introuvable.' }, 404);
  const message = {
    id: crypto.randomUUID(),
    userId,
    username: thread.username,
    from: 'admin',
    text,
    at: new Date().toISOString()
  };
  messages.push(message);
  await saveMessages(env, messages);
  return json({ message }, 201);
}
