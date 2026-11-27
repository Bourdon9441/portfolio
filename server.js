const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const SESSION_TTL = 1000 * 60 * 60 * 24;
const INITIAL_ADMIN = { username: 'paul', password: 'bourdon-2026' };
const MAX_FILE_SIZE = 15 * 1024 * 1024;

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const DEFAULT_PROJECTS = [
  {
    id: 'bourdon-cloud',
    name: 'BOURDON CLOUD',
    status: 'EN SERVICE',
    summary: 'Cloud personnel basé sur Nextcloud, hébergé sur un Raspberry Pi 4, avec Docker, MariaDB et Redis.',
    description: "Objectif : disposer de son propre espace de stockage et apprendre l'administration serveur.",
    tags: ['Nextcloud', 'Docker', 'MariaDB', 'Redis', 'Raspberry Pi 4'],
    order: 1
  },
  {
    id: 'bourdon-board',
    name: 'BOURDON BOARD',
    status: 'EN DÉVELOPPEMENT',
    summary: 'Tableau de bord web personnalisable : pages personnalisables, widgets, organisation libre.',
    description: "Intégrations API et sauvegarde locale, pour un espace de contrôle entièrement sur mesure.",
    tags: ['HTML', 'CSS', 'JavaScript', 'API'],
    order: 2
  },
  {
    id: 'bourdon-ai',
    name: 'BOURDON AI',
    status: 'EN DÉVELOPPEMENT',
    summary: 'Assistant intelligent avec LM Studio et modèles locaux.',
    description: "Capable d'interagir avec ses outils et d'aider dans ses projets.",
    tags: ['LM Studio', 'IA locale', 'Agents IA'],
    order: 3
  },
  {
    id: 'bourdonvois',
    name: 'BOURDONVOIS',
    status: 'CONCEPT',
    summary: "Assistant vocal pour Windows : expérience vocale avec IA et interface animée.",
    description: '',
    tags: ['IA', 'Windows', 'Voix'],
    order: 4
  },
  {
    id: 'pokevalue',
    name: 'POKEVALUE',
    status: 'CONCEPT',
    summary: "Application pour organiser une collection de cartes Pokémon et en estimer la valeur.",
    description: '',
    tags: ['Application', 'Organisation', 'Données'],
    order: 5
  },
  {
    id: 'm5stickc',
    name: 'M5STICKC PLUS 2',
    status: 'EN COURS',
    summary: 'Mini-écran connecté : météo, heure, statut du serveur, informations système, gyroscope.',
    description: '',
    tags: ['Arduino IDE', 'M5StickC Plus 2', 'Électronique'],
    order: 6
  }
];

function loadDb() {
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (e) {
    const db = { users: [], projects: DEFAULT_PROJECTS, messages: [], files: [], sessions: {}, content: {} };
    saveDb(db);
    return db;
  }
}

function saveDb(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

let db = loadDb();

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 32).toString('hex');
}

function createUser(username, password, role = 'user') {
  const salt = crypto.randomBytes(16).toString('hex');
  const user = {
    id: crypto.randomUUID(),
    username,
    salt,
    hash: hashPassword(password, salt),
    role,
    createdAt: new Date().toISOString()
  };
  db.users.push(user);
  saveDb(db);
  return user;
}

if (!db.users || db.users.length === 0) {
  db.users = [];
  createUser(INITIAL_ADMIN.username, process.env.ADMIN_PASSWORD || INITIAL_ADMIN.password, 'admin');
  saveDb(db);
}

function validUsername(username) {
  return /^[a-zA-Z0-9_.-]{3,20}$/.test(String(username || ''));
}

function findUser(username) {
  return db.users.find((u) => u.username.toLowerCase() === String(username).toLowerCase()) || null;
}

function verifyPassword(user, password) {
  const hash = hashPassword(password, user.salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(user.hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function createSession(user) {
  const token = crypto.randomBytes(32).toString('hex');
  db.sessions[token] = { userId: user.id, username: user.username, role: user.role, created: Date.now() };
  for (const [t, s] of Object.entries(db.sessions)) {
    if (Date.now() - s.created > SESSION_TTL) delete db.sessions[t];
  }
  saveDb(db);
  return token;
}

function getSessionUser(req) {
  const match = (req.headers.cookie || '').match(/session=([a-f0-9]+)/);
  if (!match) return null;
  const s = db.sessions[match[1]];
  if (!s || Date.now() - s.created > SESSION_TTL) return null;
  return { userId: s.userId, username: s.username, role: s.role };
}

function destroySession(req) {
  const match = (req.headers.cookie || '').match(/session=([a-f0-9]+)/);
  if (match) {
    delete db.sessions[match[1]];
    saveDb(db);
  }
}

function normalizeTags(tags) {
  if (Array.isArray(tags)) return tags.map((t) => String(t).trim()).filter(Boolean);
  return String(tags || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
}

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

function page(name) {
  return (req, res) => res.sendFile(path.join(__dirname, 'public', name));
}
app.get('/admin', page('admin.html'));
app.get('/login', page('login.html'));
app.get('/compte', page('compte.html'));

const loginAttempts = {};

app.post('/api/register', (req, res) => {
  const { username, password } = req.body || {};
  if (!validUsername(username)) {
    return res.status(400).json({ error: "Le nom d'utilisateur doit contenir entre 3 et 20 caractères (lettres, chiffres, _ . -)." });
  }
  if (!password || String(password).length < 6) {
    return res.status(400).json({ error: 'Le mot de passe doit contenir au moins 6 caractères.' });
  }
  if (findUser(username)) {
    return res.status(409).json({ error: "Ce nom d'utilisateur est déjà pris." });
  }
  const user = createUser(String(username).trim(), String(password), 'user');
  res.status(201).json({ ok: true, username: user.username, role: user.role });
});

app.post('/api/login', (req, res) => {
  const ip = req.ip;
  const now = Date.now();
  const rec = loginAttempts[ip] || { count: 0, until: 0 };
  if (rec.until > now) {
    return res.status(429).json({ error: 'Trop de tentatives. Réessayez dans quelques minutes.' });
  }
  const { username, password } = req.body || {};
  const user = findUser(username);
  if (!user || !verifyPassword(user, String(password || ''))) {
    rec.count += 1;
    if (rec.count >= 5) {
      rec.count = 0;
      rec.until = now + 1000 * 60 * 5;
    }
    loginAttempts[ip] = rec;
    return res.status(401).json({ error: "Nom d'utilisateur ou mot de passe incorrect." });
  }
  delete loginAttempts[ip];
  const token = createSession(user);
  res.setHeader(
    'Set-Cookie',
    `session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_TTL / 1000}`
  );
  res.json({ ok: true, username: user.username, role: user.role });
});

app.post('/api/logout', (req, res) => {
  destroySession(req);
  res.json({ ok: true });
});

app.get('/api/session', (req, res) => {
  const user = getSessionUser(req);
  if (!user) return res.json({ loggedIn: false, role: null });
  res.json({ loggedIn: true, username: user.username, role: user.role });
});

function requireAuth(req, res) {
  const user = getSessionUser(req);
  if (!user) {
    res.status(401).json({ error: 'Non autorisé.' });
    return null;
  }
  return user;
}

function requireAdmin(req, res) {
  const user = getSessionUser(req);
  if (!user || user.role !== 'admin') {
    res.status(401).json({ error: 'Non autorisé.' });
    return null;
  }
  return user;
}

app.get('/api/projects', (req, res) => {
  const projects = [...db.projects].sort((a, b) => (a.order || 0) - (b.order || 0));
  res.json({ projects });
});

app.post('/api/projects', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const { name, status, summary, description, tags, order } = req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'Le nom du projet est obligatoire.' });
  }
  const maxOrder = db.projects.reduce((m, p) => Math.max(m, p.order || 0), 0);
  const project = {
    id: crypto.randomUUID(),
    name: String(name).trim(),
    status: String(status || 'CONCEPT').trim(),
    summary: String(summary || '').trim(),
    description: String(description || '').trim(),
    tags: normalizeTags(tags),
    order: Number.isFinite(+order) && order !== '' ? +order : maxOrder + 1
  };
  db.projects.push(project);
  saveDb(db);
  res.status(201).json({ project });
});

app.put('/api/projects/:id', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const project = db.projects.find((p) => p.id === req.params.id);
  if (!project) return res.status(404).json({ error: 'Projet introuvable.' });
  const { name, status, summary, description, tags, order } = req.body || {};
  if (name !== undefined) project.name = String(name).trim() || project.name;
  if (status !== undefined) project.status = String(status).trim();
  if (summary !== undefined) project.summary = String(summary).trim();
  if (description !== undefined) project.description = String(description).trim();
  if (tags !== undefined) project.tags = normalizeTags(tags);
  if (order !== undefined && Number.isFinite(+order)) project.order = +order;
  saveDb(db);
  res.json({ project });
});

app.delete('/api/projects/:id', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const before = db.projects.length;
  db.projects = db.projects.filter((p) => p.id !== req.params.id);
  if (db.projects.length === before) return res.status(404).json({ error: 'Projet introuvable.' });
  saveDb(db);
  res.json({ ok: true });
});

app.get('/api/users', (req, res) => {
  if (!requireAdmin(req, res)) return;
  res.json({
    users: db.users.map((u) => ({ id: u.id, username: u.username, role: u.role, createdAt: u.createdAt }))
  });
});

app.delete('/api/users/:id', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const target = db.users.find((u) => u.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'Compte introuvable.' });
  if (target.role === 'admin') {
    return res.status(400).json({ error: 'Le compte administrateur ne peut pas être supprimé.' });
  }
  db.users = db.users.filter((u) => u.id !== req.params.id);
  db.messages = db.messages.filter((m) => m.userId !== req.params.id);
  for (const f of db.files.filter((f) => f.userId === req.params.id)) {
    try { fs.unlinkSync(path.join(UPLOADS_DIR, f.id)); } catch (e) { /* déjà absent */ }
  }
  db.files = db.files.filter((f) => f.userId !== req.params.id);
  for (const [t, s] of Object.entries(db.sessions)) {
    if (s.userId === req.params.id) delete db.sessions[t];
  }
  saveDb(db);
  res.json({ ok: true });
});

app.get('/api/messages', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  if (user.role === 'admin') {
    const threads = {};
    for (const m of db.messages) {
      if (!threads[m.userId]) threads[m.userId] = { userId: m.userId, username: m.username, messages: [] };
      threads[m.userId].messages.push(m);
    }
    return res.json({ threads: Object.values(threads) });
  }
  res.json({ thread: db.messages.filter((m) => m.userId === user.userId) });
});

app.post('/api/messages', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const text = String((req.body && req.body.text) || '').trim();
  if (!text) return res.status(400).json({ error: 'Le message est vide.' });
  if (text.length > 2000) return res.status(400).json({ error: 'Le message est trop long (2000 caractères maximum).' });
  const message = {
    id: crypto.randomUUID(),
    userId: user.userId,
    username: user.username,
    from: user.role === 'admin' ? 'admin' : 'user',
    text,
    at: new Date().toISOString()
  };
  db.messages.push(message);
  saveDb(db);
  res.status(201).json({ message });
});

app.post('/api/messages/reply', (req, res) => {
  const user = requireAdmin(req, res);
  if (!user) return;
  const text = String((req.body && req.body.text) || '').trim();
  const userId = String((req.body && req.body.userId) || '');
  if (!text) return res.status(400).json({ error: 'Le message est vide.' });
  if (text.length > 2000) return res.status(400).json({ error: 'Le message est trop long (2000 caractères maximum).' });
  const thread = db.messages.find((m) => m.userId === userId);
  if (!thread) return res.status(404).json({ error: 'Conversation introuvable.' });
  const message = {
    id: crypto.randomUUID(),
    userId,
    username: thread.username,
    from: 'admin',
    text,
    at: new Date().toISOString()
  };
  db.messages.push(message);
  saveDb(db);
  res.status(201).json({ message });
});

app.post('/api/files', (req, res) => {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: 'Non autorisé.' });
  const webRequest = new Request('http://local' + req.originalUrl, {
    method: 'POST',
    headers: {
      cookie: req.headers.cookie || '',
      'content-type': req.headers['content-type'] || ''
    },
    body: req,
    duplex: 'half'
  });
  handleUpload(webRequest, user).then(
    (result) => {
      if (result.error) return res.status(result.status).json({ error: result.error });
      res.status(201).json({ file: result.file });
    },
    (err) => {
      console.error('Upload error:', err.message);
      res.status(500).json({ error: "Erreur pendant l'envoi du fichier." });
    }
  );
});

async function handleUpload(webRequest, user) {
  let form;
  try {
    form = await webRequest.formData();
  } catch (e) {
    return { error: 'Envoi invalide.', status: 400 };
  }
  const file = form.get('file');
  if (!file || typeof file === 'string') return { error: 'Aucun fichier reçu.', status: 400 };
  if (file.size > MAX_FILE_SIZE) return { error: 'Fichier trop lourd (15 Mo maximum).', status: 413 };
  const buffer = Buffer.from(await file.arrayBuffer());
  const id = crypto.randomUUID();
  const meta = {
    id,
    userId: user.userId,
    username: user.username,
    name: String(file.name || 'fichier').slice(0, 120),
    size: buffer.byteLength,
    type: String(file.type || 'application/octet-stream').slice(0, 100),
    note: String(form.get('note') || '').trim().slice(0, 300),
    at: new Date().toISOString()
  };
  fs.writeFileSync(path.join(UPLOADS_DIR, id), buffer);
  db.files.push(meta);
  saveDb(db);
  return { file: meta };
}

app.get('/api/files', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const list = (user.role === 'admin' ? db.files : db.files.filter((f) => f.userId === user.userId)).sort(
    (a, b) => (b.at || '').localeCompare(a.at || '')
  );
  res.json({ files: list });
});

app.get('/api/files/:id', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const meta = db.files.find((f) => f.id === req.params.id);
  if (!meta) return res.status(404).json({ error: 'Fichier introuvable.' });
  if (user.role !== 'admin' && meta.userId !== user.userId) {
    return res.status(403).json({ error: 'Non autorisé.' });
  }
  const file = path.join(UPLOADS_DIR, meta.id);
  if (!fs.existsSync(file)) return res.status(404).json({ error: 'Fichier introuvable.' });
  res.setHeader('Content-Type', meta.type || 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="${meta.name.replace(/"/g, '')}"`);
  fs.createReadStream(file).pipe(res);
});

app.delete('/api/files/:id', (req, res) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const meta = db.files.find((f) => f.id === req.params.id);
  if (!meta) return res.status(404).json({ error: 'Fichier introuvable.' });
  if (user.role !== 'admin' && meta.userId !== user.userId) {
    return res.status(403).json({ error: 'Non autorisé.' });
  }
  try { fs.unlinkSync(path.join(UPLOADS_DIR, meta.id)); } catch (e) { /* déjà absent */ }
  db.files = db.files.filter((f) => f.id !== req.params.id);
  saveDb(db);
  res.json({ ok: true });
});

app.post('/api/settings', (req, res) => {
  const user = requireAdmin(req, res);
  if (!user) return;
  const target = db.users.find((u) => u.id === user.userId);
  const newPassword = req.body && req.body.newPassword;
  if (newPassword) {
    if (String(newPassword).length < 8) {
      return res.status(400).json({ error: 'Le nouveau mot de passe doit faire au moins 8 caractères.' });
    }
    target.salt = crypto.randomBytes(16).toString('hex');
    target.hash = hashPassword(String(newPassword), target.salt);
    saveDb(db);
  }
  res.json({ ok: true });
});

app.get('/api/content', (req, res) => {
  res.json({ content: db.content || {} });
});

app.put('/api/content', (req, res) => {
  const user = requireAdmin(req, res);
  if (!user) return;
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Contenu invalide.' });
  }
  const content = typeof db.content === 'object' && db.content && !Array.isArray(db.content) ? db.content : {};
  for (const section of Object.keys(body)) {
    if (body[section] && typeof body[section] === 'object' && !Array.isArray(body[section])) {
      content[section] = body[section];
    }
  }
  db.content = content;
  saveDb(db);
  res.json({ content });
});

app.listen(PORT, () => {
  console.log(`Portfolio en ligne sur http://localhost:${PORT}`);
});
