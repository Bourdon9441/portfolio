import * as sessionApi from './functions/api/session.js';
import * as registerApi from './functions/api/register.js';
import * as loginApi from './functions/api/login.js';
import * as logoutApi from './functions/api/logout.js';
import * as projectsApi from './functions/api/projects.js';
import * as projectApi from './functions/api/projects/[id].js';
import * as projectMediaApi from './functions/api/projects/media.js';
import * as usersApi from './functions/api/users.js';
import * as userApi from './functions/api/users/[id].js';
import * as messagesApi from './functions/api/messages.js';
import * as replyApi from './functions/api/messages/reply.js';
import * as filesApi from './functions/api/files.js';
import * as fileApi from './functions/api/files/[id].js';
import * as settingsApi from './functions/api/settings.js';
import * as contentApi from './functions/api/content.js';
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
      if (path === '/api/register' && method === 'POST') return registerApi.onRequestPost({ request, env });
      if (path === '/api/login' && method === 'POST') return loginApi.onRequestPost({ request, env });
      if (path === '/api/logout' && method === 'POST') return logoutApi.onRequestPost({ request, env });
      if (path === '/api/projects') {
        if (method === 'GET') return projectsApi.onRequestGet({ request, env });
        if (method === 'POST') return projectsApi.onRequestPost({ request, env });
      }
      if (path.startsWith('/api/projects/')) {
        const rest = path.slice('/api/projects/'.length);
        const filesMatch = rest.match(/^([^/]+)\/files\/([^/]+)$/);
        const filesMatch2 = rest.match(/^([^/]+)\/files$/);
        const imageMatch = rest.match(/^([^/]+)\/image$/);
        if (filesMatch) {
          const params = { id: decodeURIComponent(filesMatch[1]), fileId: decodeURIComponent(filesMatch[2]) };
          if (method === 'GET') return projectMediaApi.onRequestFileGet({ request, env, params });
          if (method === 'DELETE') return projectMediaApi.onRequestFileDelete({ request, env, params });
        } else if (filesMatch2) {
          const params = { id: decodeURIComponent(filesMatch2[1]) };
          if (method === 'GET') return projectMediaApi.onRequestFilesGet({ request, env, params });
          if (method === 'POST') return projectMediaApi.onRequestFilesPost({ request, env, params });
        } else if (imageMatch) {
          const params = { id: decodeURIComponent(imageMatch[1]) };
          if (method === 'GET') return projectMediaApi.onRequestImageGet({ env, params });
          if (method === 'PUT') return projectMediaApi.onRequestImagePut({ request, env, params });
          if (method === 'DELETE') return projectMediaApi.onRequestImageDelete({ request, env, params });
        } else {
          const id = decodeURIComponent(rest);
          if (method === 'PUT') return projectApi.onRequestPut({ request, env, params: { id } });
          if (method === 'DELETE') return projectApi.onRequestDelete({ request, env, params: { id } });
        }
      }
      if (path === '/api/users' && method === 'GET') return usersApi.onRequestGet({ request, env });
      if (path.startsWith('/api/users/') && method === 'DELETE') {
        const id = decodeURIComponent(path.slice('/api/users/'.length));
        return userApi.onRequestDelete({ request, env, params: { id } });
      }
      if (path === '/api/messages') {
        if (method === 'GET') return messagesApi.onRequestGet({ request, env });
        if (method === 'POST') return messagesApi.onRequestPost({ request, env });
      }
      if (path === '/api/messages/reply' && method === 'POST') {
        return replyApi.onRequestPost({ request, env });
      }
      if (path === '/api/files') {
        if (method === 'GET') return filesApi.onRequestGet({ request, env });
        if (method === 'POST') return filesApi.onRequestPost({ request, env });
      }
      if (path.startsWith('/api/files/')) {
        const id = decodeURIComponent(path.slice('/api/files/'.length));
        if (method === 'GET') return fileApi.onRequestGet({ request, env, params: { id } });
        if (method === 'DELETE') return fileApi.onRequestDelete({ request, env, params: { id } });
      }
      if (path === '/api/settings' && method === 'POST') return settingsApi.onRequestPost({ request, env });
      if (path === '/api/content') {
        if (method === 'GET') return contentApi.onRequestGet({ request, env });
        if (method === 'PUT') return contentApi.onRequestPut({ request, env });
      }
      return json({ error: 'Route inconnue.' }, 404);
    }

    return env.ASSETS.fetch(request);
  }
};
