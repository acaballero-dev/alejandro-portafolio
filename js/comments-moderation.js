(function () {
  const target = document.getElementById('comments-moderation');
  const service = window.blogDataService;
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#039;' }[c]));
  const millis = (v) => v && typeof v.toMillis === 'function' ? v.toMillis() : new Date(v || 0).getTime();
  function summarize(rows) { return rows.reduce((s, r) => { s.reactions++; s[r.scope === 'comment' ? 'commentReactions' : 'postReactions']++; return s; }, { comments: 0, reactions: 0, postReactions: 0, commentReactions: 0 }); }
  function filterRows(rows, filters = {}) {
    const q = String(filters.query || '').trim().toLowerCase();
    return rows.filter((r) => { const d = r.data || {}; const hay = [d.displayName, d.text, r.post && r.post.title].join(' ').toLowerCase(); return (!q || hay.includes(q)) && (!filters.status || filters.status === 'all' || d.status === filters.status); }).sort((a, b) => filters.sort === 'oldest' ? millis(a.data.createdAt) - millis(b.data.createdAt) : millis(b.data.createdAt) - millis(a.data.createdAt));
  }
  window.commentsModeration = { __test: { summarize, filterRows } };
  if (!target || !service) return;
  const state = { comments: [], reactions: [], query: '', status: 'all', sort: 'newest', view: 'comments' };
  const action = (label, name, danger) => `<button type="button" class="btn-secondary btn-sm ${danger ? 'moderation-danger' : ''}" data-action="${name}">${label}</button>`;
  async function loadData() {
    const posts = await service.getPosts({ includePrivate: true });
    const rows = await Promise.all(posts.map(async (post) => {
      if (!service.db) return { comments: [], reactions: [] };
      const ref = service.db.collection('posts').doc(post.id);
      const [commentsSnap, postReactions] = await Promise.all([ref.collection('comments').get(), ref.collection('reactions').get()]);
      const comments = commentsSnap.docs.map((doc) => ({ post, id: doc.id, data: doc.data() }));
      const commentReactions = await Promise.all(comments.map(async (comment) => { const snap = await ref.collection('comments').doc(comment.id).collection('reactions').get(); return snap.docs.map((doc) => ({ scope: 'comment', post, comment, id: doc.id, data: doc.data() })); }));
      return { comments, reactions: postReactions.docs.map((doc) => ({ scope: 'post', post, id: doc.id, data: doc.data() })).concat(...commentReactions) };
    }));
    return { comments: rows.flatMap((r) => r.comments), reactions: rows.flatMap((r) => r.reactions) };
  }
  function renderComments(rows) {
    if (!rows.length) return '<p class="moderation-empty">No hay comentarios que coincidan.</p>';
    return rows.map(({ post, id, data }) => `<article class="moderation-card" data-comment-id="${esc(id)}" data-post-id="${esc(post.id)}"><div class="moderation-card-head"><strong>${esc(data.displayName || 'Usuario')}</strong><span class="moderation-status">${esc(data.status || 'published')}</span></div><p>${esc(data.text)}</p><div class="moderation-meta">${esc(post.title)} · ${new Date(millis(data.createdAt)).toLocaleString('es-ES')}</div><div class="moderation-actions">${data.status === 'hidden' ? action('Mostrar', 'publish') : action('Ocultar', 'hide')}${action('Eliminar comentario', 'delete-comment', true)}</div></article>`).join('');
  }
  function renderReactions(rows) {
    if (!rows.length) return '<p class="moderation-empty">No hay reacciones que coincidan.</p>';
    return rows.map((r) => `<article class="moderation-card" data-reaction-id="${esc(r.id)}" data-reaction-scope="${r.scope}" data-post-id="${esc(r.post.id)}" ${r.comment ? `data-comment-id="${esc(r.comment.id)}"` : ''}><div class="moderation-card-head"><strong>${esc(r.data.type || 'Reacción')}</strong><span class="moderation-status">${esc(r.data.uid || 'usuario')}</span></div><div class="moderation-meta">${esc(r.comment ? `Comentario de ${r.comment.data.displayName || 'usuario'} · ${r.post.title}` : `Artículo · ${r.post.title}`)}</div><div class="moderation-actions">${action('Quitar reacción', 'delete-reaction', true)}</div></article>`).join('');
  }
  function render() {
    const sum = summarize(state.reactions), comments = filterRows(state.comments, state), reactions = state.reactions.filter((r) => !state.query || [r.data.type, r.data.uid, r.post.title, r.comment && r.comment.data.displayName].join(' ').toLowerCase().includes(state.query.toLowerCase()));
    target.innerHTML = `<div class="moderation-toolbar"><div><strong>Centro de moderación</strong><span>${state.view === 'comments' ? comments.length : reactions.length} resultados</span></div><div class="moderation-filters"><input type="search" data-filter="query" value="${esc(state.query)}" placeholder="Buscar comentario, usuario o artículo…" aria-label="Buscar"><select data-filter="status" aria-label="Filtrar estado"><option value="all" ${state.status === 'all' ? 'selected' : ''}>Todos los estados</option><option value="published" ${state.status === 'published' ? 'selected' : ''}>Publicados</option><option value="hidden" ${state.status === 'hidden' ? 'selected' : ''}>Ocultos</option></select><select data-filter="sort" aria-label="Ordenar"><option value="newest" ${state.sort === 'newest' ? 'selected' : ''}>Más recientes</option><option value="oldest" ${state.sort === 'oldest' ? 'selected' : ''}>Más antiguos</option></select></div></div><div class="moderation-summary"><div><strong>${state.comments.length}</strong><span>comentarios</span></div><div><strong>${sum.reactions}</strong><span>reacciones</span></div><div><strong>${sum.postReactions}</strong><span>en artículos</span></div><div><strong>${sum.commentReactions}</strong><span>en comentarios</span></div></div><div class="moderation-tabs"><button data-view="comments" class="${state.view === 'comments' ? 'active' : ''}">Comentarios <b>${comments.length}</b></button><button data-view="reactions" class="${state.view === 'reactions' ? 'active' : ''}">Reacciones <b>${reactions.length}</b></button></div><div class="moderation-list">${state.view === 'comments' ? renderComments(comments) : renderReactions(reactions)}</div>`;
    bind();
  }
  async function apply(button) {
    const card = button.closest('.moderation-card'), post = service.db.collection('posts').doc(card.dataset.postId);
    if (button.dataset.action === 'delete-reaction') { const ref = card.dataset.reactionScope === 'post' ? post.collection('reactions').doc(card.dataset.reactionId) : post.collection('comments').doc(card.dataset.commentId).collection('reactions').doc(card.dataset.reactionId); await ref.delete(); }
    else if (button.dataset.action === 'delete-comment') { const ref = post.collection('comments').doc(card.dataset.commentId), snap = await ref.collection('reactions').get(), batch = service.db.batch(); snap.forEach((doc) => batch.delete(doc.ref)); batch.delete(ref); await batch.commit(); }
    else await post.collection('comments').doc(card.dataset.commentId).update({ status: button.dataset.action === 'publish' ? 'published' : 'hidden' });
  }
  function bind() {
    target.querySelectorAll('[data-filter]').forEach((el) => el.addEventListener('change', () => { state[el.dataset.filter] = el.value; render(); }));
    target.querySelector('[data-filter="query"]')?.addEventListener('input', (e) => { state.query = e.target.value; render(); });
    target.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => { state.view = b.dataset.view; render(); }));
    target.querySelectorAll('[data-action]').forEach((b) => b.addEventListener('click', async () => { b.disabled = true; try { Object.assign(state, await apply(b).then(loadData)); render(); } catch (e) { b.disabled = false; alert(`No se pudo aplicar el cambio: ${e.message || e}`); } }));
  }
  async function init() { if (!await service.isAdmin().catch(() => false)) { target.innerHTML = '<p class="moderation-empty">Inicia sesión como administrador para moderar.</p>'; return; } target.innerHTML = '<p class="moderation-empty">Cargando moderación…</p>'; try { Object.assign(state, await loadData()); render(); } catch (e) { target.innerHTML = `<p class="moderation-empty moderation-error">No se pudo cargar la moderación: ${esc(e.message || e)}</p>`; } }
  init();
  if (service.auth) service.auth.onAuthStateChanged(init);
})();
