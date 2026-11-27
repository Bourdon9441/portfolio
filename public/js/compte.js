const thread = document.getElementById('thread');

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

async function checkSession() {
  const res = await fetch('/api/session', { credentials: 'same-origin' });
  const data = await res.json().catch(() => ({ loggedIn: false }));
  if (!data.loggedIn) {
    window.location.href = '/login';
    return null;
  }
  if (data.role === 'admin') {
    window.location.href = '/admin';
    return null;
  }
  const whoami = document.getElementById('whoami');
  whoami.textContent = data.username;
  return data;
}

async function loadThread() {
  const res = await fetch('/api/messages', { credentials: 'same-origin' });
  if (res.status === 401) {
    window.location.href = '/login';
    return;
  }
  const data = await res.json().catch(() => ({ thread: [] }));
  thread.textContent = '';
  const items = data.thread || [];
  if (!items.length) {
    thread.append(el('p', 'list-empty', 'Aucun message pour l\u2019instant. \u00c9crivez le premier ci-dessous.'));
    return;
  }
  items.forEach((msg) => {
    const bubble = el('div', 'msg ' + (msg.from === 'admin' ? 'them' : 'me'));
    bubble.append(el('p', 'msg-text', msg.text));
    bubble.append(el('p', 'msg-meta', (msg.from === 'admin' ? 'Paul \u2014 ' : '') + fmt(msg.at)));
    thread.append(bubble);
  });
  thread.scrollTop = thread.scrollHeight;
}

document.getElementById('msg-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const input = document.getElementById('msg-text');
  const text = input.value.trim();
  if (!text) return;
  try {
    const res = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ text })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Envoi impossible.');
    input.value = '';
    await loadThread();
  } catch (err) {
    showError('msg-info', err.message);
  }
});

function fmtSize(bytes) {
  if (bytes > 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' Mo';
  if (bytes > 1024) return Math.round(bytes / 1024) + ' Ko';
  return bytes + ' o';
}

async function loadFiles() {
  const container = document.getElementById('my-files');
  const res = await fetch('/api/files', { credentials: 'same-origin' });
  if (res.status === 401) {
    window.location.href = '/login';
    return;
  }
  const data = await res.json().catch(() => ({ files: [] }));
  container.textContent = '';
  const files = data.files || [];
  if (!files.length) {
    container.append(el('p', 'list-empty', 'Aucun fichier partag\u00e9 pour le moment.'));
    return;
  }
  files.forEach((file) => {
    const row = el('div', 'list-row');
    const info = el('div', 'info');
    info.append(el('h3', null, file.name));
    info.append(el('p', null, fmtSize(file.size) + ' \u2014 ' + fmt(file.at) + (file.note ? ' \u2014 \u00ab ' + file.note + ' \u00bb' : '')));
    row.append(info);
    const actions = el('div', 'actions');
    const link = el('a', 'btn-ghost', 'T\u00e9l\u00e9charger');
    link.href = '/api/files/' + encodeURIComponent(file.id);
    link.setAttribute('download', file.name);
    actions.append(link);
    const del = el('button', 'btn-delete', 'Supprimer');
    del.type = 'button';
    del.addEventListener('click', async () => {
      if (!window.confirm('Supprimer ce fichier ?')) return;
      await fetch('/api/files/' + encodeURIComponent(file.id), { method: 'DELETE', credentials: 'same-origin' });
      await loadFiles();
    });
    actions.append(del);
    row.append(actions);
    container.append(row);
  });
}

document.getElementById('file-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const input = document.getElementById('file-input');
  const note = document.getElementById('file-note').value.trim();
  if (!input.files || !input.files[0]) {
    showError('file-info', 'Choisissez un fichier d\u2019abord.');
    return;
  }
  const form = new FormData();
  form.append('file', input.files[0]);
  if (note) form.append('note', note);
  try {
    const res = await fetch('/api/files', { method: 'POST', credentials: 'same-origin', body: form });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Envoi impossible.');
    input.value = '';
    document.getElementById('file-note').value = '';
    await loadFiles();
  } catch (err) {
    showError('file-info', err.message);
  }
});

document.getElementById('logout-btn').addEventListener('click', async () => {
  await fetch('/api/logout', { method: 'POST', credentials: 'same-origin' });
  window.location.href = '/';
});

(async () => {
  const user = await checkSession();
  if (!user) return;
  await loadThread();
  await loadFiles();
})();
