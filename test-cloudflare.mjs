import worker from './worker.js';

import { readFileSync, readdirSync, statSync } from 'node:fs';

const BASE = 'https://portfolio.example.com';
let passed = 0;
let failed = 0;

function check(name, condition, extra) {
  if (condition) {
    passed++;
    console.log('  ok - ' + name);
  } else {
    failed++;
    console.log('  FAIL - ' + name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : ''));
  }
}

function makeEnv() {
  const store = new Map();
  return {
    DB: {
      async get(key) {
        return store.has(key) ? store.get(key) : null;
      },
      async put(key, value) {
        store.set(key, String(value));
      },
      async delete(key) {
        store.delete(key);
      }
    },
    ASSETS: {
      async fetch(request) {
        return new Response('ASSET:' + new URL(request.url).pathname, { status: 200 });
      }
    }
  };
}

async function call(env, path, options = {}) {
  const res = await worker.fetch(new Request(BASE + path, options), env);
  let data = null;
  const type = res.headers.get('content-type') || '';
  if (type.includes('application/json')) data = await res.json().catch(() => null);
  else data = await res.text().catch(() => null);
  return { status: res.status, data, res };
}

function cookieFrom(result) {
  const cookies = result.res.headers.getSetCookie ? result.res.headers.getSetCookie() : [];
  for (const c of cookies) {
    if (c.startsWith('session=')) return c.split(';')[0];
  }
  return null;
}

function checkNoBufferUsage() {
  const offenders = [];
  function walk(dir) {
    for (const name of readdirSync(dir)) {
      const full = dir + '/' + name;
      if (statSync(full).isDirectory()) walk(full);
      else if (name.endsWith('.js')) {
        if (/\bBuffer\./.test(readFileSync(full, 'utf8'))) offenders.push(full);
      }
    }
  }
  walk('./functions');
  if (/\bBuffer\./.test(readFileSync('./worker.js', 'utf8'))) offenders.push('./worker.js');
  return offenders;
}

async function main() {
  const bufferOffenders = checkNoBufferUsage();
  check('aucune utilisation de Buffer (absent du runtime Workers)', bufferOffenders.length === 0, bufferOffenders);

  console.log('# Public (Cloudflare Workers)');
  let env = makeEnv();
  let r = await call(env, '/api/session');
  check('session anonyme => loggedIn false', r.status === 200 && r.data.loggedIn === false, r.data);
  r = await call(env, '/api/projects');
  check('projets publics visibles', r.status === 200 && r.data.projects.length >= 6, r.status);
  r = await call(env, '/api/messages');
  check('messages sans compte => 401', r.status === 401);
  r = await call(env, '/api/files');
  check('fichiers sans compte => 401', r.status === 401);
  r = await call(env, '/api/users');
  check('comptes sans connexion => 401', r.status === 401);
  r = await call(env, '/');
  check('assets statiques servis', r.status === 200 && r.data === 'ASSET:/', r.data);
  r = await call(env, '/admin');
  check('page admin => assets', r.status === 200 && r.data === 'ASSET:/admin');
  r = await call(env, '/api/inconnu');
  check('route API inconnue => 404', r.status === 404);

  let noKv = makeEnv();
  noKv.DB = undefined;
  r = await call(noKv, '/api/session');
  check('KV absent => 503 explicite', r.status === 503 && r.data.notConfigured === true, r.status);

  console.log('# Inscription / connexion visiteur');
  r = await call(env, '/api/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'vi siteur', password: 'motdepasse' })
  });
  check("nom d'utilisateur invalide => 400", r.status === 400);
  r = await call(env, '/api/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'visiteur', password: 'motdepasse' })
  });
  check('inscription visiteur ok', r.status === 200 || r.status === 201, r.data);
  r = await call(env, '/api/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'VISITEUR', password: 'motdepasse' })
  });
  check('doublon refuse => 409', r.status === 409, r.status);
  r = await call(env, '/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'visiteur', password: 'mauvais' })
  });
  check('mauvais mot de passe => 401', r.status === 401);
  r = await call(env, '/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'visiteur', password: 'motdepasse' })
  });
  check('connexion visiteur + role user', r.status === 200 && r.data.role === 'user', r.data);
  const userCookie = cookieFrom(r);
  check('cookie de session emis', Boolean(userCookie));
  const userHeaders = { Cookie: userCookie, 'Content-Type': 'application/json' };

  console.log('# Permissions visiteur');
  r = await call(env, '/api/session', { headers: { Cookie: userCookie } });
  check('session visiteur reconnue', r.data.loggedIn === true && r.data.username === 'visiteur' && r.data.role === 'user', r.data);
  r = await call(env, '/api/users', { headers: { Cookie: userCookie } });
  check('visiteur ne liste pas les comptes', r.status === 401);
  r = await call(env, '/api/projects', {
    method: 'POST', headers: userHeaders,
    body: JSON.stringify({ name: 'Pirate' })
  });
  check('visiteur ne cree pas de projet', r.status === 401);
  r = await call(env, '/api/messages/reply', {
    method: 'POST', headers: userHeaders,
    body: JSON.stringify({ userId: 'x', text: 'salut' })
  });
  check('visiteur ne repond pas en admin', r.status === 401);
  r = await call(env, '/api/settings', {
    method: 'POST', headers: userHeaders,
    body: JSON.stringify({ newPassword: '12345678' })
  });
  check('visiteur ne change pas le mot de passe admin', r.status === 401);

  console.log('# Messagerie');
  r = await call(env, '/api/messages', {
    method: 'POST', headers: userHeaders,
    body: JSON.stringify({ text: 'Bonjour Paul !' })
  });
  check('visiteur envoie un message', r.status === 201 && r.data.message.from === 'user', r.data);
  r = await call(env, '/api/messages', { headers: { Cookie: userCookie } });
  check('fil du visiteur lisible', r.status === 200 && r.data.thread.length === 1, r.data);

  console.log('# Admin');
  r = await call(env, '/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'paul', password: 'bourdon-2026' })
  });
  check('connexion admin (auto-init KV)', r.status === 200 && r.data.role === 'admin', r.data);
  const adminCookie = cookieFrom(r);
  const adminHeaders = { Cookie: adminCookie, 'Content-Type': 'application/json' };

  r = await call(env, '/api/messages', { headers: { Cookie: adminCookie } });
  check('admin voit les fils', r.status === 200 && r.data.threads.length === 1, r.data);
  const threadUserId = r.data.threads[0].userId;
  r = await call(env, '/api/messages/reply', {
    method: 'POST', headers: adminHeaders,
    body: JSON.stringify({ userId: threadUserId, text: 'Bien recu !' })
  });
  check('admin repond', r.status === 201 && r.data.message.from === 'admin', r.data);
  r = await call(env, '/api/messages', { headers: { Cookie: userCookie } });
  check('visiteur voit la reponse admin', r.data.thread.length === 2 && r.data.thread[1].from === 'admin', r.data);

  console.log('# Contenu (Cloudflare Workers)');
  r = await call(env, '/api/content');
  check('contenu public avec valeurs par defaut', r.status === 200 && r.data.content && r.data.content.hero && r.data.content.hero.kicker, r.data.content && r.data.content.hero);
  r = await call(env, '/api/content', {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hero: { kicker: 'HACK' } })
  });
  check('modifier contenu sans compte => 401', r.status === 401);
  r = await call(env, '/api/content', {
    method: 'PUT', headers: { Cookie: userCookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ hero: { kicker: 'HACK' } })
  });
  check('modifier contenu en visiteur => 401', r.status === 401);
  r = await call(env, '/api/content', {
    method: 'PUT', headers: adminHeaders,
    body: JSON.stringify({ hero: { kicker: 'TEST KICKER' } })
  });
  check('admin modifie le contenu', r.status === 200, r.status);
  r = await call(env, '/api/content');
  check('contenu modifie visible publiquement', r.data.content.hero.kicker === 'TEST KICKER', r.data.content && r.data.content.hero);

  console.log('# Projets (admin)');
  r = await call(env, '/api/projects', {
    method: 'POST', headers: adminHeaders,
    body: JSON.stringify({ name: 'TEST CF', status: 'CONCEPT', tags: 'a, b', order: 99 })
  });
  check('admin cree un projet', r.status === 201 && r.data.project.name === 'TEST CF', r.data);
  const pid = r.data.project.id;
  r = await call(env, '/api/projects/' + pid, {
    method: 'PUT', headers: adminHeaders,
    body: JSON.stringify({ status: 'EN SERVICE' })
  });
  check('admin modifie un projet', r.status === 200 && r.data.project.status === 'EN SERVICE', r.data);

  console.log('# Medias projet (image + dossier, Cloudflare Workers)');
  const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 4]);
  r = await call(env, '/api/projects/' + pid + '/image', {
    method: 'PUT', headers: { Cookie: userCookie },
    body: (() => { const fd = new FormData(); fd.append('file', new Blob([png], { type: 'image/png' }), 'test.png'); return fd; })()
  });
  check('image en visiteur => 401', r.status === 401);
  r = await call(env, '/api/projects/' + pid + '/image');
  check('image absente au depart => 404', r.status === 404);
  r = await call(env, '/api/projects/' + pid + '/image', {
    method: 'PUT', headers: { Cookie: adminCookie },
    body: (() => { const fd = new FormData(); fd.append('file', new Blob([png], { type: 'image/png' }), 'test.png'); return fd; })()
  });
  check('admin ajoute une image', r.status === 200 && r.data.project.image && r.data.project.image.name === 'test.png', r.data);
  r = await call(env, '/api/projects');
  const pubProj = (r.data.projects || []).find((p) => p.id === pid);
  check('liste publique : image visible, dossier masque', pubProj && pubProj.image && pubProj.files === undefined, pubProj);
  r = await call(env, '/api/projects/' + pid + '/image');
  check('image servie publiquement', r.status === 200 && (r.res.headers.get('content-type') || '').startsWith('image/'), r.status);
  check('image intacte', r.res.headers.get('content-length') === String(png.length) && r.data.length === png.length, r.res.headers.get('content-length'));
  const fdFiles = new FormData();
  fdFiles.append('file', new Blob([new TextEncoder().encode('contenu A')], { type: 'text/plain' }), 'note.txt');
  fdFiles.append('file', new Blob([new TextEncoder().encode('contenu B')], { type: 'text/plain' }), 'donnees.txt');
  r = await call(env, '/api/projects/' + pid + '/files', { method: 'POST', headers: { Cookie: adminCookie }, body: fdFiles });
  check('admin ajoute un dossier de 2 fichiers', r.status === 201 && r.data.files.length === 2, r.data);
  const fileIdA = r.data.files[0].id;
  r = await call(env, '/api/projects/' + pid + '/files', { headers: { Cookie: adminCookie } });
  check('admin liste le dossier', r.status === 200 && r.data.files.length === 2, r.data);
  r = await call(env, '/api/projects/' + pid + '/files');
  check('dossier inaccessible en visiteur', r.status === 401, r.status);
  r = await call(env, '/api/projects/' + pid + '/files/' + fileIdA, { headers: { Cookie: adminCookie } });
  check('telechargement fichier projet', r.status === 200 && String(r.data) === 'contenu A', r.data);
  r = await call(env, '/api/projects/' + pid + '/files/' + fileIdA, { method: 'DELETE', headers: { Cookie: adminCookie } });
  check('suppression fichier projet', r.status === 200);
  r = await call(env, '/api/projects');
  const pubProj2 = (r.data.projects || []).find((p) => p.id === pid);
  check('liste publique : compteur dossier a jour', pubProj2 && pubProj2.fileCount === 1, pubProj2);
  r = await call(env, '/api/projects/' + pid, { method: 'DELETE', headers: { Cookie: adminCookie } });
  check('admin supprime un projet', r.status === 200 && r.data.ok === true);

  console.log('# Fichiers');
  const form = new FormData();
  form.append('file', new Blob(['contenu kv'], { type: 'text/plain' }), 'doc.txt');
  form.append('note', 'un mot');
  r = await worker.fetch(new Request(BASE + '/api/files', { method: 'POST', headers: { Cookie: userCookie }, body: form }), env);
  const upData = await r.json().catch(() => ({}));
  check('visiteur envoie un fichier (KV base64)', r.status === 201 && upData.file && upData.file.name === 'doc.txt', upData);
  const fileId = upData.file && upData.file.id;

  r = await call(env, '/api/files', { headers: { Cookie: userCookie } });
  check('visiteur liste ses fichiers', r.status === 200 && r.data.files.length === 1 && r.data.files[0].note === 'un mot', r.data);

  r = await call(env, '/api/files/' + fileId, { headers: { Cookie: userCookie } });
  check('telechargement par le propriétaire', r.status === 200 && r.data === 'contenu kv', r.data);
  r = await call(env, '/api/files/' + fileId, { headers: { Cookie: adminCookie } });
  check('telechargement par admin', r.status === 200);

  r = await call(env, '/api/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'intrus', password: 'motdepasse' })
  });
  r = await call(env, '/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'intrus', password: 'motdepasse' })
  });
  const intrusCookie = cookieFrom(r);
  r = await call(env, '/api/files/' + fileId, { headers: { Cookie: intrusCookie } });
  check('un autre visiteur ne peut pas telecharger', r.status === 403, r.status);
  r = await call(env, '/api/files/' + fileId, { method: 'DELETE', headers: { Cookie: intrusCookie } });
  check('un autre visiteur ne peut pas supprimer', r.status === 403, r.status);
  r = await call(env, '/api/files/' + fileId, { method: 'DELETE', headers: { Cookie: adminCookie } });
  check('admin supprime le fichier', r.status === 200);

  console.log('# Gestion des comptes + parametres');
  r = await call(env, '/api/users', { headers: { Cookie: adminCookie } });
  check('admin liste les comptes', r.status === 200 && r.data.users.length >= 2, r.data);
  const intrus = r.data.users.find((u) => u.username === 'intrus');
  r = await call(env, '/api/users/' + intrus.id, { method: 'DELETE', headers: { Cookie: adminCookie } });
  check('admin supprime un compte', r.status === 200);
  r = await call(env, '/api/messages', { headers: { Cookie: userCookie } });
  check('fil du visiteur intact apres suppression intrus', r.data.thread.length === 2, r.data);

  r = await call(env, '/api/settings', {
    method: 'POST', headers: adminHeaders,
    body: JSON.stringify({ newPassword: 'court' })
  });
  check('mot de passe trop court refuse', r.status === 400);
  r = await call(env, '/api/settings', {
    method: 'POST', headers: adminHeaders,
    body: JSON.stringify({ newPassword: 'nouveau-mot-de-passe' })
  });
  check('admin change son mot de passe', r.status === 200);
  r = await call(env, '/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'paul', password: 'bourdon-2026' })
  });
  check('ancien mot de passe refuse', r.status === 401);
  r = await call(env, '/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'paul', password: 'nouveau-mot-de-passe' })
  });
  check('nouveau mot de passe accepte', r.status === 200);
  await call(env, '/api/settings', {
    method: 'POST',
    headers: { Cookie: cookieFrom(r), 'Content-Type': 'application/json' },
    body: JSON.stringify({ newPassword: 'bourdon-2026' })
  });

  r = await call(env, '/api/logout', { method: 'POST', headers: { Cookie: userCookie } });
  check('deconnexion ok', r.status === 200);
  r = await call(env, '/api/session', { headers: { Cookie: userCookie } });
  check('session detruite apres deconnexion', r.data.loggedIn === false, r.data);

  console.log('\n' + passed + ' reussis, ' + failed + ' echoues');
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
