import { json, getCurrentUser } from '../lib/store.js';

export async function onRequestGet({ request, env }) {
  const user = await getCurrentUser(request, env);
  if (!user) return json({ loggedIn: false, role: null });
  return json({ loggedIn: true, username: user.username, role: user.role });
}
