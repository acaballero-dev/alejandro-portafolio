(function () {
  const LIMITS = Object.freeze({ courses: 16, subjects: 120, topics: 360, tags: 128, perPost: 12, name: 80 });
  const DEFAULT_COURSE = 'asir1';
  const keyPattern = /^[a-z0-9][a-z0-9_-]{0,63}$/;
  const colorPattern = /^#[a-f0-9]{6}$/i;
  const validId = (value) => typeof value === 'string' && keyPattern.test(value);
  const safeId = (value) => validId(value) ? value : '';
  const safeColor = (value) => typeof value === 'string' && colorPattern.test(value) ? value.toLowerCase() : '';
  const label = (value) => typeof value === 'string' ? value.trim().slice(0, LIMITS.name) : '';
  const slug = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const legacyNames = ['ISO', 'PAR', 'GBD', 'FH', 'Scripts'];

  function legacyTagId(name) {
    const canonical = label(name).normalize('NFC').toLowerCase();
    if (!canonical) return '';
    if (legacyNames.some(item => item.toLowerCase() === canonical)) return 'legacy-' + canonical;
    let hash = 2166136261;
    for (const char of canonical) hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
    return `legacy-${slug(canonical).slice(0, 40) || 'tag'}-${(hash >>> 0).toString(16)}`;
  }

  function defaultCatalog() {
    const item = (id, name) => ({ id, name, color: '', archived: false });
    return {
      revision: 0,
      courses: [
        item('smr1', '1.º SMR'),
        item('smr2', '2.º SMR'),
        item(DEFAULT_COURSE, '1.º ASIR'),
        item('asir2', '2.º ASIR'),
      ],
      subjects: [
        ['par', 'Planificación y administración de redes'],
        ['gbd', 'Gestión de bases de datos'],
        ['iso', 'Implantación de sistemas operativos'],
        ['fh', 'Fundamentos de hardware'],
        ['lmsgi', 'Lenguajes de marcas'],
      ].map(([id, name]) => ({ ...item(id, name), courseId: DEFAULT_COURSE })),
      topics: [
        ['par-t2', 'Redes de área local', 'par', 2],
        ['par-t3', 'Enrutamiento y GNS3', 'par', 3],
        ['gbd-t3', 'Definición de datos · DDL', 'gbd', 3],
      ].map(([id, name, subjectId, number]) => ({ ...item(id, name), subjectId, number })),
      tags: legacyNames.map(name => ({ ...item(legacyTagId(name), name), color: '#60a5fa' })),
    };
  }

  function readItems(values, limit, details = () => ({})) {
    const items = [];
    const seen = new Set();
    if (!Array.isArray(values)) return items;
    for (const item of values) {
      if (items.length >= limit) break;
      const name = label(item?.name);
      if (!validId(item?.id) || !name || seen.has(item.id)) continue;
      const fields = details(item);
      if (!fields) continue;
      items.push({ id: item.id, name, color: safeColor(item.color), archived: item.archived === true, ...fields });
      seen.add(item.id);
    }
    return items;
  }

  function normalizeCatalog(input) {
    if (!input || typeof input !== 'object') return defaultCatalog();
    const courses = readItems(input.courses, LIMITS.courses);
    const subjects = readItems(input.subjects, LIMITS.subjects, ({ courseId }) =>
      courses.some(course => course.id === courseId) ? { courseId } : null);
    const topics = readItems(input.topics, LIMITS.topics, ({ subjectId, number }) =>
      subjects.some(subject => subject.id === subjectId) && Number.isInteger(number) && number >= 1 && number <= 999
        ? { subjectId, number }
        : null);
    return {
      revision: Number.isSafeInteger(input.revision) && input.revision > 0 ? input.revision : 0,
      courses,
      subjects,
      topics,
      tags: readItems(input.tags, LIMITS.tags),
    };
  }

  function classificationOf(post) {
    const data = post?.classification;
    if (!data || typeof data !== 'object') {
      const id = legacyTagId(post?.tag);
      return { kind: 'entry', courseId: '', subjectId: '', topicId: '', tagIds: id ? [id] : [] };
    }
    const kind = data.kind === 'practice' ? 'practice' : 'entry';
    return {
      kind,
      courseId: kind === 'practice' ? safeId(data.courseId) : '',
      subjectId: kind === 'practice' ? safeId(data.subjectId) : '',
      topicId: kind === 'practice' ? safeId(data.topicId) : '',
      tagIds: Array.isArray(data.tagIds) ? [...new Set(data.tagIds.filter(validId))].slice(0, LIMITS.perPost) : [],
    };
  }

  function catalogWithLegacyTags(input, posts = []) {
    const catalog = normalizeCatalog(input);
    const ids = new Set(catalog.tags.map(tag => tag.id));
    for (const post of posts) {
      const name = label(post?.tag);
      const id = legacyTagId(name);
      if (!id || ids.has(id) || !classificationOf(post).tagIds.includes(id)) continue;
      catalog.tags.push({ id, name, color: '#60a5fa', archived: false });
      ids.add(id);
    }
    return catalog;
  }

  function tagsFor(post, catalog) {
    return classificationOf(post).tagIds.flatMap(id => {
      const tag = catalog.tags.find(item => item.id === id);
      if (tag) return [tag];
      const name = id === legacyTagId(post?.tag) && label(post?.tag);
      return name ? [{ id, name, color: '#60a5fa', archived: false }] : [];
    });
  }

  function practiceLocation(post, catalog) {
    const data = classificationOf(post);
    if (data.kind !== 'practice') return null;
    const course = catalog.courses.find(item => item.id === data.courseId);
    const subject = catalog.subjects.find(item => item.id === data.subjectId && item.courseId === course?.id);
    const topic = catalog.topics.find(item => item.id === data.topicId && item.subjectId === subject?.id);
    return course && subject && topic ? { course, subject, topic } : null;
  }

  function validateClassification(value, catalog) {
    if (value.kind === 'practice') {
      const course = catalog.courses.find(item => item.id === value.courseId);
      if (!course) return 'Elige el curso de esta práctica.';
      const subject = catalog.subjects.find(item => item.id === value.subjectId && item.courseId === course.id);
      if (!subject) return 'Elige una asignatura de este curso.';
      if (!catalog.topics.some(item => item.id === value.topicId && item.subjectId === subject.id)) {
        return 'Elige un tema de esta asignatura.';
      }
    }
    if (!Array.isArray(value.tagIds) || value.tagIds.length > LIMITS.perPost ||
        value.tagIds.some(id => !catalog.tags.some(item => item.id === id))) {
      return 'Revisa las etiquetas de esta publicación.';
    }
    return '';
  }

  function practiceUrl({ courseId = '', subjectId = '', topicId = '' } = {}) {
    const params = new URLSearchParams();
    if (validId(courseId)) params.set('curso', courseId);
    if (validId(subjectId)) params.set('asignatura', subjectId);
    if (validId(topicId)) params.set('tema', topicId);
    return '/practicas' + (params.size ? '?' + params : '');
  }

  const model = {
    DEFAULT_COURSE, LIMITS, defaultCatalog, normalizeCatalog, catalogWithLegacyTags,
    classificationOf, legacyTagId, tagsFor, practiceLocation, validateClassification, practiceUrl, safeColor,
  };
  if (typeof module === 'object' && module.exports) module.exports = model;
  else window.blogOrganization = model;
})();
