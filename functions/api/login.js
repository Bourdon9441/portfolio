import { json, findUser, verifyPassword, createSession, sessionCookie } from '../lib/store.js';

const MAX_ATTEMPTS = 5;
const BLOCK_TTL = 15 * 60; // 15 minutes

async function failCount(env, key) {
  const raw = await env.DB.get(key);
  const n = parseInt(raw || '0', 10);
  return Number.isFinite(n) ? n : 0;
}

async function countFailure(env, key) {
  const n = await failCount(env, key);
  await env.DB.put(key, String(n + 1), { expirationTtl: BLOCK_TTL });
}

export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: 'Requête invalide.' }, 400);
  }
  const username = String((body && body.username) || '').trim();
  const ip = request.headers.get('CF-Connecting-IP') || 'inconnu';
  const userKey = 'loginfail:user:' + username.toLowerCase();
  const ipKey = 'loginfail:ip:' + ip;
  const [byUser, byIp] = [await failCount(env, userKey), await failCount(env, ipKey)];
  if (byUser >= MAX_ATTEMPTS || byIp >= MAX_ATTEMPTS) {
    return json({ error: 'Trop de tentatives. Réessayez dans 15 minutes.' }, 429);
  }
  const user = await findUser(env, username);
  const ok = user && (await verifyPassword(user, String((body && body.password) || '')));
  if (!ok) {
    await countFailure(env, userKey);
    await countFailure(env, ipKey);
    return json({ error: "Nom d'utilisateur ou mot de passe incorrect." }, 401);
  }
  await env.DB.delete(userKey);
  await env.DB.delete(ipKey);
  const token = await createSession(env, user);
  const response = json({ ok: true, username: user.username, role: user.role });
  response.headers.append('Set-Cookie', sessionCookie(token));
  return response;
}
