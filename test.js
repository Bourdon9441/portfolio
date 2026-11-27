const BASE = 'http://localhost:4125';
let cookie = '';

async function req(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: Object.assign({ 'Content-Type': 'application/json' }, cookie ? { Cookie: cookie } : {}),
    body: body ? JSON.stringify(body) : undefined
  });
  const setc = res.headers.get('set-cookie');
  if (setc) cookie = setc.split(';')[0];
  let data = null;
  try { data = await res.json(); } catch (e) {}
  return { status: res.status, data };
}

(async () => {
  let failures = 0;
  function check(label, condition, extra) {
    if (condition) console.log('OK  ' + label + (extra ? ' | ' + extra : ''));
    else { failures++; console.log('FAIL ' + label + (extra ? ' | ' + extra : '')); }
  }

  let r = await req('GET', '/');
  check('Page publique', r.status === 200);
  r = await req('GET', '/admin');
  check('Page admin', r.status === 200);
  for (const f of ['css/style.css', 'css/admin.css', 'js/site.js', 'js/admin.js', 'js/chat.js', 'assets/paul.jpg', 'assets/paul-portrait.png']) {
    const res = await fetch(BASE + '/' + f);
    check('Fichier ' + f, res.status === 200);
  }
  r = await req('GET', '/api/projects');
  check('API projets', r.status === 200 && Array.isArray(r.data.projects) && r.data.projects.length === 6, r.data.projects.length + ' projets');

  r = await req('POST', '/api/login', { password: 'wrong' });
  check('Login faux mot de passe refusé', r.status === 401);
  r = await req('POST', '/api/login', { password: 'bourdon-2026' });
  check('Login admin', r.status === 200 && r.data.ok === true);

  r = await req('POST', '/api/projects', { name: 'TEST PROJET', status: 'EN COURS', summary: 'Test automatique', tags: ['Test'] });
  check('Ajout projet (admin)', r.status === 201 && r.data.project.id, r.data.project && r.data.project.name);
  const testId = r.data.project.id;

  const savedCookie = cookie;
  cookie = '';
  r = await req('POST', '/api/projects', { name: 'PIRATE' });
  check('Ajout sans session refusé', r.status === 401);
  r = await req('POST', '/api/chat', { messages: [{ role: 'user', content: 'salut' }] });
  check('Chat sans clé → non configuré', r.status === 503 && r.data.notConfigured === true);
  cookie = 'session=fake';
  r = await req('GET', '/api/settings');
  check('Settings session invalide refusé', r.status === 401);
  r = await req('PUT', '/api/projects/' + testId, { summary: 'pirate' });
  check('Modification sans session refusée', r.status === 401);
  cookie = savedCookie;

  r = await req('PUT', '/api/projects/' + testId, { summary: 'Modifié (admin)' });
  check('Modification projet (admin)', r.status === 200 && r.data.project.summary === 'Modifié (admin)');

  r = await req('POST', '/api/settings', { mistralKey: 'sk-test-123' });
  check('Enregistrement clé Mistral', r.status === 200);
  r = await req('GET', '/api/settings');
  check('Clé enregistrée', r.status === 200 && r.data.hasMistralKey === true);

  const chatRes = await fetch(BASE + '/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: savedCookie },
    body: JSON.stringify({ messages: [{ role: 'user', content: 'salut' }] })
  });
  const chatData = await chatRes.json().catch(() => ({}));
  check('Chat avec clé invalide → 502 propre (pas de fuite)', chatRes.status === 502 && !JSON.stringify(chatData).includes('sk-test-123'), chatData.error || '');

  r = await req('DELETE', '/api/projects/' + testId);
  check('Suppression projet (admin)', r.status === 200);
  r = await req('POST', '/api/settings', { mistralKey: '' });
  check('Suppression clé de test', r.status === 200);
  r = await req('POST', '/api/logout');
  check('Déconnexion', r.status === 200);
  cookie = savedCookie;
  r = await req('GET', '/api/settings');
  check('Session invalide après déconnexion', r.status === 401);

  console.log(failures === 0 ? '\nTOUS LES TESTS PASSENT' : '\n' + failures + ' ÉCHEC(S)');
  process.exit(failures === 0 ? 0 : 1);
})().catch((e) => { console.error('ERREUR', e); process.exit(1); });
