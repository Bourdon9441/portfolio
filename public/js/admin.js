(function () {
  async function api(url, options = {}) {
    const res = await fetch(url, { credentials: 'same-origin', ...options });
    let data = {};
    try { data = await res.json(); } catch (e) { /* pas de corps */ }
    if (!res.ok) {
      const err = new Error(data.error || 'Erreur ' + res.status);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function showError(id, message) {
    const node = document.getElementById(id);
    node.textContent = message;
    node.hidden = false;
  }

  function fmt(date) {
    try {
      return new Date(date).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
    } catch (e) {
      return '';
    }
  }

  function fmtSize(bytes) {
    if (bytes > 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' Mo';
    if (bytes > 1024) return Math.round(bytes / 1024) + ' Ko';
    return bytes + ' o';
  }

  function statusClass(status) {
    return 'status status-' + String(status || 'CONCEPT').trim().toUpperCase().replace(/\s+/g, '-');
  }

  document.getElementById('logout-btn').addEventListener('click', async () => {
    await api('/api/logout', { method: 'POST' });
    window.location.href = '/';
  });

  const tabButtons = Array.from(document.querySelectorAll('.tabs-light button[data-tab]'));
  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      tabButtons.forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab-panel').forEach((panel) => {
        panel.classList.toggle('active', panel.id === 'tab-' + btn.dataset.tab);
      });
      if (btn.dataset.tab === 'messages') loadThreads();
      if (btn.dataset.tab === 'fichiers') loadFiles();
      if (btn.dataset.tab === 'comptes') loadUsers();
    });
  });

  const projectId = document.getElementById('project-id');
  const projectName = document.getElementById('project-name');
  const projectStatus = document.getElementById('project-status');
  const projectOrder = document.getElementById('project-order');
  const projectTags = document.getElementById('project-tags');
  const projectSummary = document.getElementById('project-summary');
  const projectDescription = document.getElementById('project-description');
  const projectSubmit = document.getElementById('project-submit');
  const projectCancel = document.getElementById('project-cancel');
  const projectFormTitle = document.getElementById('project-form-title');
  const projectsList = document.getElementById('projects-list');
  const threadsList = document.getElementById('threads-list');

  function startEdit(project) {
    projectId.value = project.id;
    projectName.value = project.name;
    projectStatus.value = project.status || 'CONCEPT';
    projectOrder.value = project.order || '';
    projectTags.value = (project.tags || []).join(', ');
    projectSummary.value = project.summary || '';
    projectDescription.value = project.description || '';
    projectSubmit.textContent = 'Enregistrer les modifications';
    projectFormTitle.textContent = 'Modifier le projet';
    projectCancel.hidden = false;
    projectFormTitle.scrollIntoView({ behavior: 'smooth', block: 'start' });
    projectName.focus();
  }

  function resetForm() {
    projectId.value = '';
    document.getElementById('project-form').reset();
    projectSubmit.textContent = 'Ajouter le projet';
    projectFormTitle.textContent = 'Ajouter un projet';
    projectCancel.hidden = true;
    document.getElementById('project-info').hidden = true;
  }

  projectCancel.addEventListener('click', resetForm);

  document.getElementById('project-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    document.getElementById('project-info').hidden = true;
    const payload = {
      name: projectName.value,
      status: projectStatus.value,
      order: projectOrder.value,
      tags: projectTags.value,
      summary: projectSummary.value,
      description: projectDescription.value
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
      await loadProjects();
    } catch (err) {
      showError('project-info', err.message);
    }
  });

  async function loadProjects() {
    const data = await api('/api/projects');
    projectsList.textContent = '';
    const projects = data.projects || [];
    if (!projects.length) {
      projectsList.append(el('p', 'list-empty', 'Aucun projet pour le moment.'));
      return;
    }
    projects.forEach((project, index) => {
      const row = el('div', 'list-row');
      const info = el('div', 'info');
      const head = el('h3', null, String(index + 1).padStart(2, '0') + ' \u00b7 ' + project.name);
      head.append(' ');
      head.append(el('span', statusClass(project.status), project.status));
      info.append(head);
      info.append(el('p', null, [project.summary, (project.tags || []).join(' \u00b7 ')].filter(Boolean).join(' \u2014 ')));
      row.append(info);
      const actions = el('div', 'actions');
      const editBtn = el('button', null, 'Modifier');
      editBtn.type = 'button';
      editBtn.addEventListener('click', () => startEdit(project));
      actions.append(editBtn);
      const upBtn = el('button', null, '\u2191');
      upBtn.type = 'button';
      upBtn.title = 'Monter';
      upBtn.addEventListener('click', () => move(project, -1));
      actions.append(upBtn);
      const downBtn = el('button', null, '\u2193');
      downBtn.type = 'button';
      downBtn.title = 'Descendre';
      downBtn.addEventListener('click', () => move(project, 1));
      actions.append(downBtn);
      const delBtn = el('button', 'btn-delete', 'Supprimer');
      delBtn.type = 'button';
      delBtn.addEventListener('click', async () => {
        if (!window.confirm('Supprimer d\u00e9finitivement \u00ab ' + project.name + ' \u00bb ?')) return;
        try {
          await api('/api/projects/' + project.id, { method: 'DELETE' });
          await loadProjects();
        } catch (err) {
          window.alert(err.message);
        }
      });
      actions.append(delBtn);
      row.append(actions);
      projectsList.append(row);
    });
  }

  async function move(project, direction) {
    try {
      const data = await api('/api/projects');
      const sorted = data.projects || [];
      const index = sorted.findIndex((x) => x.id === project.id);
      const target = index + direction;
      if (target < 0 || target >= sorted.length) return;
      const other = sorted[target];
      await Promise.all([
        api('/api/projects/' + project.id, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order: other.order || target + 1 })
        }),
        api('/api/projects/' + other.id, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order: project.order || index + 1 })
        })
      ]);
      await loadProjects();
    } catch (err) {
      window.alert(err.message);
    }
  }

  async function loadUsers() {
    const container = document.getElementById('users-list');
    container.textContent = '';
    const data = await api('/api/users');
    const users = (data.users || []).filter((u) => u.role !== 'admin');
    if (!users.length) {
      container.append(el('p', 'list-empty', 'Aucun compte visiteur pour le moment.'));
      return;
    }
    users.forEach((user) => {
      const row = el('div', 'list-row');
      const info = el('div', 'info');
      info.append(el('h3', null, user.username));
      info.append(el('p', null, 'Cr\u00e9\u00e9 le ' + fmt(user.createdAt)));
      row.append(info);
      const actions = el('div', 'actions');
      const delBtn = el('button', 'btn-delete', 'Supprimer');
      delBtn.type = 'button';
      delBtn.addEventListener('click', async () => {
        if (!window.confirm('Supprimer le compte \u00ab ' + user.username + ' \u00bb ? Ses messages et fichiers seront aussi supprim\u00e9s.')) return;
        try {
          await api('/api/users/' + user.id, { method: 'DELETE' });
          await loadUsers();
        } catch (err) {
          window.alert(err.message);
        }
      });
      actions.append(delBtn);
      row.append(actions);
      container.append(row);
    });
  }

  async function loadThreads() {
    threadsList.textContent = '';
    const data = await api('/api/messages');
    const threads = data.threads || [];
    if (!threads.length) {
      threadsList.append(el('p', 'list-empty', 'Aucune discussion pour le moment.'));
      return;
    }
    threads.forEach((threadData) => {
      const block = el('div', 'thread-block');
      block.append(el('h3', null, threadData.username));
      block.append(el('p', 'thread-sub', threadData.messages.length + ' message(s)'));
      const thread = el('div', 'thread');
      threadData.messages.forEach((msg) => {
        const bubble = el('div', 'msg ' + (msg.from === 'admin' ? 'me' : 'them'));
        bubble.append(el('p', null, msg.text));
        bubble.append(el('p', 'msg-meta', (msg.from === 'admin' ? 'Vous \u2014 ' : '') + fmt(msg.at)));
        thread.append(bubble);
      });
      block.append(thread);
      const form = el('form', 'msg-form');
      const input = document.createElement('textarea');
      input.rows = 2;
      input.maxLength = 2000;
      input.placeholder = 'R\u00e9pondre \u00e0 ' + threadData.username + '\u2026';
      input.required = true;
      form.append(input);
      const send = el('button', 'btn', 'Envoyer');
      send.type = 'submit';
      form.append(send);
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const text = input.value.trim();
        if (!text) return;
        try {
          await api('/api/messages/reply', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: threadData.userId, text })
          });
          await loadThreads();
        } catch (err) {
          window.alert(err.message);
        }
      });
      block.append(form);
      threadsList.append(block);
    });
  }

  async function loadFiles() {
    const container = document.getElementById('files-list');
    container.textContent = '';
    const data = await api('/api/files');
    const files = data.files || [];
    if (!files.length) {
      container.append(el('p', 'list-empty', 'Aucun fichier partag\u00e9 pour le moment.'));
      return;
    }
    files.forEach((file) => {
      const row = el('div', 'list-row');
      const info = el('div', 'info');
      info.append(el('h3', null, file.name));
      info.append(el('p', null, 'Par ' + file.username + ' \u2014 ' + fmtSize(file.size) + ' \u2014 ' + fmt(file.at) + (file.note ? ' \u2014 \u00ab ' + file.note + ' \u00bb' : '')));
      row.append(info);
      const actions = el('div', 'actions');
      const link = el('a', null, 'T\u00e9l\u00e9charger');
      link.href = '/api/files/' + encodeURIComponent(file.id);
      link.setAttribute('download', file.name);
      actions.append(link);
      const delBtn = el('button', 'btn-delete', 'Supprimer');
      delBtn.type = 'button';
      delBtn.addEventListener('click', async () => {
        if (!window.confirm('Supprimer ce fichier ?')) return;
        try {
          await api('/api/files/' + file.id, { method: 'DELETE' });
          await loadFiles();
        } catch (err) {
          window.alert(err.message);
        }
      });
      actions.append(delBtn);
      row.append(actions);
      container.append(row);
    });
  }

  document.getElementById('settings-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    document.getElementById('settings-info').hidden = true;
    document.getElementById('settings-success').hidden = true;
    const password = document.getElementById('new-password').value;
    try {
      await api('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPassword: password })
      });
      document.getElementById('new-password').value = '';
      document.getElementById('settings-success').textContent = 'Mot de passe mis \u00e0 jour.';
      document.getElementById('settings-success').hidden = false;
    } catch (err) {
      showError('settings-info', err.message);
    }
  });

  (async function init() {
    try {
      const data = await api('/api/session');
      if (!data.loggedIn || data.role !== 'admin') {
        window.location.href = '/login';
        return;
      }
      document.getElementById('whoami').textContent = data.username;
      await loadProjects();
    } catch (err) {
      window.location.href = '/login';
    }
  })();
})();
