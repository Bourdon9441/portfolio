import { json, getSettings } from '../lib/store.js';
import { SYSTEM_PROMPT } from '../lib/prompt.js';

const WORKERS_AI_MODEL = '@cf/meta/llama-3.1-8b-instruct';

async function chatWithMistral(key, messages) {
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
      messages
    })
  });
  if (!response.ok) {
    return { error: "L'assistant IA est momentanément indisponible." };
  }
  const data = await response.json();
  const reply = data.choices && data.choices[0] && data.choices[0].message ? data.choices[0].message.content : null;
  if (!reply) return { error: "Réponse invalide de l'assistant IA." };
  return { reply };
}

export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: 'Requête invalide.' }, 400);
  }
  const messages = body && Array.isArray(body.messages) ? body.messages : null;
  if (!messages || messages.length === 0) {
    return json({ error: 'Message manquant.' }, 400);
  }
  const full = [{ role: 'system', content: SYSTEM_PROMPT }, ...messages.slice(-10)];

  if (env.AI) {
    try {
      const result = await env.AI.run(WORKERS_AI_MODEL, {
        messages: full,
        max_tokens: 500,
        temperature: 0.6
      });
      const reply = result && (result.response || result.result || null);
      if (reply) return json({ reply });
      return json({ error: "L'assistant IA est momentanément indisponible." }, 502);
    } catch (err) {
      console.error('Workers AI error:', err && err.message);
      return json({ error: "L'assistant IA est momentanément indisponible." }, 502);
    }
  }

  const settings = await getSettings(env);
  const key = env.MISTRAL_API_KEY || (settings.mistralKey && settings.mistralKey.length > 0 ? settings.mistralKey : null);
  if (!key) {
    return json({
      error:
        "L'assistant IA n'est pas encore configuré. L'administrateur du site peut activer Workers AI ou ajouter une clé API Mistral dans l'espace admin.",
      notConfigured: true
    }, 503);
  }

  try {
    const { reply, error } = await chatWithMistral(key, full);
    if (error) return json({ error }, 502);
    return json({ reply });
  } catch (err) {
    console.error('Mistral API exception:', err && err.message);
    return json({ error: "L'assistant IA est momentanément indisponible." }, 502);
  }
}
