async function loadProjects() {
  const grid = document.getElementById('projects-grid');
  try {
    const res = await fetch('/api/projects');
    const data = await res.json();
    grid.innerHTML = '';
    if (!data.projects || data.projects.length === 0) {
      grid.innerHTML = '<p class="projects-empty">Les projets arrivent bientôt.</p>';
      return;
    }
    for (const p of data.projects) {
      const card = document.createElement('article');
      card.className = 'project-card';

      const statusKey = String(p.status || 'CONCEPT').toUpperCase().replace(/\s+/g, '-');
      const status = document.createElement('span');
      status.className = 'status status-' + statusKey;
      status.textContent = p.status || 'CONCEPT';
      card.appendChild(status);

      const title = document.createElement('h3');
      title.textContent = p.name;
      card.appendChild(title);

      const summary = document.createElement('p');
      summary.textContent = p.summary || '';
      card.appendChild(summary);

      if (p.description) {
        const desc = document.createElement('p');
        desc.textContent = p.description;
        card.appendChild(desc);
      }

      if (Array.isArray(p.tags) && p.tags.length > 0) {
        const tags = document.createElement('div');
        tags.className = 'project-tags';
        for (const t of p.tags) {
          const tag = document.createElement('span');
          tag.textContent = t;
          tags.appendChild(tag);
        }
        card.appendChild(tags);
      }

      grid.appendChild(card);
    }
  } catch (err) {
    grid.innerHTML = '<p class="projects-empty">Impossible de charger les projets pour le moment.</p>';
  }
}

loadProjects();
