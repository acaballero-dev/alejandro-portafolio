import routes from '../js/blog-routes.js';

export function postVersion(post) {
  const updated = post?.updatedAt;
  const seconds = updated?.seconds ?? updated?._seconds;
  const nanoseconds = updated?.nanoseconds ?? updated?._nanoseconds;
  if (Number.isInteger(seconds) && Number.isInteger(nanoseconds)) return JSON.stringify({ seconds, nanoseconds });
  return updated == null ? '' : JSON.stringify(updated);
}

function comparableJson(value) {
  return JSON.stringify(value, (_key, item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
    return Object.fromEntries(Object.entries(item).sort(([first], [second]) => first.localeCompare(second)));
  });
}

export async function publishPost(service, post, expectedVersion, { serverValidation = false } = {}) {
  if (!service.db || !await service.isAdmin()) throw new Error('Inicia sesión para guardar la entrada en Firebase.');
  if (post.blocks.length > 1000) throw new Error('La entrada supera los 1.000 bloques. Divide la práctica en dos entradas.');
  if ([...post.title].length > 200) throw new Error('Acorta el título a 200 caracteres antes de guardar.');
  if (JSON.stringify([post.coverImage, post.blocks, post.properties]).includes('/_editor-beta-media/')) {
    throw new Error('Esta entrada contiene archivos de la vista previa. Vuelve a añadirlos en el editor publicado para subirlos a Storage.');
  }
  if (service.commitPost) return service.commitPost(post, expectedVersion);
  if (Object.hasOwn(post, 'slug') && !routes.validSlug(post.slug)) {
    throw Object.assign(new Error('La URL debe usar letras minúsculas, números y guiones, con un máximo de 80 caracteres.'), { code: 'invalid-argument' });
  }

  const ref = service.db.collection('posts').doc(post.id);
  return service.db.runTransaction(async (transaction) => {
    const document = await transaction.get(ref);
    const previous = document.exists ? document.data() : null;
    const reservations = [];
    let slug = post.slug;
    if (service.reserveSlugs) {
      const explicit = Object.hasOwn(post, 'slug');
      slug = explicit ? post.slug : routes.validSlug(previous?.slug) ? previous.slug : routes.slugify(post.title) || 'articulo';
      const slugs = service.db.collection('postSlugs');
      const conflict = () => Object.assign(new Error('Esta URL ya está reservada por otra publicación. Elige otra URL.'), { code: 'already-exists' });
      const readReservation = async value => {
        const reference = slugs.doc(value);
        const snapshot = await transaction.get(reference);
        const owner = snapshot.exists ? snapshot.data()?.postId : null;
        if (!snapshot.exists) reservations.push(reference);
        return snapshot.exists && owner !== post.id;
      };
      if (routes.validSlug(previous?.slug) && previous.slug !== slug && await readReservation(previous.slug)) throw conflict();
      const base = slug;
      // The document ID stays stable; its encoded bytes make title collisions deterministic.
      const suffix = Array.from(new TextEncoder().encode(post.id)).reduce((hash, byte) => Math.imul(hash ^ byte, 16777619) >>> 0, 2166136261).toString(36);
      let attempt = 0;
      while (await readReservation(slug)) {
        if (explicit || routes.validSlug(previous?.slug) || attempt >= 100) throw conflict();
        const ending = '-' + suffix + (attempt ? '-' + attempt : '');
        slug = base.slice(0, 80 - ending.length).replace(/-+$/g, '') + ending;
        attempt++;
      }
    }
    const incoming = service.reserveSlugs ? { ...post, slug } : post;
    const requestedFields = Object.entries(incoming).filter(([key]) => !['createdAt', 'updatedAt', 'content'].includes(key));
    if (previous && requestedFields.every(([key, value]) => comparableJson(previous[key]) === comparableJson(value))) {
      for (const reference of reservations) transaction.set(reference, { postId: post.id });
      return previous;
    }
    if (expectedVersion == null ? previous : !previous || postVersion(previous) !== expectedVersion) {
      throw Object.assign(new Error('La entrada cambió desde que empezaste a editar. Tus cambios siguen en Borradores.'), { code: 'failed-precondition' });
    }
    const previousStamp = previous?.updatedAt;
    const previousTime = previousStamp?.toMillis?.() ?? (typeof previousStamp === 'number' ? previousStamp : Date.parse(previousStamp));
    const now = new Date(Math.max(Date.now(), Number.isFinite(previousTime) ? previousTime + 1 : 0)).toISOString();
    const saved = {
      ...previous,
      ...incoming,
      createdAt: previous?.createdAt ?? now,
      updatedAt: now,
    };
    delete saved.content;
    if (new TextEncoder().encode(JSON.stringify(saved)).length >= 1024 * 1024) {
      throw new Error('La entrada supera el tamaño que admite Firebase. Divide la práctica en dos entradas.');
    }
    for (const reference of reservations) transaction.set(reference, { postId: post.id });
    transaction.set(ref, saved);
    return saved;
  });
}

