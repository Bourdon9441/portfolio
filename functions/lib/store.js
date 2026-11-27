import { DEFAULT_PROJECTS } from './defaults.js';

const SESSION_TTL = 60 * 60 * 12;
const INITIAL_PASSWORD = 'bourdon-2026';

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

export async function getSettings(env) {
  const raw = await env.DB.get('settings');
  if (raw) return JSON.parse(raw);
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  const settings = {
    salt,
    hash: await hashPassword(env.ADMIN_PASSWORD || INITIAL_PASSWORD, salt),
    mistralKey: ''
  };
  await env.DB.put('settings', JSON.stringify(settings));
  return settings;
}

export async function saveSettings(env, settings) {
  await env.DB.put('settings', JSON.stringify(settings));
}

export async function verifyPassword(env, password) {
  const settings = await getSettings(env);
  const hash = await hashPassword(password, settings.salt);
  if (hash.length !== settings.hash.length) return false;
  let diff = 0;
  for (let i = 0; i < hash.length; i++) diff |= hash.charCodeAt(i) ^ settings.hash.charCodeAt(i);
  return diff === 0;
}

export async function setPassword(env, newPassword) {
  const settings = await getSettings(env);
  settings.salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  settings.hash = await hashPassword(newPassword, settings.salt);
  await saveSettings(env, settings);
}

export async function createSession(env) {
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  await env.DB.put('session:' + token, '1', { expirationTtl: SESSION_TTL });
  return token;
}

export function getSessionToken(request) {
  const match = (request.headers.get('Cookie') || '').match(/session=([a-f0-9]+)/);
  return match ? match[1] : null;
}

export async function isAdmin(request, env) {
  const token = getSessionToken(request);
  if (!token) return false;
  const value = await env.DB.get('session:' + token);
  return value !== null;
}

export async function destroySession(request, env) {
  const token = getSessionToken(request);
  if (token) await env.DB.delete('session:' + token);
}

export function sessionCookie(token) {
  return `session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_TTL}`;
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
