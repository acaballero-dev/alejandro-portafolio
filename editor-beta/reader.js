import { createPreviewDataService, preparePreviewMedia } from './preview-storage.js';
import { convertWriterDraftBlocks, convertWriterPaperBlocks } from './writer-blocks.js';
import { createOrganizationStore } from './organization-store.js';

function readDraft(id) {
  try {
    const drafts = JSON.parse(localStorage.getItem('asir_editor_drafts_v2') || '[]');
    return drafts.find((draft) => draft.id === id);
  } catch {
    return null;
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  const live = document.body.dataset.editorReader === 'live';
  const article = document.querySelector('[data-article]');
  const parameters = new URLSearchParams(location.search);
  const draft = parameters.get('draft');
  const id = parameters.get('id');
  const back = new URL('editor.html', location.href);
  if (draft || id) back.searchParams.set(draft ? 'draft' : 'id', draft || id);
  const backLink = document.querySelector('.header-inner > a[href$="blog.html"]');
  if (backLink) {
    backLink.href = back.href;
    backLink.textContent = '← Volver al editor';
  }

  try {
    const service = live ? window.blogDataService : await createPreviewDataService(window.blogDataService);
    if (live && !await service.isAdmin()) throw new Error('Inicia sesión en el editor para ver este borrador.');
    let post = draft ? readDraft(draft) : id ? await service.getPostById(id) : null;
    if (!post) throw new Error('Esta copia no se encuentra en este navegador.');
    if (!live && post.betaPrivateSource && !await service.isConnectedAdmin()) throw new Error('Conecta tu cuenta para abrir esta copia privada.');
    if (!live) await preparePreviewMedia().catch(() => {});
    if (live) post = await service.preparePrivateMedia(post);
    document.title = `${post.title || 'Sin título'} · Vista previa`;
    const convertBlocks = draft ? convertWriterDraftBlocks : convertWriterPaperBlocks;
    const blocks = convertBlocks(post.blocks || post.content || []);
    const model = window.blogOrganization;
    const savedCatalog = model && await createOrganizationStore(service, model, live).readCatalog().catch(() => null);
    const catalog = model?.catalogWithLegacyTags(savedCatalog, [post]);
    const display = window.blogProperties ? await window.blogProperties.resolveRelated(post, id => service.getPostById(id)) : post;
    window.blogRenderer.renderArticle({ ...display, blocks }, article, catalog);
    if (!post.createdAt) {
      const date = article.querySelector('.article-meta > span:first-child');
      if (date) date.textContent = 'Borrador';
    }
    article.querySelectorAll('[data-article-back], a[href="blog.html"]').forEach((link) => {
      link.href = back.href;
      link.textContent = '← Volver al editor';
    });
    const bar = document.createElement('div');
    bar.className = 'beta-reader-banner';
    bar.textContent = 'Vista previa del borrador';
    article.prepend(bar);
  } catch (error) {
    const message = document.createElement('p');
    message.textContent = error.message;
    const link = document.createElement('a');
    link.href = back.href;
    link.textContent = '← Volver al editor';
    article.replaceChildren(message, link);
  }
});
