import { json, getCurrentUser, getProjects, saveProjects, normalizeTags } from '../lib/store.js';

function sanitizeProject(project) {
  const { files, ...rest } = project;
  return { ...rest, fileCount: (files || []).length };
}

export async function onRequestGet({ request, env }) {
  const user = await getCurrentUser(request, env);
  const projects = await getProjects(env);
  const sorted = [...projects].sort((a, b) => (a.order || 0) - (b.order || 0));
  if (user && user.role === 'admin') return json({ projects: sorted });
  return json({ projects: sorted.map(sanitizeProject) });
}

export async function onRequestPost({ request, env }) {
  const user = await getCurrentUser(request, env);
  if (!user || user.role !== 'admin') return json({ error: 'Non autorisé.' }, 401);
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: 'Requête invalide.' }, 400);
  }
  if (!body || !body.name || !String(body.name).trim()) {
    return json({ error: 'Le nom du projet est obligatoire.' }, 400);
  }
  const projects = await getProjects(env);
  const maxOrder = projects.reduce((m, p) => Math.max(m, p.order || 0), 0);
  const project = {
    id: crypto.randomUUID(),
    name: String(body.name).trim(),
    status: String(body.status || 'CONCEPT').trim(),
    summary: String(body.summary || '').trim(),
    description: String(body.description || '').trim(),
    tags: normalizeTags(body.tags),
    order: body.order !== undefined && body.order !== '' && Number.isFinite(+body.order) ? +body.order : maxOrder + 1
  };
  projects.push(project);
  await saveProjects(env, projects);
  return json({ project }, 201);
}
