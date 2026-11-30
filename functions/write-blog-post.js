const { isDeepStrictEqual } = require('node:util');

const postKeys = new Set([
  'id', 'title', 'icon', 'coverImage', 'description', 'isPrivate', 'tag', 'readTime',
  'blocks', 'content', 'createdAt', 'updatedAt', 'hasLab', 'autoLaunchLab',
  'layoutWidth', 'toc', 'classification', 'properties', 'slug',
]);
const classificationKeys = new Set(['kind', 'courseId', 'subjectId', 'topicId', 'tagIds']);
const catalogId = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const previewMediaPath = '/_editor-beta-media/';
const maxDocumentBytes = 1024 * 1024;

const isMap = (value) => value != null && [Object.prototype, null].includes(Object.getPrototypeOf(value));
const isTextWithin = (value, limit) => typeof value === 'string' && [...value].length <= limit;
const isCatalogId = (value) => typeof value === 'string' && catalogId.test(value);

function validClassification(value) {
  if (!isMap(value) || Object.keys(value).length !== classificationKeys.size) return false;
  if (!Object.keys(value).every(key => classificationKeys.has(key))) return false;
  const { kind, courseId, subjectId, topicId, tagIds } = value;
  const coordinates = [courseId, subjectId, topicId];
  const validCoordinates = kind === 'entry'
    ? coordinates.every(id => id === '')
    : kind === 'practice' && coordinates.every(isCatalogId);
  return validCoordinates && Array.isArray(tagIds) && tagIds.length <= 12 &&
    new Set(tagIds).size === tagIds.length && tagIds.every(isCatalogId);
}

function validPost(post, validSlug) {
  if (!isMap(post) || !Object.keys(post).every(key => postKeys.has(key))) return false;
  const { id, title, tag, isPrivate, blocks, classification } = post;
  return isTextWithin(id, 512) && id !== '' && !/\/|^\.{1,2}$|^__.*__$/.test(id) && Buffer.byteLength(id) <= 1500 &&
    isTextWithin(title, 200) && isTextWithin(tag, 50) && typeof isPrivate === 'boolean' &&
    Array.isArray(blocks) && blocks.length > 0 && blocks.length <= 1000 &&
    (!Object.hasOwn(post, 'slug') || validSlug(post.slug)) &&
    (!Object.hasOwn(post, 'classification') || validClassification(classification));
}

function createWriteBlogPost({ db, adminEmail, properties, publishPost, validSlug, HttpsError }) {
  const service = { db, isAdmin: async () => true, reserveSlugs: true };
  return async ({ auth, data }) => {
    if (!auth) throw new HttpsError('unauthenticated', 'Inicia sesión para guardar la entrada.');
    if (auth.token?.email_verified !== true || auth.token.email !== adminEmail) {
      throw new HttpsError('permission-denied', 'Solo el administrador puede guardar publicaciones.');
    }

    if (!isMap(data) || Object.keys(data).length !== 2 ||
        !Object.hasOwn(data, 'post') || !Object.hasOwn(data, 'expectedVersion') ||
        (data.expectedVersion !== null && typeof data.expectedVersion !== 'string') || !validPost(data.post, validSlug)) {
      throw new HttpsError('invalid-argument', 'Los datos de la publicación no son válidos.');
    }
    const { post, expectedVersion } = data;
    if (Buffer.byteLength(JSON.stringify(post)) >= maxDocumentBytes) {
      throw new HttpsError('invalid-argument', 'La entrada supera el tamaño que admite Firebase. Divide la práctica en dos entradas.');
    }
    if (JSON.stringify([post.coverImage, post.blocks, post.properties]).includes(previewMediaPath)) {
      throw new HttpsError('invalid-argument', 'Vuelve a añadir en el editor publicado los archivos que proceden de la vista previa.');
    }
    if (Object.hasOwn(post, 'properties') &&
        (!isMap(post.properties) || !isDeepStrictEqual(post.properties, properties.normalize(post.properties)))) {
      throw new HttpsError('invalid-argument', 'Los datos de la ficha no son válidos.');
    }

    let saved;
    try {
      saved = await publishPost(service, post, expectedVersion);
    } catch (error) {
      if (['failed-precondition', 'invalid-argument', 'already-exists'].includes(error?.code)) {
        throw new HttpsError(error.code, error.message);
      }
      throw error;
    }
    const createdAt = saved.createdAt;
    return { post: typeof createdAt?.toDate === 'function'
      ? { ...saved, createdAt: createdAt.toDate().toISOString() }
      : saved };
  };
}

module.exports = { createWriteBlogPost };
