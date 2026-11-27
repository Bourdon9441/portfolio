async function api(path, options = {}) {
  const res = await fetch(path, { credentials: 'same-origin', ...options });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Une erreur est survenue.');
  return data;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function statusClass(status) {
  return 'status status-' + String(status || 'CONCEPT').trim().toUpperCase().replace(/\s+/g, '-');
}

function escapeless(value) {
  return String(value ?? '');
}

async function loadProjects() {
  const list = document.getElementById('projects-list');
  list.textContent = '';
  const { projects } = await api('/api/projects');
  if (!projects.length) {
    list.append(el('p', 'list-empty', 'Aucun projet pour le moment. Ajoutez-en un avec le formulaire ci-dessus.'));
    return;
  }
  projects.forEach((project, index) => {
    const row = el('article', 'project-row');
    row.append(el('p', 'project-index', String(index + 1).padStart(2, '0')));
    const body = el('div', 'project-body');
    body.append(el('h3', null, project.name));
    if (project.summary) body.append(el('p', 'project-summary', project.summary));
    if (project.description) body.append(el('p', 'project-desc', project.description));
    if (project.tags && project.tags.length) {
      const tags = el('div', 'project-tags');
      project.tags.forEach((tag) => tags.append(el('span', 'tag', tag)));
      body.append(tags);
    }
    row.append(body);
    const side = el('div', 'project-side');
    side.append(el('span', statusClass(project.status), project.status));
    row.append(side);
    list.append(row);
  });
}

loadProjects().catch(() => {});
