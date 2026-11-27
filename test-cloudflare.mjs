import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const TMP = '/tmp/cftest';
fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(TMP, { recursive: true });
execSync(`cp -r /workspace/portfolio/functions ${TMP}/functions`);
execSync(`cp /workspace/portfolio/worker.js ${TMP}/worker.js`);
fs.writeFileSync(path.join(TMP, 'package.json'), JSON.stringify({ type: 'module' }));

const { login, logout, session, projectsList, projectsCreate, projectUpdate, projectDelete, settingsGet, settingsPost, chat } = await importTests();

async function importTests() {
  const loginMod = await import(path.join(TMP, 'functions/api/login.js'));
  const logoutMod = await import(path.join(TMP, 'functions/api/logout.js'));
  const sessionMod = await import(path.join(TMP, 'functions/api/session.js'));
  const projectsMod = await import(path.join(TMP, 'functions/api/projects.js'));
  const projectMod = await import(path.join(TMP, 'functions/api/projects/[id].js'));
  const settingsMod = await import(path.join(TMP, 'functions/api/settings.js'));
  const chatMod = await import(path.join(TMP, 'functions/api/chat.js'));
  return {
    login: loginMod.onRequestPost,
    logout: logoutMod.onRequestPost,
    session: sessionMod.onRequestGet,
    projectsList: projectsMod.onRequestGet,
    projectsCreate: projectsMod.onRequestPost,
    projectUpdate: projectMod.onRequestPut,
    projectDelete: projectMod.onRequestDelete,
    settingsGet: settingsMod.onRequestGet,
    settingsPost: settingsMod.onRequestPost,
    chat: chatMod.onRequestPost
  };
}

function makeKV() {
  const map = new Map();
  return {
    async get(key) { return map.has(key) ? map.get(key) : null; },
    async put(key, value) { map.set(key, value); },
    async delete(key) { map.delete(key); }
  };
}

function makeEnv() {
  return {
    DB: makeKV(),
    AI: {
      async run(model, options) {
        if (!model.includes('llama')) throw new Error('modèle inconnu');
        return { response: 'Réponse simulée de Workers AI à : ' + options.messages[options.messages.length - 1].content.slice(0, 40) };
      }
    }
  };
}

function req(method, path, body, cookie) {
  return new Request('https://paul.example' + path, {
    method,
    headers: Object.assign({ 'Content-Type': 'application/json' }, cookie ? { Cookie: cookie } : {}),
    body: body ? JSON.stringify(body) : undefined
  });
}

function getCookie(response) {
  return (response.headers.get('Set-Cookie') || '').split(';')[0];
}

let failures = 0;
function check(label, condition, extra) {
  if (condition) console.log('OK  ' + label);
  else { failures++; console.log('FAIL ' + label + (extra ? ' | ' + extra : '')); }
}

const env = makeEnv();
let cookie = '';

const r0 = await login({ request: req('POST', '/api/login', { password: 'wrong' }), env });
check('Login faux mot de passe refusé', r0.status === 401);

const r1 = await login({ request: req('POST', '/api/login', { password: 'bourdon-2026' }), env });
cookie = getCookie(r1);
check('Login admin + cookie', r1.status === 200 && cookie.startsWith('session='));

const r2 = await projectsList({ request: req('GET', '/api/projects'), env });
const data2 = await r2.json();
check('Liste projets', r2.status === 200 && data2.projects.length === 6);

const r3 = await projectsCreate({ request: req('POST', '/api/projects', { name: 'TEST CF', status: 'CONCEPT', summary: 'test', tags: 'A, B' }, cookie), env });
const data3 = await r3.json();
check('Création projet (admin)', r3.status === 201 && data3.project.id && data3.project.tags.length === 2);
const testId = data3.project.id;

const anon = await projectsCreate({ request: req('POST', '/api/projects', { name: 'PIRATE' }), env: makeEnv() });
check('Création sans session refusée', anon.status === 401);

const r4 = await projectUpdate({ request: req('PUT', '/api/projects/' + testId, { summary: 'modifié' }, cookie), env, params: { id: testId } });
const data4 = await r4.json();
check('Modification projet (admin)', r4.status === 200 && data4.project.summary === 'modifié');

const r5 = await chat({ request: req('POST', '/api/chat', { messages: [{ role: 'user', content: 'bonjour' }] }), env });
const data5 = await r5.json();
check('Chat via Workers AI (simulation)', r5.status === 200 && data5.reply && data5.reply.includes('Réponse simulée'));

const envNoAi = makeEnv();
delete envNoAi.AI;
const r5b = await chat({ request: req('POST', '/api/chat', { messages: [{ role: 'user', content: 'bonjour' }] }), env: envNoAi });
const data5b = await r5b.json();
check('Chat sans IA → non configuré (503)', r5b.status === 503 && data5b.notConfigured === true);

const r6 = await settingsGet({ request: req('GET', '/api/settings', null, cookie), env });
const data6 = await r6.json();
check('Settings (admin)', r6.status === 200 && data6.hasWorkersAi === true);

const r7 = await settingsPost({ request: req('POST', '/api/settings', { newPassword: 'nouveau-mdp-2026' }, cookie), env });
check('Changement mot de passe', r7.status === 200);

const r8 = await login({ request: req('POST', '/api/login', { password: 'bourdon-2026' }), env });
check('Ancien mot de passe refusé après changement', r8.status === 401);

const r8b = await login({ request: req('POST', '/api/login', { password: 'nouveau-mdp-2026' }), env });
check('Nouveau mot de passe accepté', r8b.status === 200);

const r9 = await session({ request: req('GET', '/api/session', null, cookie), env });
const data9 = await r9.json();
check('Session valide', r9.status === 200 && data9.admin === true);

const r10 = await logout({ request: req('POST', '/api/logout', null, cookie), env });
check('Déconnexion', r10.status === 200);

const r11 = await session({ request: req('GET', '/api/session', null, cookie), env });
const data11 = await r11.json();
check('Session invalide après déconnexion', r11.status === 200 && data11.admin === false);

const r12 = await projectDelete({ request: req('DELETE', '/api/projects/' + testId, null, cookie), env, params: { id: testId } });
check('Suppression projet', r12.status === 401);
const r12b = await login({ request: req('POST', '/api/login', { password: 'nouveau-mdp-2026' }), env });
cookie = getCookie(r12b);
const r12c = await projectDelete({ request: req('DELETE', '/api/projects/' + testId, null, cookie), env, params: { id: testId } });
check('Suppression projet (reconnecté admin)', r12c.status === 200);

const r13 = await projectsList({ request: req('GET', '/api/projects'), env });
const data13 = await r13.json();
check('Retour à 6 projets', data13.projects.length === 6);


const workerMod = await import(path.join(TMP, 'worker.js'));
const worker = workerMod.default;

console.log('\n--- Routeur Worker (wrangler deploy) ---');
const wEnv = makeEnv();
wEnv.ASSETS = { async fetch(request) { return new Response('STATIC:' + new URL(request.url).pathname); } };

let w1 = await worker.fetch(new Request('https://paul.example/'), wEnv);
check('Routeur → / servi par les fichiers statiques', w1.status === 200 && (await w1.text()) === 'STATIC:/');
w1 = await worker.fetch(new Request('https://paul.example/admin'), wEnv);
check('Routeur → /admin servi par les fichiers statiques', w1.status === 200 && (await w1.text()) === 'STATIC:/admin');

const envSansKv = { AI: wEnv.AI, ASSETS: wEnv.ASSETS };
const w2 = await worker.fetch(new Request('https://paul.example/api/projects'), envSansKv);
const w2d = await w2.json();
check('Routeur sans KV → erreur claire 503', w2.status === 503 && w2d.notConfigured === true);

const w3 = await worker.fetch(new Request('https://paul.example/api/projects'), wEnv);
check('Routeur → GET /api/projects', w3.status === 200 && (await w3.json()).projects.length === 6);

const w3b = await worker.fetch(new Request('https://paul.example/api/inconnu', { method: 'POST' }), wEnv);
check('Routeur → route inconnue 404', w3b.status === 404);

const w4 = await login({ request: req('POST', '/api/login', { password: 'bourdon-2026' }), env: wEnv });
const wCookie = getCookie(w4);
const w5 = await worker.fetch(new Request('https://paul.example/api/projects', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: wCookie }, body: JSON.stringify({ name: 'VIA WORKER' }) }), wEnv);
check('Routeur → création projet connecté', w5.status === 201);
const viaWorkerId = (await w5.json()).project.id;
const w6 = await worker.fetch(new Request('https://paul.example/api/projects/' + viaWorkerId, { method: 'DELETE', headers: { 'Content-Type': 'application/json', Cookie: wCookie } }), wEnv);
check('Routeur → suppression projet connecté', w6.status === 200);

const w7 = await chat({ request: req('POST', '/api/chat', { messages: [{ role: 'user', content: 'bonjour' }] }), env: wEnv });
check('Routeur → chat Workers AI', w7.status === 200 && (await w7.json()).reply.includes('Réponse simulée'));

console.log(failures === 0 ? '\nTOUS LES TESTS CLOUDFLARE PASSENT' : '\n' + failures + ' ÉCHEC(S)');
process.exit(failures === 0 ? 0 : 1);
