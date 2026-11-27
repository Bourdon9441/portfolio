import * as sessionApi from './functions/api/session.js';
import * as loginApi from './functions/api/login.js';
import * as logoutApi from './functions/api/logout.js';
import * as projectsApi from './functions/api/projects.js';
import * as projectApi from './functions/api/projects/[id].js';
import * as settingsApi from './functions/api/settings.js';
import * as chatApi from './functions/api/chat.js';
import { json } from './functions/lib/store.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    if (path.startsWith('/api/')) {
      if (!env.DB) {
        return json(
          {
            error:
              "Le stockage KV n'est pas encore configuré : créez un namespace KV dans le tableau de bord Cloudflare (Workers & Pages → KV), puis collez son identifiant dans wrangler.toml.",
            notConfigured: true
          },
          503
        );
      }
      if (path === '/api/session') return sessionApi.onRequestGet({ request, env });
      if (path === '/api/login' && method === 'POST') return loginApi.onRequestPost({ request, env });
      if (path === '/api/logout' && method === 'POST') return logoutApi.onRequestPost({ request, env });
      if (path === '/api/projects') {
        if (method === 'GET') return projectsApi.onRequestGet({ request, env });
        if (method === 'POST') return projectsApi.onRequestPost({ request, env });
      }
      if (path.startsWith('/api/projects/')) {
        const id = decodeURIComponent(path.slice('/api/projects/'.length));
        if (method === 'PUT') return projectApi.onRequestPut({ request, env, params: { id } });
        if (method === 'DELETE') return projectApi.onRequestDelete({ request, env, params: { id } });
      }
      if (path === '/api/settings') {
        if (method === 'GET') return settingsApi.onRequestGet({ request, env });
        if (method === 'POST') return settingsApi.onRequestPost({ request, env });
      }
      if (path === '/api/chat' && method === 'POST') return chatApi.onRequestPost({ request, env });
      return json({ error: 'Route inconnue.' }, 404);
    }

    return env.ASSETS.fetch(request);
  }
};
