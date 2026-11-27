const tabs = {
  'tab-login': { show: document.getElementById('login-form'), hide: document.getElementById('register-form') },
  'tab-register': { show: document.getElementById('register-form'), hide: document.getElementById('login-form') }
};

function switchTab(id) {
  Object.entries(tabs).forEach(([tabId, { show, hide }]) => {
    document.getElementById(tabId).classList.toggle('active', tabId === id);
    if (tabId === id) {
      show.hidden = false;
      hide.hidden = true;
    }
  });
}

document.getElementById('tab-login').addEventListener('click', () => switchTab('tab-login'));
document.getElementById('tab-register').addEventListener('click', () => switchTab('tab-register'));

function showError(id, message) {
  const node = document.getElementById(id);
  node.textContent = message;
  node.hidden = false;
}

document.getElementById('login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;
  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ username, password })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Connexion impossible.');
    window.location.href = data.role === 'admin' ? '/admin' : '/compte';
  } catch (err) {
    showError('login-error', err.message);
  }
});

document.getElementById('register-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const username = document.getElementById('reg-username').value.trim();
  const password = document.getElementById('reg-password').value;
  try {
    const res = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ username, password })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Inscription impossible.');
    const loginRes = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ username, password })
    });
    const loginData = await loginRes.json().catch(() => ({}));
    if (!loginRes.ok) {
      window.location.href = '/login';
      return;
    }
    window.location.href = loginData.role === 'admin' ? '/admin' : '/compte';
  } catch (err) {
    showError('register-error', err.message);
  }
});
