import { json, isAdmin } from '../lib/store.js';

export async function onRequestGet({ request, env }) {
  return json({ admin: await isAdmin(request, env) });
}
