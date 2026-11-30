import { json, getCurrentUser, getProjects, saveProjects, MAX_FILE_SIZE, toBase64 } from '../../lib/store.js';

export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

function findProject(projects, id) {
  return projects.find((p) => p.id === id) || null;
}

function imageKey(projectId) {
  return 'pimg:' + projectId;
}

function projectFileKey(projectId, fileId) {
  return 'pfile:' + projectId + ':' + fileId;
}

function binaryResponse(meta, base64, disposition) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new Response(bytes, {
    headers: {
      'Content-Type': meta.type || 'application/octet-stream',
      'Content-Disposition': `${disposition}; filename="${String(meta.name || 'fichier').replace(/"/g, '')}"`,
      'Content-Length': String(bytes.byteLength),
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    }
  });
}

export async function onRequestImageGet({ env, params }) {
  const projects = await getProjects(env);
  const project = findProject(projects, params.id);
  if (!project || !project.image) return json({ error: 'Image introuvable.' }, 404);
  const base64 = await env.DB.get(imageKey(params.id));
  if (!base64) return json({ error: 'Image introuvable.' }, 404);
  return binaryResponse(project.image, base64, 'inline');
}

export async function onRequestImagePut({ request, env, params }) {
  const user = await getCurrentUser(request, env);
  if (!user || user.role !== 'admin') return json({ error: 'Non autorisé.' }, 401);
  let form;
  try {
    form = await request.formData();
  } catch (e) {
    return json({ error: 'Envoi invalide.' }, 400);
  }
  const file = form.get('file');
  if (!file || typeof file === 'string') return json({ error: 'Aucune image reçue.' }, 400);
  if (file.type && !String(file.type).startsWith('image/')) {
    return json({ error: 'Le fichier doit être une image (jpg, png, webp…).' }, 400);
  }
  const buffer = await file.arrayBuffer();
  if (buffer.byteLength > MAX_IMAGE_SIZE) {
    return json({ error: 'Image trop lourde (5 Mo maximum).' }, 413);
  }
  const projects = await getProjects(env);
  const project = findProject(projects, params.id);
  if (!project) return json({ error: 'Projet introuvable.' }, 404);
  await env.DB.put(imageKey(params.id), toBase64(buffer));
  project.image = {
    name: String(file.name || 'image').slice(0, 120),
    size: buffer.byteLength,
    type: String(file.type || 'image/png').slice(0, 100)
  };
  await saveProjects(env, projects);
  return json({ project });
}

export async function onRequestImageDelete({ request, env, params }) {
  const user = await getCurrentUser(request, env);
  if (!user || user.role !== 'admin') return json({ error: 'Non autorisé.' }, 401);
  const projects = await getProjects(env);
  const project = findProject(projects, params.id);
  if (!project) return json({ error: 'Projet introuvable.' }, 404);
  await env.DB.delete(imageKey(params.id));
  project.image = null;
  await saveProjects(env, projects);
  return json({ ok: true });
}

export async function onRequestFilesGet({ request, env, params }) {
  const user = await getCurrentUser(request, env);
  if (!user || user.role !== 'admin') return json({ error: 'Non autorisé.' }, 401);
  const projects = await getProjects(env);
  const project = findProject(projects, params.id);
  if (!project) return json({ error: 'Projet introuvable.' }, 404);
  return json({ files: project.files || [] });
}

export async function onRequestFilesPost({ request, env, params }) {
  const user = await getCurrentUser(request, env);
  if (!user || user.role !== 'admin') return json({ error: 'Non autorisé.' }, 401);
  let form;
  try {
    form = await request.formData();
  } catch (e) {
    return json({ error: 'Envoi invalide.' }, 400);
  }
  const incoming = form.getAll('file').filter((f) => f && typeof f !== 'string');
  if (!incoming.length) return json({ error: 'Aucun fichier reçu.' }, 400);
  for (const file of incoming) {
    if (file.size > MAX_FILE_SIZE) {
      return json({ error: 'Fichier trop lourd (15 Mo maximum) : ' + file.name }, 413);
    }
  }
  const projects = await getProjects(env);
  const project = findProject(projects, params.id);
  if (!project) return json({ error: 'Projet introuvable.' }, 404);
  if (!Array.isArray(project.files)) project.files = [];
  const added = [];
  for (const file of incoming) {
    const buffer = await file.arrayBuffer();
    if (buffer.byteLength > MAX_FILE_SIZE) {
      return json({ error: 'Fichier trop lourd (15 Mo maximum) : ' + file.name }, 413);
    }
    const id = crypto.randomUUID();
    const meta = {
      id,
      name: String(file.name || 'fichier').slice(0, 120),
      size: buffer.byteLength,
      type: String(file.type || 'application/octet-stream').slice(0, 100),
      at: new Date().toISOString()
    };
    await env.DB.put(projectFileKey(params.id, id), toBase64(buffer));
    project.files.push(meta);
    added.push(meta);
  }
  await saveProjects(env, projects);
  return json({ files: added }, 201);
}

export async function onRequestFileGet({ request, env, params }) {
  const user = await getCurrentUser(request, env);
  if (!user || user.role !== 'admin') return json({ error: 'Non autorisé.' }, 401);
  const projects = await getProjects(env);
  const project = findProject(projects, params.id);
  const meta = project && (project.files || []).find((f) => f.id === params.fileId);
  if (!meta) return json({ error: 'Fichier introuvable.' }, 404);
  const base64 = await env.DB.get(projectFileKey(params.id, params.fileId));
  if (!base64) return json({ error: 'Fichier introuvable.' }, 404);
  return binaryResponse(meta, base64, 'attachment');
}

export async function onRequestFileDelete({ request, env, params }) {
  const user = await getCurrentUser(request, env);
  if (!user || user.role !== 'admin') return json({ error: 'Non autorisé.' }, 401);
  const projects = await getProjects(env);
  const project = findProject(projects, params.id);
  if (!project) return json({ error: 'Projet introuvable.' }, 404);
  const before = (project.files || []).length;
  project.files = (project.files || []).filter((f) => f.id !== params.fileId);
  if (project.files.length === before) return json({ error: 'Fichier introuvable.' }, 404);
  await env.DB.delete(projectFileKey(params.id, params.fileId));
  await saveProjects(env, projects);
  return json({ ok: true });
}
