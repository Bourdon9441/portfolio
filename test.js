const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

fs.rmSync(path.join(__dirname, 'data'), { recursive: true, force: true });

const PORT = 4126;
const BASE = 'http://127.0.0.1:' + PORT;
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

async function call(path, options = {}) {
  const res = await fetch(BASE + path, options);
  let data = null;
  const type = res.headers.get('content-type') || '';
  if (type.includes('application/json')) data = await res.json().catch(() => null);
  else data = await res.text().catch(() => null);
  return { status: res.status, data, res };
}

function cookieFrom(result) {
  const headers = (result && result.res ? result.res.headers : null);
  const cookies = headers && headers.getSetCookie ? headers.getSetCookie() : [];
  for (const c of cookies) {
    if (c.startsWith('session=')) return c.split(';')[0];
  }
  return null;
}

async function main() {
  const server = spawn(process.execPath, [path.join(__dirname, 'server.js')], {
    env: { ...process.env, PORT: String(PORT), ADMIN_INITIAL_PASSWORD: 'mot-de-passe-admin-test' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  server.stdout.on('data', (d) => process.stdout.write('[srv] ' + d));
  server.stderr.on('data', (d) => process.stderr.write('[srv-err] ' + d));

  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(BASE + '/api/session');
      if (res.ok) break;
    } catch (e) { /* pas encore pret */ }
    await new Promise((r) => setTimeout(r, 200));
  }

  try {
    console.log('# Public');
    let r = await call('/api/session');
    check('session anonyme => loggedIn false', r.status === 200 && r.data.loggedIn === false, r.data);
    r = await call('/api/projects');
    check('projets publics visibles', r.status === 200 && Array.isArray(r.data.projects) && r.data.projects.length >= 6, r.status);
    r = await call('/api/messages');
    check('messages sans compte => 401', r.status === 401);
    r = await call('/api/files');
    check('fichiers sans compte => 401', r.status === 401);
    r = await call('/api/users');
    check('liste comptes sans compte => 401', r.status === 401);
    r = await call('/');
    check('page accueil servie', r.status === 200 && String(r.data).includes('Paul'));
    r = await call('/login');
    check('page /login servie', r.status === 200 && String(r.data).includes('CONNEXION'));
    r = await call('/compte');
    check('page /compte servie', r.status === 200 && String(r.data).includes('Mon espace'));
    r = await call('/admin');
    check('page /admin servie', r.status === 200 && String(r.data).includes('Espace admin'));

    console.log('# Inscription / connexion visiteur');
    r = await call('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'x', password: 'motdepasse' })
    });
    check("nom d'utilisateur trop court => 400", r.status === 400);
    r = await call('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'visiteur', password: 'court' })
    });
    check('mot de passe trop court => 400', r.status === 400);
    r = await call('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'visiteur', password: 'motdepasse' })
    });
    check('inscription visiteur ok', r.status === 200 || r.status === 201, r.data);
    r = await call('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'visiteur', password: 'motdepasse' })
    });
    check('doublon refuse => 409', r.status === 409, r.status);

    r = await call('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'visiteur', password: 'mauvais' })
    });
    check('mauvais mot de passe => 401', r.status === 401);
    r = await call('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'visiteur', password: 'motdepasse' })
    });
    check('connexion visiteur ok + role user', r.status === 200 && r.data.role === 'user', r.data);
    const userCookie = cookieFrom(r);
    check('cookie de session emis', Boolean(userCookie));

    const userHeaders = { Cookie: userCookie, 'Content-Type': 'application/json' };

    console.log('# Permissions visiteur');
    r = await call('/api/session', { headers: { Cookie: userCookie } });
    check('session visiteur reconnue', r.data.loggedIn === true && r.data.username === 'visiteur' && r.data.role === 'user', r.data);
    r = await call('/api/users', { headers: { Cookie: userCookie } });
    check('visiteur ne liste pas les comptes', r.status === 401);
    r = await call('/api/projects', {
      method: 'POST', headers: userHeaders,
      body: JSON.stringify({ name: 'Projet pirate' })
    });
    check('visiteur ne cree pas de projet', r.status === 401);
    r = await call('/api/messages/reply', {
      method: 'POST', headers: userHeaders,
      body: JSON.stringify({ userId: 'x', text: 'salut' })
    });
    check('visiteur ne repond pas en admin', r.status === 401);
    r = await call('/api/settings', {
      method: 'POST', headers: userHeaders,
      body: JSON.stringify({ newPassword: '12345678' })
    });
    check('visiteur ne change pas le mot de passe admin', r.status === 401);

    console.log('# Messagerie');
    r = await call('/api/messages', {
      method: 'POST', headers: userHeaders,
      body: JSON.stringify({ text: 'Bonjour Paul !' })
    });
    check('visiteur envoie un message', r.status === 201 && r.data.message.from === 'user', r.data);
    r = await call('/api/messages', { headers: { Cookie: userCookie } });
    check('fil du visiteur lisible', r.status === 200 && Array.isArray(r.data.thread) && r.data.thread.length === 1, r.data);

    console.log('# Admin');
    r = await call('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'paul', password: 'mot-de-passe-admin-test' })
    });
    check('connexion admin ok', r.status === 200 && r.data.role === 'admin', r.data);
    const adminCookie = cookieFrom(r);
    const adminHeaders = { Cookie: adminCookie, 'Content-Type': 'application/json' };

    r = await call('/api/messages', { headers: { Cookie: adminCookie } });
    check('admin voit les fils', r.status === 200 && Array.isArray(r.data.threads) && r.data.threads.length === 1, r.data);
    const threadUserId = r.data.threads[0].userId;
    r = await call('/api/messages/reply', {
      method: 'POST', headers: adminHeaders,
      body: JSON.stringify({ userId: threadUserId, text: 'Bien reçu !' })
    });
    check('admin repond', r.status === 201 && r.data.message.from === 'admin', r.data);
    r = await call('/api/messages', { headers: { Cookie: userCookie } });
    check('visiteur voit la reponse admin', r.data.thread.length === 2 && r.data.thread[1].from === 'admin', r.data);

    console.log('# Projets (admin)');
    r = await call('/api/projects', {
      method: 'POST', headers: adminHeaders,
      body: JSON.stringify({ name: 'TEST PROJECT', status: 'CONCEPT', summary: 'resume', tags: 'a, b', order: 99 })
    });
    check('admin cree un projet', r.status === 201 && r.data.project.name === 'TEST PROJECT', r.data);
    const pid = r.data.project.id;
    r = await call('/api/projects/' + pid, {
      method: 'PUT', headers: adminHeaders,
      body: JSON.stringify({ status: 'EN SERVICE', summary: 'maj' })
    });
    check('admin modifie un projet', r.status === 200 && r.data.project.status === 'EN SERVICE', r.data);

    console.log('# Medias projet (image + dossier)');
    const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 4]);
    r = await call('/api/projects/' + pid + '/image', {
      method: 'PUT', headers: { Cookie: userCookie },
      body: (() => { const fd = new FormData(); fd.append('file', new Blob([png], { type: 'image/png' }), 'test.png'); return fd; })()
    });
    check('image en visiteur => 401', r.status === 401);
    r = await call('/api/projects/' + pid + '/image');
    check('image absente au depart => 404', r.status === 404);
    r = await call('/api/projects/' + pid + '/image', {
      method: 'PUT', headers: { Cookie: adminCookie },
      body: (() => { const fd = new FormData(); fd.append('file', new Blob([png], { type: 'image/png' }), 'test.png'); return fd; })()
    });
    check('admin ajoute une image', r.status === 200 && r.data.project.image && r.data.project.image.name === 'test.png', r.data);
    r = await call('/api/projects');
    const pubProj = (r.data.projects || []).find((p) => p.id === pid);
    check('liste publique : image visible, dossier masque', pubProj && pubProj.image && pubProj.files === undefined, pubProj);
    r = await call('/api/projects/' + pid + '/image');
    check('image servie publiquement', r.status === 200 && (r.res.headers.get('content-type') || '').startsWith('image/'), r.status);
    check('image intacte', r.res.headers.get('content-length') === String(png.length) && r.data.length === png.length, r.res.headers.get('content-length'));
    const fdFiles = new FormData();
    fdFiles.append('file', new Blob([new TextEncoder().encode('contenu A')], { type: 'text/plain' }), 'note.txt');
    fdFiles.append('file', new Blob([new TextEncoder().encode('contenu B')], { type: 'text/plain' }), 'donnees.txt');
    r = await call('/api/projects/' + pid + '/files', { method: 'POST', headers: { Cookie: adminCookie }, body: fdFiles });
    check('admin ajoute un dossier de 2 fichiers', r.status === 201 && r.data.files.length === 2, r.data);
    const fileIdA = r.data.files[0].id;
    r = await call('/api/projects/' + pid + '/files', { headers: { Cookie: adminCookie } });
    check('admin liste le dossier', r.status === 200 && r.data.files.length === 2, r.data);
    r = await call('/api/projects/' + pid + '/files');
    check('dossier inaccessible en visiteur', r.status === 401, r.status);
    r = await call('/api/projects/' + pid + '/files/' + fileIdA, { headers: { Cookie: adminCookie } });
    check('telechargement fichier projet', r.status === 200 && String(r.data) === 'contenu A', r.data);
    r = await call('/api/projects/' + pid + '/files/' + fileIdA, { method: 'DELETE', headers: { Cookie: adminCookie } });
    check('suppression fichier projet', r.status === 200);
    r = await call('/api/projects');
    const pubProj2 = (r.data.projects || []).find((p) => p.id === pid);
    check('liste publique : compteur dossier a jour', pubProj2 && pubProj2.fileCount === 1, pubProj2);
    r = await call('/api/projects/' + pid, { method: 'DELETE', headers: { Cookie: adminCookie } });
    check('admin supprime un projet', r.status === 200 && r.data.ok === true);

    console.log('# Fichiers');
    const form = new FormData();
    form.append('file', new Blob([Buffer.from('contenu de test')], { type: 'text/plain' }), 'note.txt');
    form.append('note', 'mon petit mot');
    r = await fetch(BASE + '/api/files', { method: 'POST', headers: { Cookie: userCookie }, body: form });
    const upData = await r.json().catch(() => ({}));
    check('visiteur envoie un fichier', r.status === 201 && upData.file && upData.file.name === 'note.txt', upData);
    const fileId = upData.file && upData.file.id;

    r = await call('/api/files', { headers: { Cookie: userCookie } });
    check('visiteur liste ses fichiers', r.status === 200 && r.data.files.length === 1 && r.data.files[0].note === 'mon petit mot', r.data);

    const dl = await fetch(BASE + '/api/files/' + fileId, { headers: { Cookie: userCookie } });
    const dlText = await dl.text();
    check('telechargement par le propriétaire', dl.status === 200 && dlText === 'contenu de test' && (dl.headers.get('content-disposition') || '').includes('attachment'), dl.status);

    const dlAdmin = await fetch(BASE + '/api/files/' + fileId, { headers: { Cookie: adminCookie } });
    check('telechargement par admin', dlAdmin.status === 200);

    r = await call('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'intrus', password: 'motdepasse' })
    });
    r = await call('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'intrus', password: 'motdepasse' })
    });
    const intrusCookie = cookieFrom(r);
    r = await fetch(BASE + '/api/files/' + fileId, { headers: { Cookie: intrusCookie } });
    check('un autre visiteur ne peut pas telecharger', r.status === 403, r.status);
    r = await fetch(BASE + '/api/files/' + fileId, { method: 'DELETE', headers: { Cookie: intrusCookie } });
    check('un autre visiteur ne peut pas supprimer', r.status === 403, r.status);

    r = await fetch(BASE + '/api/files/' + fileId, { method: 'DELETE', headers: { Cookie: adminCookie } });
    check('admin supprime le fichier', r.status === 200);

    console.log('# Securite : uploads et inscription');
    r = await call('/api/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'courtuser', password: 'court12' })
    });
    check('inscription mot de passe trop court => 400', r.status === 400, r.status);
    r = await call('/api/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'type-user', password: 'mot-de-passe-type' })
    });
    r = await call('/api/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'type-user', password: 'mot-de-passe-type' })
    });
    const typeCookie = cookieFrom(r);
    const fileForm = (name, type, content) => {
      const fd = new FormData();
      fd.append('file', new Blob([content], { type }), name);
      return fd;
    };
    r = await call('/api/files', { method: 'POST', headers: { Cookie: typeCookie }, body: fileForm('malware.exe', 'application/octet-stream', 'MZ') });
    check('extension .exe refusee => 415', r.status === 415, r.status);
    r = await call('/api/files', { method: 'POST', headers: { Cookie: typeCookie }, body: fileForm('page.html', 'text/html', '<p>x</p>') });
    check('extension .html refusee => 415', r.status === 415, r.status);
    r = await call('/api/files', { method: 'POST', headers: { Cookie: typeCookie }, body: fileForm('image.svg', 'image/svg+xml', '<svg/>') });
    check('image .svg refusee => 415', r.status === 415, r.status);
    r = await call('/api/files', { method: 'POST', headers: { Cookie: typeCookie }, body: fileForm('note.html', 'text/plain', 'x') });
    check('extension .html refusee meme en text/plain => 415', r.status === 415, r.status);
    r = await call('/api/files', { method: 'POST', headers: { Cookie: typeCookie }, body: fileForm('archive.zip', 'application/zip', 'PK') });
    check('archive .zip acceptee => 201', r.status === 201, r.status);
    r = await call('/api/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'quota-user', password: 'mot-de-passe-quota' })
    });
    r = await call('/api/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'quota-user', password: 'mot-de-passe-quota' })
    });
    const quotaCookie = cookieFrom(r);
    let allOk = true;
    for (let i = 0; i < 10; i++) {
      r = await call('/api/files', { method: 'POST', headers: { Cookie: quotaCookie }, body: fileForm('f' + i + '.txt', 'text/plain', 'x') });
      if (r.status !== 201) allOk = false;
    }
    check('10 premiers fichiers acceptes (quota)', allOk, r.status);
    r = await call('/api/files', { method: 'POST', headers: { Cookie: quotaCookie }, body: fileForm('f11.txt', 'text/plain', 'x') });
    check('11e fichier refuse => 403', r.status === 403, r.status);
    r = await call('/api/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'quota-gros', password: 'mot-de-passe-gros' })
    });
    r = await call('/api/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'quota-gros', password: 'mot-de-passe-gros' })
    });
    const grosCookie = cookieFrom(r);
    const gros = new Uint8Array(11 * 1024 * 1024);
    r = await call('/api/files', { method: 'POST', headers: { Cookie: grosCookie }, body: fileForm('a.bin', 'application/octet-stream', gros) });
    check('gros fichier 11 Mo refuse par type => 415', r.status === 415, r.status);
    r = await call('/api/files', { method: 'POST', headers: { Cookie: grosCookie }, body: fileForm('a.txt', 'text/plain', gros) });
    check('gros fichier 11 Mo accepte', r.status === 201, r.status);
    r = await call('/api/files', { method: 'POST', headers: { Cookie: grosCookie }, body: fileForm('b.txt', 'text/plain', gros) });
    check('2e gros fichier accepte (22 Mo)', r.status === 201, r.status);
    r = await call('/api/files', { method: 'POST', headers: { Cookie: grosCookie }, body: fileForm('c.txt', 'text/plain', gros) });
    check('3e gros fichier refuse (33 Mo > 30 Mo) => 413', r.status === 413, r.status);

    console.log('# Gestion des comptes + parametres');
    r = await call('/api/users', { headers: { Cookie: adminCookie } });
    check('admin liste les comptes', r.status === 200 && r.data.users.length >= 2, r.data);
    const intrus = r.data.users.find((u) => u.username === 'intrus');
    r = await fetch(BASE + '/api/users/' + intrus.id, { method: 'DELETE', headers: { Cookie: adminCookie } });
    check('admin supprime un compte', r.status === 200);
    r = await call('/api/messages', { headers: { Cookie: userCookie } });
    check('fil du visiteur intact apres suppression intrus', r.data.thread.length === 2, r.data);

    console.log('# Contenu');
    r = await call('/api/content');
    check('contenu public accessible', r.status === 200 && r.data.content && typeof r.data.content === 'object', r.status);
    r = await call('/api/content', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hero: { kicker: 'HACK' } })
    });
    check('modifier contenu sans compte => 401', r.status === 401);
    r = await call('/api/content', {
      method: 'PUT', headers: { Cookie: userCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ hero: { kicker: 'HACK' } })
    });
    check('modifier contenu en visiteur => 401', r.status === 401);
    r = await call('/api/content', {
      method: 'PUT', headers: adminHeaders,
      body: JSON.stringify({ hero: { kicker: 'TEST KICKER' } })
    });
    check('admin modifie le contenu', r.status === 200, r.status);
    r = await call('/api/content');
    check('contenu modifie visible publiquement', r.data.content.hero && r.data.content.hero.kicker === 'TEST KICKER', r.data.content && r.data.content.hero);

    r = await call('/api/settings', {
      method: 'POST', headers: adminHeaders,
      body: JSON.stringify({ newPassword: 'court' })
    });
    check('mot de passe trop court refuse', r.status === 400);
    r = await call('/api/settings', {
      method: 'POST', headers: adminHeaders,
      body: JSON.stringify({ newPassword: 'nouveau-mot-de-passe' })
    });
    check('admin change son mot de passe', r.status === 200);
    r = await call('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'paul', password: 'mot-de-passe-admin-test' })
    });
    check('ancien mot de passe refuse', r.status === 401);
    r = await call('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'paul', password: 'nouveau-mot-de-passe' })
    });
    check('nouveau mot de passe accepte', r.status === 200);
    await call('/api/settings', {
      method: 'POST', headers: { Cookie: cookieFrom(r), 'Content-Type': 'application/json' },
      body: JSON.stringify({ newPassword: 'mot-de-passe-admin-test' })
    });

    r = await call('/api/logout', { method: 'POST', headers: { Cookie: userCookie } });
    check('deconnexion ok', r.status === 200);
    r = await call('/api/session', { headers: { Cookie: userCookie } });
    check('session detruite apres deconnexion', r.data.loggedIn === false, r.data);
    console.log('# Invalidation de sessions');
    r = await call('/api/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'paul', password: 'mot-de-passe-admin-test' })
    });
    const sessionA = cookieFrom(r);
    check('session A ouverte', r.status === 200 && !!sessionA, r.status);
    r = await call('/api/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'paul', password: 'mot-de-passe-admin-test' })
    });
    const sessionB = cookieFrom(r);
    check('session B ouverte (2e appareil)', r.status === 200 && !!sessionB, r.status);
    r = await call('/api/settings', {
      method: 'POST', headers: { Cookie: sessionA, 'Content-Type': 'application/json' },
      body: JSON.stringify({ newPassword: 'mdp-temporaire-1' })
    });
    check('changement de mot de passe', r.status === 200, r.status);
    r = await call('/api/session', { headers: { Cookie: sessionB } });
    check('session B invalidee apres changement de mot de passe', r.data.loggedIn === false, r.data);
    r = await call('/api/session', { headers: { Cookie: sessionA } });
    check('session courante (A) conservee', r.data.loggedIn === true, r.data);
    r = await call('/api/settings', {
      method: 'POST', headers: { Cookie: sessionA, 'Content-Type': 'application/json' },
      body: JSON.stringify({ newPassword: 'mot-de-passe-admin-test' })
    });
    check('mot de passe restaure', r.status === 200, r.status);
    r = await call('/api/settings', {
      method: 'POST', headers: { Cookie: sessionA, 'Content-Type': 'application/json' },
      body: JSON.stringify({ logoutAll: true })
    });
    check('deconnexion partout => 200', r.status === 200 && r.data.loggedOut === true, r.data);
    r = await call('/api/session', { headers: { Cookie: sessionA } });
    check('toutes les sessions fermees apres logoutAll', r.data.loggedIn === false, r.data);

    console.log('# Anti brute force');
    const statuses = [];
    for (let i = 0; i < 6; i++) {
      r = await call('/api/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'bf-cible', password: 'mauvais-' + i })
      });
      statuses.push(r.status);
    }
    check('les 3 premiers echecs => 401', statuses.slice(0, 3).every((s0) => s0 === 401), statuses);
    check('blocage apres 5 echecs => 429', statuses.includes(429), statuses);
    r = await call('/api/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'bf-cible', password: 'mot-de-passe-admin-test' })
    });
    check('login correct refuse pendant le blocage => 429', r.status === 429, r.status);
  } finally {
    server.kill();
  }

  console.log('\n' + passed + ' reussis, ' + failed + ' echoues');
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
