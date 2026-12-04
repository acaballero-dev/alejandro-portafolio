import { strFromU8, unzipSync } from 'fflate';
import { defaultPage, pageKey } from '../previews/topic-pages/model.mjs';
import { importWriterOdt } from './odt.js';
import { postVersion, publishPost } from './publish.js';
import { uploadWriterBlocks } from './writer-import.js';

const MiB = 1024 * 1024;
const validName = (text, limit) => typeof text === 'string' && text.trim() === text && text.length > 0 && text.length <= limit;
const filename = path => path.split('/').at(-1);
const odtType = 'application/vnd.oasis.opendocument.text';
const validTagIds = ids => Array.isArray(ids) && ids.length <= 12 &&
  ids.every(id => validName(id, 64)) && new Set(ids).size === ids.length;

function readPageDesign(input = {}) {
  const { width = 'wide', icon = '', rowHeight = 180, gap = 16, covers = true,
    descriptions = true, metadata = true, resourceView = 'icon', resourceColumns = 4,
    resourceIconSize = 64 } = input;
  const within = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
  if (!['wide', 'narrow'].includes(width) || typeof icon !== 'string' || icon.length > 30 ||
      !within(rowHeight, 100, 400) || !within(gap, 0, 48) ||
      ![covers, descriptions, metadata].every(value => typeof value === 'boolean') ||
      !['row', 'tile', 'icon', 'compact', 'minimal'].includes(resourceView) ||
      !within(resourceColumns, 1, 4) || !within(resourceIconSize, 20, 160)) {
    throw new Error('Las opciones de diseño de una página no son válidas.');
  }
  return { width, icon, rowHeight, gap, covers, descriptions, metadata, resourceView, resourceColumns, resourceIconSize };
}

export async function readPracticeBatch(zip, routes) {
  if (!zip || zip.size > 64 * MiB) throw new Error('Elige un ZIP de hasta 64 MiB.');
  let total = 0;
  const entries = unzipSync(new Uint8Array(await zip.arrayBuffer()), {
    filter: ({ name, originalSize }) => {
      if (name.endsWith('/')) return false;
      total += originalSize;
      if (originalSize > 24 * MiB || total > 96 * MiB) throw new Error('El contenido del ZIP supera el límite.');
      return true;
    },
  });
  if (!Object.hasOwn(entries, 'lote.json')) throw new Error('Falta lote.json en el ZIP.');
  const batch = JSON.parse(strFromU8(entries['lote.json']));
  if (batch.version !== 1 || !validName(batch.courseId, 64) || !validName(batch.subjectId, 64) ||
      !Array.isArray(batch.practices) || batch.practices.length > 24 ||
      !Array.isArray(batch.pages) || batch.pages.length > 12 || !batch.practices.length && !batch.pages.length) {
    throw new Error('El formato de lote.json no es válido.');
  }
  function getFile(path, extension, sizeLimit = 8 * MiB, type = '') {
    const data = typeof path === 'string' && Object.hasOwn(entries, path) && entries[path];
    if (!data?.length || data.length > sizeLimit || !extension.test(path) ||
        !validName(filename(path), 160) || /[\\\u0000-\u001f]/.test(path)) {
      throw new Error(`Revisa el archivo del lote «${String(path).slice(0, 160)}».`);
    }
    return new File([data], filename(path), { type });
  }
  const slugs = new Set();
  const topics = new Set();
  const defaultTagIds = batch.tagIds ?? (batch.tagId ? [batch.tagId] : []);
  if (!validTagIds(defaultTagIds)) throw new Error('Revisa las etiquetas predeterminadas del lote.');
  batch.practices = batch.practices.map(entry => {
    if (!entry || !validName(entry.title, 200) || !routes.validSlug(entry.slug) || slugs.has(entry.slug) ||
        !Number.isInteger(entry.topic) || !validTagIds(entry.tagIds ?? defaultTagIds) ||
        (entry.description !== undefined && !validName(entry.description, 500)) ||
        (entry.properties !== undefined && (!entry.properties || typeof entry.properties !== 'object' || Array.isArray(entry.properties)))) {
      throw new Error('Revisa el título, la descripción, la ficha y las URLs repetidas de las prácticas.');
    }
    slugs.add(entry.slug);
    const tagIds = entry.tagIds ?? defaultTagIds;
    if (entry.updateMetadata === true) {
      if (!entry.description && !entry.properties && !entry.tagIds && !defaultTagIds.length) throw new Error('La actualización de ficha está vacía.');
      return { title: entry.title, slug: entry.slug, topic: entry.topic, description: entry.description,
        tagIds, preserveTags: !entry.tagIds && !defaultTagIds.length, properties: entry.properties, updateMetadata: true };
    }
    if (typeof entry.afterIndex !== 'boolean' || !validName(entry.icon, 24) ||
        !Array.isArray(entry.attachments) || entry.attachments.length > 8) {
      throw new Error('Hay una práctica sin el icono o los archivos necesarios.');
    }
    return {
      ...entry,
      tagIds,
      source: getFile(entry.source, /\.odt$/i, 24 * MiB, odtType),
      cover: entry.cover ? getFile(entry.cover, /\.png$/i, 8 * MiB, 'image/png') : null,
      statement: entry.statement ? getFile(entry.statement, /\.pdf$/i, 8 * MiB, 'application/pdf') : null,
      attachments: entry.attachments.map(path => getFile(path, /\.(pdf|sql|txt|zip)$/i)),
    };
  });
  batch.pages = batch.pages.map(page => {
    if (!page || !Number.isInteger(page.topic) || topics.has(page.topic) || !Array.isArray(page.resources) ||
        page.resources.length > 24 || ![1, 2, 3].includes(page.columns) ||
        !['uniform', 'feature-left', 'feature-right', 'mosaic'].includes(page.layout)) {
      throw new Error('Hay una página de tema incompleta o repetida.');
    }
    topics.add(page.topic);
    return {
      ...page,
      design: readPageDesign(page.design),
      resources: page.resources.map(item => {
        if (!validName(item?.title, 160)) throw new Error('Hay un recurso sin título.');
        return { title: item.title, file: getFile(item.file, /\.(pdf|sql|txt|zip)$/i) };
      }),
    };
  });
  return batch;
}

async function storeFile(input, service) {
  const model = window.blogProperties;
  const { blob, name } = await model.prepareFile(input);
  const { url, success } = await service.uploadMedia(blob, name, {
    folder: 'blog-files', privateMedia: false, downloadName: name,
  });
  if (!success || !model.fileUrl(url)) throw new Error(`No se pudo subir «${name}».`);
  return { name, url, size: blob.size };
}

export function mergePracticeProperties(model, previous, patch) {
  const properties = { ...previous, ...patch };
  if (Array.isArray(patch.custom)) {
    const fields = new Map((previous?.custom || []).map(field => [field.id, field]));
    for (const field of patch.custom) {
      const custom = model.normalizeCustom(field);
      if (custom) fields.set(custom.id, custom);
    }
    properties.custom = [...fields.values()];
  }
  return model.normalize(properties);
}

async function prepareBatch(batch, service) {
  const [remote, existingPosts] = await Promise.all([
    service.callPracticePages('load'),
    service.getPosts({ requireServer: true, includePrivate: true }),
  ]);
  const { catalog, pages } = remote;
  const subject = catalog.subjects.find(item => item.id === batch.subjectId && item.courseId === batch.courseId && !item.archived);
  if (!subject) throw new Error('La asignatura indicada no existe en el catálogo.');
  const assigned = new Map(catalog.topics.filter(topic => topic.subjectId === subject.id && !topic.archived)
    .map(topic => [topic.number, topic]));
  const activeTags = new Map(catalog.tags.filter(tag => !tag.archived).map(tag => [tag.id, tag.name]));
  const bySlug = new Map(existingPosts.filter(post => post.slug).map(post => [post.slug, post]));
  const resolve = entry => {
    const topic = assigned.get(entry.topic);
    if (!topic) throw new Error(`El tema ${entry.topic} no existe en ${subject.name}.`);
    return topic;
  };
  const practices = batch.practices.map(entry => {
    const topic = resolve(entry);
    const existing = bySlug.get(entry.slug);
    if (entry.updateMetadata && !existing) throw new Error(`La práctica «${entry.slug}» todavía no está publicada.`);
    if (!existing && !entry.description) throw new Error(`Falta la descripción de «${entry.title}».`);
    if (existing && (existing.isPrivate !== false || existing.classification?.topicId !== topic.id ||
        existing.classification?.subjectId !== subject.id || existing.classification?.kind !== 'practice')) {
      throw new Error(`La URL «${entry.slug}» pertenece a otra publicación.`);
    }
    if (entry.tagIds.some(id => !activeTags.has(id))) throw new Error(`Revisa las etiquetas de «${entry.title}».`);
    const { grade, statement, attachments, ...rawProperties } = entry.properties || {};
    const model = window.blogProperties;
    const previous = entry.updateMetadata ? existing.properties : undefined;
    const properties = mergePracticeProperties(model, previous, rawProperties);
    const customIds = new Set(Array.isArray(rawProperties.custom) ? rawProperties.custom.map(item => item?.id) : []);
    const previewProperties = model.entries(properties).filter(field => field.custom
      ? customIds.has(field.id) : Object.hasOwn(rawProperties, field.id));
    const reviewFields = ['status', 'difficulty', 'effort', 'academicYear', 'workMode', 'objective', 'requirements',
      'environment', 'tools', 'competencies'];
    const missing = reviewFields.filter(key => !Object.hasOwn(properties, key)).map(key => model.presetFields[key].name);
    return { ...entry, topic, existing, properties, previewProperties, missing, tagNames: entry.tagIds.map(id => activeTags.get(id)) };
  });
  const topicPages = batch.pages.map(entry => {
    const topic = resolve(entry);
    return { ...entry, topic, existing: pages[pageKey(subject.id, topic.id)] };
  });
  return { subject, practices, pages: topicPages };
}

async function writePractice(entry, plan, service, media, progress) {
  const result = await importWriterOdt(entry.source, { afterToc: entry.afterIndex });
  if (entry.afterIndex && !result.afterToc) throw new Error('No se encontró el índice original.');
  const blocks = await media.withImport(upload => uploadWriterBlocks(result, entry.source, upload, progress));
  if (!blocks.length) throw new Error('El documento no contiene bloques publicables.');
  const coverImage = entry.cover ? (await media.upload({ blob: entry.cover, name: entry.cover.name }, entry.source)).url : '';
  const statement = entry.statement ? await storeFile(entry.statement, service) : undefined;
  const attachments = [];
  for (const file of entry.attachments) attachments.push(await storeFile(file, service));
  const properties = window.blogProperties.normalize({ ...entry.properties, statement, attachments });
  const { subject } = plan;
  const post = {
    id: 'post_' + crypto.randomUUID(), title: entry.title, slug: entry.slug, icon: entry.icon, coverImage,
    description: entry.description, isPrivate: false, layoutWidth: 'full', toc: null, tag: entry.tagNames[0] || '',
    classification: {
      kind: 'practice', courseId: subject.courseId, subjectId: subject.id, topicId: entry.topic.id,
      tagIds: entry.tagIds,
    },
    readTime: `${Math.max(1, Math.ceil(blocks.length * 0.5))} min`,
    blocks, properties,
  };
  return publishPost(service, await service.preparePublicMedia(post), null);
}

function updatePracticeMetadata(entry, service) {
  const post = entry.existing;
  const classification = { ...post.classification, tagIds: entry.preserveTags ? post.classification.tagIds : entry.tagIds };
  return publishPost(service, {
    id: post.id, title: post.title, blocks: post.blocks, isPrivate: false, classification, properties: entry.properties,
    ...(entry.description && { description: entry.description }),
    tag: entry.preserveTags ? post.tag : entry.tagNames[0] || '',
  }, postVersion(post));
}

async function writePage(entry, subject, service) {
  const page = defaultPage(entry.topic, false);
  const { width, icon, gap, rowHeight, covers, descriptions, metadata, resourceView, resourceColumns, resourceIconSize } = entry.design;
  Object.assign(page, { width, icon });
  const makeBlock = (type, options) => ({ id: crypto.randomUUID(), type, width: 'full', size: 17, space: 14, ...options });
  Object.assign(page.blocks[0], {
    title: 'Actividades', columns: entry.columns, layout: entry.layout, gap, rowHeight, covers, descriptions, metadata,
  });
  if (entry.resources.length) page.blocks.push(makeBlock('heading', { html: '<h2>Recursos del tema</h2>' }));
  for (const { title, file } of entry.resources) {
    page.blocks.push(makeBlock('file', {
      title, file: await storeFile(file, service), resourceView, resourceColumns, resourceIconSize,
    }));
  }
  return service.callPracticePages('publish', { subjectId: subject.id, topicId: entry.topic.id, page, expectedVersion: null });
}

function button(name) {
  const control = document.createElement('button');
  control.className = 'btn-secondary';
  control.type = 'button';
  control.textContent = name;
  return control;
}

export function mountPracticeBatch(anchor, service, media, { onComplete }) {
  if (!anchor) return;
  const launch = button('Importar lote ASIR');
  anchor.after(launch);
  const dialog = document.createElement('dialog');
  dialog.className = 'writer-import-dialog practice-batch-dialog';
  dialog.setAttribute('aria-labelledby', 'practice-batch-title');
  const title = document.createElement('h2');
  title.id = 'practice-batch-title';
  title.textContent = 'Importar lote ASIR';
  const choose = button('Seleccionar lote ZIP');
  const publish = button('Publicar el lote');
  const close = button('Cerrar');
  const file = document.createElement('input');
  file.type = 'file';
  file.accept = '.zip,application/zip';
  file.hidden = true;
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const review = document.createElement('pre');
  review.setAttribute('aria-label', 'Contenido del lote');
  const actions = document.createElement('div');
  actions.className = 'writer-import-choices';
  actions.append(choose, publish, close);
  dialog.append(title, file, review, status, actions);
  document.body.append(dialog);
  let plan;
  let busy = false;
  publish.disabled = true;

  launch.onclick = () => dialog.showModal();
  choose.onclick = () => file.click();
  close.onclick = () => dialog.close();
  dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
  file.onchange = async () => {
    const current = file.files[0];
    file.value = '';
    review.textContent = '';
    plan = null;
    publish.disabled = true;
    status.textContent = 'Comprobando el lote…';
    try {
      plan = await prepareBatch(await readPracticeBatch(current, window.blogRoutes), service);
      const practices = plan.practices.map(entry => {
        const fields = entry.previewProperties.map(field => {
          const value = field.id === 'resources' ? field.value.map(item => `${item.label} (${item.url})`).join(' · ')
            : window.blogProperties.formatValue(field);
          return `${field.name}: ${value}`;
        });
        const details = [entry.description && 'Descripción: ' + entry.description,
          entry.tagNames.length && 'Etiquetas: ' + entry.tagNames.join(', '), ...fields,
          entry.missing.length && 'Revisar si procede: ' + entry.missing.join(', ')].filter(Boolean).join('\n  ');
        if (entry.updateMetadata) return `Tema ${entry.topic.number} · ${entry.title} (solo ficha)\n  ${details}`;
        const files = [entry.source, entry.statement, ...entry.attachments].filter(Boolean).map(item => item.name);
        return `Tema ${entry.topic.number} · ${entry.title}${entry.existing ? ' (ya publicada)' :
          '\n  ' + files.join(' · ') + (details ? '\n  ' + details : '')}`;
      });
      const pages = plan.pages.map(entry => `Página del tema ${entry.topic.number}${entry.existing ? ' (ya publicada)' :
        '\n  Actividades' + (entry.resources.length ? ' → ' + entry.resources.map(item => item.title).join(' · ') : '')}`);
      review.textContent = [...practices, ...pages].join('\n\n');
      publish.disabled = false;
      status.textContent = 'Vista previa lista. Publicar guardará las prácticas y páginas indicadas.';
    } catch (error) {
      status.textContent = error.message || 'No se pudo leer el lote.';
    }
  };
  publish.onclick = async () => {
    if (!plan || busy) return;
    busy = choose.disabled = close.disabled = publish.disabled = true;
    const messages = [];
    async function run(entries, type, titleOf, write) {
      for (const entry of entries) {
        const name = titleOf(entry);
        try {
          if (entry.updateMetadata) {
            status.textContent = `Actualizando la ficha de «${name}»…`;
            await updatePracticeMetadata(entry, service);
            messages.push(`${name} · ficha actualizada`);
          } else if (entry.existing) messages.push(`${name} · ya publicada`);
          else {
            status.textContent = `Publicando ${type} «${name}»…`;
            await write(entry, name);
            messages.push(`${name} · publicada`);
          }
        } catch (error) {
          messages.push(`${name} · pendiente: ${error.message || 'Error al publicar'}`);
        }
        review.textContent = messages.join('\n');
      }
    }
    try {
      await run(plan.practices, 'la práctica', entry => entry.title, (entry, name) =>
        writePractice(entry, plan, service, media, (sent, total) => {
          status.textContent = `Publicando «${name}» · ${sent} de ${total} imágenes…`;
        }));
      await run(plan.pages, 'la página', entry => `Tema ${entry.topic.number} · ${entry.topic.name}`,
        entry => writePage(entry, plan.subject, service));
      status.textContent = 'Lote terminado. Comprueba el resultado de cada práctica y página.';
      onComplete();
    } finally {
      busy = choose.disabled = close.disabled = false;
      plan = null;
    }
  };
}
