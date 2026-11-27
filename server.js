const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const SESSION_TTL = 1000 * 60 * 60 * 12;

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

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
    const db = { projects: DEFAULT_PROJECTS, settings: {}, sessions: {} };
    saveDb(db);
    return db;
  }
}

function saveDb(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

let db = loadDb();

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function setPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  db.settings = Object.assign({}, db.settings, {
    salt,
    passwordHash: hashPassword(password, salt)
  });
  saveDb(db);
}

if (!db.settings || !db.settings.passwordHash) {
  setPassword(process.env.ADMIN_PASSWORD || 'bourdon-2026');
}

function verifyPassword(password) {
  if (!db.settings.passwordHash || !db.settings.salt) return false;
  const hash = hashPassword(password, db.settings.salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(db.settings.passwordHash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function createSession() {
  const token = crypto.randomBytes(32).toString('hex');
  db.sessions[token] = { created: Date.now() };
  for (const [t, s] of Object.entries(db.sessions)) {
    if (Date.now() - s.created > SESSION_TTL) delete db.sessions[t];
  }
  saveDb(db);
  return token;
}

function isValidSession(token) {
  const s = db.sessions[token];
  return !!s && Date.now() - s.created < SESSION_TTL;
}

function destroySession(token) {
  delete db.sessions[token];
  saveDb(db);
}

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

const loginAttempts = {};

app.post('/api/login', (req, res) => {
  const ip = req.ip;
  const now = Date.now();
  const rec = loginAttempts[ip] || { count: 0, until: 0 };
  if (rec.until > now) {
    return res.status(429).json({ error: 'Trop de tentatives. Réessayez dans quelques minutes.' });
  }
  const { password } = req.body || {};
  if (!password || !verifyPassword(password)) {
    rec.count += 1;
    if (rec.count >= 5) {
      rec.count = 0;
      rec.until = now + 1000 * 60 * 5;
    }
    loginAttempts[ip] = rec;
    return res.status(401).json({ error: 'Mot de passe incorrect.' });
  }
  delete loginAttempts[ip];
  const token = createSession();
  res.setHeader(
    'Set-Cookie',
    `session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_TTL / 1000}`
  );
  res.json({ ok: true });
});

app.post('/api/logout', (req, res) => {
  const token = (req.headers.cookie || '').match(/session=([a-f0-9]+)/);
  if (token) destroySession(token[1]);
  res.json({ ok: true });
});

function requireAdmin(req, res, next) {
  const token = (req.headers.cookie || '').match(/session=([a-f0-9]+)/);
  if (!token || !isValidSession(token[1])) {
    return res.status(401).json({ error: 'Non autorisé.' });
  }
  next();
}

app.get('/api/session', (req, res) => {
  const token = (req.headers.cookie || '').match(/session=([a-f0-9]+)/);
  res.json({ admin: !!(token && isValidSession(token[1])) });
});

app.get('/api/projects', (req, res) => {
  const projects = [...db.projects].sort((a, b) => (a.order || 0) - (b.order || 0));
  res.json({ projects });
});

app.post('/api/projects', requireAdmin, (req, res) => {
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
    tags: Array.isArray(tags)
      ? tags.map((t) => String(t).trim()).filter(Boolean)
      : String(tags || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
    order: Number.isFinite(+order) && order !== '' ? +order : maxOrder + 1
  };
  db.projects.push(project);
  saveDb(db);
  res.status(201).json({ project });
});

app.put('/api/projects/:id', requireAdmin, (req, res) => {
  const project = db.projects.find((p) => p.id === req.params.id);
  if (!project) return res.status(404).json({ error: 'Projet introuvable.' });
  const { name, status, summary, description, tags, order } = req.body || {};
  if (name !== undefined) project.name = String(name).trim() || project.name;
  if (status !== undefined) project.status = String(status).trim();
  if (summary !== undefined) project.summary = String(summary).trim();
  if (description !== undefined) project.description = String(description).trim();
  if (tags !== undefined) {
    project.tags = Array.isArray(tags)
      ? tags.map((t) => String(t).trim()).filter(Boolean)
      : String(tags)
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);
  }
  if (order !== undefined && Number.isFinite(+order)) project.order = +order;
  saveDb(db);
  res.json({ project });
});

app.delete('/api/projects/:id', requireAdmin, (req, res) => {
  const before = db.projects.length;
  db.projects = db.projects.filter((p) => p.id !== req.params.id);
  if (db.projects.length === before) return res.status(404).json({ error: 'Projet introuvable.' });
  saveDb(db);
  res.json({ ok: true });
});

app.get('/api/settings', requireAdmin, (req, res) => {
  res.json({
    hasMistralKey: !!(db.settings.mistralKey && db.settings.mistralKey.length > 0),
    hasEnvKey: !!process.env.MISTRAL_API_KEY
  });
});

app.post('/api/settings', requireAdmin, (req, res) => {
  const { mistralKey, newPassword } = req.body || {};
  if (mistralKey !== undefined) {
    db.settings.mistralKey = String(mistralKey).trim();
  }
  if (newPassword) {
    if (String(newPassword).length < 8) {
      return res.status(400).json({ error: 'Le nouveau mot de passe doit faire au moins 8 caractères.' });
    }
    setPassword(String(newPassword));
  }
  saveDb(db);
  res.json({ ok: true });
});

function getMistralKey() {
  if (process.env.MISTRAL_API_KEY) return process.env.MISTRAL_API_KEY;
  if (db.settings.mistralKey) return db.settings.mistralKey;
  return null;
}

const SYSTEM_PROMPT = `Tu es Bourdon AI, l'assistant du portfolio personnel de Paul le Bourdon, un jeune passionné de technologie vivant à Rennes, France. Tu réponds toujours en français, de façon concise, chaleureuse et honnête. Tu ne promets rien au nom de Paul et tu n'inventes pas de fonctionnalités terminées : les projets sont présentés selon leur état réel.

Voici les informations sur Paul :
- Philosophie : « Imaginer, apprendre, créer. Chaque idée peut devenir un projet. » Slogan : « Apprendre. Créer. Explorer. »
- Passions : informatique, programmation, intelligence artificielle, réseaux & cloud, jeux vidéo, cartes Pokémon, cartographie, voyages, création graphique.
- Compétences : HTML, CSS, JavaScript, Python, Visual Studio Code ; Ubuntu, Docker, Docker Compose, Nextcloud, MariaDB, Redis ; LM Studio, Mistral Studio, modèles IA locaux, agents IA ; Arduino IDE, M5StickC Plus 2 ; Canva, design d'interfaces.
- Projets : BOURDON CLOUD (en service — cloud personnel Nextcloud sur Raspberry Pi 4 avec Docker, MariaDB, Redis) ; BOURDON BOARD (en développement — tableau de bord web personnalisable avec widgets et intégrations API) ; BOURDON AI (en développement — assistant intelligent avec LM Studio et modèles locaux) ; BOURDONVOIS (concept — assistant vocal pour Windows) ; POKEVALUE (concept — organisation et estimation de collection de cartes Pokémon) ; M5STICKC PLUS 2 (en cours — mini-écran connecté : météo, heure, statut du serveur, gyroscope).
- Matériel : Dell 14 Plus 2-in-1 (Intel Core Ultra 5 226V, 16 Go de RAM) ; Raspberry Pi 4 sous Ubuntu avec Docker, Nextcloud, MariaDB, Redis (24 h/24) ; M5StickC Plus 2 ; iPhone SE 1re génération, clavier Logitech K380, souris Attack Shark X6.
- Ambitions : développer ses propres logiciels, améliorer Bourdon Cloud, construire des assistants IA, développer des applications utiles, approfondir la programmation, explorer les nouvelles technologies.

Si on te pose une question sur Paul, réponds à partir de ces informations. Si l'information n'est pas dans la liste, dis-le simplement et propose de le contacter.`;

app.post('/api/chat', async (req, res) => {
  const key = getMistralKey();
  const { messages } = req.body || {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'Message manquant.' });
  }
  if (!key) {
    return res.status(503).json({
      error:
        "L'assistant IA n'est pas encore configuré. L'administrateur du site peut ajouter une clé API Mistral dans l'espace admin.",
      notConfigured: true
    });
  }
  try {
    const response = await fetch('https://api.mistral.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`
      },
      body: JSON.stringify({
        model: 'mistral-small-latest',
        temperature: 0.6,
        max_tokens: 500,
        messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages]
      })
    });
    if (!response.ok) {
      const text = await response.text();
      console.error('Mistral API error:', response.status, text.slice(0, 300));
      return res.status(502).json({ error: "L'assistant IA est momentanément indisponible." });
    }
    const data = await response.json();
    const reply =
      data.choices && data.choices[0] && data.choices[0].message
        ? data.choices[0].message.content
        : null;
    if (!reply) return res.status(502).json({ error: "Réponse invalide de l'assistant IA." });
    res.json({ reply });
  } catch (err) {
    console.error('Mistral API exception:', err.message);
    res.status(502).json({ error: "L'assistant IA est momentanément indisponible." });
  }
});

app.listen(PORT, () => {
  console.log(`Portfolio en ligne sur http://localhost:${PORT}`);
});
