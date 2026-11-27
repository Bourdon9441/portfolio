(function () {
  const toggle = document.getElementById('chat-toggle');
  const panel = document.getElementById('chat-panel');
  const closeBtn = document.getElementById('chat-close');
  const form = document.getElementById('chat-form');
  const input = document.getElementById('chat-input');
  const messages = document.getElementById('chat-messages');

  const history = [];

  function addMessage(text, kind) {
    const el = document.createElement('div');
    el.className = 'chat-msg ' + kind;
    el.textContent = text;
    messages.appendChild(el);
    messages.scrollTop = messages.scrollHeight;
    return el;
  }

  function open() {
    panel.hidden = false;
    toggle.style.display = 'none';
    input.focus();
    if (history.length === 0) {
      addMessage(
        "Bonjour, je suis Bourdon AI, l'assistant du portfolio de Paul. Posez-moi vos questions sur ses projets, ses passions ou ses outils.",
        'bot'
      );
    }
  }

  function close() {
    panel.hidden = true;
    toggle.style.display = 'flex';
  }

  toggle.addEventListener('click', open);
  closeBtn.addEventListener('click', close);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;

    addMessage(text, 'user');
    history.push({ role: 'user', content: text });
    input.value = '';

    const pending = addMessage('…', 'bot');
    const sendBtn = form.querySelector('button');
    sendBtn.disabled = true;

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history.slice(-10) })
      });
      const data = await res.json();
      if (!res.ok) {
        pending.className = 'chat-msg error';
        pending.textContent = data.error || 'Une erreur est survenue.';
        history.pop();
      } else {
        pending.className = 'chat-msg bot';
        pending.textContent = data.reply;
        history.push({ role: 'assistant', content: data.reply });
      }
    } catch (err) {
      pending.className = 'chat-msg error';
      pending.textContent = 'Impossible de contacter l\'assistant. Vérifiez votre connexion.';
      history.pop();
    } finally {
      sendBtn.disabled = false;
      input.focus();
    }
  });
})();
