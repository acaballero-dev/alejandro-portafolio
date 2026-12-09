(function () {
  const LIMITS = Object.freeze({
    attachments: 8, resources: 4, requirements: 360, label: 80, url: 1536, fileName: 160, fileBytes: 8 * 1024 * 1024,
    custom: 12, choices: 12, choice: 64, customText: 1024, related: 6, propertyOrder: 29,
  });
  const statuses = Object.freeze({ pending: 'Pendiente', working: 'En curso', done: 'Terminada', updated: 'Actualizada' });
  const difficulties = Object.freeze({ basic: 'Inicial', intermediate: 'Intermedia', advanced: 'Avanzada' });
  const presetFields = Object.freeze({
    status: { name: 'Estado', type: 'select', options: statuses },
    difficulty: { name: 'Dificultad', type: 'select', options: difficulties },
    requirements: { name: 'Requisitos', type: 'textarea', maxLength: 360, placeholder: 'Conocimientos o herramientas necesarios' },
    effort: { name: 'Tiempo dedicado', type: 'text', maxLength: 80, placeholder: '2 h 30 min' },
    dueDate: { name: 'Fecha de entrega', type: 'date' },
    academicYear: { name: 'Curso académico', type: 'text', maxLength: 32, placeholder: '2026–2027' },
    environment: { name: 'Entorno de pruebas', type: 'textarea', maxLength: 360, placeholder: 'Debian 13, dos máquinas virtuales' },
    tools: { name: 'Herramientas y versiones', type: 'text', maxLength: 240, placeholder: 'GNS3, Wireshark, PostgreSQL' },
    objective: { name: 'Objetivo', type: 'textarea', maxLength: 360, placeholder: 'Qué quieres conseguir con esta práctica' },
    competencies: { name: 'Competencias practicadas', type: 'textarea', maxLength: 360, placeholder: 'Subredes, enrutamiento, diagnóstico' },
    repository: { name: 'Repositorio', type: 'url', maxLength: 1536, placeholder: 'https://github.com/…' },
    workMode: { name: 'Trabajo en equipo', type: 'select', options: { individual: 'Individual', team: 'En equipo' } },
    collaborators: { name: 'Colaboradores', type: 'text', maxLength: 240, placeholder: 'Personas con las que has realizado la práctica' },
    grade: { name: 'Calificación', type: 'text', maxLength: 80, placeholder: '9/10' },
    related: { name: 'Publicaciones relacionadas', type: 'related' },
    checkedAt: { name: 'Última comprobación', type: 'date' },
    resources: { name: 'Enlaces y recursos', type: 'resources' },
  });
  const customTypes = Object.freeze({
    text: 'Texto', number: 'Número', date: 'Fecha', checkbox: 'Casilla',
    url: 'Enlace', select: 'Selección simple', multi: 'Selección múltiple',
  });
  const customId = /^custom_[A-Za-z0-9_-]{1,64}$/;
  const postId = /^[a-z0-9_-]{1,128}$/i;
  const fileTypes = Object.freeze({
    pdf: 'application/pdf',
    sql: 'text/plain',
    txt: 'text/plain',
    log: 'text/plain',
    csv: 'text/csv',
    md: 'text/markdown',
    json: 'application/json',
    zip: 'application/zip',
    odt: 'application/vnd.oasis.opendocument.text',
    ods: 'application/vnd.oasis.opendocument.spreadsheet',
    odp: 'application/vnd.oasis.opendocument.presentation',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
  const objectPath = /^\/_blog-media\/file\/blog-files\/[a-z0-9_-][a-z0-9_.-]{0,511}$/i;
  const previewPath = /^\/_editor-beta-media\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  const storagePath = /^\/v0\/b\/alejandro-portafolio\.firebasestorage\.app\/o\/blog-files%2f[a-z0-9_-][a-z0-9_.-]{0,511}$/i;
  const publicStoragePath = /^\/v0\/b\/alejandro-portafolio\.firebasestorage\.app\/o\/(blog-(?:files|images))%2f([a-z0-9_-][a-z0-9_.-]{0,511})$/i;
  const cleanText = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
  const fileName = (value) => typeof value === 'string'
    ? value.replace(/[\\/\u0000-\u001f\u007f]/g, '').trim()
    : '';

  function resourceUrl(input) {
    if (typeof input !== 'string' || input.length > LIMITS.url) return '';
    const text = input.trim();
    if (!/^https?:\/\//i.test(text) || /[\u0000-\u0020\u007f]/.test(text)) return '';
    try {
      const url = new URL(text);
      return !url.username && !url.password && url.href.length <= LIMITS.url ? url.href : '';
    } catch {
      return '';
    }
  }

  function fileUrl(input) {
    if (typeof input !== 'string' || input.length > LIMITS.url) return '';
    if (objectPath.test(input) || previewPath.test(input)) return input;
    const safe = resourceUrl(input);
    if (!safe) return '';
    const url = new URL(safe);
    return url.origin === 'https://firebasestorage.googleapis.com' &&
      storagePath.test(url.pathname) && url.searchParams.get('alt') === 'media' &&
      /^[a-z0-9_-]{1,256}$/i.test(url.searchParams.get('token') || '') && !url.hash ? safe : '';
  }

  function publicMediaUrl(input, download = false) {
    const safe = resourceUrl(input);
    if (!safe) return input;
    const url = new URL(safe);
    if (url.origin !== 'https://firebasestorage.googleapis.com' || url.searchParams.get('alt') !== 'media') return input;
    const path = publicStoragePath.exec(url.pathname);
    const token = url.searchParams.get('token') || '';
    if (!path || !/^[a-z0-9_-]{1,256}$/i.test(token)) return input;
    return `/_blog-media/public-file/${path[1]}/${path[2]}?token=${encodeURIComponent(token)}${download ? '&download=1' : ''}`;
  }

  function normalizeFile(input, pdfOnly = false) {
    const name = fileName(input?.name);
    const url = fileUrl(input?.url);
    if (!name || name.length > LIMITS.fileName || !url || (pdfOnly && !/\.pdf$/i.test(name))) return null;
    const size = input.size;
    return Number.isInteger(size) && size > 0 && size <= LIMITS.fileBytes ? { name, url, size } : null;
  }

  function dateValue(input) {
    if (typeof input !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input)) return '';
    const date = new Date(input + 'T12:00:00Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === input ? input : '';
  }

  function normalizeCustom(input) {
    if (!input || typeof input.id !== 'string' || !customId.test(input.id) ||
        typeof input.type !== 'string' || !Object.hasOwn(customTypes, input.type)) return null;
    const name = cleanText(input.name, LIMITS.label).replace(/[\r\n\t]+/g, ' ');
    if (!name) return null;
    const options = ['select', 'multi'].includes(input.type) && Array.isArray(input.options)
      ? [...new Set(input.options.map(option => cleanText(option, LIMITS.choice).replace(/[\u0000-\u001f\u007f]/g, ' ').trim()).filter(Boolean))].slice(0, LIMITS.choices)
      : [];
    let value = null;
    switch (input.type) {
      case 'text': value = cleanText(input.value, LIMITS.customText); break;
      case 'number':
        if (typeof input.value === 'number' && Number.isFinite(input.value) && Math.abs(input.value) <= 1e15) value = input.value;
        break;
      case 'date': value = dateValue(input.value) || null; break;
      case 'checkbox':
        if (typeof input.value === 'boolean') value = input.value;
        break;
      case 'url': value = resourceUrl(input.value) || null; break;
      case 'select': value = options.includes(input.value) ? input.value : null; break;
      case 'multi':
        if (Array.isArray(input.value)) value = [...new Set(input.value.filter(option => options.includes(option)))].slice(0, LIMITS.choices);
        break;
    }
    const color = typeof input.color === 'string' && /^#[a-f0-9]{6}$/i.test(input.color) ? input.color.toLowerCase() : '';
    return { id: input.id, name, type: input.type, color, options, value };
  }

  function normalizeRelated(input) {
    if (!Array.isArray(input)) return [];
    const posts = new Set();
    for (const item of input) {
      const id = typeof item === 'string' ? item : item?.id;
      if (typeof id === 'string' && postId.test(id)) posts.add(id);
      if (posts.size >= LIMITS.related) break;
    }
    return [...posts];
  }

  async function resolveRelated(post, readPost) {
    const ids = normalizeRelated(post?.properties?.related);
    if (!ids.length) return post;
    const resolved = await Promise.all(ids.map(async id => {
      try {
        const target = await readPost(id);
        const title = cleanText(target?.title, 200);
        if (target?.isPrivate !== false || !title) return null;
        const practice = target.classification?.kind === 'practice';
        return { id, title, ...(target.slug ? { slug: target.slug } : {}), ...(practice ? { classification: { kind: 'practice' } } : {}) };
      } catch {
        return null;
      }
    }));
    return { ...post, relatedPosts: resolved.filter(Boolean) };
  }

  function normalize(input) {
    const properties = {};
    if (!input || typeof input !== 'object') return properties;
    if (typeof input.status === 'string' && Object.hasOwn(statuses, input.status)) properties.status = input.status;
    if (typeof input.difficulty === 'string' && Object.hasOwn(difficulties, input.difficulty)) properties.difficulty = input.difficulty;
    const requirements = cleanText(input.requirements, LIMITS.requirements);
    if (requirements) properties.requirements = requirements;
    for (const [key, field] of Object.entries(presetFields)) {
      if (['text', 'textarea'].includes(field.type) && key !== 'requirements') {
        const text = cleanText(input[key], field.maxLength);
        if (text) properties[key] = text;
      }
      if (field.type === 'date') {
        const date = dateValue(input[key]);
        if (date) properties[key] = date;
      }
    }
    const repository = resourceUrl(input.repository);
    if (repository) properties.repository = repository;
    if (['individual', 'team'].includes(input.workMode)) properties.workMode = input.workMode;
    const related = normalizeRelated(input.related);
    if (related.length) properties.related = related;
    if (Array.isArray(input.custom)) {
      const fields = new Map();
      for (const item of input.custom) {
        const field = normalizeCustom(item);
        if (field && !fields.has(field.id)) fields.set(field.id, field);
        if (fields.size >= LIMITS.custom) break;
      }
      if (fields.size) properties.custom = [...fields.values()];
    }
    if (Array.isArray(input.order)) {
      const allowed = new Set([...Object.keys(presetFields), ...properties.custom?.map(field => field.id) || []]);
      const order = [...new Set(input.order.filter(key => typeof key === 'string' && allowed.has(key)))].slice(0, LIMITS.propertyOrder);
      if (order.length) properties.order = order;
    }

    if (Array.isArray(input.resources)) {
      const resources = input.resources.slice(0, LIMITS.resources).flatMap(item => {
        const label = cleanText(item?.label, LIMITS.label);
        const url = resourceUrl(item?.url);
        return label && url ? [{ label, url }] : [];
      });
      if (resources.length) properties.resources = resources;
    }
    const statement = normalizeFile(input.statement, true);
    if (statement) properties.statement = statement;
    if (Array.isArray(input.attachments)) {
      const attachments = input.attachments.slice(0, LIMITS.attachments).map(item => normalizeFile(item)).filter(Boolean);
      if (attachments.length) properties.attachments = attachments;
    }
    return properties;
  }

  function hasValue(field) {
    const value = field?.value;
    if (typeof value === 'boolean') return true;
    if (typeof value === 'number') return Number.isFinite(value);
    if (Array.isArray(value)) return value.length > 0;
    return typeof value === 'string' && value.trim().length > 0;
  }

  function entries(input, { includeEmpty = false } = {}) {
    const properties = normalize(input);
    const fields = Object.entries(presetFields).map(([id, field]) => ({
      ...field, id, color: '', custom: false, value: properties[id] ?? null,
    }));
    fields.push(...(properties.custom || []).map(field => ({ ...field, custom: true })));
    const order = properties.order || [];
    const positions = new Map(order.map((id, index) => [id, index]));
    return fields.filter(field => hasValue(field) || includeEmpty && (field.custom || positions.has(field.id)))
      .sort((first, second) => (positions.get(first.id) ?? order.length) - (positions.get(second.id) ?? order.length));
  }

  function formatValue(field) {
    const value = field.value;
    if (!hasValue(field)) return '';
    if (field.type === 'checkbox') return value ? 'Sí' : 'No';
    if (field.type === 'number') return new Intl.NumberFormat('es-ES', { maximumFractionDigits: 12 }).format(value);
    if (field.type === 'date') return new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(value + 'T12:00:00Z'));
    if (field.type === 'select' && !field.custom) return field.options[value] || '';
    if (Array.isArray(value)) return value.join(', ');
    return String(value);
  }

  async function prepareFile(file, { statement = false } = {}) {
    if (!(file instanceof Blob) || !file.size) throw new Error('Selecciona un archivo que tenga contenido.');
    if (file.size > LIMITS.fileBytes) throw new Error('Cada archivo puede pesar hasta 8 MB.');
    let name = fileName(file.name);
    const extension = /\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase();
    if (statement && extension !== 'pdf') throw new Error('Selecciona un PDF para el enunciado.');
    if (!Object.hasOwn(fileTypes, extension)) throw new Error('Este formato no es compatible. Puedes adjuntarlo dentro de un ZIP.');
    if (name.length > LIMITS.fileName) {
      const suffix = name.slice(-extension.length - 1);
      name = name.slice(0, LIMITS.fileName - suffix.length).replace(/[\uD800-\uDBFF]$/, '').trim() + suffix;
    }
    if (extension === 'pdf') {
      const header = new TextDecoder().decode(await file.slice(0, 1024).arrayBuffer());
      if (!header.includes('%PDF-')) throw new Error('El archivo no parece un PDF válido.');
    }
    return { name, blob: file.slice(0, file.size, fileTypes[extension]) };
  }

  function formatFileSize(bytes) {
    const units = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });
    if (bytes >= 1024 * 1024) return units.format(bytes / (1024 * 1024)) + ' MB';
    if (bytes >= 1024) return units.format(bytes / 1024) + ' KB';
    return bytes + ' B';
  }

  function fileTypeLabel(name) {
    return (/\.([a-z0-9]{1,4})$/i.exec(name)?.[1] || 'DOC').toUpperCase();
  }

  function fileTypeIcon(name, style = 'auto') {
    const notepad = style === 'notepad' || (style === 'auto' && fileTypeLabel(name) === 'TXT');
    return notepad ? '/assets/icons/notepad.png' : '';
  }

  const model = {
    normalize, normalizeCustom, prepareFile, fileUrl, publicMediaUrl, resourceUrl, formatFileSize, fileTypeLabel, fileTypeIcon,
    dateValue, entries, hasValue, formatValue, resolveRelated, presetFields, customTypes, LIMITS, statuses, difficulties,
    fileAccept: Object.keys(fileTypes).map(extension => '.' + extension).join(','),
  };
  if (typeof module === 'object' && module.exports) module.exports = model;
  else window.blogProperties = model;
})();
