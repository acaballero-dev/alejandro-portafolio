import('./public-language.js');

(function () {
  const titleSuffix = ' · Alejandro Caballero';
  const sdk = 'https://www.gstatic.com/firebasejs/8.10.1/';

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  }

  async function loadDataService() {
    try {
      await loadScript(`${sdk}firebase-app.js`);
      await Promise.all([loadScript(`${sdk}firebase-auth.js`), loadScript(`${sdk}firebase-firestore.js`)]);
    } catch (error) {
      console.warn('Firebase no está disponible.', error);
    }
    await loadScript('/js/firebase-service.js');
    return window.blogDataService;
  }

  function markAsRead(id) {
    try {
      const readPosts = JSON.parse(localStorage.getItem('portfolio-read-posts') || '{}');
      localStorage.setItem('portfolio-read-posts', JSON.stringify({ ...readPosts, [id]: true }));
    } catch (_) {}
  }

  function showMissing(target) {
    target.innerHTML = '<h1>Artículo no encontrado</h1><p>Es posible que se haya borrado o que el enlace sea incorrecto.</p><a href="/blog">← Volver al blog</a>';
  }

  async function countVisit(id, target, dataService) {
    const db = dataService?.db;
    if (!db) return;
    const post = db.collection('posts').doc(id);
    const ref = post.collection('stats').doc('views');
    const meta = target.querySelector('.article-meta');
    let label;

    async function refreshCount() {
      const snapshot = await ref.get();
      if (!meta) return;
      const count = snapshot.exists ? snapshot.data().count : 0;
      if (!label) {
        label = document.createElement('span');
        meta.append(label);
      }
      label.textContent = `👁️ ${new Intl.NumberFormat('es-ES').format(count)} ${count === 1 ? 'visita' : 'visitas'}`;
    }

    try {
      await refreshCount();
      const user = await window.blogSocial.ensureAuth();
      const { FieldValue } = window.firebase.firestore;
      const batch = db.batch();
      batch.set(ref, { count: FieldValue.increment(1) }, { merge: true });
      batch.set(post.collection('viewCooldowns').doc(user.uid), { recordedAt: FieldValue.serverTimestamp() });
      await batch.commit();
      await refreshCount();
    } catch (error) {
      if (error.code !== 'permission-denied') console.warn('No se pudo actualizar el contador de visitas.', error);
    }
  }

  async function mountConversation(id, target, dataService) {
    try {
      if (!dataService) await loadDataService();
      import('https://cdn.jsdelivr.net/npm/emoji-picker-element@^1/index.js').catch(console.warn);
      await window.blogSocial.mount(id, target);
    } catch (error) {
      console.warn('No se pudo cargar la conversación del artículo.', error);
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const target = document.querySelector('[data-article]');
    if (!target || target.hasAttribute('data-article-missing')) return;
    const prerenderedId = target.dataset.postId;
    const id = prerenderedId || new URLSearchParams(window.location.search).get('id');
    if (!id) return showMissing(target);

    if (document.prerendering) {
      await new Promise((resolve) => document.addEventListener('prerenderingchange', resolve, { once: true }));
    }

    let dataService;
    try {
      if (prerenderedId) {
        window.blogRenderer.activateArticle(target, document.title.slice(0, -titleSuffix.length));
      } else {
        dataService = await loadDataService();
        const post = await dataService.getPostById(id);
        if (!post || (post.isPrivate && !await dataService.isAdmin())) return showMissing(target);
        const display = post.isPrivate ? await dataService.preparePrivateMedia(post) : post;
        let catalog;
        if (post.isPrivate && dataService.db && window.blogOrganization) {
          const stored = await dataService.db.collection('siteConfig').doc('blogOrganization').get().catch(() => null);
          catalog = window.blogOrganization.catalogWithLegacyTags(stored?.data(), [post]);
        }
        const resolved = window.blogProperties ? await window.blogProperties.resolveRelated(display, id => dataService.getPostById(id)) : display;
        window.blogRenderer.renderArticle(resolved, target, catalog);
        document.title = `${post.title || 'Artículo'}${titleSuffix}`;
        if (post.isPrivate) return;
      }
    } catch (error) {
      console.error(error);
      if (!prerenderedId) target.textContent = 'Error al cargar el artículo.';
      return;
    }

    markAsRead(id);
    if (!dataService) dataService = await loadDataService();
    countVisit(id, target, dataService);
    await mountConversation(id, target, dataService);
  });
})();
