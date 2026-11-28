(function () {
  const DEFAULT_CONTENT = window.DEFAULT_CONTENT;
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function pairs(block) {
  return String(block || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const idx = line.indexOf('|');
      return idx === -1 ? [line.trim(), ''] : [line.slice(0, idx).trim(), line.slice(idx + 1).trim()];
    });
}

function lines(block) {
  return String(block || '').split('\n').map((l) => l.trim()).filter(Boolean);
}

function sectionHead(container, num, title, sub) {
  container.textContent = '';
  container.append(el('p', 'section-num', num));
  container.append(el('h2', null, title));
  if (sub) container.append(el('p', null, sub));
}

function renderHero(content) {
  const hero = content.hero;
  const box = document.getElementById('hero-text');
  box.textContent = '';
  box.append(el('span', 'hero-kicker', hero.kicker));
  const title = el('h1');
  lines(hero.title).forEach((lineText, i) => {
    if (i > 0) title.append(document.createElement('br'));
    title.append(lineText);
  });
  box.append(title);
  box.append(el('p', 'hero-sub', hero.sub));
  const actions = el('div', 'hero-actions');
  const primary = el('a', 'btn', hero.ctaPrimary);
  primary.href = '#projets';
  const secondary = el('a', 'btn-ghost', hero.ctaSecondary);
  secondary.href = '/login';
  actions.append(primary, secondary);
  box.append(actions);
  const meta = el('div', 'hero-meta');
  pairs(hero.meta).forEach(([label, value]) => {
    const item = el('div');
    item.append(el('strong', null, label));
    item.append(value);
    meta.append(item);
  });
  box.append(meta);
  const quote = document.getElementById('hero-quote');
  quote.textContent = '';
  lines(hero.quote).forEach((lineText, i) => {
    if (i > 0) quote.append(document.createElement('br'));
    if (i === 1) {
      const strong = document.createElement('strong');
      strong.textContent = lineText;
      quote.append(strong);
    } else {
      quote.append(lineText);
    }
  });
}

function renderAbout(content) {
  const about = content.about;
  const box = document.getElementById('about-text');
  box.textContent = '';
  const head = el('div', 'section-head about-head');
  head.append(el('p', 'section-num', about.num));
  head.append(el('h2', null, about.title));
  box.append(head);
  lines(about.paragraphs).forEach((paragraph) => box.append(el('p', null, paragraph)));
  box.append(el('div', 'about-quote', about.quote));
  const keywords = el('ul', 'keywords');
  String(about.keywords || '').split(',').map((k) => k.trim()).filter(Boolean).forEach((k) => keywords.append(el('li', null, k)));
  box.append(keywords);
  const profile = el('div', 'profile-line');
  const method = el('div');
  method.append('Méthode — ');
  method.append(el('strong', null, about.method));
  const status = el('div');
  status.append('Statut — ');
  status.append(el('strong', null, about.status));
  profile.append(method, status);
  box.append(profile);
}

function renderPassions(content) {
  sectionHead(document.getElementById('passions-head'), content.passions.num, content.passions.title);
  const grid = document.getElementById('passions-grid');
  grid.textContent = '';
  pairs(content.passions.items).forEach(([title, text], i) => {
    const item = el('div', 'passion');
    item.append(el('span', null, String(i + 1).padStart(2, '0')));
    const body = el('div');
    body.append(el('strong', null, title));
    body.append(el('em', null, text));
    item.append(body);
    grid.append(item);
  });
}

function renderSkills(content) {
  sectionHead(document.getElementById('skills-head'), content.skills.num, content.skills.title, content.skills.sub);
  const grid = document.getElementById('skills-grid');
  grid.textContent = '';
  pairs(content.skills.groups).forEach(([title, items]) => {
    const block = el('div', 'skill-block');
    block.append(el('h3', null, title));
    const list = el('ul', 'skill-tags');
    items.split(',').map((t) => t.trim()).filter(Boolean).forEach((t) => list.append(el('li', null, t)));
    block.append(list);
    grid.append(block);
  });
}

function renderProjectsHead(content) {
  sectionHead(document.getElementById('projects-head'), content.projects.num, content.projects.title, content.projects.sub);
}

function renderHardware(content) {
  sectionHead(document.getElementById('hardware-head'), content.hardware.num, content.hardware.title);
  const list = document.getElementById('hardware-list');
  list.textContent = '';
  pairs(content.hardware.items).forEach(([title, text]) => {
    const row = el('div', 'hardware-row');
    row.append(el('h3', null, title));
    row.append(el('p', null, text));
    list.append(row);
  });
}

function renderTools(content) {
  sectionHead(document.getElementById('tools-head'), content.tools.num, content.tools.title);
  const grid = document.getElementById('tools-grid');
  grid.textContent = '';
  pairs(content.tools.groups).forEach(([title, text]) => {
    const block = el('div', 'tool-block');
    block.append(el('h3', null, title));
    block.append(el('p', null, text));
    grid.append(block);
  });
}

function renderAmbitions(content) {
  sectionHead(document.getElementById('ambitions-head'), content.ambitions.num, content.ambitions.title);
  const grid = document.getElementById('ambitions-grid');
  grid.textContent = '';
  lines(content.ambitions.items).forEach((text, i) => {
    const item = el('div', 'ambition');
    item.append(el('span', null, String(i + 1).padStart(2, '0')));
    item.append(el('strong', null, text));
    grid.append(item);
  });
}

function renderConclusion(content) {
  const c = content.conclusion;
  const box = document.getElementById('conclusion-content');
  box.textContent = '';
  box.append(el('p', 'section-num', c.num));
  const title = el('h2');
  title.style.marginBottom = '28px';
  title.textContent = c.title;
  box.append(title);
  const quote = el('p', 'conclusion-quote');
  lines(c.quote).forEach((lineText, i) => {
    if (i > 0) quote.append(document.createElement('br'));
    quote.append(lineText);
  });
  box.append(quote);
  box.append(el('p', null, c.text));
  const mini = el('div', 'portrait-mini');
  const img = document.createElement('img');
  img.src = 'assets/paul-portrait.png';
  img.alt = 'Portrait de Paul le Bourdon';
  mini.append(img);
  box.append(mini);
  box.append(el('p', 'final-line', c.finalLine));
}

function renderFooter(content) {
  const box = document.getElementById('footer-inner');
  box.textContent = '';
  box.append(el('p', null, content.footer.line1));
  box.append(el('p', null, content.footer.line2));
  const link = el('a', null, 'Connexion');
  link.href = '/login';
  box.append(link);
}

function statusClass(status) {
  return 'status status-' + String(status || 'CONCEPT').trim().toUpperCase().replace(/\s+/g, '-');
}

async function loadProjects() {
  const list = document.getElementById('projects-list');
  list.textContent = '';
  const res = await fetch('/api/projects');
  const data = await res.json().catch(() => ({ projects: [] }));
  const projects = data.projects || [];
  if (!projects.length) {
    list.append(el('p', 'list-empty', 'Aucun projet pour le moment.'));
    return;
  }
  projects.forEach((project, index) => {
    const row = el('article', 'project-row');
    row.append(el('p', 'project-index', String(index + 1).padStart(2, '0')));
    const body = el('div', 'project-body');
    body.append(el('h3', null, project.name));
    if (project.image) {
      const media = el('div', 'project-media');
      const img = document.createElement('img');
      img.src = '/api/projects/' + encodeURIComponent(project.id) + '/image';
      img.alt = project.name;
      img.loading = 'lazy';
      media.append(img);
      body.append(media);
    }
    if (project.summary) body.append(el('p', 'project-summary', project.summary));
    if (project.description) body.append(el('p', 'project-desc', project.description));
    if (project.tags && project.tags.length) {
      const tags = el('div', 'project-tags');
      project.tags.forEach((tag) => tags.append(el('span', 'tag', tag)));
      body.append(tags);
    }
    const fileCount = project.fileCount !== undefined ? project.fileCount : (project.files || []).length;
    if (fileCount) {
      body.append(el('p', 'project-files-note', 'Dossier : ' + fileCount + ' fichier' + (fileCount > 1 ? 's' : '')));
    }
    row.append(body);
    const side = el('div', 'project-side');
    side.append(el('span', statusClass(project.status), project.status));
    row.append(side);
    list.append(row);
  });
}

async function init() {
  let content = DEFAULT_CONTENT;
  try {
    const res = await fetch('/api/content');
    const data = await res.json().catch(() => ({}));
    if (data.content) content = { ...DEFAULT_CONTENT, ...data.content };
  } catch (e) { /* fallback : contenu par defaut */ }
  renderHero(content);
  renderAbout(content);
  renderPassions(content);
  renderSkills(content);
  renderProjectsHead(content);
  renderHardware(content);
  renderTools(content);
  renderAmbitions(content);
  renderConclusion(content);
  renderFooter(content);
  loadProjects().catch(() => {});
}

init();

})();
