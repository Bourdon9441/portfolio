import { json, getCurrentUser, getMessages, saveMessages } from '../lib/store.js';

export async function onRequestGet({ request, env }) {
  const user = await getCurrentUser(request, env);
  if (!user) return json({ error: 'Non autorisé.' }, 401);
  const messages = await getMessages(env);
  if (user.role === 'admin') {
    const threads = {};
    for (const m of messages) {
      if (!threads[m.userId]) threads[m.userId] = { userId: m.userId, username: m.username, messages: [] };
      threads[m.userId].messages.push(m);
    }
    return json({ threads: Object.values(threads) });
  }
  return json({ thread: messages.filter((m) => m.userId === user.userId) });
}

export async function onRequestPost({ request, env }) {
  const user = await getCurrentUser(request, env);
  if (!user) return json({ error: 'Non autorisé.' }, 401);
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: 'Requête invalide.' }, 400);
  }
  const text = String((body && body.text) || '').trim();
  if (!text) return json({ error: 'Le message est vide.' }, 400);
  if (text.length > 2000) return json({ error: 'Le message est trop long (2000 caractères maximum).' }, 400);
  const messages = await getMessages(env);
  const message = {
    id: crypto.randomUUID(),
    userId: user.userId,
    username: user.username,
    from: user.role === 'admin' ? 'admin' : 'user',
    text,
    at: new Date().toISOString()
  };
  messages.push(message);
  await saveMessages(env, messages);
  return json({ message }, 201);
}
