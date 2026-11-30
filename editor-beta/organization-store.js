import { postVersion } from './publish.js';

const previewKey = 'asir_preview_blog_organization_v1';

export function createOrganizationStore(service, model, live) {
  const normalize = model.normalizeCatalog;
  const ref = () => service.db.collection('siteConfig').doc('blogOrganization');
  const nextRevision = (current, expected) => {
    if (current.revision !== expected) throw new Error('La organización cambió en otra pestaña. Vuelve a abrir el gestor y repite el cambio.');
    return current.revision + 1;
  };

  async function readCatalog() {
    if (!live) {
      try { return normalize(JSON.parse(localStorage.getItem(previewKey))); }
      catch { return model.defaultCatalog(); }
    }
    await service.requireAdmin();
    const snapshot = await ref().get({ source: 'server' });
    return normalize(snapshot.exists ? snapshot.data() : null);
  }

  async function saveCatalog(catalog, expected) {
    const next = normalize(catalog);
    for (const kind of ['courses', 'subjects', 'topics', 'tags']) {
      if (next[kind].length !== catalog[kind].length) throw new Error('Revisa los nombres, colores y vínculos de la organización.');
    }
    if (!live) {
      next.revision = nextRevision(await readCatalog(), expected);
      localStorage.setItem(previewKey, JSON.stringify(next));
      return next;
    }
    await service.requireAdmin();
    return service.db.runTransaction(async transaction => {
      const document = ref();
      const snapshot = await transaction.get(document);
      next.revision = nextRevision(normalize(snapshot.exists ? snapshot.data() : null), expected);
      transaction.set(document, next);
      return next;
    });
  }

  async function saveBatch(posts, value, catalogRevision, { keepTags = true } = {}) {
    if (!live) throw new Error('La clasificación de varias entradas está disponible en el editor publicado.');
    const ids = new Set(posts.map(post => post.id));
    if (!posts.length || posts.length > 50 || ids.size !== posts.length) throw new Error('Selecciona entre 1 y 50 publicaciones distintas.');
    await service.requireAdmin();
    return service.db.runTransaction(async transaction => {
      const catalogSnapshot = await transaction.get(ref());
      const current = normalize(catalogSnapshot.exists ? catalogSnapshot.data() : null);
      if (current.revision !== catalogRevision) throw new Error('La organización cambió. Vuelve a abrir el gestor.');
      const refs = posts.map(post => service.db.collection('posts').doc(post.id));
      const snapshots = await Promise.all(refs.map(document => transaction.get(document)));
      const results = snapshots.map((snapshot, index) => {
        const original = snapshot.exists ? snapshot.data() : null;
        if (!original || postVersion(original) !== postVersion(posts[index])) {
          throw new Error('Una entrada cambió mientras la seleccionabas. Vuelve a cargar la lista.');
        }
        const classification = model.classificationOf({
          classification: { ...value, tagIds: keepTags ? model.classificationOf(original).tagIds : value.tagIds },
        });
        const validationCatalog = model.catalogWithLegacyTags(current, [original]);
        const error = model.validateClassification(classification, validationCatalog);
        if (error) throw new Error(error);
        const updatedAt = new Date(Math.max(Date.now(), (Date.parse(original.updatedAt) || 0) + 1)).toISOString();
        return { id: posts[index].id, classification, updatedAt };
      });
      results.forEach(({ classification, updatedAt }, index) => transaction.update(refs[index], { classification, updatedAt }));
      return results;
    });
  }

  return { readCatalog, saveCatalog, saveBatch };
}
