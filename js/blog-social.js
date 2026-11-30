(function () {
  const IDENTITY_KEY = 'portfolio-anonymous-identity';
  const REACTION_TYPES = ['👍', '❤️', '🔥', '💡'];
  const COMMENT_REACTION_SLOTS = [1, 2, 3, 4, 5];
  const COMMENT_REACTION_LIMIT = 'Puedes añadir hasta cinco reacciones por comentario.';
  const COMMENT_COOLDOWN_SECONDS = 30;
  const adjectives = ['Rayo', 'Pixel', 'Nube', 'Chispa', 'Marea', 'Eco'];
  const colors = ['Azul', 'Verde', 'Morado', 'Naranja', 'Turquesa', 'Rojo'];
  let guestIdentity;
  let guestSignIn;

  const escapeHtml = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c]));
  const avatarUrl = (seed) => `https://api.dicebear.com/10.x/bottts/svg?seed=${encodeURIComponent(seed)}&backgroundColor=09090b`;
  const reactionDocKey = (uid, reaction) => `${uid}_${encodeURIComponent(reaction).replace(/%/g, '_')}`;
  const toMillis = (value) => value && typeof value.toMillis === 'function' ? value.toMillis() : new Date(value || 0).getTime();

  // Emoji picker config
  const REACTION_PICKER_VARIANT = 'dark';

  function nextOptimisticState(state, reaction) {
    const counts = { ...(state.counts || {}) };
    const selected = Array.isArray(state.selected) ? [...state.selected] : (state.selected ? [state.selected] : []);
    if (selected.includes(reaction)) {
      counts[reaction] = Math.max(0, Number(counts[reaction] || 0) - 1);
      return { counts, selected: selected.filter((type) => type !== reaction) };
    }
    counts[reaction] = Number(counts[reaction] || 0) + 1;
    return { counts, selected: [...selected, reaction] };
  }

  function createReactionQueue(state) {
    return { confirmed: state, pending: new Map(), running: false };
  }

  function queueReaction(queue, reaction, selected) {
    queue.pending.set(reaction, selected);
  }

  function getIdentity() {
    if (guestIdentity) return guestIdentity;
    try {
      const saved = JSON.parse(localStorage.getItem(IDENTITY_KEY) || 'null');
      if (typeof saved?.id === 'string' && typeof saved.name === 'string') {
        guestIdentity = saved;
        return guestIdentity;
      }
    } catch (_) {}
    const id = Math.random().toString(36).slice(2, 8).toUpperCase();
    guestIdentity = {
      id: `anon_${id}`,
      name: `${adjectives[Math.floor(Math.random() * adjectives.length)]} ${colors[Math.floor(Math.random() * colors.length)]} ${Math.floor(1000 + Math.random() * 9000)}`
    };
    try { localStorage.setItem(IDENTITY_KEY, JSON.stringify(guestIdentity)); } catch (_) {}
    return guestIdentity;
  }

  async function currentUser() {
    const service = window.blogDataService;
    if (!service || !service.auth) return null;
    await service.authReady;
    return service.auth.currentUser || null;
  }

  async function ensureAuth() {
    const user = await currentUser();
    if (user) return user;
    const auth = window.blogDataService?.auth;
    if (!auth) throw new Error('Firebase Auth no está disponible.');
    if (!guestSignIn) {
      guestSignIn = auth.signInAnonymously().then(({ user }) => user).finally(() => { guestSignIn = null; });
    }
    return guestSignIn;
  }

  async function getAuthorIdentity(user) {
    if (user && !user.isAnonymous && await window.blogDataService?.isAdmin?.()) {
      return { id: user.uid, name: 'Alejandro Caballero', admin: true };
    }
    return getIdentity();
  }

  function postReference(postId) {
    const db = window.blogDataService?.db;
    if (!db) throw new Error('Firebase no está disponible.');
    return db.collection('posts').doc(postId);
  }

  function serverTimestamp() {
    return window.firebase.firestore.FieldValue.serverTimestamp();
  }

  async function readComments(postId) {
    const snap = await postReference(postId).collection('comments').where('status', '==', 'published').get();
    return snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })).sort((a, b) => toMillis(a.createdAt) - toMillis(b.createdAt));
  }

  async function writeComment(postId, text, parentId = null) {
    const clean = String(text || '').trim();
    if (!clean || clean.length > 1000) throw new Error('El comentario debe tener entre 1 y 1000 caracteres.');
    let cooldown;
    try {
      const comments = postReference(postId).collection('comments');
      const user = await ensureAuth();
      const identity = await getAuthorIdentity(user);
      const data = { authorUid: user.uid, displayName: identity.name, avatarSeed: identity.id, text: clean, parentId: parentId || null, status: 'published', createdAt: serverTimestamp() };
      const ref = comments.doc();
      if (identity.admin) {
        data.authorRole = 'admin';
        await ref.set(data);
      } else {
        const db = window.blogDataService.db;
        cooldown = db.collection('commentCooldowns').doc(user.uid);
        const batch = db.batch();
        batch.set(ref, data);
        batch.set(cooldown, { postId, commentId: ref.id, recordedAt: serverTimestamp() });
        await batch.commit();
      }
      return { ...data, id: ref.id, createdAt: new Date() };
    } catch (error) {
      if (cooldown && error.code === 'permission-denied') {
        const marker = await cooldown.get().catch(() => null);
        const elapsed = Date.now() - toMillis(marker?.data()?.recordedAt);
        if (elapsed >= 0 && elapsed < COMMENT_COOLDOWN_SECONDS * 1000) {
          throw new Error(`Espera ${COMMENT_COOLDOWN_SECONDS} segundos entre comentarios.`);
        }
      }
      console.warn('No se pudo publicar el comentario:', error.code || error.name);
      throw new Error('No se pudo publicar el comentario. Inténtalo de nuevo.');
    }
  }

  async function setReaction(postId, target, reaction, selected) {
    const isPost = target === 'post';
    if (typeof reaction !== 'string' || !reaction || Array.from(reaction).length > 16 || (isPost && !REACTION_TYPES.includes(reaction))) {
      throw new Error('La reacción no es válida.');
    }
    const post = postReference(postId);
    const user = await ensureAuth();
    const collection = isPost ? post.collection('reactions') : post.collection('comments').doc(target).collection('reactions');
    const emojiRef = collection.doc(reactionDocKey(user.uid, reaction));
    const slots = isPost ? [emojiRef] : COMMENT_REACTION_SLOTS.map((slot) => collection.doc(`${user.uid}_emoji_${slot}`));
    const legacy = isPost ? [collection.doc(user.uid)] : [collection.doc(user.uid), emojiRef];
    return window.blogDataService.db.runTransaction(async (transaction) => {
      const [current, old] = await Promise.all([
        Promise.all(slots.map((ref) => transaction.get(ref))),
        Promise.all(legacy.map((ref) => transaction.get(ref)))
      ]);
      const matches = (doc) => doc.exists && doc.data().uid === user.uid && doc.data().type === reaction;
      const keep = current.find(matches);
      const oldMatches = old.filter(matches);
      const shouldSelect = selected ?? !(keep || oldMatches.length);
      if (!shouldSelect) {
        for (const doc of current.filter(matches).concat(oldMatches)) transaction.delete(doc.ref);
        return false;
      }
      if (!keep) {
        const available = current.find((doc) => !doc.exists);
        if (!available) {
          if (oldMatches.length) return true;
          throw new Error(COMMENT_REACTION_LIMIT);
        }
        transaction.set(available.ref, { uid: user.uid, type: reaction, createdAt: serverTimestamp() });
      }
      for (const doc of oldMatches) transaction.delete(doc.ref);
      return true;
    });
  }

  function toggleReaction(postId, target, reaction) {
    return setReaction(postId, target, reaction);
  }

  async function readPostReactions(postId) {
    const counts = Object.fromEntries(REACTION_TYPES.map((type) => [type, 0]));
    const [user, snapshot] = await Promise.all([currentUser(), postReference(postId).collection('reactions').get()]);
    const selected = new Set();
    snapshot.forEach((doc) => {
      const { type, uid } = doc.data();
      if (!REACTION_TYPES.includes(type)) return;
      counts[type]++;
      if (uid === user?.uid) selected.add(type);
    });
    return { counts, selected: [...selected] };
  }

  function readButtonState(container) {
    const counts = {};
    container.querySelectorAll('[data-reaction]').forEach((button) => {
      const count = button.querySelector('[data-reaction-count]');
      counts[button.dataset.reaction] = Number(count ? count.textContent : 0) || 0;
    });
    let selected = [];
    try { selected = JSON.parse(container.dataset.selected || '[]'); } catch (_) {}
    return { counts, selected: Array.isArray(selected) ? selected : (selected ? [selected] : []) };
  }

  function renderReactionState(container, state) {
    const selected = Array.isArray(state.selected) ? state.selected : (state.selected ? [state.selected] : []);
    container.dataset.selected = JSON.stringify(selected);
    container.querySelectorAll('[data-reaction]').forEach((button) => {
      const count = button.querySelector('[data-reaction-count]');
      if (count) count.textContent = String(state.counts[button.dataset.reaction] || 0);
      const isSelected = selected.includes(button.dataset.reaction);
      button.classList.toggle('selected', isSelected);
      button.setAttribute('aria-pressed', String(isSelected));
    });
  }

  function showReactionFeedback(button, delta) {
    const count = button.querySelector('[data-reaction-count]');
    button.classList.remove('reaction-pop-target');
    void button.offsetWidth;
    button.classList.add('reaction-pop-target');
    const feedback = document.createElement('span');
    feedback.className = 'blog-reaction-feedback';
    feedback.textContent = delta > 0 ? '+1' : '−1';
    if (delta < 0) feedback.style.color = '#ef4444';
    feedback.setAttribute('aria-hidden', 'true');
    button.appendChild(feedback);
    if (count) {
      count.classList.remove('reaction-count-bump');
      void count.offsetWidth;
      count.classList.add('reaction-count-bump');
    }
    window.setTimeout(() => feedback.remove(), 850);
  }

  function showReactionError(container, message = 'No se pudo guardar la reacción. Inténtalo de nuevo.') {
    let status = container.querySelector('[data-reaction-status]');
    if (!status) {
      status = document.createElement('span');
      status.dataset.reactionStatus = 'true';
      status.className = 'blog-reaction-status';
      status.setAttribute('role', 'status');
      container.appendChild(status);
    }
    status.textContent = message;
    window.setTimeout(() => { status.textContent = ''; }, 3000);
  }

  function buildCommentTree(comments, parentId = null) {
    return comments
      .filter((comment) => (comment.parentId || null) === parentId)
      .map((comment) => ({ ...comment, children: buildCommentTree(comments, comment.id) }));
  }

  function renderComment(comment, depth = 0) {
    const avatar = comment.authorRole === 'admin'
      ? `<span class="blog-comment-avatar blog-comment-avatar-admin" aria-label="Avatar de Alejandro Caballero">AC</span>`
      : `<img class="blog-comment-avatar" src="${avatarUrl(comment.avatarSeed || comment.authorUid || comment.displayName)}" alt="Avatar de ${escapeHtml(comment.displayName)}">`;
    const children = comment.children || [];
    const collapseButton = children.length ? `<button type="button" data-comment-collapse aria-expanded="true" data-reply-count="${children.length}">− ${children.length} respuestas</button>` : '';
    return `<article class="blog-comment ${depth ? 'blog-comment-reply' : ''}" data-comment-id="${escapeHtml(comment.id)}" data-depth="${depth}">${avatar}<div class="blog-comment-body"><div><strong>${escapeHtml(comment.displayName)}</strong><span class="blog-comment-time">${new Date(toMillis(comment.createdAt)).toLocaleDateString('es-ES')}</span></div><p>${escapeHtml(comment.text)}</p><div class="blog-comment-actions" data-comment-actions><button type="button" class="blog-comment-emoji-trigger" data-comment-emoji aria-label="Añadir reacción" aria-expanded="false">+</button><button type="button" data-comment-reply>Responder</button>${collapseButton}</div><div class="blog-comment-replies">${children.map((child) => renderComment(child, depth + 1)).join('')}</div></div></article>`;
  }

  async function mount(postId, target) {
    if (!postId || !target) return;
    const identity = await getAuthorIdentity(await currentUser());
    const formAvatar = identity.admin
      ? `<span class="blog-comment-avatar blog-comment-avatar-admin" aria-label="Avatar de Alejandro Caballero">AC</span>`
      : `<img class="blog-comment-avatar" src="${avatarUrl(identity.id)}" alt="Avatar de ${escapeHtml(identity.name)}">`;
    target.insertAdjacentHTML('beforeend', `<section class="blog-social" aria-label="Conversación del artículo"><div class="blog-social-heading"><h2>Conversación</h2><span data-comment-count>0 comentarios</span></div><div class="blog-reactions" data-post-reactions><span>¿Te ha servido?</span>${REACTION_TYPES.map((type) => `<button type="button" data-reaction="${type}" data-post-reaction="${type}" aria-pressed="false">${type} <b data-reaction-count>0</b></button>`).join('')}</div><form class="blog-comment-form">${formAvatar}<div class="blog-comment-form-main"><textarea maxlength="1000" required placeholder="Escribe una idea, pregunta o experiencia..."></textarea><div><span>Comentas como <strong>${escapeHtml(identity.name)}</strong></span><button type="submit">Publicar</button></div></div></form><div class="blog-comments-list" data-comments-list></div></section>`);
    const social = target.querySelector('.blog-social');
    const list = social.querySelector('[data-comments-list]');

    // Emoji picker singleton
    let emojiPicker = null;
    let closeEmojiPicker;

    function createEmojiPicker() {
      if (emojiPicker) return emojiPicker;
      const picker = document.createElement('emoji-picker');
      picker.className = 'blog-emoji-picker';
      picker.setAttribute('data-variant', REACTION_PICKER_VARIANT);
      picker.setAttribute('style', 'position: absolute; z-index: 100; display: none; --emoji-size: 28px; --emoji-padding: 8px; --category-button-size: 28px; --num-columns: 8;');
      document.body.appendChild(picker);
      emojiPicker = picker;
      return picker;
    }

    function showEmojiPicker(button, commentId) {
      const isOpen = button.getAttribute('aria-expanded') === 'true';
      closeEmojiPicker?.();
      if (isOpen) return;
      const picker = createEmojiPicker();
      const rect = button.getBoundingClientRect();
      picker.style.left = `${rect.left + window.scrollX}px`;
      picker.style.top = `${rect.bottom + window.scrollY + 4}px`;
      picker.style.display = 'block';
      button.setAttribute('aria-expanded', 'true');

      function closeOnOutsideClick(e) {
        if (!picker.contains(e.target) && !button.contains(e.target)) closeEmojiPicker();
      }

      async function chooseEmoji(e) {
        const emoji = e.detail?.unicode || e.detail?.emoji?.unicode || e.detail;
        if (typeof emoji !== 'string' || !emoji) return;
        closeEmojiPicker();
        button.disabled = true;
        try {
          const selected = await toggleReaction(postId, commentId, emoji);
          button.textContent = selected ? emoji : '+';
          button.classList.toggle('selected', selected);
          showReactionFeedback(button, selected ? 1 : -1);
        } catch (error) {
          const message = error.message === COMMENT_REACTION_LIMIT ? COMMENT_REACTION_LIMIT : undefined;
          showReactionError(button.closest('[data-comment-actions]'), message);
        } finally {
          button.disabled = false;
        }
      }

      closeEmojiPicker = () => {
        picker.removeEventListener('emoji-click', chooseEmoji);
        document.removeEventListener('click', closeOnOutsideClick);
        picker.style.display = 'none';
        button.setAttribute('aria-expanded', 'false');
        closeEmojiPicker = null;
      };
      picker.addEventListener('emoji-click', chooseEmoji);
      document.addEventListener('click', closeOnOutsideClick);
    }

    const processReactionQueue = async (queue, container) => {
      if (queue.running) return;
      queue.running = true;
      container.setAttribute('aria-busy', 'true');
      let failed = false;
      while (queue.pending.size) {
        const [reaction, selected] = queue.pending.entries().next().value;
        queue.pending.delete(reaction);
        try {
          await setReaction(postId, 'post', reaction, selected);
          if (queue.confirmed.selected.includes(reaction) !== selected) queue.confirmed = nextOptimisticState(queue.confirmed, reaction);
        } catch (error) {
          failed = true;
          console.warn('No se pudo guardar la reacción:', error.code || error.name);
        }
        if (!queue.pending.size) {
          try { queue.confirmed = await readPostReactions(postId); } catch (_) {}
          if (!queue.pending.size) renderReactionState(container, queue.confirmed);
        }
      }
      queue.running = false;
      container.setAttribute('aria-busy', 'false');
      if (failed) showReactionError(container);
    };

    const bindReaction = (button, queue, container) => {
      button.addEventListener('click', () => {
        const reaction = button.dataset.reaction;
        const previous = readButtonState(container);
        const next = nextOptimisticState(previous, reaction);
        const delta = (next.counts[reaction] || 0) - (previous.counts[reaction] || 0);
        renderReactionState(container, next);
        showReactionFeedback(button, delta);
        queueReaction(queue, reaction, next.selected.includes(reaction));
        processReactionQueue(queue, container);
      });
    };

    const hydratePostReaction = async () => {
      const postReactions = social.querySelector('[data-post-reactions]');
      try {
        renderReactionState(postReactions, await readPostReactions(postId));
      } catch (error) {
        showReactionError(postReactions, 'No se pudieron cargar las reacciones.');
      }
      const queue = createReactionQueue(readButtonState(postReactions));
      postReactions.querySelectorAll('[data-reaction]').forEach((button) => bindReaction(button, queue, postReactions));
    };

    const showCommentError = (form, error) => {
      let status = form.querySelector('[data-comment-status]');
      if (!status) {
        status = document.createElement('span');
        status.dataset.commentStatus = 'true';
        status.className = 'blog-comment-status';
        status.setAttribute('role', 'status');
        (form.querySelector('.blog-comment-form-main') || form).appendChild(status);
      }
      status.textContent = error.message || 'No se pudo publicar el comentario.';
    };

    const bindCollapseButton = (button) => {
      button.addEventListener('click', () => {
        const row = button.closest('[data-comment-id]');
        const replies = row.querySelector(':scope > .blog-comment-body > .blog-comment-replies');
        const expanded = button.getAttribute('aria-expanded') === 'true';
        button.setAttribute('aria-expanded', String(!expanded));
        replies.hidden = expanded;
        const count = button.dataset.replyCount || '0';
        button.textContent = `${expanded ? '+' : '−'} ${count} respuestas`;
      });
    };

    const bindEmojiButton = (button) => {
      button.addEventListener('click', () => {
        const row = button.closest('[data-comment-id]');
        const commentId = row.dataset.commentId;
        showEmojiPicker(button, commentId);
      });
    };

    const bindReplyButton = (button) => {
      button.addEventListener('click', () => {
        const row = button.closest('[data-comment-id]');
        if (row.querySelector(':scope > .blog-comment-body > .blog-reply-form')) return;
        const form = document.createElement('form');
        form.className = 'blog-reply-form';
        form.innerHTML = '<textarea maxlength="1000" required placeholder="Responder..."></textarea><button type="submit">Responder</button>';
        row.querySelector(':scope > .blog-comment-body').appendChild(form);
        form.querySelector('textarea').focus();
        form.addEventListener('submit', async (event) => {
          event.preventDefault();
          form.querySelector('[data-comment-status]')?.remove();
          const submit = form.querySelector('button');
          submit.disabled = true;
          try {
            const saved = await writeComment(postId, form.querySelector('textarea').value, row.dataset.commentId);
            form.remove();
            insertComment(saved);
          } catch (error) {
            submit.disabled = false;
            showCommentError(form, error);
          }
        });
      });
    };

    const bindCommentNode = (node) => {
      const actions = node.querySelector(':scope > .blog-comment-body > [data-comment-actions]');
      if (!actions) return;
      const emojiButton = actions.querySelector('[data-comment-emoji]');
      const replyButton = actions.querySelector('[data-comment-reply]');
      const collapseButton = actions.querySelector('[data-comment-collapse]');
      if (emojiButton) bindEmojiButton(emojiButton);
      if (replyButton) bindReplyButton(replyButton);
      if (collapseButton) bindCollapseButton(collapseButton);
    };

    const insertComment = (comment) => {
      const nodes = [...list.querySelectorAll('[data-comment-id]')];
      if (nodes.some((node) => node.dataset.commentId === comment.id)) return;
      const empty = list.querySelector('.blog-comments-empty');
      if (empty) empty.remove();
      const holder = document.createElement('div');
      const parent = comment.parentId
        ? nodes.find((node) => node.dataset.commentId === comment.parentId)
        : null;
      const depth = parent ? Number(parent.dataset.depth || 0) + 1 : 0;
      holder.innerHTML = renderComment({ ...comment, children: [] }, depth);
      const node = holder.firstElementChild;
      if (parent) {
        parent.querySelector(':scope > .blog-comment-body > .blog-comment-replies').appendChild(node);
        const actions = parent.querySelector(':scope > .blog-comment-body > [data-comment-actions]');
        let collapse = actions.querySelector('[data-comment-collapse]');
        if (!collapse) {
          actions.insertAdjacentHTML('beforeend', '<button type="button" data-comment-collapse aria-expanded="true" data-reply-count="0">− 0 respuestas</button>');
          collapse = actions.querySelector('[data-comment-collapse]');
          bindCollapseButton(collapse);
        }
        collapse.dataset.replyCount = String(Number(collapse.dataset.replyCount || 0) + 1);
        collapse.textContent = `− ${collapse.dataset.replyCount} respuestas`;
      }
      else list.appendChild(node);
      bindCommentNode(node);
      const count = Number(social.querySelector('[data-comment-count]').textContent.match(/^\d+/)?.[0] || 0);
      social.querySelector('[data-comment-count]').textContent = `${count + 1} comentarios`;
    };

    const refreshComments = async () => {
      let comments;
      try {
        comments = await readComments(postId);
      } catch (error) {
        list.innerHTML = '<p class="blog-comments-empty" role="status">No se pudieron cargar los comentarios.</p>';
        return;
      }
      social.querySelector('[data-comment-count]').textContent = `${comments.length} comentarios`;
      list.innerHTML = comments.length ? buildCommentTree(comments).map((comment) => renderComment(comment)).join('') : '<p class="blog-comments-empty">Todavía no hay comentarios. Sé el primero.</p>';
      list.querySelectorAll(':scope > [data-comment-id]').forEach((node) => {
        [...node.querySelectorAll('[data-comment-id]')].reverse().forEach(bindCommentNode);
        bindCommentNode(node);
      });
    };

    social.querySelector('.blog-comment-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      form.querySelector('[data-comment-status]')?.remove();
      const textarea = form.querySelector('textarea');
      const button = form.querySelector('button');
      button.disabled = true;
      try {
        const saved = await writeComment(postId, textarea.value);
        textarea.value = '';
        insertComment(saved);
      } catch (error) {
        showCommentError(form, error);
      } finally { button.disabled = false; }
    });

    await Promise.all([hydratePostReaction(), refreshComments()]);
  }

  window.blogSocial = { getIdentity, ensureAuth, mount, writeComment, toggleReaction, avatarUrl, __test: { nextOptimisticState, createReactionQueue, queueReaction, buildCommentTree, reactionDocKey } };
})();
