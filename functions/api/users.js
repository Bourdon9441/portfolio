import { json, getCurrentUser, getUsers } from '../lib/store.js';

export async function onRequestGet({ request, env }) {
  const user = await getCurrentUser(request, env);
  if (!user || user.role !== 'admin') return json({ error: 'Non autorisé.' }, 401);
  const users = await getUsers(env);
  return json({
    users: users.map((u) => ({ id: u.id, username: u.username, role: u.role, createdAt: u.createdAt }))
  });
}
