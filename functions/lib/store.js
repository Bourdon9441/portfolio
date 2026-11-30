import { DEFAULT_PROJECTS } from './defaults.js';

const SESSION_TTL = 60 * 60 * 24;
export const MAX_FILE_SIZE = 15 * 1024 * 1024;

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

function toHex(buffer) {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

async function hashPassword(password, saltHex) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: hexToBytes(saltHex), iterations: 100000 },
    key,
    256
  );
  return toHex(bits);
}

export function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function validUsername(username) {
  return /^[a-zA-Z0-9_.-]{3,20}$/.test(String(username || ''));
}

export async function getUsers(env) {
  const raw = await env.DB.get('users');
  if (raw) return JSON.parse(raw);
  const initialPassword = env.ADMIN_INITIAL_PASSWORD;
  if (!initialPassword) {
    console.error(
      '[SECURITE] Aucun utilisateur en base et secret ADMIN_INITIAL_PASSWORD absent. ' +
      'Aucun compte cree. Commande : npx wrangler secret put ADMIN_INITIAL_PASSWORD'
    );
    return [];
  }
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  const users = [
    {
      id: crypto.randomUUID(),
      username: 'paul',
      salt,
      hash: await hashPassword(String(initialPassword), salt),
      role: 'admin',
      createdAt: new Date().toISOString()
    }
  ];
  await env.DB.put('users', JSON.stringify(users));
  return users;
}

export async function saveUsers(env, users) {
  await env.DB.put('users', JSON.stringify(users));
}

export async function findUser(env, username) {
  const users = await getUsers(env);
  return users.find((u) => u.username.toLowerCase() === String(username).toLowerCase()) || null;
}

export async function verifyPassword(user, password) {
  const hash = await hashPassword(password, user.salt);
  if (hash.length !== user.hash.length) return false;
  let diff = 0;
  for (let i = 0; i < hash.length; i++) diff |= hash.charCodeAt(i) ^ user.hash.charCodeAt(i);
  return diff === 0;
}

export async function createUser(env, username, password, role = 'user') {
  const users = await getUsers(env);
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  const user = {
    id: crypto.randomUUID(),
    username,
    salt,
    hash: await hashPassword(password, salt),
    role,
    createdAt: new Date().toISOString()
  };
  users.push(user);
  await saveUsers(env, users);
  return user;
}

export async function setPasswordFor(env, user, newPassword) {
  const users = await getUsers(env);
  const target = users.find((u) => u.id === (user.id || user.userId));
  if (!target) return;
  target.salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  target.hash = await hashPassword(newPassword, target.salt);
  await saveUsers(env, users);
}

export async function createSession(env, user) {
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  await env.DB.put(
    'session:' + token,
    JSON.stringify({ userId: user.id, username: user.username, role: user.role }),
    { expirationTtl: SESSION_TTL }
  );
  return token;
}

export function getSessionToken(request) {
  const match = (request.headers.get('Cookie') || '').match(/session=([a-f0-9]+)/);
  return match ? match[1] : null;
}

export async function getCurrentUser(request, env) {
  const token = getSessionToken(request);
  if (!token) return null;
  const raw = await env.DB.get('session:' + token);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

export async function destroySession(request, env) {
  const token = getSessionToken(request);
  if (token) await env.DB.delete('session:' + token);
}

// Supprime toutes les sessions d'un utilisateur (sauf keepToken si fourni).
export async function destroySessionsFor(env, userId, keepToken) {
  const list = await env.DB.list({ prefix: 'session:' });
  for (const key of list.keys || []) {
    if (keepToken && key.name === 'session:' + keepToken) continue;
    const raw = await env.DB.get(key.name);
    if (!raw) { await env.DB.delete(key.name); continue; }
    try {
      const session = JSON.parse(raw);
      if (session.userId === userId) await env.DB.delete(key.name);
    } catch (e) {
      await env.DB.delete(key.name);
    }
  }
}

export function sessionCookie(token) {
  return `session=${token}; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=${SESSION_TTL}`;
}

export function clearCookie() {
  return 'session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0';
}

export async function getProjects(env) {
  const raw = await env.DB.get('projects');
  if (raw) return JSON.parse(raw);
  await env.DB.put('projects', JSON.stringify(DEFAULT_PROJECTS));
  return DEFAULT_PROJECTS;
}

export async function saveProjects(env, projects) {
  await env.DB.put('projects', JSON.stringify(projects));
}

export function normalizeTags(tags) {
  if (Array.isArray(tags)) return tags.map((t) => String(t).trim()).filter(Boolean);
  return String(tags || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
}

export async function getMessages(env) {
  const raw = await env.DB.get('messages');
  return raw ? JSON.parse(raw) : [];
}

export async function saveMessages(env, messages) {
  await env.DB.put('messages', JSON.stringify(messages));
}

export async function getFiles(env) {
  const raw = await env.DB.get('files');
  return raw ? JSON.parse(raw) : [];
}

export async function saveFiles(env, files) {
  await env.DB.put('files', JSON.stringify(files));
}
