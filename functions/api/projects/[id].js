import { json, getCurrentUser, getProjects, saveProjects, normalizeTags } from '../../lib/store.js';

export async function onRequestPut({ request, env, params }) {
  const user = await getCurrentUser(request, env);
  if (!user || user.role !== 'admin') return json({ error: 'Non autorisé.' }, 401);
  const projects = await getProjects(env);
  const project = projects.find((p) => p.id === params.id);
  if (!project) return json({ error: 'Projet introuvable.' }, 404);
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: 'Requête invalide.' }, 400);
  }
  if (body.name !== undefined && String(body.name).trim()) project.name = String(body.name).trim();
  if (body.status !== undefined) project.status = String(body.status).trim();
  if (body.summary !== undefined) project.summary = String(body.summary).trim();
  if (body.description !== undefined) project.description = String(body.description).trim();
  if (body.tags !== undefined) project.tags = normalizeTags(body.tags);
  if (body.order !== undefined && Number.isFinite(+body.order)) project.order = +body.order;
  await saveProjects(env, projects);
  return json({ project });
}

export async function onRequestDelete({ request, env, params }) {
  const user = await getCurrentUser(request, env);
  if (!user || user.role !== 'admin') return json({ error: 'Non autorisé.' }, 401);
  const projects = await getProjects(env);
  const before = projects.length;
  const next = projects.filter((p) => p.id !== params.id);
  if (next.length === before) return json({ error: 'Projet introuvable.' }, 404);
  const project = projects.find((p) => p.id === params.id);
  if (project) {
    await env.DB.delete('pimg:' + params.id);
    for (const file of project.files || []) {
      await env.DB.delete('pfile:' + params.id + ':' + file.id);
    }
  }
  await saveProjects(env, next);
  return json({ ok: true });
}
