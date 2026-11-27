(function () {
  const loginView = document.getElementById('login-view');
  const adminView = document.getElementById('admin-view');
  const loginForm = document.getElementById('login-form');
  const loginError = document.getElementById('login-error');
  const logoutBtn = document.getElementById('logout-btn');

  const projectForm = document.getElementById('project-form');
  const projectId = document.getElementById('project-id');
  const projectName = document.getElementById('project-name');
  const projectStatus = document.getElementById('project-status');
  const projectOrder = document.getElementById('project-order');
  const projectSummary = document.getElementById('project-summary');
  const projectDescription = document.getElementById('project-description');
  const projectTags = document.getElementById('project-tags');
  const projectSubmit = document.getElementById('project-submit');
  const projectCancel = document.getElementById('project-cancel');
  const projectError = document.getElementById('project-error');
  const projectsList = document.getElementById('projects-list');

  const settingsForm = document.getElementById('settings-form');
  const settingKey = document.getElementById('setting-key');
  const keyStatus = document.getElementById('key-status');
  const settingPassword = document.getElementById('setting-password');
  const settingsMsg = document.getElementById('settings-msg');

  async function api(url, options) {
    const res = await fetch(url, options);
    let data = {};
    try { data = await res.json(); } catch (e) { /* no body */ }
    if (!res.ok) {
      const err = new Error(data.error || 'Erreur ' + res.status);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  function showLogin() {
    loginView.hidden = false;
    adminView.hidden = true;
  }

  function showAdmin() {
    loginView.hidden = true;
    adminView.hidden = false;
    loadProjects();
    loadSettings();
  }

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.hidden = true;
    try {
      await api('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: document.getElementById('password').value })
      });
      showAdmin();
    } catch (err) {
      loginError.textContent = err.message;
      loginError.hidden = false;
    }
  });

  logoutBtn.addEventListener('click', async () => {
    await api('/api/logout', { method: 'POST' });
    showLogin();
  });

  async function loadProjects() {
    try {
      const data = await api('/api/projects');
      renderProjects(data.projects);
    } catch (err) {
      if (err.status === 401) showLogin();
    }
  }

  function renderProjects(projects) {
    projectsList.innerHTML = '';
    if (projects.length === 0) {
      projectsList.innerHTML = '<p class="admin-hint">Aucun projet pour le moment.</p>';
      return;
    }
    for (const p of projects) {
      const row = document.createElement('div');
      row.className = 'project-row';

      const info = document.createElement('div');
      info.className = 'project-row-info';

      const status = document.createElement('span');
      status.className = 'status status-' + String(p.status || 'CONCEPT').toUpperCase().replace(/\s+/g, '-');
      status.textContent = p.status || 'CONCEPT';
      info.appendChild(status);

      const title = document.createElement('h3');
      title.textContent = p.name;
      info.appendChild(title);

      const sub = document.createElement('p');
      sub.textContent = [p.summary, (p.tags || []).join(' · ')].filter(Boolean).join(' — ');
      info.appendChild(sub);

      const actions = document.createElement('div');
      actions.className = 'project-row-actions';

      const editBtn = document.createElement('button');
      editBtn.textContent = 'Modifier';
      editBtn.addEventListener('click', () => startEdit(p));

      const upBtn = document.createElement('button');
      upBtn.textContent = '↑';
      upBtn.title = 'Monter';
      upBtn.addEventListener('click', () => move(p, -1));

      const downBtn = document.createElement('button');
      downBtn.textContent = '↓';
      downBtn.title = 'Descendre';
      downBtn.addEventListener('click', () => move(p, 1));

      const delBtn = document.createElement('button');
      delBtn.className = 'btn-delete';
      delBtn.textContent = 'Supprimer';
      delBtn.addEventListener('click', async () => {
        if (!confirm('Supprimer définitivement « ' + p.name + ' » ?')) return;
        try {
          await api('/api/projects/' + p.id, { method: 'DELETE' });
          loadProjects();
        } catch (err) {
          alert(err.message);
        }
      });

      actions.appendChild(editBtn);
      actions.appendChild(upBtn);
      actions.appendChild(downBtn);
      actions.appendChild(delBtn);

      row.appendChild(info);
      row.appendChild(actions);
      projectsList.appendChild(row);
    }
  }

  function startEdit(p) {
    projectId.value = p.id;
    projectName.value = p.name;
    projectStatus.value = p.status || 'CONCEPT';
    projectOrder.value = p.order || '';
    projectSummary.value = p.summary || '';
    projectDescription.value = p.description || '';
    projectTags.value = (p.tags || []).join(', ');
    projectSubmit.textContent = 'Enregistrer les modifications';
    projectCancel.hidden = false;
    projectForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
    projectName.focus();
  }

  function resetForm() {
    projectForm.reset();
    projectId.value = '';
    projectSubmit.textContent = 'Ajouter le projet';
    projectCancel.hidden = true;
    projectError.hidden = true;
  }

  projectCancel.addEventListener('click', resetForm);

  projectForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    projectError.hidden = true;
    const payload = {
      name: projectName.value,
      status: projectStatus.value,
      summary: projectSummary.value,
      description: projectDescription.value,
      tags: projectTags.value,
      order: projectOrder.value
    };
    try {
      if (projectId.value) {
        await api('/api/projects/' + projectId.value, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      } else {
        await api('/api/projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      }
      resetForm();
      loadProjects();
    } catch (err) {
      projectError.textContent = err.message;
      projectError.hidden = false;
    }
  });

  async function move(p, direction) {
    try {
      const data = await api('/api/projects');
      const sorted = data.projects;
      const index = sorted.findIndex((x) => x.id === p.id);
      const target = index + direction;
      if (target < 0 || target >= sorted.length) return;
      const other = sorted[target];
      await Promise.all([
        api('/api/projects/' + p.id, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order: other.order || target + 1 })
        }),
        api('/api/projects/' + other.id, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order: p.order || index + 1 })
        })
      ]);
      loadProjects();
    } catch (err) {
      alert(err.message);
    }
  }

  async function loadSettings() {
    try {
      const data = await api('/api/settings');
      if (data.hasWorkersAi) {
        keyStatus.textContent = "L'assistant fonctionne avec Workers AI de Cloudflare (inclus, sans clé à payer).";
      } else if (data.hasMistralKey || data.hasEnvKey) {
        keyStatus.textContent = 'Une clé API Mistral est actuellement configurée.';
      } else {
        keyStatus.textContent = "Aucune IA configurée : l'assistant est désactivé pour les visiteurs.";
      }
    } catch (err) {
      if (err.status === 401) showLogin();
    }
  }

  settingsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    settingsMsg.textContent = '';
    settingsMsg.classList.remove('error');
    const payload = {};
    if (settingKey.value.trim()) payload.mistralKey = settingKey.value.trim();
    if (settingPassword.value) payload.newPassword = settingPassword.value;
    if (Object.keys(payload).length === 0) {
      settingsMsg.textContent = "Rien à enregistrer.";
      return;
    }
    try {
      await api('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      settingKey.value = '';
      settingPassword.value = '';
      settingsMsg.textContent = 'Enregistré. Les modifications sont actives immédiatement.';
      loadSettings();
    } catch (err) {
      settingsMsg.textContent = err.message;
      settingsMsg.classList.add('error');
    }
  });

  (async function init() {
    try {
      const data = await api('/api/session');
      if (data.admin) showAdmin();
      else showLogin();
    } catch (err) {
      showLogin();
    }
  })();
})();
