import { strFromU8, unzipSync } from 'fflate';
import { defaultPage, pageKey } from '../previews/topic-pages/model.mjs';
import { importWriterOdt } from './odt.js';
import { publishPost } from './publish.js';
import { uploadWriterBlocks } from './writer-import.js';

const MiB = 1024 * 1024;
const validName = (text, limit) => typeof text === 'string' && text.trim() === text && text.length > 0 && text.length <= limit;
const filename = path => path.split('/').at(-1);
const odtType = 'application/vnd.oasis.opendocument.text';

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
  batch.practices = batch.practices.map(entry => {
    if (!entry || !validName(entry.title, 200) || !routes.validSlug(entry.slug) || slugs.has(entry.slug) ||
        !Number.isInteger(entry.topic) || typeof entry.afterIndex !== 'boolean' || !validName(entry.icon, 24) ||
        !Array.isArray(entry.attachments) || entry.attachments.length > 8) {
      throw new Error('Hay una práctica incompleta o una URL repetida.');
    }
    slugs.add(entry.slug);
    return {
      ...entry,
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
  const activeTag = catalog.tags.find(tag => tag.id === batch.tagId && !tag.archived);
  if (batch.tagId && !activeTag) throw new Error('La etiqueta indicada no existe en el catálogo.');
  const bySlug = new Map(existingPosts.filter(post => post.slug).map(post => [post.slug, post]));
  const resolve = entry => {
    const topic = assigned.get(entry.topic);
    if (!topic) throw new Error(`El tema ${entry.topic} no existe en ${subject.name}.`);
    return topic;
  };
  const practices = batch.practices.map(entry => {
    const topic = resolve(entry);
    const existing = bySlug.get(entry.slug);
    if (existing && (existing.isPrivate !== false || existing.classification?.topicId !== topic.id ||
        existing.classification?.subjectId !== subject.id)) {
      throw new Error(`La URL «${entry.slug}» pertenece a otra publicación.`);
    }
    return { ...entry, topic, existing };
  });
  const topicPages = batch.pages.map(entry => {
    const topic = resolve(entry);
    return { ...entry, topic, existing: pages[pageKey(subject.id, topic.id)] };
  });
  return { subject, activeTag, practices, pages: topicPages };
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
  const properties = window.blogProperties.normalize({ statement, attachments });
  const { subject, activeTag } = plan;
  const post = {
    id: 'post_' + crypto.randomUUID(), title: entry.title, slug: entry.slug, icon: entry.icon, coverImage,
    description: '', isPrivate: false, layoutWidth: 'full', toc: null, tag: activeTag?.name || '',
    classification: {
      kind: 'practice', courseId: subject.courseId, subjectId: subject.id, topicId: entry.topic.id,
      tagIds: activeTag ? [activeTag.id] : [],
    },
    readTime: `${Math.max(1, Math.ceil(blocks.length * 0.5))} min`,
    blocks, properties,
  };
  return publishPost(service, await service.preparePublicMedia(post), null);
}

async function writePage(entry, subject, service) {
  const page = defaultPage(entry.topic, false);
  const makeBlock = (type, options) => ({ id: crypto.randomUUID(), type, width: 'full', size: 17, space: 14, ...options });
  Object.assign(page.blocks[0], {
    title: 'Actividades', columns: entry.columns, layout: entry.layout, gap: 16, rowHeight: 180,
  });
  if (entry.resources.length) page.blocks.push(makeBlock('heading', { html: '<h2>Recursos del tema</h2>' }));
  for (const { title, file } of entry.resources) {
    page.blocks.push(makeBlock('file', {
      title, file: await storeFile(file, service), resourceView: 'icon', resourceColumns: 4, resourceIconSize: 64,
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
        const files = [entry.source, entry.statement, ...entry.attachments].filter(Boolean).map(item => item.name);
        return `Tema ${entry.topic.number} · ${entry.title}${entry.existing ? ' (ya publicada)' : '\n  ' + files.join(' · ')}`;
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
          if (entry.existing) messages.push(`${name} · ya publicada`);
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
