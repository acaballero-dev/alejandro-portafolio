// Controlador Principal del Editor Interactivo de Bloques tipo Notion

class BlockEditor {
  constructor() {
    this.currentPostId = null;
    this.currentDraftId = null;
    this.draftsStorageKey = "asir_editor_drafts_v2";
    this.blocks = [];
    this.selectedTag = "ISO";
    this.selectedIcon = "🐧";
    this.coverImage = null;
    this.description = "";
    this.isPrivate = false;
    this.layoutWidth = "centered";
    this.container = document.getElementById("blocks-container");
    this.slashMenu = document.getElementById("slash-menu");
    this.formatToolbar = document.getElementById("format-toolbar");
    this.draftsModal = document.getElementById("drafts-modal");
    this.activeBlockIndex = null;
    this.activeColContext = null;
    this.activeInputEl = null;

    // Estado del explorador de Firebase Storage
    this.mediaPickerState = {
      mode: "image",
      onSelect: null,
      initialTab: "browse",
      path: "",
      search: "",
      items: [],
      prefixes: [],
      loading: false,
      view: "folder"
    };

    // Estado del Gestor de Entradas
    this.postsManagerState = {
      tab: "published",
      kind: "all",
      query: "",
      tag: "all",
      sort: "updated"
    };
    this.publishedPostsCache = [];
    this._publishedPostsLoaded = false;
    this.publishedPostsLoaded = false;

    // Sistema de Historial (Deshacer / Rehacer)
    this.history = [];
    this.historyIndex = -1;
    this.isUndoingOrRedoing = false;
    this._historyDebounce = null;

    window.editorInstance = this;

    this.init();
  }

  async init() {
    if (!await this.checkAuth()) return;
    this.bindGlobalEvents();
    this.initFormattingToolbar();
    this.initKeyboardShortcuts();
    this.renderTagsSelector();
    this.initCoverControls();
    this.initTocControls();
    this.initMediaPicker();
    this.initPostsManagerControls();
    this.initEmojiPicker();
    this.initPrivacyControls();
    this.initDescriptionControls();
    this.initMobileEditorUI();
    this.initWidthControls();

    // Migrar borrador legado previo si existía
    this.migrateLegacyDraft();

    // Comprobar si venimos a editar un post existente por URL (?id=xxx)
    const urlParams = new URLSearchParams(window.location.search);
    const editId = urlParams.get("id");
    if (editId) {
      const post = await window.blogDataService.getPostById(editId);
      if (post) {
        await this.loadPostData(post);
        this.updateDraftsBadge();
        this.applySavedLabResult();
        return;
      }
    }

    // Cargar último borrador activo o inicializar uno nuevo
    const drafts = this.getDrafts();
    const lastActiveId = localStorage.getItem("asir_active_draft_id");
    const activeDraft = drafts.find(d => d.id === lastActiveId) || drafts[0];

    if (activeDraft) {
      await this.loadDraftData(activeDraft);
    } else {
      this.createNewDraft("Borrador de laboratorio", false);
    }

    this.updateDraftsBadge();
    this.applySavedLabResult();
  }

  // ==========================================================================
  // Gestor de Contenido: Entradas Publicadas y Borradores (Posts & Drafts)
  // ==========================================================================
  getDrafts() {
    try {
      const raw = localStorage.getItem(this.draftsStorageKey);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)) : [];
    } catch (e) {
      return [];
    }
  }

  saveDraftsList(drafts) {
    try {
      localStorage.setItem(this.draftsStorageKey, JSON.stringify(drafts));
    } catch (err) {
      console.error("No se pudo guardar la lista de borradores:", err);
      alert("No hay espacio suficiente en el navegador para guardar el borrador. Libera espacio o elimina borradores antiguos.");
      return false;
    }
    this.updatePostsBadges();
    return true;
  }

  async updatePostsBadges() {
    const totalBadge = document.getElementById("posts-total-badge");
    const pubBadge = document.getElementById("modal-published-count");
    const draftBadge = document.getElementById("modal-drafts-count");

    const draftsCount = this.getDrafts().length;
    if (draftBadge) draftBadge.innerText = draftsCount;

    let pubCount = this.publishedPostsLoaded ? (this.publishedPostsCache || []).length : 0;
    if (!this.publishedPostsLoaded) {
      try {
        const dataService = window.blogDataService || window.adminBlogService;
        if (dataService && await dataService.isAdmin()) {
          const posts = await dataService.getPosts({ includePrivate: true });
          this.publishedPostsCache = posts || [];
          this.publishedPostsLoaded = true;
          pubCount = this.publishedPostsCache.length;
        }
      } catch (e) {}
    }

    if (pubBadge) pubBadge.innerText = pubCount;
    if (totalBadge) {
      const total = draftsCount + pubCount;
      totalBadge.innerText = total;
      totalBadge.style.display = total > 0 ? "inline-block" : "none";
    }
  }

  updateDraftsBadge() {
    this.updatePostsBadges();
  }

  migrateLegacyDraft() {
    const legacy = localStorage.getItem("asir_editor_draft");
    if (!legacy) return;
    try {
      const obj = JSON.parse(legacy);
      if (!obj || (!obj.title && (!obj.blocks || obj.blocks.length === 0))) {
        localStorage.removeItem("asir_editor_draft");
        return;
      }
      const drafts = this.getDrafts();
      const activeId = localStorage.getItem("asir_active_draft_id");
      const draftId = (obj.id && drafts.some(d => d.id === obj.id))
        ? obj.id
        : (activeId && drafts.some(d => d.id === activeId) ? activeId : (obj.id || "draft_legacy"));
      const index = drafts.findIndex(d => d.id === draftId);
      const merged = {
        ...obj,
        id: draftId,
        title: obj.title || "Borrador recuperado",
        icon: obj.icon || "🐧",
        tag: obj.tag || "ISO",
        blocks: obj.blocks || [{ type: "p", text: "" }],
        updatedAt: Date.now()
      };
      if (index >= 0) drafts[index] = { ...drafts[index], ...merged };
      else drafts.unshift(merged);
      this.saveDraftsList(drafts);
      localStorage.setItem("asir_active_draft_id", draftId);
      localStorage.removeItem("asir_editor_draft");
    } catch (e) {
      localStorage.removeItem("asir_editor_draft");
    }
  }

  createNewPost() {
    this.currentPostId = null;
    this.currentDraftId = "draft_" + Date.now();
    this._publishedDirty = false;
    clearTimeout(this._publishedSaveTimer);
    localStorage.setItem("asir_active_draft_id", this.currentDraftId);

    const titleInput = document.getElementById("editor-title");
    if (titleInput) {
      titleInput.value = "";
      titleInput.focus();
    }

    this.setIcon("🐧");
    this.setCoverImage(null);
    this.setDescription("");
    this.setPrivacy(false);
    this.setLayoutWidth("centered");

    this.selectedTag = "ISO";
    this.renderTagsSelector();

    this.blocks = [{ type: "p", text: "" }];
    this.history = [];
    this.historyIndex = -1;
    this.pushHistory(true);
    this.renderBlocks();
    this.closeDraftsModal();
    this.autosaveDraft();
  }

  createNewDraft(initialTitle = "", focusTitle = true) {
    if (this.createNewPost() === false) return;
    if (initialTitle) {
      const titleInput = document.getElementById("editor-title");
      if (titleInput) titleInput.value = initialTitle;
    }
    if (focusTitle) {
      const titleInput = document.getElementById("editor-title");
      if (titleInput) titleInput.focus();
    }
  }

  loadDraftData(draft) {
    this.currentDraftId = draft.id;
    this.currentPostId = null;
    this._publishedDirty = false;
    clearTimeout(this._publishedSaveTimer);
    localStorage.setItem("asir_active_draft_id", draft.id);

    const titleEl = document.getElementById("editor-title");
    if (titleEl) titleEl.value = draft.title || "";

    this.setIcon(draft.icon || "🐧");
    this.setCoverImage(draft.coverImage || null);
    this.setToc(draft.toc || null);
    this.setDescription(draft.description || "");
    this.setPrivacy(Boolean(draft.isPrivate));
    this.setLayoutWidth(draft.layoutWidth || "centered");

    this.selectedTag = draft.tag || "ISO";
    this.renderTagsSelector();

    this.blocks = draft.blocks && draft.blocks.length > 0 ? draft.blocks : [{ type: "p", text: "" }];
    this.history = [];
    this.historyIndex = -1;
    this.pushHistory(true);
    this.renderBlocks();
  }

  async deleteDraft(draftId) {
    let drafts = this.getDrafts();
    const targetDraft = drafts.find(d => d.id === draftId);
    if (targetDraft) {
      const urls = new Set();
      if (targetDraft.coverImage) urls.add(targetDraft.coverImage);
      (targetDraft.blocks || []).forEach(b => {
        if (b.url) urls.add(b.url);
        if (b.col2Image) urls.add(b.col2Image);
        if (b.col1 && b.col1.url) urls.add(b.col1.url);
        if (b.col2 && b.col2.url) urls.add(b.col2.url);
      });
      for (const url of urls) {
        await this.deleteMediaIfUnused(url, { id: draftId, kind: "draft" });
      }
    }
    drafts = drafts.filter(d => d.id !== draftId);
    this.saveDraftsList(drafts);

    if (this.currentDraftId === draftId) {
      if (drafts.length > 0) {
        await this.loadDraftData(drafts[0]);
      } else {
        this.createNewPost();
      }
    }

    this.renderDraftsList();
    this.renderManagerStats();
  }

  openDraftsModal(initialTab = "published") {
    if (!this.draftsModal) return;
    this.postsManagerState.tab = initialTab;
    this.draftsModal.style.display = "flex";
    this.renderManagerStats();
    this.switchPostsModalTab(initialTab);
    this.renderPublishedPostsList(true);
    this.renderDraftsList();
    this.updatePostsBadges();
  }

  closeDraftsModal() {
    this.managerOpenRequest = null;
    if (this.draftsModal) {
      this.draftsModal.style.display = "none";
    }
  }

  switchPostsModalTab(tab = "published") {
    this.managerOpenRequest = null;
    this.postsManagerState.tab = tab;
    const tabPubBtn = document.getElementById("tab-btn-published");
    const tabDraftsBtn = document.getElementById("tab-btn-drafts");
    const pubContainer = document.getElementById("published-list-container");
    const draftsContainer = document.getElementById("drafts-list-container");

    if (tab === "published") {
      if (tabPubBtn) tabPubBtn.classList.add("active");
      if (tabDraftsBtn) tabDraftsBtn.classList.remove("active");
      if (pubContainer) pubContainer.style.display = "";
      if (draftsContainer) draftsContainer.style.display = "none";
    } else {
      if (tabDraftsBtn) tabDraftsBtn.classList.add("active");
      if (tabPubBtn) tabPubBtn.classList.remove("active");
      if (draftsContainer) draftsContainer.style.display = "";
      if (pubContainer) pubContainer.style.display = "none";
    }
    this.renderManagerStats();
  }

  initPostsManagerControls() {
    const kindButtons = this.draftsModal?.querySelectorAll("[data-manager-kind]") || [];
    const searchInput = document.getElementById("manager-search-input");
    const tagFilter = document.getElementById("manager-tag-filter");
    const sortSelect = document.getElementById("manager-sort-select");
    const clearBtn = document.getElementById("manager-clear-filters");

    const refresh = () => {
      this.renderPublishedPostsList();
      this.renderDraftsList();
      this.renderManagerStats();
    };

    const selectKind = (kind) => {
      this.postsManagerState.kind = kind;
      kindButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.managerKind === kind)));
    };

    kindButtons.forEach(button => button.addEventListener("click", () => {
      selectKind(button.dataset.managerKind);
      refresh();
    }));

    if (searchInput) {
      searchInput.addEventListener("input", () => {
        this.postsManagerState.query = searchInput.value.trim();
        refresh();
      });
    }

    if (tagFilter) {
      tagFilter.addEventListener("change", () => {
        this.postsManagerState.tag = tagFilter.value;
        refresh();
      });
    }

    if (sortSelect) {
      sortSelect.addEventListener("change", () => {
        this.postsManagerState.sort = sortSelect.value;
        refresh();
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        selectKind("all");
        this.postsManagerState.query = "";
        this.postsManagerState.tag = "all";
        this.postsManagerState.sort = "updated";
        if (searchInput) searchInput.value = "";
        if (tagFilter) tagFilter.value = "all";
        if (sortSelect) sortSelect.value = "updated";
        refresh();
      });
    }
  }

  renderManagerStats() {
    const statsEl = document.getElementById("manager-stats");
    if (!statsEl) return;
    const drafts = this.getDrafts();
    const published = this.publishedPostsCache || [];
    if (this.organization) {
      const select = document.getElementById("manager-tag-filter");
      const tags = new Map([...drafts, ...published].flatMap(post => this.organization.tagsFor(post).map(tag => [tag.id, tag.name])));
      if (select) {
        const selected = this.postsManagerState.tag;
        if (!tags.has(selected.slice(4))) this.postsManagerState.tag = "all";
        select.replaceChildren(new Option("Todas las etiquetas", "all"), ...[...tags].map(([id, name]) => new Option(name, "tag:" + id)));
        select.value = this.postsManagerState.tag;
      }
    }
    const privateCount = published.filter(p => p.isPrivate).length;
    const withMedia = [...drafts, ...published].filter(item =>
      item.coverImage || (item.blocks || []).some(b => b && b.url)
    ).length;
    statsEl.innerHTML = `
      <span class="manager-stat published">🌐 ${published.length} publicada${published.length !== 1 ? 's' : ''}</span>
      <span class="manager-stat draft">📝 ${drafts.length} borrador${drafts.length !== 1 ? 'es' : ''}</span>
      <span class="manager-stat">🔒 ${privateCount} privada${privateCount !== 1 ? 's' : ''}</span>
      <span class="manager-stat">🖼️ ${withMedia} con multimedia</span>
    `;
  }

  toTime(value) {
    if (!value) return 0;
    if (typeof value.toMillis === "function") return value.toMillis();
    if (typeof value.toDate === "function") return value.toDate().getTime();
    const time = new Date(value).getTime();
    return Number.isNaN(time) ? 0 : time;
  }

  stripHtml(html = "") {
    return String(html || "")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/(p|div|li|h[1-6])>/gi, " ")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#039;/gi, "'")
      .replace(/\s+/g, " ")
      .trim();
  }

  getExcerpt(item, maxLength = 150) {
    const description = this.stripHtml(item.description || "");
    if (description) {
      return description.length > maxLength ? `${description.slice(0, maxLength)}…` : description;
    }
    const blocks = item.blocks || [];
    const textBlock = blocks.find(b => b && ["p", "callout", "todo", "toggle"].includes(b.type));
    const raw = textBlock ? (textBlock.text || textBlock.body || textBlock.title || "") : "";
    const text = this.stripHtml(raw);
    if (!text) return "Sin descripción.";
    return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text;
  }

  getManagerFilteredList(items) {
    const { kind, query, tag, sort } = this.postsManagerState;
    const needle = (query || "").toLowerCase();

    const filtered = (items || []).filter(item => {
      const itemKind = item.classification?.kind === "practice" ? "practice" : "entry";
      if (kind !== "all" && kind !== itemKind) return false;
      const tags = this.organization?.tagsFor(item);
      if (tag !== "all" && !(tags ? tags.some(entry => "tag:" + entry.id === tag) : (item.tag || "ISO") === tag)) return false;
      if (!needle) return true;
      const blockText = (item.blocks || []).map(b => [
        b && b.text, b && b.title, b && b.body, b && b.code, b && b.caption,
        b && b.error, b && b.solution, b && b.name
      ].filter(Boolean).join(" ")).join(" ");
      const haystack = [
        item.title, item.description, ...(tags ? tags.map(entry => entry.name) : [item.tag]), item.icon, item.name, blockText
      ].filter(Boolean).join(" ").toLowerCase();
      return haystack.includes(needle);
    });

    return filtered.sort((a, b) => {
      if (sort === "title") {
        return String(a.title || "").localeCompare(String(b.title || ""), "es", { sensitivity: "base" });
      }
      if (sort === "blocks") {
        return (b.blocks || []).length - (a.blocks || []).length;
      }
      if (sort === "created") {
        return this.toTime(b.createdAt || b.updatedAt) - this.toTime(a.createdAt || a.updatedAt);
      }
      return this.toTime(b.updatedAt || b.createdAt) - this.toTime(a.updatedAt || a.createdAt);
    });
  }

  formatManagerDate(value, withTime = false) {
    const time = this.toTime(value);
    if (!time) return "Sin fecha";
    return new Date(time).toLocaleString("es-ES", withTime
      ? { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }
      : { day: "2-digit", month: "short", year: "numeric" });
  }

  slugify(text) {
    return String(text || "entrada")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "entrada";
  }

  buildManagerCard(item, kind = "published") {
    const isPublished = kind === "published";
    const isActive = isPublished
      ? item.id === this.currentPostId
      : (item.id === this.currentDraftId && !this.currentPostId);
    const blockCount = (item.blocks || []).length;
    const title = item.title || (isPublished ? "Sin título" : "Borrador sin título");
    const icon = item.icon || "🐧";
    const safeId = this.escapeHtml(item.id || "");
    const safeTitle = this.escapeHtml(title);
    const safeIcon = this.escapeHtml(icon);
    const tags = this.organization?.tagsFor(item)?.map(entry => entry.name) || [item.tag || "ISO"];
    const tagPills = tags.map(name => `<span class="draft-item-tag">#${this.escapeHtml(name)}</span>`).join("");
    const safeExcerpt = this.escapeHtml(this.getExcerpt(item));
    const thumb = item.coverImage
      ? `<img src="${this.escapeHtml(item.coverImage)}" alt="" loading="lazy" />`
      : `<span class="draft-item-thumb-icon">${safeIcon}</span>`;
    const dateLabel = isPublished
      ? `Publicada: ${this.formatManagerDate(item.createdAt || item.updatedAt)}`
      : `Modificado: ${this.formatManagerDate(item.updatedAt, true)}`;
    const privacyHtml = isPublished
      ? `<span class="post-privacy-pill ${item.isPrivate ? 'private' : 'public'}">${item.isPrivate ? '🔒 Privado' : '🌐 Público'}</span>`
      : `<span class="post-status-badge draft">[ Borrador ]</span>`;

    const activeHtml = isActive
      ? `<span class="manager-active-tag">[ ${isPublished ? 'En edición' : 'Abierto'} ]</span>`
      : "";

    const primaryAction = isPublished
      ? `<button type="button" class="btn-secondary btn-sm btn-edit-published" data-id="${safeId}" title="Editar esta entrada">Editar</button>`
      : `<button type="button" class="btn-secondary btn-sm btn-load-draft" data-id="${safeId}">${isActive ? 'Continuar' : 'Abrir'}</button>`;

    const privacyAction = isPublished
      ? `<button type="button" class="btn-secondary btn-sm btn-toggle-item-privacy" data-id="${safeId}" title="${item.isPrivate ? 'Hacer público este artículo' : 'Hacer privado este artículo'}">${item.isPrivate ? '🌐 Público' : '🔒 Privado'}</button>`
      : "";

    const viewAction = isPublished
      ? `<a href="articulo.html?id=${encodeURIComponent(item.id)}${item.isPrivate ? '&amp;preview=1' : ''}" target="_blank" rel="noopener" class="btn-secondary btn-sm btn-view-post" title="Ver en el blog">Ver ↗</a>`
      : "";

    return `
      <div class="draft-item-card ${isActive ? 'is-active' : ''}" data-id="${safeId}">
        <div class="draft-item-heading">
          <div class="draft-item-thumb">${thumb}</div>
          <div class="draft-item-title-row">
            <span class="draft-item-title ${isPublished ? 'btn-open-published' : 'btn-open-draft'}" data-id="${safeId}" title="Haz clic para abrir">${safeIcon} ${safeTitle}</span>
            ${tagPills}
            ${item.classification?.kind === "practice" ? '<span class="post-status-badge draft">Práctica</span>' : ''}
            ${privacyHtml}
            ${activeHtml}
          </div>
        </div>
        <p class="draft-item-excerpt">${safeExcerpt}</p>
        <div class="draft-item-meta">
          <span>📅 ${dateLabel}</span>
          <span>🧱 ${blockCount} bloque${blockCount !== 1 ? 's' : ''}</span>
          ${isPublished ? `<span>⏱️ ${this.escapeHtml(item.readTime || '2 min')}</span>` : ''}
        </div>
        <div class="draft-item-actions">
          ${primaryAction}
          ${privacyAction}
          <button type="button" class="btn-secondary btn-sm btn-dup-item" data-id="${item.id}" data-kind="${kind}" title="${isPublished ? 'Duplicar como nuevo borrador' : 'Duplicar borrador'}" aria-label="${isPublished ? 'Duplicar como nuevo borrador' : 'Duplicar borrador'}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:block;margin:0 auto;"><rect width="13" height="13" x="9" y="9" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></button>
          <button type="button" class="btn-secondary btn-sm btn-export-item" data-id="${item.id}" data-kind="${kind}" title="Exportar como JSON" aria-label="Exportar como JSON"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="display:block;margin:0 auto;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg></button>
          ${viewAction}
          <button type="button" class="btn-secondary btn-sm ${isPublished ? 'btn-del-published' : 'btn-del-draft'}" data-id="${item.id}" title="${isPublished ? 'Eliminar entrada' : 'Eliminar borrador'}" style="color:#f87171;">✕</button>
        </div>
      </div>
    `;
  }

  bindManagerActions(listContainer, kind = "published") {
    const dataService = window.blogDataService || window.adminBlogService;
    const isPublished = kind === "published";

    listContainer.querySelectorAll(isPublished ? ".btn-open-published, .btn-edit-published" : ".btn-load-draft, .btn-open-draft").forEach(el => {
      el.addEventListener("click", async () => {
        const id = el.getAttribute("data-id");
        const request = this.managerOpenRequest = Symbol();
        const item = isPublished ? await dataService.getPostById(id) : this.getDrafts().find(draft => draft.id === id);
        if (!item || request !== this.managerOpenRequest) return;
        const loaded = await (isPublished ? this.loadPostData(item) : this.loadDraftData(item));
        if (loaded !== false && request === this.managerOpenRequest) this.closeDraftsModal();
      });
    });

    if (isPublished) {
      listContainer.querySelectorAll(".btn-toggle-item-privacy").forEach(btn => {
        btn.addEventListener("click", async (e) => {
          e.stopPropagation();
          const id = btn.getAttribute("data-id");
          try {
            const targetPost = await dataService.getPostById(id);
            if (targetPost) {
              const updated = await this.changeManagerPrivacy(targetPost, dataService);
              this.publishedPostsCache = this.publishedPostsCache.map(p => p.id === id ? updated : p);
              if (this.currentPostId === id) await this.loadPostData(updated);
              this.renderPublishedPostsList();
              this.renderManagerStats();
            }
          } catch (err) {
            console.error(err);
            alert(err.message || "No se pudo cambiar la privacidad de la entrada.");
          }
        });
      });
    }

    listContainer.querySelectorAll(".btn-dup-item").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.duplicateItem(btn.getAttribute("data-id"), btn.getAttribute("data-kind") || kind);
      });
    });

    listContainer.querySelectorAll(".btn-export-item").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.exportItem(btn.getAttribute("data-id"), btn.getAttribute("data-kind") || kind);
      });
    });

    listContainer.querySelectorAll(isPublished ? ".btn-del-published" : ".btn-del-draft").forEach(btn => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const id = btn.getAttribute("data-id");
        if (id === this.currentPostId && isPublished) {
          const ok = confirm("Estás editando esta entrada. ¿Eliminarla de todos modos?");
          if (!ok) return;
        }
        const ok = confirm(isPublished
          ? "¿Estás seguro de eliminar esta entrada publicada del blog? No se puede deshacer."
          : "¿Deseas eliminar este borrador?");
        if (!ok) return;

        try {
          if (isPublished) {
            const targetPost = await dataService.getPostById(id);
            if (targetPost && targetPost.blocks) {
              for (const b of targetPost.blocks) {
                await this.deleteMediaIfUnused(b.url, { id, kind });
                await this.deleteMediaIfUnused(b.col2Image, { id, kind });
                if (b.col1 && b.col1.url) await this.deleteMediaIfUnused(b.col1.url, { id, kind });
                if (b.col2 && b.col2.url) await this.deleteMediaIfUnused(b.col2.url, { id, kind });
              }
            }
            await dataService.deletePost(id);
            this.publishedPostsCache = this.publishedPostsCache.filter(p => p.id !== id);
            if (this.currentPostId === id) this.createNewPost();
            this.renderPublishedPostsList();
          } else {
            await this.deleteDraft(id);
          }
          this.renderManagerStats();
          this.updatePostsBadges();
        } catch (err) {
          console.error(err);
          alert("No se pudo eliminar la entrada. Inténtalo de nuevo.");
        }
      });
    });
  }

  changeManagerPrivacy(post, service) {
    if (service.changePostPrivacy) return service.changePostPrivacy(post);
    return service.savePost({ ...post, isPrivate: !post.isPrivate });
  }

  async renderPublishedPostsList(forceReload = false) {
    const listContainer = document.getElementById("published-list-container");
    if (!listContainer) return;

    if (!forceReload && this.publishedPostsLoaded) {
      this.renderPublishedFromCache();
      return;
    }

    listContainer.innerHTML = `<div class="drafts-empty-state">Cargando entradas publicadas...</div>`;

    try {
      const dataService = window.blogDataService || window.adminBlogService;
      const posts = await dataService.getPosts();
      this.publishedPostsCache = posts || [];
      this.publishedPostsLoaded = true;
      this.renderManagerStats();
      this.renderPublishedFromCache();
    } catch (err) {
      console.error(err);
      listContainer.innerHTML = `<div class="drafts-empty-state" style="color:#f87171;">Error cargando las entradas.</div>`;
    }
  }

  renderPublishedFromCache() {
    const listContainer = document.getElementById("published-list-container");
    if (!listContainer) return;
    const allPosts = this.publishedPostsCache || [];

    if (allPosts.length === 0) {
      listContainer.innerHTML = `
        <div class="drafts-empty-state">
          Aún no tienes entradas publicadas en el blog.<br>
          Crea tu primera entrada y haz clic en "Guardar entrada".
        </div>
      `;
      return;
    }

    const items = this.getManagerFilteredList(allPosts);
    if (items.length === 0) {
      listContainer.innerHTML = `
        <div class="drafts-empty-state">
          No hay entradas publicadas que coincidan con la búsqueda o los filtros.<br>
          <button type="button" class="btn-secondary btn-sm manager-empty-clear">Limpiar filtros</button>
        </div>
      `;
      const clearBtn = listContainer.querySelector(".manager-empty-clear");
      if (clearBtn) clearBtn.addEventListener("click", () => document.getElementById("manager-clear-filters")?.click());
      return;
    }

    listContainer.innerHTML = items.map(p => this.buildManagerCard(p, "published")).join("");
    this.bindManagerActions(listContainer, "published");
  }

  renderDraftsList() {
    const listContainer = document.getElementById("drafts-list-container");
    if (!listContainer) return;

    const drafts = this.getDrafts();
    if (drafts.length === 0) {
      listContainer.innerHTML = `
        <div class="drafts-empty-state">
          No tienes borradores guardados actualmente.<br>
          Haz clic en "+ Nueva entrada" para empezar.
        </div>
      `;
      return;
    }

    const items = this.getManagerFilteredList(drafts);
    if (items.length === 0) {
      listContainer.innerHTML = `
        <div class="drafts-empty-state">
          No hay borradores que coincidan con la búsqueda o los filtros.<br>
          <button type="button" class="btn-secondary btn-sm manager-empty-clear">Limpiar filtros</button>
        </div>
      `;
      const clearBtn = listContainer.querySelector(".manager-empty-clear");
      if (clearBtn) clearBtn.addEventListener("click", () => document.getElementById("manager-clear-filters")?.click());
      return;
    }

    listContainer.innerHTML = items.map(d => this.buildManagerCard(d, "draft")).join("");
    this.bindManagerActions(listContainer, "draft");
  }

  async deleteMediaIfUnused(url, options = {}) {
    if (!url || !url.includes("firebasestorage.googleapis.com")) return false;
    const { id = null, kind = null } = options;
    const referenced = (item) => {
      if (item.coverImage === url) return true;
      return (item.blocks || []).some(b => b && (
        b.url === url || b.col2Image === url ||
        (b.col1 && b.col1.url === url) ||
        (b.col2 && b.col2.url === url)
      ));
    };

    const usedByDrafts = this.getDrafts().some(d => d.id !== id && referenced(d));
    if (usedByDrafts) return false;

    if (!this.publishedPostsLoaded) {
      try {
        const postsService = window.blogDataService || window.adminBlogService;
        this.publishedPostsCache = await postsService.getPosts({ includePrivate: true }) || [];
        this.publishedPostsLoaded = true;
      } catch (err) {
        console.warn("No se pudo verificar el uso del archivo en entradas publicadas:", err);
        return false;
      }
    }

    const usedByPublished = (this.publishedPostsCache || []).some(p => {
      if (kind === "published" && p.id === id) return false;
      return referenced(p);
    });
    if (usedByPublished) return false;

    const dataService = window.blogDataService || window.adminBlogService;
    if (!dataService || typeof dataService.deleteMediaByUrl !== "function") return false;
    return dataService.deleteMediaByUrl(url);
  }

  duplicateItem(id, kind = "published") {
    const isPublished = kind === "published";
    const source = isPublished
      ? (this.publishedPostsCache || []).find(p => p.id === id)
      : this.getDrafts().find(d => d.id === id);
    if (!source) return;

    const copy = JSON.parse(JSON.stringify(source));
    copy.id = "draft_" + Date.now();
    copy.title = `${source.title || "Sin título"} (copia)`;
    copy.updatedAt = Date.now();
    copy.createdAt = Date.now();
    delete copy.readTime;
    delete copy.writerSourceId;
    delete copy.writerVersion;
    delete copy.writerPublishId;

    const drafts = this.getDrafts();
    drafts.unshift(copy);
    this.saveDraftsList(drafts);
    this.renderDraftsList();
    this.renderManagerStats();
    this.updatePostsBadges();
    this.switchPostsModalTab("drafts");
  }

  exportItem(id, kind = "published") {
    const isPublished = kind === "published";
    const item = isPublished
      ? (this.publishedPostsCache || []).find(p => p.id === id)
      : this.getDrafts().find(d => d.id === id);
    if (!item) return;
    const blob = new Blob([JSON.stringify(item, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${this.slugify(item.title)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  // ==========================================================================
  // Historial de Deshacer / Rehacer (Undo / Redo)
  // ==========================================================================
  pushHistory(force = false) {
    if (this.isUndoingOrRedoing) return;

    const snapshot = JSON.stringify(this.blocks);
    if (this.historyIndex >= 0 && this.history[this.historyIndex] === snapshot && !force) {
      return;
    }

    // Si estamos en medio del historial y hacemos un cambio, descartamos el futuro
    if (this.historyIndex < this.history.length - 1) {
      this.history = this.history.slice(0, this.historyIndex + 1);
    }

    this.history.push(snapshot);
    if (this.history.length > 50) this.history.shift(); // Límite de 50 pasos
    this.historyIndex = this.history.length - 1;

    this.updateHistoryButtons();
  }

  // Escribe en el historial un estado "en vuelo": si hay un push aplazado por
  // el debounce de escritura, se registra ahora. Si no, Ctrl+Z se saltaba ese
  // cambio y deshacía en bloque algo más antiguo.
  flushPendingHistory() {
    if (this._historyDebounce) {
      clearTimeout(this._historyDebounce);
      this._historyDebounce = null;
      this.pushHistory();
    }
  }

  // Aplica un comando de formato como SU PROPIO paso de undo: aplana el estado
  // pendiente, ejecuta el comando y registra el resultado al momento.
  execFormat(cmd, value = null) {
    this.flushPendingHistory();
    document.execCommand(cmd, false, value);
    this.pushHistory(true);
    this.autosaveDraft();
  }

  undo() {
    if (this.historyIndex > 0) {
      this.flushPendingHistory();
      this.historyIndex--;
      this.isUndoingOrRedoing = true;
      this.blocks = JSON.parse(this.history[this.historyIndex]);
      this.renderBlocks();
      this.autosaveDraft();
      this.isUndoingOrRedoing = false;
      this.updateHistoryButtons();
    }
  }

  redo() {
    if (this.historyIndex < this.history.length - 1) {
      this.flushPendingHistory();
      this.historyIndex++;
      this.isUndoingOrRedoing = true;
      this.blocks = JSON.parse(this.history[this.historyIndex]);
      this.renderBlocks();
      this.autosaveDraft();
      this.isUndoingOrRedoing = false;
      this.updateHistoryButtons();
    }
  }

  updateHistoryButtons() {
    const btnUndo = document.getElementById("btn-undo");
    const btnRedo = document.getElementById("btn-redo");
    if (btnUndo) btnUndo.disabled = this.historyIndex <= 0;
    if (btnRedo) btnRedo.disabled = this.historyIndex >= this.history.length - 1;
  }

  renderTagsSelector() {
    const tagsContainer = document.getElementById("editor-tags-row");
    if (!tagsContainer) return;
    const availableTags = ["ISO", "PAR", "GBD", "FH", "Scripts"];
    tagsContainer.innerHTML = availableTags.map(tag => {
      return `<button type="button" class="tag-select-btn ${tag === this.selectedTag ? 'selected' : ''}" data-tag="${tag}">#${tag}</button>`;
    }).join("");

    tagsContainer.querySelectorAll(".tag-select-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        tagsContainer.querySelectorAll(".tag-select-btn").forEach(b => b.classList.remove("selected"));
        btn.classList.add("selected");
        this.selectedTag = btn.getAttribute("data-tag");
        this.autosaveDraft();
      });
    });
  }

  setCoverImage(url) {
    this.coverImage = url || null;
    const coverWrapper = document.getElementById("editor-cover-wrapper");
    const coverImg = document.getElementById("editor-cover-img");
    const btnAddCover = document.getElementById("btn-add-cover");

    if (this.coverImage) {
      if (coverWrapper) coverWrapper.style.display = "block";
      if (coverImg) coverImg.src = this.coverImage;
      if (btnAddCover) btnAddCover.style.display = "none";
    } else {
      if (coverWrapper) coverWrapper.style.display = "none";
      if (coverImg) coverImg.src = "";
      if (btnAddCover) btnAddCover.style.display = "inline-flex";
    }
  }

  // =========================================================================
  // Índice del documento (como la portada): opción del post, no bloque
  // =========================================================================
  setToc(toc) {
    this.toc = toc && typeof toc === "object" ? toc : null;
    this.updateTocUi();
  }

  updateTocUi() {
    const btnAdd = document.getElementById("btn-add-toc");
    const panel = document.getElementById("toc-settings");
    if (btnAdd) btnAdd.style.display = this.toc ? "none" : "inline-flex";
    if (panel) panel.style.display = this.toc ? "block" : "none";
    if (!this.toc) return;
    const depthSel = panel.querySelector(".toc-depth");
    const titleInput = panel.querySelector(".toc-title-input");
    const numbered = panel.querySelector(".toc-numbered");
    const linkedCk = panel.querySelector(".toc-linked");
    const compact = panel.querySelector(".toc-compact");
    const cols = panel.querySelector(".toc-cols");
    const collapsible = panel.querySelector(".toc-collapsible");
    const colorInput = panel.querySelector(".toc-color");
    if (depthSel) depthSel.value = String(this.toc.depth || 2);
    if (titleInput) titleInput.value = this.toc.title || "";
    if (numbered) numbered.checked = this.toc.numbered !== false;
    if (linkedCk) linkedCk.checked = this.toc.linked !== false;
    if (compact) compact.checked = this.toc.compact === true;
    if (cols) cols.value = String(this.toc.cols || 1);
    if (collapsible) collapsible.checked = this.toc.collapsible === true;
    if (colorInput) colorInput.value = this.toc.color || "#38bdf8";
    panel.classList.toggle("toc-lineal", this.toc.style === "lineal");
    panel.classList.toggle("toc-card", this.toc.style !== "lineal");
    const styleToggle = panel.querySelector(".toc-style-toggle");
    if (styleToggle) styleToggle.textContent = this.toc.style === "lineal" ? "Como tarjeta" : "Estilo fino";
    this.updateTocPreview();
  }

  // Vista previa del índice con los encabezados actuales del documento
  updateTocPreview() {
    if (!this.toc) return;
    const panel = document.getElementById("toc-settings");
    if (!panel) return;
    const preview = panel.querySelector(".toc-preview");
    if (preview) {
      preview.innerHTML = this.buildTocPreviewHtml(this.getTocHeadings(), {
        depth: this.toc.depth || 2,
        numbered: this.toc.numbered !== false
      });
      preview.classList.toggle("toc-compact", this.toc.compact === true);
      preview.classList.toggle("toc-cols-2", String(this.toc.cols) === "2");
    }
    const counter = panel.querySelector(".toc-counter");
    if (counter) {
      const n = this.getTocHeadings().filter((h) => h.level <= (this.toc.depth || 2)).length;
      counter.textContent = `${n} sección${n === 1 ? "" : "es"} · se actualiza sola al escribir`;
    }
  }

  initTocControls() {
    const btnAddToc = document.getElementById("btn-add-toc");
    if (btnAddToc) {
      btnAddToc.addEventListener("click", () => {
        this.setToc({ title: "Índice", showTitle: true, depth: 2, numbered: true, linked: true, style: "card", compact: false, cols: 1, collapsible: false, color: "#38bdf8" });
        this.autosaveDraft();
      });
    }
    const btnRemoveToc = document.getElementById("btn-remove-toc");
    if (btnRemoveToc) {
      btnRemoveToc.addEventListener("click", () => {
        this.setToc(null);
        this.autosaveDraft();
      });
    }
    const panel = document.getElementById("toc-settings");
    if (!panel) return;
    const titleInput = panel.querySelector(".toc-title-input");
    if (titleInput) {
      titleInput.addEventListener("input", () => {
        if (!this.toc) return;
        this.toc.title = titleInput.value;
        this.autosaveDraft();
      });
    }
    const depthSel = panel.querySelector(".toc-depth");
    if (depthSel) {
      depthSel.addEventListener("change", () => {
        if (!this.toc) return;
        this.toc.depth = parseInt(depthSel.value, 10);
        this.updateTocPreview();
        this.autosaveDraft();
      });
    }
    const numbered = panel.querySelector(".toc-numbered");
    if (numbered) {
      numbered.addEventListener("change", () => {
        if (!this.toc) return;
        this.toc.numbered = numbered.checked;
        this.updateTocPreview();
        this.autosaveDraft();
      });
    }
    const linkedCk = panel.querySelector(".toc-linked");
    if (linkedCk) {
      linkedCk.addEventListener("change", () => {
        if (!this.toc) return;
        this.toc.linked = linkedCk.checked;
        this.autosaveDraft();
      });
    }
    const compact = panel.querySelector(".toc-compact");
    if (compact) {
      compact.addEventListener("change", () => {
        if (!this.toc) return;
        this.toc.compact = compact.checked;
        this.updateTocPreview();
        this.autosaveDraft();
      });
    }
    const cols = panel.querySelector(".toc-cols");
    if (cols) {
      cols.addEventListener("change", () => {
        if (!this.toc) return;
        this.toc.cols = parseInt(cols.value, 10);
        this.updateTocPreview();
        this.autosaveDraft();
      });
    }
    const collapsible = panel.querySelector(".toc-collapsible");
    if (collapsible) {
      collapsible.addEventListener("change", () => {
        if (!this.toc) return;
        this.toc.collapsible = collapsible.checked;
        this.autosaveDraft();
      });
    }
    const colorInput = panel.querySelector(".toc-color");
    if (colorInput) {
      colorInput.addEventListener("input", () => {
        if (!this.toc) return;
        this.toc.color = colorInput.value;
        this.updateTocPreview();
        this.autosaveDraft();
      });
    }
    const styleToggle = panel.querySelector(".toc-style-toggle");
    if (styleToggle) {
      styleToggle.addEventListener("click", () => {
        if (!this.toc) return;
        this.toc.style = this.toc.style === "lineal" ? "card" : "lineal";
        this.updateTocUi();
        this.autosaveDraft();
      });
    }
  }

  isStoredMediaUrl(url) {
    return /^https?:\/\/(?:firebasestorage\.googleapis\.com|storage\.googleapis\.com)\//i.test(String(url || ""));
  }

  async ensureStoredMedia(url, folder = "blog-images") {
    if (!url) return url;
    const value = String(url).trim();
    if (!/^(https?:|data:)/i.test(value) || this.isStoredMediaUrl(value)) return value;
    if (!this._storageMediaCache) this._storageMediaCache = new Map();
    if (this._storageMediaCache.has(value)) return this._storageMediaCache.get(value);

    const task = (async () => {
      const dataService = window.blogDataService || window.adminBlogService;
      if (!dataService) throw new Error("Firebase Storage no está disponible.");
      if (/^data:/i.test(value)) {
        const blob = await (await fetch(value)).blob();
        const ext = (blob.type.split("/")[1] || "bin").split("+")[0];
        const res = await dataService.uploadMedia(blob, `media_${Date.now()}.${ext}`, { folder });
        if (!res || !res.url || res.isFallback) throw new Error("No se pudo guardar en Storage.");
        return res.url;
      }
      const res = await dataService.uploadFromUrl(value, "", { folder });
      if (!res || !res.url || res.isFallback) throw new Error("No se pudo guardar en Storage.");
      return res.url;
    })();

    this._storageMediaCache.set(value, task);
    try {
      return await task;
    } catch (err) {
      this._storageMediaCache.delete(value);
      throw err;
    }
  }

  async applyCoverFromUrl(url) {
    if (!url) return false;
    const progressEl = document.getElementById("cover-upload-progress");
    const progressFill = document.getElementById("cover-progress-fill");
    const progressText = document.getElementById("cover-progress-text");
    if (progressEl) progressEl.style.display = "block";
    if (progressFill) progressFill.style.width = "35%";
    if (progressText) progressText.innerText = "Guardando portada en Firebase Storage...";

    try {
      const stored = await this.ensureStoredMedia(url, "blog-images");
      this.setCoverImage(stored);
      this.autosaveDraft();
      if (progressFill) progressFill.style.width = "100%";
      if (progressText) progressText.innerText = "Portada guardada en Storage.";
      const coverModal = document.getElementById("cover-modal");
      if (coverModal) coverModal.style.display = "none";
      return true;
    } catch (err) {
      console.error("No se pudo guardar la portada en Storage:", err);
      alert("No se pudo guardar la portada en Firebase Storage. Sube la imagen directamente o prueba otra URL.");
      return false;
    } finally {
      setTimeout(() => {
        if (progressEl) progressEl.style.display = "none";
        if (progressFill) progressFill.style.width = "0%";
        if (progressText) progressText.innerText = "";
      }, 600);
    }
  }

  async ensureBlockMedia(blocks) {
    for (const block of blocks || []) {
      if (!block || typeof block !== "object") continue;
      if (block.type === "image" && block.url) {
        block.url = await this.ensureStoredMedia(block.url, "blog-images");
      } else if (block.type === "attachment" && block.url) {
        block.url = await this.ensureStoredMedia(block.url, "blog-files");
      } else if (block.type === "video" && block.url && !/youtube\.com|youtu\.be|vimeo\.com/i.test(block.url)) {
        block.url = await this.ensureStoredMedia(block.url, "blog-media");
      }
      if (block.col1) await this.ensureBlockMedia([block.col1]);
      if (block.col2) await this.ensureBlockMedia([block.col2]);
      if (block.col2Image) block.col2Image = await this.ensureStoredMedia(block.col2Image, "blog-images");
    }
  }

  async ensurePostMedia() {
    if (this.coverImage) {
      const storedCover = await this.ensureStoredMedia(this.coverImage, "blog-images");
      if (storedCover !== this.coverImage) this.setCoverImage(storedCover);
    }
    await this.ensureBlockMedia(this.blocks);
  }

  setIcon(icon) {
    this.selectedIcon = icon || "";
    const iconRow = document.getElementById("editor-icon-row");
    const iconEl = document.getElementById("editor-icon");
    const btnAddIcon = document.getElementById("btn-add-icon");

    if (this.selectedIcon) {
      if (iconRow) iconRow.style.display = "inline-flex";
      if (iconEl) iconEl.innerText = this.selectedIcon;
      if (btnAddIcon) btnAddIcon.style.display = "none";
    } else {
      if (iconRow) iconRow.style.display = "none";
      if (btnAddIcon) btnAddIcon.style.display = "inline-flex";
    }
  }

  setDescription(desc) {
    this.description = desc || "";
    const descEl = document.getElementById("editor-description");
    const descWrapper = document.getElementById("editor-desc-wrapper");
    const btnAddDesc = document.getElementById("btn-add-desc");

    if (descEl) {
      descEl.value = this.description;
      this.autoResizeTextarea(descEl);
    }

    if (this.description && this.description.trim()) {
      if (descWrapper) descWrapper.style.display = "flex";
      if (btnAddDesc) btnAddDesc.style.display = "none";
    } else {
      if (descWrapper) descWrapper.style.display = "none";
      if (btnAddDesc) btnAddDesc.style.display = "inline-flex";
    }
  }

  autoResizeTextarea(el) {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.max(46, el.scrollHeight) + "px";
  }

  setPrivacy(isPrivate) {
    this.isPrivate = Boolean(isPrivate);
    const btnToggle = document.getElementById("btn-toggle-privacy");
    const privacyIcon = document.getElementById("privacy-icon");
    const privacyLabel = document.getElementById("privacy-label");
    const btnHeaderPrivacy = document.getElementById("btn-header-privacy");
    const headerPrivacyText = document.getElementById("header-privacy-text");

    if (this.isPrivate) {
      if (btnToggle) {
        btnToggle.className = "btn-visibility private";
        btnToggle.title = "Artículo privado (solo visible para ti cuando inicies sesión)";
      }
      if (privacyIcon) privacyIcon.innerText = "🔒";
      if (privacyLabel) privacyLabel.innerText = "Privado";

      if (btnHeaderPrivacy) {
        btnHeaderPrivacy.className = "btn-visibility-header private";
        btnHeaderPrivacy.title = "Artículo privado (no visible en el blog)";
      }
      if (headerPrivacyText) headerPrivacyText.innerText = "Privado";
    } else {
      if (btnToggle) {
        btnToggle.className = "btn-visibility public";
        btnToggle.title = "Artículo público (visible para todos en el blog)";
      }
      if (privacyIcon) privacyIcon.innerText = "🌐";
      if (privacyLabel) privacyLabel.innerText = "Público";

      if (btnHeaderPrivacy) {
        btnHeaderPrivacy.className = "btn-visibility-header public";
        btnHeaderPrivacy.title = "Artículo público (visible en el blog)";
      }
      if (headerPrivacyText) headerPrivacyText.innerText = "Público";
    }
  }

  initPrivacyControls() {
    const togglePrivacy = () => {
      this.setPrivacy(!this.isPrivate);
      this.autosaveDraft();
    };

    const btnToggle = document.getElementById("btn-toggle-privacy");
    if (btnToggle) btnToggle.addEventListener("click", togglePrivacy);

    const btnHeaderPrivacy = document.getElementById("btn-header-privacy");
    if (btnHeaderPrivacy) btnHeaderPrivacy.addEventListener("click", togglePrivacy);
  }

  initDescriptionControls() {
    const descEl = document.getElementById("editor-description");
    const descWrapper = document.getElementById("editor-desc-wrapper");
    const btnAddDesc = document.getElementById("btn-add-desc");
    const btnRemoveDesc = document.getElementById("btn-remove-desc");

    if (descEl) {
      descEl.addEventListener("input", () => {
        this.description = descEl.value;
        this.autoResizeTextarea(descEl);
        this.autosaveDraft();
      });
      descEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          const firstBlock = document.querySelector(".block-content");
          if (firstBlock) firstBlock.focus();
        }
      });
    }

    if (btnAddDesc) {
      btnAddDesc.addEventListener("click", () => {
        if (descWrapper) descWrapper.style.display = "flex";
        btnAddDesc.style.display = "none";
        if (descEl) {
          descEl.focus();
        }
      });
    }

    if (btnRemoveDesc) {
      btnRemoveDesc.addEventListener("click", () => {
        this.setDescription("");
        this.autosaveDraft();
      });
    }
  }

  initWidthControls() {
    const btn = document.getElementById("btn-width-toggle");
    if (btn) {
      btn.addEventListener("click", () => {
        this.setLayoutWidth(this.layoutWidth === "full" ? "centered" : "full");
        this.autosaveDraft();
      });
    }
    this.setLayoutWidth(this.layoutWidth || "centered");
  }

  setLayoutWidth(value) {
    this.layoutWidth = value === "full" ? "full" : "centered";
    const workspace = document.getElementById("editor-workspace");
    if (workspace) workspace.classList.toggle("layout-full", this.layoutWidth === "full");
    const text = document.getElementById("width-toggle-text");
    if (text) text.textContent = this.layoutWidth === "full" ? "Ancho completo" : "Centrado";
    const icon = document.getElementById("width-toggle-icon");
    if (icon) icon.textContent = this.layoutWidth === "full" ? "↔" : "⇔";
    const mobile = document.getElementById("editor-mobile-width-label");
    if (mobile) mobile.textContent = this.layoutWidth === "full" ? "Ancho completo" : "Centrado";
  }

  initCoverControls() {
    const coverModal = document.getElementById("cover-modal");
    const btnAddCover = document.getElementById("btn-add-cover");
    const btnChangeCover = document.getElementById("btn-change-cover");
    const btnRemoveCover = document.getElementById("btn-remove-cover");
    const btnCloseCoverModal = document.getElementById("btn-close-cover-modal");

    const openCoverModal = (tab = "presets") => {
      if (!coverModal) return;
      this.switchCoverTab(tab);
      this.renderCoverPresets();
      coverModal.style.display = "flex";
    };

    const closeCoverModal = () => {
      if (coverModal) coverModal.style.display = "none";
    };

    if (btnAddCover) btnAddCover.addEventListener("click", () => openCoverModal("presets"));
    if (btnChangeCover) btnChangeCover.addEventListener("click", () => openCoverModal("presets"));
    if (btnRemoveCover) {
      btnRemoveCover.addEventListener("click", () => {
        this.setCoverImage(null);
        this.autosaveDraft();
      });
    }
    if (btnCloseCoverModal) btnCloseCoverModal.addEventListener("click", closeCoverModal);
    if (coverModal) {
      coverModal.addEventListener("click", (e) => {
        if (e.target === coverModal) closeCoverModal();
      });
    }

    const tabButtons = coverModal ? coverModal.querySelectorAll(".cover-tab-btn") : [];
    tabButtons.forEach(btn => {
      btn.addEventListener("click", () => {
        const tab = btn.getAttribute("data-tab");
        this.switchCoverTab(tab);
      });
    });

    const dropzone = document.getElementById("cover-dropzone");
    const fileInput = document.getElementById("cover-file-input");
    const btnBrowse = document.getElementById("btn-browse-cover");

    if (btnBrowse && fileInput) {
      btnBrowse.addEventListener("click", () => fileInput.click());
    }
    if (dropzone && fileInput) {
      dropzone.addEventListener("click", (e) => {
        if (e.target !== btnBrowse) fileInput.click();
      });
      dropzone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropzone.classList.add("dragover");
      });
      dropzone.addEventListener("dragleave", () => {
        dropzone.classList.remove("dragover");
      });
      dropzone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropzone.classList.remove("dragover");
        const file = e.dataTransfer.files[0];
        if (file && file.type.startsWith("image/")) {
          this.handleCoverUpload(file);
        }
      });
    }
    if (fileInput) {
      fileInput.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (file) {
          this.handleCoverUpload(file);
        }
      });
    }

    // Pestaña Buscar en la web
    const coverSearchInput = document.getElementById("cover-search-input");
    const btnSearchWeb = document.getElementById("btn-search-cover-web");
    const suggestions = document.getElementById("cover-search-suggestions");

    if (btnSearchWeb && coverSearchInput) {
      btnSearchWeb.addEventListener("click", () => {
        this.searchWebCovers(coverSearchInput.value);
      });
      coverSearchInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          this.searchWebCovers(coverSearchInput.value);
        }
      });
    }

    if (suggestions) {
      suggestions.querySelectorAll(".suggestion-chip").forEach(chip => {
        chip.addEventListener("click", () => {
          const q = chip.getAttribute("data-query");
          if (coverSearchInput) coverSearchInput.value = q;
          this.searchWebCovers(q);
        });
      });
    }

    const urlInput = document.getElementById("cover-url-input");
    const btnApplyUrl = document.getElementById("btn-apply-cover-url");
    const previewWrapper = document.getElementById("cover-url-preview-wrapper");
    const previewImg = document.getElementById("cover-url-preview-img");

    if (urlInput) {
      urlInput.addEventListener("input", () => {
        const url = urlInput.value.trim();
        if (url && (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:image/"))) {
          if (previewImg) previewImg.src = url;
          if (previewWrapper) previewWrapper.style.display = "block";
        } else {
          if (previewWrapper) previewWrapper.style.display = "none";
        }
      });
      urlInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          if (btnApplyUrl) btnApplyUrl.click();
        }
      });
    }

    if (btnApplyUrl && urlInput) {
      btnApplyUrl.addEventListener("click", async () => {
        const url = urlInput.value.trim();
        if (!url) return;
        btnApplyUrl.disabled = true;
        const applied = await this.applyCoverFromUrl(url);
        btnApplyUrl.disabled = false;
        if (applied) closeCoverModal();
      });
    }
  }

  switchCoverTab(tabName) {
    const coverModal = document.getElementById("cover-modal");
    if (!coverModal) return;
    coverModal.querySelectorAll(".cover-tab-btn").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-tab") === tabName);
    });
    const tabs = ["presets", "search", "upload", "link"];
    tabs.forEach(t => {
      const el = document.getElementById(`cover-tab-${t}`);
      if (el) el.classList.toggle("active", t === tabName);
    });

    if (tabName === "search") {
      const grid = document.getElementById("cover-search-results-grid");
      const input = document.getElementById("cover-search-input");
      if (grid && (!grid.children.length || grid.querySelector(".cover-search-placeholder"))) {
        const query = (input && input.value.trim()) ? input.value.trim() : "datacenter";
        this.searchWebCovers(query);
      }
    }
  }

  async searchWebCovers(query) {
    const grid = document.getElementById("cover-search-results-grid");
    if (!grid) return;
    query = (query || "").trim();
    if (!query) {
      grid.innerHTML = `<div class="cover-search-placeholder">Introduce un término de búsqueda (ej: datacenter, linux, servidores, redes, ciberseguridad...).</div>`;
      return;
    }

    grid.innerHTML = `<div class="cover-search-placeholder" style="color: #38bdf8;"><span>⏳</span> Buscando imágenes web para "${query}"...</div>`;

    // Mapeo inteligente para mejores resultados técnicos
    const queryMap = {
      "redes": "computer network",
      "red": "computer network",
      "servidores": "server rack",
      "servidor": "server rack",
      "ciberseguridad": "cybersecurity",
      "seguridad": "cybersecurity",
      "fibra": "fiber optic",
      "fibra optica": "fiber optic",
      "hardware": "computer motherboard",
      "codigo": "coding screen",
      "programacion": "programming code",
      "sistemas": "linux server"
    };
    const mappedSearch = queryMap[query.toLowerCase()] || query;

    try {
      const endpoint = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(mappedSearch)}&gsrnamespace=6&prop=imageinfo&iiprop=url|thumburl&iiurlwidth=1200&format=json&origin=*`;
      const res = await fetch(endpoint);
      const data = await res.json();

      let pages = [];
      if (data && data.query && data.query.pages) {
        pages = Object.values(data.query.pages).filter(p => {
          if (!p.imageinfo || !p.imageinfo[0]) return false;
          const url = (p.imageinfo[0].thumburl || p.imageinfo[0].url || "").toLowerCase();
          return url.includes(".jpg") || url.includes(".jpeg") || url.includes(".png") || url.includes(".webp");
        });
      }

      if (pages.length === 0) {
        grid.innerHTML = `<div class="cover-search-placeholder">No se encontraron imágenes para "${query}". Prueba con otra palabra clave (ej: "datacenter", "linux", "network", "cybersecurity").</div>`;
        return;
      }

      grid.innerHTML = pages.map(p => {
        const info = p.imageinfo[0];
        const imgUrl = (info.thumburl && !info.thumburl.includes("undefined")) ? info.thumburl : info.url;
        const cleanTitle = (p.title || "").replace(/^File:/i, "").replace(/\.[^/.]+$/, "").substring(0, 35);
        return `
          <div class="cover-preset-card" data-url="${imgUrl}" title="${p.title || ''}">
            <img src="${imgUrl}" alt="${cleanTitle}" loading="lazy" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${info.url}';" />
            <span class="cover-preset-label">${cleanTitle}</span>
          </div>
        `;
      }).join("");

      grid.querySelectorAll(".cover-preset-card").forEach(card => {
        card.addEventListener("click", () => {
          const url = card.getAttribute("data-url");
          if (url) this.applyCoverFromUrl(url);
        });
      });

    } catch (err) {
      console.error("Error buscando imágenes:", err);
      grid.innerHTML = `<div class="cover-search-placeholder" style="color: #f87171;">Error al buscar imágenes en la web. Comprueba tu conexión.</div>`;
    }
  }

  renderCoverPresets() {
    const grid = document.getElementById("cover-presets-grid");
    if (!grid) return;

    const presets = [
      { name: "Terminal Matrix", url: "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=1600&auto=format&fit=crop&q=80" },
      { name: "Datacenter Rack", url: "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=1600&auto=format&fit=crop&q=80" },
      { name: "Cyber SOC Monitor", url: "https://images.unsplash.com/photo-1563986768609-322da13575f3?w=1600&auto=format&fit=crop&q=80" },
      { name: "Linux Workstation", url: "https://images.unsplash.com/photo-1629654297299-c8506221ca97?w=1600&auto=format&fit=crop&q=80" },
      { name: "Fiber Optics Network", url: "https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=1600&auto=format&fit=crop&q=80" },
      { name: "Dark Code IDE", url: "https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=1600&auto=format&fit=crop&q=80" },
      { name: "Deep Space Nebula", url: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1600&auto=format&fit=crop&q=80" },
      { name: "Cyberpunk Grid", url: "https://images.unsplash.com/photo-1508739773434-c26b3d09e071?w=1600&auto=format&fit=crop&q=80" },
      { name: "Hardware Motherboard", url: "https://images.unsplash.com/photo-1518770660439-4636190af475?w=1600&auto=format&fit=crop&q=80" },
      { name: "Clean Minimalist Gradient", url: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1600&auto=format&fit=crop&q=80" }
    ];

    grid.innerHTML = presets.map(p => `
      <div class="cover-preset-card" data-url="${p.url}">
        <img src="${p.url}" alt="${p.name}" loading="lazy" />
        <span class="cover-preset-label">${p.name}</span>
      </div>
    `).join("");

    grid.querySelectorAll(".cover-preset-card").forEach(card => {
      card.addEventListener("click", () => {
        const url = card.getAttribute("data-url");
        if (url) this.applyCoverFromUrl(url);
      });
    });
  }

  async handleCoverUpload(file) {
    if (!file) return;
    const progressEl = document.getElementById("cover-upload-progress");
    const progressFill = document.getElementById("cover-progress-fill");
    const progressText = document.getElementById("cover-progress-text");
    const dropzone = document.getElementById("cover-dropzone");

    try {
      if (progressEl) progressEl.style.display = "block";
      if (progressFill) progressFill.style.width = "40%";
      if (progressText) progressText.innerText = "Subiendo imagen a Firebase Storage...";
      if (dropzone) dropzone.style.opacity = "0.4";

      const dataService = window.blogDataService || window.adminBlogService;
      const cleanName = "cover_" + Date.now() + "_" + file.name.replace(/[^a-zA-Z0-9._-]/g, "");
      const res = await dataService.uploadMedia(file, cleanName);
      if (!res || !res.url || res.isFallback) throw new Error("Storage no disponible.");

      if (progressFill) progressFill.style.width = "100%";
      if (progressText) progressText.innerText = "¡Imagen subida con éxito!";

      setTimeout(() => {
        if (res && res.url) {
          this.setCoverImage(res.url);
          this.autosaveDraft();
          const coverModal = document.getElementById("cover-modal");
          if (coverModal) coverModal.style.display = "none";
        }
        if (progressEl) progressEl.style.display = "none";
        if (progressFill) progressFill.style.width = "0%";
        if (dropzone) dropzone.style.opacity = "1";
      }, 500);

    } catch (err) {
      console.error(err);
      alert("Error al subir imagen de portada: " + (err.message || err));
      if (progressEl) progressEl.style.display = "none";
      if (dropzone) dropzone.style.opacity = "1";
    }
  }

  // ==========================================================================
  // Explorador de Firebase Storage (imágenes, vídeos y adjuntos)
  // ==========================================================================
  initMediaPicker() {
    const modal = document.getElementById("media-picker-modal");
    if (!modal) return;

    const closeBtn = document.getElementById("btn-close-media-picker");
    const cancelBtn = document.getElementById("btn-cancel-media-picker");
    const tabs = modal.querySelectorAll(".media-picker-tab");
    const backBtn = document.getElementById("btn-media-back");
    const refreshBtn = document.getElementById("btn-media-refresh");
    const searchInput = document.getElementById("media-search-input");
    const uploadDropzone = document.getElementById("media-upload-dropzone");
    const uploadInput = document.getElementById("media-upload-input");
    const browseUploadBtn = document.getElementById("btn-browse-media-upload");
    const urlInput = document.getElementById("media-url-input");
    const useUrlBtn = document.getElementById("btn-media-use-url");
    const urlPreview = document.getElementById("media-url-preview-img");
    const urlPreviewWrapper = document.getElementById("media-url-preview-wrapper");

    if (closeBtn) closeBtn.addEventListener("click", () => this.closeMediaPicker());
    if (cancelBtn) cancelBtn.addEventListener("click", () => this.closeMediaPicker());
    modal.addEventListener("click", (e) => {
      if (e.target === modal) this.closeMediaPicker();
    });

    tabs.forEach(tab => {
      tab.addEventListener("click", () => this.switchMediaTab(tab.getAttribute("data-media-tab")));
    });

    if (backBtn) {
      backBtn.addEventListener("click", () => {
        const current = this.mediaPickerState.path || "";
        const parent = current.split("/").filter(Boolean).slice(0, -1).join("/");
        this.loadMediaFolder(parent);
      });
    }

    if (refreshBtn) refreshBtn.addEventListener("click", () => this.loadMediaFolder(this.mediaPickerState.path));

    let searchTimer = null;
    if (searchInput) {
      searchInput.addEventListener("input", () => {
        const value = searchInput.value.trim();
        this.mediaPickerState.search = value;
        clearTimeout(searchTimer);
        if (!value) {
          this.loadMediaFolder(this.mediaPickerState.path);
          return;
        }
        searchTimer = setTimeout(() => this.loadMediaSearch(value), 300);
      });
    }

    if (browseUploadBtn && uploadInput) {
      browseUploadBtn.addEventListener("click", () => uploadInput.click());
    }
    if (uploadDropzone && uploadInput) {
      uploadDropzone.addEventListener("click", (e) => {
        if (e.target !== browseUploadBtn) uploadInput.click();
      });
      uploadDropzone.addEventListener("dragover", (e) => {
        e.preventDefault();
        uploadDropzone.classList.add("dragover");
      });
      uploadDropzone.addEventListener("dragleave", () => uploadDropzone.classList.remove("dragover"));
      uploadDropzone.addEventListener("drop", (e) => {
        e.preventDefault();
        uploadDropzone.classList.remove("dragover");
        const file = e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) this.handleMediaUpload(file);
      });
    }
    if (uploadInput) {
      uploadInput.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (file) this.handleMediaUpload(file);
        e.target.value = "";
      });
    }

    if (urlInput && urlPreview && urlPreviewWrapper) {
      urlInput.addEventListener("input", () => {
        const value = urlInput.value.trim();
        if (value && /^https?:\/\//i.test(value)) {
          urlPreview.src = value;
          urlPreviewWrapper.style.display = "block";
        } else {
          urlPreviewWrapper.style.display = "none";
        }
      });
      urlInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          this.useMediaUrl();
        }
      });
    }
    if (useUrlBtn) useUrlBtn.addEventListener("click", () => this.useMediaUrl());

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.style.display !== "none") this.closeMediaPicker();
    });
  }

  getMediaPickerConfig() {
    if (this.mediaPickerState.mode === "attachment") {
      return {
        title: "Insertar adjunto",
        subtitle: "Explora Storage, sube un PDF/ZIP/DOCX o pega una URL",
        preferredFolder: "blog-files",
        acceptAttr: "",
        hint: "PDF, ZIP, DOCX, XLSX, TXT… hasta 50MB",
        allow: () => true
      };
    }
    if (this.mediaPickerState.mode === "video") {
      return {
        title: "Elegir vídeo",
        subtitle: "Explora Storage, sube un vídeo o pega una URL",
        preferredFolder: "blog-media",
        acceptAttr: "video/*",
        hint: "MP4, WebM u OGG hasta 50MB",
        allow: (item) => !item.contentType || item.contentType.startsWith("video/") || /\.(mp4|webm|ogg|mov)$/i.test(item.name || "")
      };
    }
    return {
      title: "Elegir imagen",
      subtitle: "Explora, busca, sube o elimina imágenes de Firebase Storage",
      preferredFolder: "blog-images",
      acceptAttr: "image/*",
      hint: "PNG, JPG, WebP, GIF o SVG hasta 50MB",
      allow: (item) => !item.contentType || item.contentType.startsWith("image/") || /\.(png|jpe?g|gif|webp|svg|avif|bmp)$/i.test(item.name || "")
    };
  }

  openMediaPicker(options = {}) {
    const modal = document.getElementById("media-picker-modal");
    if (!modal) return;
    const mode = options.mode || "image";

    this.mediaPickerState.mode = mode;
    const config = this.getMediaPickerConfig();
    this.mediaPickerState.onSelect = typeof options.onSelect === "function" ? options.onSelect : null;
    this.mediaPickerState.path = options.path || (mode === "attachment" ? "blog-files" : (mode === "video" ? "blog-media" : "blog-images"));
    this.mediaPickerState.search = "";
    this.mediaPickerState.items = [];
    this.mediaPickerState.prefixes = [];
    this.mediaPickerState.view = "folder";
    this.mediaPickerState.lastLoadedPath = null;

    const titleEl = document.getElementById("media-picker-title");
    const subtitleEl = document.getElementById("media-picker-subtitle");
    const uploadInput = document.getElementById("media-upload-input");
    const uploadHint = document.getElementById("media-upload-hint");
    const searchInput = document.getElementById("media-search-input");
    const urlInput = document.getElementById("media-url-input");
    const urlPreviewWrapper = document.getElementById("media-url-preview-wrapper");
    const urlPreview = document.getElementById("media-url-preview-img");
    const urlHint = document.getElementById("media-url-hint");
    const progress = document.getElementById("media-upload-progress");
    const urlProgress = document.getElementById("media-url-progress");

    if (titleEl) titleEl.innerText = config.title;
    if (subtitleEl) subtitleEl.innerText = config.subtitle;
    if (uploadInput) uploadInput.setAttribute("accept", config.acceptAttr);
    if (uploadHint) uploadHint.innerText = `${config.hint}. Se subirá directamente a Firebase Storage.`;
    if (searchInput) searchInput.value = "";
    if (urlInput) urlInput.value = "";
    if (urlPreview) urlPreview.src = "";
    if (urlPreviewWrapper) urlPreviewWrapper.style.display = "none";
    if (urlHint) urlHint.innerText = "Descargaremos el archivo y lo guardaremos en Firebase Storage. Las URLs externas no se guardan en la entrada.";
    if (progress) progress.style.display = "none";
    if (urlProgress) urlProgress.style.display = "none";

    modal.style.display = "flex";
    this.switchMediaTab(options.initialTab || "browse");
  }

  openPickerForBlock(mode, blockRef) {
    if (!blockRef) return;
    this.openMediaPicker({
      mode,
      onSelect: (url, meta = {}) => {
        blockRef.url = url;
        if (mode === "attachment") {
          blockRef.name = meta.name || "";
          blockRef.size = meta.size || 0;
          blockRef.mime = meta.contentType || "";
        }
        this.pushHistory();
        this.renderBlocks();
        this.autosaveDraft();
      }
    });
  }

  closeMediaPicker() {
    const modal = document.getElementById("media-picker-modal");
    if (modal) modal.style.display = "none";
    this.mediaPickerState.onSelect = null;
  }

  switchMediaTab(tabName = "browse") {
    const modal = document.getElementById("media-picker-modal");
    if (!modal) return;
    modal.querySelectorAll(".media-picker-tab").forEach(tab => {
      tab.classList.toggle("active", tab.getAttribute("data-media-tab") === tabName);
    });
    modal.querySelectorAll(".media-picker-panel").forEach(panel => {
      panel.classList.toggle("active", panel.getAttribute("data-media-panel") === tabName);
    });
    if (tabName === "browse") {
      this.loadMediaFolder(this.mediaPickerState.path);
    }
    if (tabName === "url") {
      setTimeout(() => {
        const input = document.getElementById("media-url-input");
        if (input) input.focus();
      }, 40);
    }
  }

  folderLabel(path) {
    const labels = {
      "blog-images": "Imágenes",
      "blog-media": "Vídeos",
      "blog-files": "Documentos y adjuntos"
    };
    if (!path) return "Storage";
    if (labels[path]) return labels[path];
    const parts = path.split("/").filter(Boolean);
    return parts[parts.length - 1] || path;
  }

  escapeHtml(value = "") {
    return String(value).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    }[c]));
  }

  sanitizeEditorHtml(html = "") {
    const source = String(html || "");
    if (!window.DOMPurify) return this.escapeHtml(source);
    const clean = window.DOMPurify.sanitize(source, {
      ALLOWED_TAGS: ["p", "div", "br", "strong", "b", "em", "i", "u", "s", "code", "a", "span", "ul", "ol", "li", "blockquote", "mark", "small", "sub", "sup"],
      ALLOWED_ATTR: ["href", "title", "target", "rel", "class", "style"],
      ALLOW_DATA_ATTR: false
    });
    // Post-procesado: limpiar style para permitir solo color y background-color
    return clean.replace(/style="([^"]*)"/gi, (match, styleContent) => {
      const allowed = ["color", "background-color"];
      const cleaned = styleContent.split(";")
        .map(s => s.trim())
        .filter(s => {
          const prop = s.split(":")[0].trim().toLowerCase();
          return allowed.includes(prop);
        })
        .join("; ");
      return cleaned ? `style="${cleaned}"` : "";
    });
  }

  formatBytes(bytes) {
    const size = Number(bytes) || 0;
    if (size <= 0) return "—";
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / (1024 * 1024)).toFixed(2)} MB`;
  }

  isMediaItemAllowed(item) {
    const config = this.getMediaPickerConfig();
    return config.allow(item);
  }

  async loadMediaFolder(path = "") {
    const grid = document.getElementById("media-storage-grid");
    const state = this.mediaPickerState;
    state.path = path;
    state.view = "folder";
    state.loading = true;
    state.lastLoadedPath = path;
    if (grid) grid.innerHTML = `<div class="media-picker-empty">Cargando archivos...</div>`;
    this.renderMediaBreadcrumb();

    const dataService = window.blogDataService || window.adminBlogService;
    if (!dataService || typeof dataService.listMedia !== "function") {
      if (grid) grid.innerHTML = `<div class="media-picker-empty" style="color:#f87171;">El explorador de Storage no está disponible.</div>`;
      state.loading = false;
      return;
    }

    const result = await dataService.listMedia(path);
    state.loading = false;
    state.items = result.items || [];
    state.prefixes = result.prefixes || [];
    state.search = "";
    const searchInput = document.getElementById("media-search-input");
    if (searchInput) searchInput.value = "";
    if (!result.success && result.error) {
      if (grid) grid.innerHTML = `<div class="media-picker-empty" style="color:#f87171;">No se pudo leer Storage: ${this.escapeHtml(result.error)}</div>`;
      return;
    }
    this.renderMediaBrowser();
  }

  async loadMediaSearch(query) {
    const grid = document.getElementById("media-storage-grid");
    const state = this.mediaPickerState;
    state.search = query;
    state.view = "search";
    state.loading = true;
    if (grid) grid.innerHTML = `<div class="media-picker-empty">Buscando "${this.escapeHtml(query)}" en Storage...</div>`;
    this.renderMediaBreadcrumb();

    const dataService = window.blogDataService || window.adminBlogService;
    const folders = ["blog-images", "blog-media", "blog-files"];
    const results = [];
    for (const folder of folders) {
      try {
        const res = await dataService.listMedia(folder);
        (res.items || []).forEach(item => results.push(item));
        for (const prefix of (res.prefixes || [])) {
          const sub = await dataService.listMedia(prefix);
          (sub.items || []).forEach(item => results.push(item));
        }
      } catch (e) {
        console.warn("Error buscando en", folder, e);
      }
    }

    const needle = query.toLowerCase();
    state.items = results.filter(item =>
      (item.name || "").toLowerCase().includes(needle) && this.isMediaItemAllowed(item)
    );
    state.prefixes = [];
    state.loading = false;
    this.renderMediaBrowser();
  }

  renderMediaBreadcrumb() {
    const breadcrumb = document.getElementById("media-breadcrumb");
    const backBtn = document.getElementById("btn-media-back");
    const state = this.mediaPickerState;
    if (!breadcrumb) return;

    if (state.view === "search") {
      breadcrumb.innerHTML = `<span class="media-crumb-current">🔍 Resultados para "${this.escapeHtml(state.search)}"</span>`;
      if (backBtn) backBtn.disabled = true;
      return;
    }

    const parts = (state.path || "").split("/").filter(Boolean);
    if (backBtn) backBtn.disabled = parts.length === 0;
    let html = `<button type="button" class="media-crumb" data-path="">🗂️ Storage</button>`;
    parts.forEach((part, index) => {
      const path = parts.slice(0, index + 1).join("/");
      const isLast = index === parts.length - 1;
      html += `<span class="media-crumb-sep">/</span>`;
      if (isLast) {
        html += `<span class="media-crumb-current">${this.escapeHtml(this.folderLabel(path))}</span>`;
      } else {
        html += `<button type="button" class="media-crumb" data-path="${this.escapeHtml(path)}">${this.escapeHtml(this.folderLabel(path))}</button>`;
      }
    });
    breadcrumb.innerHTML = html;
    breadcrumb.querySelectorAll(".media-crumb").forEach(btn => {
      btn.addEventListener("click", () => this.loadMediaFolder(btn.getAttribute("data-path") || ""));
    });
  }

  renderMediaBrowser() {
    const grid = document.getElementById("media-storage-grid");
    if (!grid) return;
    const state = this.mediaPickerState;
    const config = this.getMediaPickerConfig();
    const needle = (state.search || "").toLowerCase();

    let folders = [];
    if (state.view === "folder") {
      if (!state.path) {
        const standard = ["blog-images", "blog-media", "blog-files"];
        folders = Array.from(new Set([...standard, ...(state.prefixes || []).filter(p => !standard.includes(p))]));
        if (state.mode === "image") {
          folders = ["blog-images", "blog-files", "blog-media"].filter(p => folders.includes(p));
        }
      } else {
        folders = state.prefixes || [];
      }
    }

    const items = (state.items || []).filter(item => {
      if (!this.isMediaItemAllowed(item)) return false;
      if (!needle) return true;
      return (item.name || "").toLowerCase().includes(needle);
    });

    if (folders.length === 0 && items.length === 0) {
      grid.innerHTML = `<div class="media-picker-empty">
        ${state.view === "search" ? `No hay resultados para "${this.escapeHtml(state.search)}".` : "Esta carpeta está vacía."}<br>
        <span style="font-size:12px;">Usa la pestaña "Subir archivo" para añadir uno nuevo.</span>
      </div>`;
      return;
    }

    const foldersHtml = folders.map(path => `
      <button type="button" class="media-folder-card" data-folder="${this.escapeHtml(path)}">
        <span class="media-folder-icon">📁</span>
        <span class="media-folder-info">
          <span class="media-folder-name">${this.escapeHtml(this.folderLabel(path))}</span>
          <span class="media-folder-path">${this.escapeHtml(path)}</span>
        </span>
        <span class="media-folder-arrow">›</span>
      </button>
    `).join("");

    const itemsHtml = items.map(item => {
      const contentType = item.contentType || "";
      const isImage = contentType.startsWith("image/") || /\.(png|jpe?g|gif|webp|svg|avif|bmp)$/i.test(item.name || "");
      const isVideo = contentType.startsWith("video/") || /\.(mp4|webm|ogg|mov)$/i.test(item.name || "");
      let preview = `<span class="media-item-icon">📎</span>`;
      if (isImage && item.url) {
        preview = `<img src="${this.escapeHtml(item.url)}" alt="" loading="lazy" />`;
      } else if (isVideo) {
        preview = `<span class="media-item-icon">🎬</span>`;
      } else if (/\.pdf$/i.test(item.name || "")) {
        preview = `<span class="media-item-icon">📕</span>`;
      } else if (/\.(zip|rar|7z)$/i.test(item.name || "")) {
        preview = `<span class="media-item-icon">🗜️</span>`;
      } else if (/\.(docx?|odt)$/i.test(item.name || "")) {
        preview = `<span class="media-item-icon">📝</span>`;
      } else if (/\.(xlsx?|csv)$/i.test(item.name || "")) {
        preview = `<span class="media-item-icon">📊</span>`;
      }

      return `
        <div class="media-item-card" data-path="${this.escapeHtml(item.fullPath || item.path || "")}" data-url="${this.escapeHtml(item.url || "")}">
          <div class="media-item-preview">${preview}</div>
          <div class="media-item-body">
            <span class="media-item-name" title="${this.escapeHtml(item.name || "")}">${this.escapeHtml(item.name || "archivo")}</span>
            <span class="media-item-meta">${this.formatBytes(item.size)}${item.contentType ? ` · ${this.escapeHtml(item.contentType)}` : ""}</span>
          </div>
          <div class="media-item-actions">
            <button type="button" class="media-item-use" title="Usar este archivo">Usar</button>
            <button type="button" class="media-item-delete" title="Eliminar de Storage">✕</button>
          </div>
        </div>
      `;
    }).join("");

    grid.innerHTML = foldersHtml + itemsHtml;

    grid.querySelectorAll(".media-folder-card").forEach(card => {
      card.addEventListener("click", () => this.loadMediaFolder(card.getAttribute("data-folder") || ""));
    });

    grid.querySelectorAll(".media-item-card").forEach(card => {
      card.addEventListener("click", () => {
        const path = card.getAttribute("data-path") || "";
        const item = (this.mediaPickerState.items || []).find(i => (i.fullPath || i.path) === path);
        if (item) this.chooseMediaItem(item);
      });
      const useBtn = card.querySelector(".media-item-use");
      if (useBtn) {
        useBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const path = card.getAttribute("data-path") || "";
          const item = (this.mediaPickerState.items || []).find(i => (i.fullPath || i.path) === path);
          if (item) this.chooseMediaItem(item);
        });
      }
      const delBtn = card.querySelector(".media-item-delete");
      if (delBtn) {
        delBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const path = card.getAttribute("data-path") || "";
          const item = (this.mediaPickerState.items || []).find(i => (i.fullPath || i.path) === path);
          if (item) this.deleteStorageItem(item);
        });
      }
    });
  }

  chooseMediaItem(item) {
    if (!item || !item.url) return;
    const callback = this.mediaPickerState.onSelect;
    const meta = {
      name: item.name || "",
      size: item.size || 0,
      contentType: item.contentType || "",
      path: item.fullPath || item.path || "",
      url: item.url
    };
    this.closeMediaPicker();
    if (callback) callback(item.url, meta);
  }

  async handleMediaUpload(file) {
    if (!file) return;
    const config = this.getMediaPickerConfig();
    const mode = this.mediaPickerState.mode;
    if (mode === "image" && !file.type.startsWith("image/")) {
      alert("Selecciona un archivo de imagen válido.");
      return;
    }
    if (mode === "video" && !file.type.startsWith("video/")) {
      alert("Selecciona un archivo de vídeo válido.");
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      alert("El archivo supera el límite de 50MB.");
      return;
    }

    const progress = document.getElementById("media-upload-progress");
    const fill = document.getElementById("media-upload-progress-fill");
    const text = document.getElementById("media-upload-progress-text");
    const dropzone = document.getElementById("media-upload-dropzone");

    try {
      if (progress) progress.style.display = "block";
      if (fill) fill.style.width = "35%";
      if (text) text.innerText = "Subiendo a Firebase Storage...";
      if (dropzone) dropzone.style.opacity = "0.5";

      const dataService = window.blogDataService || window.adminBlogService;
      const currentFolder = this.mediaPickerState.view === "folder" ? this.mediaPickerState.path : "";
      const res = await dataService.uploadMedia(file, file.name, { folder: currentFolder || config.preferredFolder });
      if (fill) fill.style.width = "100%";
      if (text) text.innerText = "¡Archivo subido!";
      setTimeout(() => {
        if (progress) progress.style.display = "none";
        if (fill) fill.style.width = "0%";
        if (dropzone) dropzone.style.opacity = "1";
        this.chooseMediaItem({
          url: res.url,
          name: file.name,
          size: file.size,
          contentType: file.type || "",
          fullPath: res.path || "",
          path: res.path || ""
        });
      }, 350);
    } catch (err) {
      console.error(err);
      alert("Error al subir el archivo: " + (err.message || err));
      if (progress) progress.style.display = "none";
      if (dropzone) dropzone.style.opacity = "1";
    }
  }

  async useMediaUrl() {
    const input = document.getElementById("media-url-input");
    const raw = input ? input.value.trim() : "";
    if (!raw) {
      alert("Introduce una URL válida.");
      return;
    }
    const config = this.getMediaPickerConfig();
    const progress = document.getElementById("media-url-progress");
    const fill = document.getElementById("media-url-progress-fill");
    const text = document.getElementById("media-url-progress-text");
    const useBtn = document.getElementById("btn-media-use-url");

    try {
      if (progress) progress.style.display = "block";
      if (fill) fill.style.width = "40%";
      if (text) text.innerText = "Descargando y guardando en Storage...";
      if (useBtn) useBtn.disabled = true;

      const dataService = window.blogDataService || window.adminBlogService;
      const res = await dataService.uploadFromUrl(raw, "", { folder: config.preferredFolder });
      if (!res || !res.url || res.isFallback) throw new Error("Storage no disponible.");
      if (fill) fill.style.width = "100%";
      if (text) text.innerText = "¡Guardado en Storage!";
      setTimeout(() => {
        this.chooseMediaItem({
          url: res.url,
          name: res.name || decodeURIComponent(raw.split("/").pop() || "") || "archivo",
          size: 0,
          contentType: "",
          fullPath: res.path || "",
          path: res.path || ""
        });
      }, 300);
    } catch (err) {
      console.warn("No se pudo guardar la URL en Storage:", err);
      if (progress) progress.style.display = "none";
      if (useBtn) useBtn.disabled = false;
      alert("No se pudo guardar el archivo en Firebase Storage. Prueba con otra URL o súbelo directamente.");
    }
  }

  async importExternalUrl(url, mode, onSelect) {
    if (!url) return false;
    const folder = mode === "attachment" ? "blog-files" : (mode === "video" ? "blog-media" : "blog-images");
    try {
      const dataService = window.blogDataService || window.adminBlogService;
      const res = await dataService.uploadFromUrl(url, "", { folder });
      if (!res || !res.url || res.isFallback) throw new Error("Storage no disponible.");
      if (onSelect) onSelect(res.url, { name: res.name || "", size: 0, contentType: res.contentType || "", path: res.path || "", url: res.url });
      return true;
    } catch (err) {
      console.warn("No se pudo guardar la URL en Storage:", err);
      alert("No se pudo guardar el archivo en Firebase Storage. Prueba con otra URL o súbelo directamente.");
      return false;
    }
  }

  async deleteStorageItem(item) {
    const name = item.name || "este archivo";
    const ok = confirm(`¿Eliminar "${name}" de Firebase Storage?\n\nPuede estar en uso en una entrada. Esta acción no se puede deshacer.`);
    if (!ok) return;

    const dataService = window.blogDataService || window.adminBlogService;
    const deleted = await dataService.deleteMediaByPath(item.fullPath || item.path);
    if (!deleted) {
      alert("No se pudo eliminar el archivo. Comprueba tus permisos de Storage.");
      return;
    }
    this.mediaPickerState.items = (this.mediaPickerState.items || []).filter(i => (i.fullPath || i.path) !== (item.fullPath || item.path));
    this.renderMediaBrowser();
  }

  initEmojiPicker() {
    const popover = document.getElementById("emoji-popover");
    const picker = document.getElementById("notion-emoji-picker");
    const manualInput = document.getElementById("emoji-custom-manual");
    const btnManual = document.getElementById("btn-apply-manual-emoji");
    const btnRemoveIcon = document.getElementById("btn-remove-icon");
    const btnPopoverRemove = document.getElementById("btn-popover-remove-icon");
    const btnAddIcon = document.getElementById("btn-add-icon");
    const editorIcon = document.getElementById("editor-icon");

    const openPopover = (anchorEl) => {
      if (!popover || !anchorEl) return;
      const rect = anchorEl.getBoundingClientRect();
      popover.style.position = "fixed";
      popover.style.top = `${Math.min(rect.bottom + 8, window.innerHeight - 440)}px`;
      popover.style.left = `${Math.max(16, Math.min(rect.left, window.innerWidth - 360))}px`;
      popover.style.zIndex = "1150";
      popover.style.display = "flex";
      if (manualInput) manualInput.value = "";
    };

    const closePopover = () => {
      if (popover) popover.style.display = "none";
    };

    if (editorIcon) {
      editorIcon.addEventListener("click", (e) => {
        e.stopPropagation();
        openPopover(editorIcon);
      });
    }

    if (btnAddIcon) {
      btnAddIcon.addEventListener("click", (e) => {
        e.stopPropagation();
        openPopover(btnAddIcon);
      });
    }

    // Escuchar selección de emoji oficial del Web Component (100% Unicode)
    if (picker) {
      picker.addEventListener("emoji-click", (e) => {
        const unicode = e.detail?.unicode || e.detail?.emoji?.unicode || (typeof e.detail === "string" ? e.detail : null);
        if (unicode) {
          this.setIcon(unicode);
          this.autosaveDraft();
          closePopover();
        }
      });
    }

    // Entrada manual personalizada para cualquier símbolo o texto
    if (btnManual && manualInput) {
      const applyManual = () => {
        const val = manualInput.value.trim();
        if (val) {
          this.setIcon(val);
          this.autosaveDraft();
          manualInput.value = "";
          closePopover();
        }
      };
      btnManual.addEventListener("click", (e) => {
        e.stopPropagation();
        applyManual();
      });
      manualInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          e.stopPropagation();
          applyManual();
        } else if (e.key === "Escape") {
          closePopover();
        }
      });
    }

    if (btnRemoveIcon) {
      btnRemoveIcon.addEventListener("click", (e) => {
        e.stopPropagation();
        this.setIcon(null);
        this.autosaveDraft();
        closePopover();
      });
    }

    if (btnPopoverRemove) {
      btnPopoverRemove.addEventListener("click", (e) => {
        e.stopPropagation();
        this.setIcon(null);
        this.autosaveDraft();
        closePopover();
      });
    }

    document.addEventListener("click", (e) => {
      if (popover && popover.style.display !== "none") {
        const path = e.composedPath ? e.composedPath() : [];
        if (!path.includes(popover) && !path.includes(editorIcon) && !path.includes(btnAddIcon)) {
          closePopover();
        }
      }
    });
  }

  loadPostData(post) {
    this.currentPostId = post.id;
    this.currentDraftId = null;
    this._publishedDirty = false;
    clearTimeout(this._publishedSaveTimer);
    localStorage.removeItem("asir_active_draft_id");
    const titleEl = document.getElementById("editor-title");
    if (titleEl) titleEl.value = post.title || "";
    this.setIcon(post.icon || "🐧");
    this.setCoverImage(post.coverImage || null);
    this.setToc(post.toc || null);
    this.setDescription(post.description || "");
    this.setPrivacy(Boolean(post.isPrivate));
    this.setLayoutWidth(post.layoutWidth || "centered");
    this.selectedTag = post.tag || "ISO";
    this.renderTagsSelector();
    this.blocks = post.blocks && post.blocks.length > 0 ? post.blocks : [{ type: "p", text: "" }];
    this.history = [];
    this.historyIndex = -1;
    this.pushHistory(true);
    this.renderBlocks();
  }

  renderBlocks() {
    if (!this.container) return;
    this.container.innerHTML = "";

    if (this.blocks.length === 0) {
      this.blocks = [{ type: "p", text: "" }];
    }

    this.blocks.forEach((block, index) => {
      const blockEl = document.createElement("div");
      blockEl.className = "editor-block";
      blockEl.setAttribute("data-type", block.type);
      blockEl.setAttribute("data-index", index);

      // Handle lateral para mover, duplicar o borrar
      const handleEl = document.createElement("div");
      handleEl.className = "block-handle";
      handleEl.innerHTML = `
        <span class="btn-block-action btn-drag-handle" title="Arrastra para reordenar" draggable="true" style="cursor: grab;">⋮⋮</span>
        <button type="button" class="btn-block-action btn-move-up" title="Mover arriba" ${index === 0 ? 'disabled style="opacity:0.3;"' : ''}>▲</button>
        <button type="button" class="btn-block-action btn-move-down" title="Mover abajo" ${index === this.blocks.length - 1 ? 'disabled style="opacity:0.3;"' : ''}>▼</button>
        <button type="button" class="btn-block-action btn-dup-block" title="Duplicar bloque"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="13" height="13" x="9" y="9" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></button>
        <button type="button" class="btn-block-action btn-add-block" title="Insertar bloque debajo">+</button>
        <button type="button" class="btn-block-action btn-del-block" title="Eliminar bloque">✕</button>
      `;

      handleEl.querySelector(".btn-move-up").addEventListener("click", (e) => {
        e.stopPropagation();
        this.moveBlock(index, index - 1);
      });

      handleEl.querySelector(".btn-move-down").addEventListener("click", (e) => {
        e.stopPropagation();
        this.moveBlock(index, index + 1);
      });

      handleEl.querySelector(".btn-dup-block").addEventListener("click", (e) => {
        e.stopPropagation();
        this.duplicateBlock(index);
      });

      handleEl.querySelector(".btn-add-block").addEventListener("click", (e) => {
        e.stopPropagation();
        this.insertBlock(index + 1, "p");
      });

      handleEl.querySelector(".btn-del-block").addEventListener("click", (e) => {
        e.stopPropagation();
        this.removeBlock(index);
      });

      // Drag & Drop
      const dragHandle = handleEl.querySelector(".btn-drag-handle");
      dragHandle.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", index);
        e.dataTransfer.effectAllowed = "move";
        blockEl.style.opacity = "0.4";
      });

      dragHandle.addEventListener("dragend", () => {
        blockEl.style.opacity = "1";
      });

      blockEl.addEventListener("dragover", (e) => {
        e.preventDefault();
        const isFile = e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files");
        if (isFile) {
          e.dataTransfer.dropEffect = "copy";
          blockEl.style.borderTop = "2px dashed #60a5fa";
        } else {
          e.dataTransfer.dropEffect = "move";
          blockEl.style.borderTop = "2px solid #3b82f6";
        }
      });

      blockEl.addEventListener("dragleave", () => {
        blockEl.style.borderTop = "";
      });

      blockEl.addEventListener("drop", async (e) => {
        e.preventDefault();
        blockEl.style.borderTop = "";

        // Si se han soltado archivos de imagen/vídeo desde el ordenador
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith("image/") || f.type.startsWith("video/"));
          if (files.length > 0) {
            const dataService = window.blogDataService || window.adminBlogService;
            for (let i = 0; i < files.length; i++) {
              const file = files[i];
              if (file.size > 50 * 1024 * 1024) {
                alert(`El archivo ${file.name} excede los 50MB permitidos.`);
                continue;
              }
              const isVideo = file.type.startsWith("video/");
              try {
                const res = await dataService.uploadMedia(file, file.name);
                const newBlock = isVideo
                  ? { type: "video", url: res.url, caption: "", size: "100%", align: "center", customWidth: "100%" }
                  : { type: "image", url: res.url, caption: "", size: "100%", align: "center", customWidth: "100%" };
                this.blocks.splice(index + 1 + i, 0, newBlock);
              } catch (err) {
                console.error("Error al subir archivo arrastrado:", err);
                alert(`Error al subir ${file.name}`);
              }
            }
            this.pushHistory();
            this.renderBlocks();
            this.autosaveDraft();
            return;
          }
        }

        // Reordenación de bloques internos mediante tirador ⠿
        const fromIndex = parseInt(e.dataTransfer.getData("text/plain"), 10);
        if (!isNaN(fromIndex) && fromIndex !== index) {
          this.moveBlock(fromIndex, index);
        }
      });

      blockEl.appendChild(handleEl);

      // Renderizado del contenido editable según tipo
      const contentEl = this.createBlockElement(block, index);
      blockEl.appendChild(contentEl);

      this.container.appendChild(blockEl);
    });

    // La vista previa del índice del documento se refresca con los encabezados actuales
    if (this.toc) this.updateTocPreview();
  }

  moveBlock(from, to) {
    if (to < 0 || to >= this.blocks.length) return;
    const item = this.blocks.splice(from, 1)[0];
    this.blocks.splice(to, 0, item);
    this.pushHistory();
    this.renderBlocks();
    this.autosaveDraft();
  }

  duplicateBlock(index) {
    if (index < 0 || index >= this.blocks.length) return;
    const clone = JSON.parse(JSON.stringify(this.blocks[index]));
    this.blocks.splice(index + 1, 0, clone);
    this.pushHistory();
    this.renderBlocks();
    this.autosaveDraft();
  }

  createDefaultBlock(type) {
    let newBlock = { type: type, text: "" };
    if (type === "code") {
      newBlock = { type: "code", lang: "bash", code: "" };
    } else if (type === "callout") {
      newBlock = { type: "callout", icon: "💡", style: "info", text: "" };
    } else if (type === "troubleshooting") {
      newBlock = { type: "troubleshooting", error: "", solution: "" };
    } else if (type === "toggle") {
      newBlock = { type: "toggle", title: "", body: "" };
    } else if (type === "table") {
      newBlock = {
        type: "table",
        headers: ["Equipo / Parámetro", "IP / Valor", "Función / Notas"],
        rows: [["", "", ""]]
      };
    } else if (type === "todo") {
      newBlock = { type: "todo", checked: false, text: "" };
    } else if (type === "image") {
      newBlock = { type: "image", url: "", caption: "", size: "100%", align: "center", customWidth: "100%" };
    } else if (type === "video") {
      newBlock = { type: "video", url: "", caption: "", size: "100%", align: "center", customWidth: "100%" };
    } else if (type === "attachment") {
      newBlock = { type: "attachment", url: "", name: "", size: 0, mime: "", caption: "" };
    } else if (type === "columns") {
      newBlock = {
        type: "columns",
        ratio: "50-50",
        col1: { type: "p", text: "" },
        col2: { type: "p", text: "" }
      };
    } else if (type === "divider") {
      newBlock = { type: "divider" };
    } else if (type === "interactive-lab") {
      newBlock = {
        type: "interactive-lab",
        badgeText: "LABORATORIO ASIR",
        title: "Laboratorio Interactivo",
        description: "",
        buttonText: "PUSH TO ENGAGE",
        transparent: false,
        onlyButton: false,
        autoLaunch: false,
        labData: {
          title: "Laboratorio Interactivo",
          duration: 5,
          scenes: [
            { id: "scene_1", name: "Escena 1", duration: 5, items: [] }
          ]
        }
      };
    }
    return newBlock;
  }

  insertBlock(index, type = "p") {
    const newBlock = this.createDefaultBlock(type);
    this.blocks.splice(index, 0, newBlock);
    this.pushHistory();
    this.renderBlocks();
    this.autosaveDraft();

    // Enfocar el nuevo bloque
    setTimeout(() => {
      const newBlockEl = this.container.querySelector(`[data-index="${index}"] .block-editable, [data-index="${index}"] input, [data-index="${index}"] textarea`);
      if (newBlockEl) newBlockEl.focus();
    }, 50);
  }

  removeBlock(index) {
    if (this.blocks.length <= 1) {
      this.blocks = [{ type: "p", text: "" }];
    } else {
      this.blocks.splice(index, 1);
    }
    this.pushHistory();
    this.renderBlocks();
    this.autosaveDraft();
  }

  createBlockElement(block, index, colContext = null) {
    const currBlock = (colContext && this.blocks[colContext.parentIndex]) ? this.blocks[colContext.parentIndex][colContext.colKey] : (this.blocks[index] || block);

    // 1. BLOQUE DE CÓDIGO
    if (block.type === "code") {
      const isTrans = Boolean(currBlock.transparent);
      const box = document.createElement("div");
      box.className = `editor-code-box ${isTrans ? 'is-transparent' : ''}`;
      box.innerHTML = `
        <div class="editor-code-bar">
          <div style="display:flex; align-items:center; gap:8px;">
            <select class="code-lang-select">
              <option value="bash" ${currBlock.lang === 'bash' ? 'selected' : ''}>BASH / TERMINAL</option>
              <option value="powershell" ${currBlock.lang === 'powershell' ? 'selected' : ''}>POWERSHELL</option>
              <option value="cisco" ${currBlock.lang === 'cisco' ? 'selected' : ''}>CISCO IOS</option>
              <option value="sql" ${currBlock.lang === 'sql' ? 'selected' : ''}>SQL</option>
              <option value="json" ${currBlock.lang === 'json' ? 'selected' : ''}>JSON / YAML</option>
              <option value="python" ${currBlock.lang === 'python' ? 'selected' : ''}>PYTHON</option>
            </select>
            <input type="text" class="code-filename-input" placeholder="nombre-archivo.sh (opcional)" value="${currBlock.filename || ''}" style="background:transparent; border:none; border-bottom:1px solid rgba(255,255,255,0.15); color:#a1a1aa; font-family:var(--font-mono, monospace); font-size:11px; padding:2px 6px; outline:none; max-width:200px;" title="Nombre de archivo opcional" />
          </div>
          <button type="button" class="block-style-toggle code-trans-btn ${isTrans ? 'active' : ''}" title="Alternar estilo transparente o caja">
            ${isTrans ? 'Transparente' : 'Caja'}
          </button>
        </div>
        <textarea class="editor-code-input" placeholder="# Escribe tus comandos o scripts aquí...">${currBlock.code || ""}</textarea>
      `;

      box.querySelector(".code-lang-select").addEventListener("change", (e) => {
        currBlock.lang = e.target.value;
        this.autosaveDraft();
      });

      const filenameInput = box.querySelector(".code-filename-input");
      filenameInput.addEventListener("input", (e) => {
        currBlock.filename = e.target.value;
        this.autosaveDraft();
      });

      const transBtn = box.querySelector(".code-trans-btn");
      transBtn.addEventListener("click", () => {
        currBlock.transparent = !currBlock.transparent;
        box.classList.toggle("is-transparent", currBlock.transparent);
        transBtn.classList.toggle("active", currBlock.transparent);
        transBtn.innerHTML = currBlock.transparent ? "Transparente" : "Caja";
        this.autosaveDraft();
      });

      const textarea = box.querySelector(".editor-code-input");
      textarea.addEventListener("input", (e) => {
        currBlock.code = e.target.value;
        this.debounceHistory();
        this.autosaveDraft();
      });

      return box;
    }

    // 2. BLOQUE PROBLEMA / SOLUCIÓN (TROUBLESHOOTING)
    if (block.type === "troubleshooting") {
      const isTrans = Boolean(currBlock.transparent);
      const box = document.createElement("div");
      box.className = `editor-troubleshooting-box ${isTrans ? 'is-transparent' : ''}`;
      const customTitle = currBlock.customTitle || "CASO DE LABORATORIO / FIX";
      const errorLabel = currBlock.errorLabel || "Problema / Error";
      const solutionLabel = currBlock.solutionLabel || "Causa & Solución";

      box.innerHTML = `
        <div class="trouble-header">
          <span class="trouble-title-editable" contenteditable="true" title="Haz clic para personalizar este título">${customTitle}</span>
          <button type="button" class="block-style-toggle trouble-trans-btn ${isTrans ? 'active' : ''}" title="Alternar estilo transparente o caja">
            ${isTrans ? 'Transparente' : 'Caja'}
          </button>
        </div>
        <div class="trouble-row error-row">
          <div class="trouble-label error-label">
            <span class="trouble-label-editable error-lbl" contenteditable="true" title="Haz clic para personalizar la etiqueta">${errorLabel}</span>
          </div>
          <div class="block-editable trouble-error-text" contenteditable="true" data-placeholder="Describe el error, código de fallo o síntoma en la máquina...">${currBlock.error || ""}</div>
        </div>
        <div class="trouble-row solution-row">
          <div class="trouble-label solution-label">
            <span class="trouble-label-editable solution-lbl" contenteditable="true" title="Haz clic para personalizar la etiqueta">${solutionLabel}</span>
          </div>
          <div class="block-editable trouble-solution-text" contenteditable="true" data-placeholder="Explica qué estaba fallando y el comando o pasos exactos para solucionarlo...">${currBlock.solution || ""}</div>
        </div>
      `;

      const titleEl = box.querySelector(".trouble-title-editable");
      titleEl.addEventListener("input", () => {
        currBlock.customTitle = titleEl.innerText;
        this.autosaveDraft();
      });

      const transBtn = box.querySelector(".trouble-trans-btn");
      transBtn.addEventListener("click", () => {
        currBlock.transparent = !currBlock.transparent;
        box.classList.toggle("is-transparent", currBlock.transparent);
        transBtn.classList.toggle("active", currBlock.transparent);
        transBtn.innerHTML = currBlock.transparent ? "Transparente" : "Caja";
        this.autosaveDraft();
      });

      const errorLblEl = box.querySelector(".error-lbl");
      errorLblEl.addEventListener("input", () => {
        currBlock.errorLabel = errorLblEl.innerText;
        this.autosaveDraft();
      });

      const solutionLblEl = box.querySelector(".solution-lbl");
      solutionLblEl.addEventListener("input", () => {
        currBlock.solutionLabel = solutionLblEl.innerText;
        this.autosaveDraft();
      });

      const errorEl = box.querySelector(".trouble-error-text");
      const solutionEl = box.querySelector(".trouble-solution-text");

      errorEl.addEventListener("input", () => {
        currBlock.error = errorEl.innerHTML;
        this.debounceHistory();
        this.autosaveDraft();
      });

      solutionEl.addEventListener("input", () => {
        currBlock.solution = solutionEl.innerHTML;
        this.debounceHistory();
        this.autosaveDraft();
      });

      return box;
    }

    // 3. BLOQUE TOGGLE / ACORDEÓN DESPLEGABLE
    if (block.type === "toggle") {
      const box = document.createElement("div");
      box.className = "editor-toggle-box";
      box.innerHTML = `
        <div class="toggle-title-row">
          <span class="toggle-arrow">▶</span>
          <div class="block-editable toggle-title" contenteditable="true" style="font-weight:600;" data-placeholder="Título del desplegable (ej: Ver fichero completo /etc/dhcpd.conf)...">${currBlock.title || ""}</div>
        </div>
        <div class="toggle-body-row">
          <div class="block-editable toggle-body" contenteditable="true" data-placeholder="Contenido que se despliega al hacer clic...">${currBlock.body || ""}</div>
        </div>
      `;

      const titleEl = box.querySelector(".toggle-title");
      const bodyEl = box.querySelector(".toggle-body");

      titleEl.addEventListener("input", () => {
        currBlock.title = titleEl.innerText;
        this.debounceHistory();
        this.autosaveDraft();
      });

      bodyEl.addEventListener("input", () => {
        currBlock.body = bodyEl.innerHTML;
        this.debounceHistory();
        this.autosaveDraft();
      });

      return box;
    }

    // 4. BLOQUE TABLA DE DATOS / SUBREDES
    if (block.type === "table") {
      const box = document.createElement("div");
      box.className = "editor-table-box";
      const headers = currBlock.headers || ["Equipo / Parámetro", "IP / Valor", "Función / Notas"];
      const rows = currBlock.rows && currBlock.rows.length > 0 ? currBlock.rows : [["", "", ""]];

      let tableHtml = `<table class="table-edit-grid"><thead><tr>`;
      headers.forEach((h, hIdx) => {
        tableHtml += `<th contenteditable="true" class="table-th-cell" data-col="${hIdx}">${h}</th>`;
      });
      tableHtml += `</tr></thead><tbody>`;

      rows.forEach((row, rIdx) => {
        tableHtml += `<tr>`;
        headers.forEach((_, cIdx) => {
          tableHtml += `<td contenteditable="true" class="table-td-cell" data-row="${rIdx}" data-col="${cIdx}">${row[cIdx] || ""}</td>`;
        });
        tableHtml += `</tr>`;
      });
      tableHtml += `</tbody></table>`;

      tableHtml += `
        <div class="table-actions-row">
          <button type="button" class="btn-secondary btn-sm btn-add-row">+ Añadir fila</button>
          <button type="button" class="btn-secondary btn-sm btn-del-row" style="color:#f87171;">- Quitar última fila</button>
        </div>
      `;

      box.innerHTML = tableHtml;

      // Eventos celdas cabecera
      box.querySelectorAll(".table-th-cell").forEach(th => {
        th.addEventListener("input", () => {
          const col = parseInt(th.getAttribute("data-col"), 10);
          if (!currBlock.headers) currBlock.headers = [...headers];
          currBlock.headers[col] = th.innerText;
          this.autosaveDraft();
        });
      });

      // Eventos celdas cuerpo
      box.querySelectorAll(".table-td-cell").forEach(td => {
        td.addEventListener("input", () => {
          const r = parseInt(td.getAttribute("data-row"), 10);
          const c = parseInt(td.getAttribute("data-col"), 10);
          if (!currBlock.rows) currBlock.rows = rows;
          if (!currBlock.rows[r]) currBlock.rows[r] = [];
          currBlock.rows[r][c] = td.innerText;
          this.autosaveDraft();
        });
      });

      // Añadir fila
      box.querySelector(".btn-add-row").addEventListener("click", () => {
        if (!currBlock.rows) currBlock.rows = rows;
        currBlock.rows.push(new Array(headers.length).fill(""));
        this.pushHistory();
        this.renderBlocks();
        this.autosaveDraft();
      });

      // Quitar fila
      box.querySelector(".btn-del-row").addEventListener("click", () => {
        if (currBlock.rows && currBlock.rows.length > 1) {
          currBlock.rows.pop();
          this.pushHistory();
          this.renderBlocks();
          this.autosaveDraft();
        }
      });

      return box;
    }

    // 5. BLOQUE CALLOUT / NOTA
    if (block.type === "callout") {
      const isTrans = Boolean(currBlock.transparent);
      const box = document.createElement("div");
      box.className = `editor-callout-box ${currBlock.style || 'info'} ${isTrans ? 'is-transparent' : ''}`;
      box.innerHTML = `
        <span class="editor-callout-icon" title="Haz clic para cambiar icono">${currBlock.icon || "💡"}</span>
        <div class="block-editable" contenteditable="true" data-placeholder="Escribe una nota importante o tip técnico...">${currBlock.text || ""}</div>
        <button type="button" class="block-style-toggle callout-trans-btn ${isTrans ? 'active' : ''}" style="margin-left:auto; font-size:10px; padding:2px 6px; align-self:flex-start;" title="Alternar estilo transparente o caja con fondo">
          ${isTrans ? 'Sin fondo' : 'Con fondo'}
        </button>
      `;

      const iconEl = box.querySelector(".editor-callout-icon");
      const calloutPresets = [
        { icon: "💡", style: "info" },
        { icon: "⚠️", style: "warning" },
        { icon: "🚨", style: "alert" },
        { icon: "📌", style: "info" },
        { icon: "✅", style: "success" }
      ];

      iconEl.addEventListener("click", () => {
        const curIdx = calloutPresets.findIndex(p => p.icon === (currBlock.icon || "💡"));
        const next = calloutPresets[(curIdx + 1) % calloutPresets.length];
        currBlock.icon = next.icon;
        currBlock.style = next.style;
        iconEl.innerText = next.icon;
        box.className = `editor-callout-box ${next.style} ${currBlock.transparent ? 'is-transparent' : ''}`;
        this.autosaveDraft();
      });

      const transBtn = box.querySelector(".callout-trans-btn");
      transBtn.addEventListener("click", () => {
        currBlock.transparent = !currBlock.transparent;
        box.classList.toggle("is-transparent", currBlock.transparent);
        transBtn.classList.toggle("active", currBlock.transparent);
        transBtn.innerHTML = currBlock.transparent ? "Sin fondo" : "Con fondo";
        this.autosaveDraft();
      });

      const editable = box.querySelector(".block-editable");
      editable.addEventListener("input", () => {
        currBlock.text = editable.innerHTML;
        this.debounceHistory();
        this.autosaveDraft();
      });
      return box;
    }

    // 6. BLOQUE TODO / CHECKLIST
    if (block.type === "todo") {
      const box = document.createElement("div");
      box.className = "editor-todo-box";
      box.innerHTML = `
        <input type="checkbox" class="todo-check" ${currBlock.checked ? "checked" : ""} />
        <div class="block-editable" contenteditable="true" data-placeholder="Tarea o paso de laboratorio...">${currBlock.text || ""}</div>
      `;

      const checkbox = box.querySelector(".todo-check");
      checkbox.addEventListener("change", () => {
        currBlock.checked = checkbox.checked;
        this.autosaveDraft();
      });

      const editable = box.querySelector(".block-editable");
      editable.addEventListener("input", () => {
        currBlock.text = editable.innerHTML;
        this.debounceHistory();
        this.autosaveDraft();
      });

      editable.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          if (colContext) {
            document.execCommand("insertLineBreak");
          } else {
            this.insertBlock(index + 1, "todo");
          }
        }
        if (e.key === "Backspace" && editable.innerText.trim() === "") {
          e.preventDefault();
          if (colContext) {
            this.blocks[colContext.parentIndex][colContext.colKey] = this.createDefaultBlock("p");
            this.renderBlocks();
            this.autosaveDraft();
          } else if (this.blocks.length > 1) {
            this.removeBlock(index);
          }
        }
      });

      return box;
    }

    // 7. BLOQUE IMAGEN (Notion-Grade con Resize Libre y Alineación)
    if (block.type === "image") {
      const box = document.createElement("div");
      box.className = "editor-image-box";
      const hasUrl = Boolean(block.url);
      const imgWidth = block.customWidth || block.size || "100%";
      const align = block.align || "center";
      const hasBorder = Boolean(block.hasBorder);
      const hasCaption = Boolean(block.caption && block.caption.trim());

      // Estado Cargando (placeholder de pegado Ctrl+V)
      if (block._loading && block._placeholderId) {
        box.id = block._placeholderId;
        box.innerHTML = `
          <div class="media-loading" style="width:100%; aspect-ratio: 16/9; background:var(--bg-surface); border:1px dashed var(--border-subtle); border-radius:8px; display:flex; align-items:center; justify-content:center; gap:10px; color:var(--text-muted); font-family:var(--font-mono); font-size:12px;">
            <span class="spin-icon" style="animation:spin 1s linear infinite;">⏳</span>
            <span>Subiendo captura a Storage…</span>
          </div>`;
        return box;
      }

      if (!hasUrl) {
        // Estado Vacío: Minimalista y con Soporte Drag & Drop
        box.innerHTML = `
          <div class="media-empty-zone">
            <div style="display:flex; align-items:center; gap:8px;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
              <span style="font-size:12px; color:#a1a1aa;">Añadir imagen:</span>
            </div>
            <input type="text" class="media-url-input-clean" placeholder="Pega enlace de imagen o explora Firebase Storage..." />
            <div class="media-empty-actions">
              <button type="button" class="btn-secondary btn-sm btn-pick-image-storage" style="display:inline-flex; align-items:center; gap:5px;">
                🗂️ Explorar Storage
              </button>
              <label class="btn-secondary btn-sm" style="cursor:pointer; display:inline-flex; align-items:center; gap:5px;">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>
                <span>Subir archivo</span>
                <input type="file" accept="image/*" class="file-upload-input" style="display:none;" />
              </label>
            </div>
          </div>
        `;

        const emptyZone = box.querySelector(".media-empty-zone");
        const urlInput = box.querySelector(".media-url-input-clean");
        const fileInput = box.querySelector(".file-upload-input");
        const uploadLabel = box.querySelector("label");
        const pickStorageBtn = box.querySelector(".btn-pick-image-storage");

        if (pickStorageBtn) {
          pickStorageBtn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.openMediaPicker({
              mode: "image",
              onSelect: (url) => {
                currBlock.url = url;
                this.pushHistory();
                this.renderBlocks();
                this.autosaveDraft();
              }
            });
          });
        }

        const uploadFile = async (file) => {
          if (!file) return;
          if (file.size > 50 * 1024 * 1024) {
            alert("El archivo excede el límite de 50MB.");
            return;
          }
          const origHtml = uploadLabel.innerHTML;
          uploadLabel.innerHTML = `<span class="spin-icon">⏳</span><span>Subiendo...</span>`;
          try {
            const dataService = window.blogDataService || window.adminBlogService;
            const res = await dataService.uploadMedia(file, file.name);
            currBlock.url = res.url;
            this.pushHistory();
            this.renderBlocks();
            this.autosaveDraft();
          } catch (err) {
            alert("Error subiendo la imagen.");
            uploadLabel.innerHTML = origHtml;
          }
        };

        urlInput.addEventListener("keydown", async (e) => {
          if (e.key === "Enter" && urlInput.value.trim()) {
            e.preventDefault();
            const rawUrl = urlInput.value.trim();
            urlInput.disabled = true;
            urlInput.placeholder = "Guardando en Storage...";
            const applied = await this.importExternalUrl(rawUrl, "image", (finalUrl) => {
              currBlock.url = finalUrl;
              this.pushHistory();
              this.renderBlocks();
              this.autosaveDraft();
            });
            if (!applied) {
              urlInput.disabled = false;
              urlInput.placeholder = "Pega enlace de imagen o explora Firebase Storage...";
            }
          }
        });

        fileInput.addEventListener("change", (e) => {
          uploadFile(e.target.files[0]);
        });

        // Soporte Drag & Drop arrastrando imagen desde el PC o navegador
        emptyZone.addEventListener("dragover", (e) => {
          e.preventDefault();
          e.stopPropagation();
          emptyZone.classList.add("is-dragover");
        });
        emptyZone.addEventListener("dragleave", (e) => {
          e.preventDefault();
          e.stopPropagation();
          emptyZone.classList.remove("is-dragover");
        });
        emptyZone.addEventListener("drop", (e) => {
          e.preventDefault();
          e.stopPropagation();
          emptyZone.classList.remove("is-dragover");
          if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            uploadFile(e.dataTransfer.files[0]);
          }
        });

        return box;
      }

      // Estado Cargado: Solo la Imagen con Toolbar Flotante Hover y Tiradores de Resize Libre
      box.innerHTML = `
        <div class="media-loaded-wrapper align-${align}">
          <div class="media-content-container" style="width:${imgWidth}; max-width:100%;">
            <div class="media-floating-toolbar">
              <!-- Alineaciones -->
              <button type="button" class="media-tool-btn btn-align ${align === 'center' ? 'active' : ''}" data-align="center" title="Alinear al centro">≡ Centro</button>
              <button type="button" class="media-tool-btn btn-align ${align === 'left' ? 'active' : ''}" data-align="left" title="Alinear a la izquierda">← Izq</button>
              <button type="button" class="media-tool-btn btn-align ${align === 'right' ? 'active' : ''}" data-align="right" title="Alinear a la derecha">→ Der</button>
              <button type="button" class="media-tool-btn btn-align ${align === 'float-left' ? 'active' : ''}" data-align="float-left" title="Flotar junto al texto">↔ Flotar</button>
              <div class="media-tool-divider"></div>

              <!-- Anchos predefinidos rápidos -->
              <button type="button" class="media-tool-btn btn-size ${imgWidth === '100%' ? 'active' : ''}" data-size="100%" title="Ancho completo">100%</button>
              <button type="button" class="media-tool-btn btn-size ${imgWidth === '75%' ? 'active' : ''}" data-size="75%" title="75%">75%</button>
              <button type="button" class="media-tool-btn btn-size ${imgWidth === '50%' ? 'active' : ''}" data-size="50%" title="50%">50%</button>
              <div class="media-tool-divider"></div>

              <!-- Opciones de formato -->
              <button type="button" class="media-tool-btn btn-border ${hasBorder ? 'active' : ''}" title="Alternar marco sutil">${hasBorder ? 'Con marco' : 'Sin marco'}</button>
              <button type="button" class="media-tool-btn btn-caption-toggle ${hasCaption ? 'active' : ''}" title="Activar/desactivar pie de foto">${hasCaption ? 'Quitar pie' : '+ Pie'}</button>
              <div class="media-tool-divider"></div>

              <!-- Menú de cambiar imagen con popover (Subir o URL) -->
              <div style="position:relative; display:inline-block;">
                <button type="button" class="media-tool-btn btn-replace-img" title="Cambiar imagen">Cambiar ▾</button>
                <div class="media-replace-popover" style="display:none;">
                  <button type="button" class="media-popover-item btn-replace-storage">
                    <span>🗂️</span>
                    <span>Explorar Storage</span>
                  </button>
                  <label class="media-popover-item" style="cursor:pointer; margin:0;">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>
                    <span>Subir del equipo</span>
                    <input type="file" accept="image/*" class="replace-file-input" style="display:none;" />
                  </label>
                  <button type="button" class="media-popover-item btn-replace-url">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                    <span>Pegar enlace URL</span>
                  </button>
                </div>
              </div>

              <button type="button" class="media-tool-btn btn-del-img" title="Eliminar imagen" style="color:#f87171;">✕</button>
            </div>

            <!-- Tiradores laterales para arrastrar y redimensionar libremente con el ratón -->
            <div class="media-resize-handle media-resize-right" title="Arrastra horizontalmente para redimensionar libremente"></div>
            <div class="media-resize-handle media-resize-left" title="Arrastra horizontalmente para redimensionar libremente"></div>
            <div class="media-size-badge">${imgWidth}</div>

            <img src="${block.url}" alt="Imagen de laboratorio" class="${hasBorder ? 'has-border' : ''}" style="width:100%; border-radius:6px; display:block;" />
          </div>
          <div class="media-caption-box" ${hasCaption ? '' : 'hidden'}>
            <figcaption class="media-caption-editable" contenteditable="true" data-placeholder="Escribe un pie de foto...">${block.caption || ''}</figcaption>
          </div>
        </div>
      `;

      const contentContainer = box.querySelector(".media-content-container");
      const loadedWrapper = box.querySelector(".media-loaded-wrapper");
      const imgEl = box.querySelector("img");
      const captionBox = box.querySelector(".media-caption-box");
      const captionEditable = box.querySelector(".media-caption-editable");
      const borderBtn = box.querySelector(".btn-border");
      const captionToggleBtn = box.querySelector(".btn-caption-toggle");
      const replaceBtn = box.querySelector(".btn-replace-img");
      const replacePopover = box.querySelector(".media-replace-popover");
      const replaceFileInput = box.querySelector(".replace-file-input");
      const replaceUrlBtn = box.querySelector(".btn-replace-url");
      const replaceStorageBtn = box.querySelector(".btn-replace-storage");
      const delBtn = box.querySelector(".btn-del-img");
      const sizeBadge = box.querySelector(".media-size-badge");

      // Sistema de Resize Interactivo Arrastrando con el Ratón
      const initResizeDrag = (handleEl, isLeftHandle) => {
        handleEl.addEventListener("mousedown", (e) => {
          e.preventDefault();
          e.stopPropagation();
          const startX = e.clientX;
          const startWidth = contentContainer.offsetWidth;
          const parentWidth = box.offsetWidth || 800;

          handleEl.classList.add("is-dragging");
          contentContainer.classList.add("is-resizing");
          document.body.style.cursor = "ew-resize";
          document.body.style.userSelect = "none";

          const onMouseMove = (ev) => {
            const deltaX = isLeftHandle ? (startX - ev.clientX) : (ev.clientX - startX);
            let newWidth = Math.max(120, Math.min(parentWidth, startWidth + deltaX * 1.5));
            const pct = Math.round((newWidth / parentWidth) * 100);
            contentContainer.style.width = `${newWidth}px`;
            contentContainer.style.maxWidth = "100%";
            sizeBadge.innerText = `${Math.round(newWidth)}px (${pct}%)`;
          };

          const onMouseUp = () => {
            handleEl.classList.remove("is-dragging");
            contentContainer.classList.remove("is-resizing");
            document.body.style.cursor = "";
            document.body.style.userSelect = "";
            currBlock.customWidth = contentContainer.style.width;
            this.pushHistory();
            this.autosaveDraft();
            window.removeEventListener("mousemove", onMouseMove);
            window.removeEventListener("mouseup", onMouseUp);
          };

          window.addEventListener("mousemove", onMouseMove);
          window.addEventListener("mouseup", onMouseUp);
        });
      };

      initResizeDrag(box.querySelector(".media-resize-right"), false);
      initResizeDrag(box.querySelector(".media-resize-left"), true);

      // Drag & Drop directo sobre la imagen existente para reemplazarla al instante
      contentContainer.addEventListener("dragover", (e) => {
        e.preventDefault();
        e.stopPropagation();
        contentContainer.classList.add("is-dragover");
      });
      contentContainer.addEventListener("dragleave", (e) => {
        e.preventDefault();
        e.stopPropagation();
        contentContainer.classList.remove("is-dragover");
      });
      contentContainer.addEventListener("drop", async (e) => {
        e.preventDefault();
        e.stopPropagation();
        contentContainer.classList.remove("is-dragover");
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          const file = e.dataTransfer.files[0];
          if (file.size > 50 * 1024 * 1024) {
            alert("El archivo excede los 50MB.");
            return;
          }
          try {
            const dataService = window.blogDataService || window.adminBlogService;
            const res = await dataService.uploadMedia(file, file.name);
            currBlock.url = res.url;
            this.pushHistory();
            this.renderBlocks();
            this.autosaveDraft();
          } catch (err) {
            alert("Error al reemplazar la imagen.");
          }
        }
      });

      // Botones de Alineación
      box.querySelectorAll(".btn-align").forEach(btn => {
        btn.addEventListener("click", () => {
          const a = btn.getAttribute("data-align");
          currBlock.align = a;
          loadedWrapper.className = `media-loaded-wrapper align-${a}`;
          box.querySelectorAll(".btn-align").forEach(b => b.classList.remove("active"));
          btn.classList.add("active");
          this.autosaveDraft();
        });
      });

      // Botones de Ancho Rápido
      box.querySelectorAll(".btn-size").forEach(btn => {
        btn.addEventListener("click", () => {
          const s = btn.getAttribute("data-size");
          currBlock.size = s;
          currBlock.customWidth = s;
          contentContainer.style.width = s;
          box.querySelectorAll(".btn-size").forEach(b => b.classList.remove("active"));
          btn.classList.add("active");
          this.autosaveDraft();
        });
      });

      // Toggle Marco
      borderBtn.addEventListener("click", () => {
        currBlock.hasBorder = !currBlock.hasBorder;
        borderBtn.classList.toggle("active", currBlock.hasBorder);
        borderBtn.innerText = currBlock.hasBorder ? "Con marco" : "Sin marco";
        imgEl.classList.toggle("has-border", currBlock.hasBorder);
        this.autosaveDraft();
      });

      // Toggle Pie de Foto
      captionToggleBtn.addEventListener("click", () => {
        const isCurrentlyHidden = captionBox.hasAttribute("hidden");
        if (isCurrentlyHidden) {
          captionBox.removeAttribute("hidden");
          captionToggleBtn.classList.add("active");
          captionToggleBtn.innerText = "Quitar pie";
          captionEditable.focus();
        } else {
          captionBox.setAttribute("hidden", "true");
          captionToggleBtn.classList.remove("active");
          captionToggleBtn.innerText = "+ Pie";
          currBlock.caption = "";
          captionEditable.innerText = "";
        }
        this.autosaveDraft();
      });

      captionEditable.addEventListener("input", () => {
        currBlock.caption = captionEditable.innerText.trim();
        this.debounceHistory();
        this.autosaveDraft();
      });

      // Popover para Cambiar Imagen (Subir o Pegar URL)
      replaceBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const isShown = replacePopover.style.display !== "none";
        // Cerrar otros popovers abiertos
        document.querySelectorAll(".media-replace-popover").forEach(p => p.style.display = "none");
        replacePopover.style.display = isShown ? "none" : "flex";
      });

      // Cerrar popover al hacer clic fuera
      document.addEventListener("click", () => {
        if (replacePopover) replacePopover.style.display = "none";
      });

      replaceFileInput.addEventListener("change", async (e) => {
        const file = e.target.files[0];
        if (file) {
          if (file.size > 50 * 1024 * 1024) {
            alert("El archivo excede los 50MB.");
            return;
          }
          try {
            const oldUrl = currBlock.url;
            const dataService = window.blogDataService || window.adminBlogService;
            const res = await dataService.uploadMedia(file, file.name);
            currBlock.url = res.url;
            this.pushHistory();
            this.renderBlocks();
            this.autosaveDraft();
            if (oldUrl) {
              this.deleteMediaIfUnused(oldUrl, { kind: "draft" }).catch(e => console.warn(e));
            }
          } catch (err) {
            alert("Error al subir la nueva imagen.");
          }
        }
      });

      if (replaceStorageBtn) {
        replaceStorageBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          replacePopover.style.display = "none";
          const oldUrl = currBlock.url;
          this.openMediaPicker({
            mode: "image",
            onSelect: (url) => {
              currBlock.url = url;
              this.pushHistory();
              this.renderBlocks();
              this.autosaveDraft();
              if (oldUrl && oldUrl !== url) {
                this.deleteMediaIfUnused(oldUrl, { kind: "draft" }).catch(err => console.warn(err));
              }
            }
          });
        });
      }

      replaceUrlBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        replacePopover.style.display = "none";
        const oldUrl = currBlock.url;
        this.openMediaPicker({
          mode: "image",
          initialTab: "url",
          onSelect: (url) => {
            currBlock.url = url;
            this.pushHistory();
            this.renderBlocks();
            this.autosaveDraft();
            if (oldUrl && oldUrl !== url) {
              this.deleteMediaIfUnused(oldUrl, { kind: "draft" }).catch(err => console.warn(err));
            }
          }
        });
      });

      // Eliminar imagen
      delBtn.addEventListener("click", () => {
        const urlToDelete = currBlock.url;
        if (colContext) {
          this.blocks[colContext.parentIndex][colContext.colKey] = this.createDefaultBlock("p");
          this.pushHistory();
          this.renderBlocks();
          this.autosaveDraft();
        } else {
          this.removeBlock(index);
        }
        if (urlToDelete) {
          this.deleteMediaIfUnused(urlToDelete, { kind: "draft" }).catch(err => console.warn(err));
        }
      });

      return box;
    }

    // 7b. BLOQUE ADJUNTO / ARCHIVO DESCARGABLE
    if (block.type === "attachment") {
      const box = document.createElement("div");
      box.className = "editor-attachment-box";

      if (!currBlock.url) {
        box.innerHTML = `
          <div class="attachment-empty-zone">
            <span class="attachment-empty-icon">📎</span>
            <div class="attachment-empty-copy">
              <span class="attachment-empty-title">Insertar un adjunto</span>
              <span class="attachment-empty-sub">Explora Firebase Storage, sube un PDF/ZIP/DOCX o usa una URL.</span>
            </div>
            <button type="button" class="btn-secondary btn-sm btn-pick-attachment">🗂️ Elegir o subir adjunto</button>
          </div>
        `;
        const pickBtn = box.querySelector(".btn-pick-attachment");
        if (pickBtn) {
          pickBtn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.openMediaPicker({
              mode: "attachment",
              onSelect: (url, meta = {}) => {
                currBlock.url = url;
                currBlock.name = meta.name || "";
                currBlock.size = meta.size || 0;
                currBlock.mime = meta.contentType || "";
                this.pushHistory();
                this.renderBlocks();
                this.autosaveDraft();
              }
            });
          });
        }
        return box;
      }

      const fileName = currBlock.name || decodeURIComponent((currBlock.url.split("?")[0].split("/").pop() || "Adjunto"));
      const lowerName = fileName.toLowerCase();
      const icon = /\.pdf$/i.test(lowerName) ? "📕"
        : /\.(zip|rar|7z|tar|gz)$/i.test(lowerName) ? "🗜️"
        : /\.(docx?|odt|rtf)$/i.test(lowerName) ? "📝"
        : /\.(xlsx?|csv|ods)$/i.test(lowerName) ? "📊"
        : /\.(pptx?|odp)$/i.test(lowerName) ? "📽️"
        : /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(lowerName) ? "🖼️"
        : /\.(mp4|webm|mov)$/i.test(lowerName) ? "🎬"
        : "📎";
      const typeLabel = currBlock.mime
        ? currBlock.mime.split("/").pop().toUpperCase()
        : (fileName.includes(".") ? fileName.split(".").pop().toUpperCase() : "ARCHIVO");
      const sizeLabel = currBlock.size ? this.formatBytes(currBlock.size) : "Tamaño desconocido";

      box.innerHTML = `
        <div class="editor-attachment-card">
          <div class="attachment-icon">${icon}</div>
          <div class="attachment-info">
            <input type="text" class="attachment-name-input" value="${this.escapeHtml(fileName)}" placeholder="Nombre del adjunto" title="Puedes renombrar el adjunto" />
            <span class="attachment-meta">${this.escapeHtml(typeLabel)} · ${sizeLabel}</span>
          </div>
          <div class="attachment-actions">
            <a href="${this.escapeHtml(currBlock.url)}" download="${this.escapeHtml(fileName)}" target="_blank" rel="noopener" class="btn-secondary btn-sm attachment-download-btn" title="Descargar adjunto">Descargar</a>
            <button type="button" class="btn-secondary btn-sm btn-replace-attachment" title="Cambiar adjunto">Cambiar</button>
            <button type="button" class="btn-secondary btn-sm btn-del-attachment" title="Eliminar adjunto" style="color:#f87171;">✕</button>
          </div>
        </div>
      `;

      const nameInput = box.querySelector(".attachment-name-input");
      if (nameInput) {
        nameInput.addEventListener("input", () => {
          currBlock.name = nameInput.value;
          this.autosaveDraft();
        });
      }

      const downloadLink = box.querySelector(".attachment-download-btn");
      if (downloadLink) {
        downloadLink.addEventListener("click", (e) => e.stopPropagation());
      }

      const replaceBtn = box.querySelector(".btn-replace-attachment");
      if (replaceBtn) {
        replaceBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const oldUrl = currBlock.url;
          this.openMediaPicker({
            mode: "attachment",
            onSelect: (url, meta = {}) => {
              currBlock.url = url;
              currBlock.name = meta.name || currBlock.name;
              currBlock.size = meta.size || 0;
              currBlock.mime = meta.contentType || "";
              this.pushHistory();
              this.renderBlocks();
              this.autosaveDraft();
              if (oldUrl && oldUrl !== url) {
                this.deleteMediaIfUnused(oldUrl, { kind: "draft" }).catch(err => console.warn(err));
              }
            }
          });
        });
      }

      const delBtn = box.querySelector(".btn-del-attachment");
      if (delBtn) {
        delBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const urlToDelete = currBlock.url;
          if (colContext) {
            this.blocks[colContext.parentIndex][colContext.colKey] = this.createDefaultBlock("p");
            this.pushHistory();
            this.renderBlocks();
            this.autosaveDraft();
          } else {
            this.removeBlock(index);
          }
          if (urlToDelete) {
            this.deleteMediaIfUnused(urlToDelete, { kind: "draft" }).catch(err => console.warn(err));
          }
        });
      }

      return box;
    }

    // 8. BLOQUE VÍDEO (Notion-Grade)
    if (block.type === "video") {
      const box = document.createElement("div");
      box.className = "editor-video-box";
      const hasUrl = Boolean(block.url);
      const videoSize = block.size || "100%";
      const hasBorder = Boolean(block.hasBorder);
      const hasCaption = Boolean(block.caption && block.caption.trim());

      if (!hasUrl) {
        // Estado Vacío: Minimalista y con Soporte Drag & Drop
        box.innerHTML = `
          <div class="media-empty-zone">
            <div style="display:flex; align-items:center; gap:8px;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><polyline points="10 8 16 12 10 16 10 8"/></svg>
              <span style="font-size:12px; color:#a1a1aa;">Añadir vídeo:</span>
            </div>
            <input type="text" class="media-url-input-clean" placeholder="Pega enlace de YouTube o MP4, o arrastra un archivo..." />
            <div class="media-empty-actions">
              <label class="btn-secondary btn-sm" style="cursor:pointer; display:inline-flex; align-items:center; gap:5px;">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>
                <span>Subir vídeo (hasta 50MB)</span>
                <input type="file" accept="video/mp4,video/webm,video/ogg" class="video-file-upload-input" style="display:none;" />
              </label>
            </div>
          </div>
        `;

        const emptyZone = box.querySelector(".media-empty-zone");
        const urlInput = box.querySelector(".media-url-input-clean");
        const fileInput = box.querySelector(".video-file-upload-input");
        const uploadLabel = box.querySelector("label");

        const uploadVideoFile = async (file) => {
          if (!file) return;
          if (file.size > 50 * 1024 * 1024) {
            alert("El vídeo supera los 50MB permitidos.");
            return;
          }
          const origHtml = uploadLabel.innerHTML;
          uploadLabel.innerHTML = `<span class="spin-icon">⏳</span><span>Subiendo a Storage...</span>`;
          try {
            const dataService = window.blogDataService || window.adminBlogService;
            const res = await dataService.uploadMedia(file, file.name);
            currBlock.url = res.url;
            this.pushHistory();
            this.renderBlocks();
            this.autosaveDraft();
          } catch (err) {
            alert("Error al subir el vídeo.");
            uploadLabel.innerHTML = origHtml;
          }
        };

        urlInput.addEventListener("keydown", (e) => {
          if (e.key === "Enter" && urlInput.value.trim()) {
            currBlock.url = urlInput.value.trim();
            this.pushHistory();
            this.renderBlocks();
            this.autosaveDraft();
          }
        });

        fileInput.addEventListener("change", (e) => {
          uploadVideoFile(e.target.files[0]);
        });

        emptyZone.addEventListener("dragover", (e) => {
          e.preventDefault();
          e.stopPropagation();
          emptyZone.classList.add("is-dragover");
        });
        emptyZone.addEventListener("dragleave", (e) => {
          e.preventDefault();
          e.stopPropagation();
          emptyZone.classList.remove("is-dragover");
        });
        emptyZone.addEventListener("drop", (e) => {
          e.preventDefault();
          e.stopPropagation();
          emptyZone.classList.remove("is-dragover");
          if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            uploadVideoFile(e.dataTransfer.files[0]);
          }
        });

        return box;
      }

      // Estado Cargado: Solo el Vídeo con Toolbar Flotante Hover
      const ytMatch = block.url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
      let mediaHtml = "";
      if (ytMatch && ytMatch[1]) {
        mediaHtml = `
          <div style="position:relative; width:100%; aspect-ratio:16/9; overflow:hidden; border-radius:6px;">
            <iframe src="https://www.youtube.com/embed/${ytMatch[1]}" style="position:absolute; top:0; left:0; width:100%; height:100%; border:none;" allowfullscreen></iframe>
          </div>
        `;
      } else {
        mediaHtml = `
          <video src="${block.url}" controls preload="metadata" class="${hasBorder ? 'has-border' : ''}" style="width:100%; border-radius:6px; display:block;"></video>
        `;
      }

      box.innerHTML = `
        <div class="media-loaded-wrapper">
          <div class="media-content-container" style="max-width:${videoSize}; width:100%;">
            <div class="media-floating-toolbar">
              <button type="button" class="media-tool-btn btn-size ${videoSize === '100%' ? 'active' : ''}" data-size="100%">100%</button>
              <button type="button" class="media-tool-btn btn-size ${videoSize === '75%' ? 'active' : ''}" data-size="75%">75%</button>
              <button type="button" class="media-tool-btn btn-size ${videoSize === '50%' ? 'active' : ''}" data-size="50%">50%</button>
              <div class="media-tool-divider"></div>
              <button type="button" class="media-tool-btn btn-border ${hasBorder ? 'active' : ''}">${hasBorder ? 'Con marco' : 'Sin marco'}</button>
              <button type="button" class="media-tool-btn btn-caption-toggle ${hasCaption ? 'active' : ''}">${hasCaption ? 'Quitar pie' : '+ Pie'}</button>
              <div class="media-tool-divider"></div>

              <!-- Menú de cambiar vídeo con popover -->
              <div style="position:relative; display:inline-block;">
                <button type="button" class="media-tool-btn btn-replace-video">Cambiar ▾</button>
                <div class="media-replace-popover" style="display:none;">
                  <label class="media-popover-item" style="cursor:pointer; margin:0;">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>
                    <span>Subir vídeo MP4</span>
                    <input type="file" accept="video/mp4,video/webm,video/ogg" class="replace-video-file-input" style="display:none;" />
                  </label>
                  <button type="button" class="media-popover-item btn-replace-video-url">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                    <span>Pegar YouTube / URL</span>
                  </button>
                </div>
              </div>

              <button type="button" class="media-tool-btn btn-del-video" style="color:#f87171;">✕</button>
            </div>
            ${mediaHtml}
          </div>
          <div class="media-caption-box" ${hasCaption ? '' : 'hidden'}>
            <figcaption class="media-caption-editable" contenteditable="true" data-placeholder="Escribe un pie de vídeo explicativo...">${block.caption || ''}</figcaption>
          </div>
        </div>
      `;

      const contentContainer = box.querySelector(".media-content-container");
      const videoEl = box.querySelector("video");
      const captionBox = box.querySelector(".media-caption-box");
      const captionEditable = box.querySelector(".media-caption-editable");
      const borderBtn = box.querySelector(".btn-border");
      const captionToggleBtn = box.querySelector(".btn-caption-toggle");
      const replaceBtn = box.querySelector(".btn-replace-video");
      const replacePopover = box.querySelector(".media-replace-popover");
      const replaceFileInput = box.querySelector(".replace-video-file-input");
      const replaceUrlBtn = box.querySelector(".btn-replace-video-url");
      const delBtn = box.querySelector(".btn-del-video");

      box.querySelectorAll(".btn-size").forEach(btn => {
        btn.addEventListener("click", () => {
          const s = btn.getAttribute("data-size");
          currBlock.size = s;
          contentContainer.style.maxWidth = s;
          box.querySelectorAll(".btn-size").forEach(b => b.classList.remove("active"));
          btn.classList.add("active");
          this.autosaveDraft();
        });
      });

      borderBtn.addEventListener("click", () => {
        currBlock.hasBorder = !currBlock.hasBorder;
        borderBtn.classList.toggle("active", currBlock.hasBorder);
        borderBtn.innerText = currBlock.hasBorder ? "Con marco" : "Sin marco";
        if (videoEl) videoEl.classList.toggle("has-border", currBlock.hasBorder);
        this.autosaveDraft();
      });

      captionToggleBtn.addEventListener("click", () => {
        const isCurrentlyHidden = captionBox.hasAttribute("hidden");
        if (isCurrentlyHidden) {
          captionBox.removeAttribute("hidden");
          captionToggleBtn.classList.add("active");
          captionToggleBtn.innerText = "Quitar pie";
          captionEditable.focus();
        } else {
          captionBox.setAttribute("hidden", "true");
          captionToggleBtn.classList.remove("active");
          captionToggleBtn.innerText = "+ Pie";
          currBlock.caption = "";
          captionEditable.innerText = "";
        }
        this.autosaveDraft();
      });

      captionEditable.addEventListener("input", () => {
        currBlock.caption = captionEditable.innerText.trim();
        this.debounceHistory();
        this.autosaveDraft();
      });

      // Popover Cambiar Vídeo
      replaceBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const isShown = replacePopover.style.display !== "none";
        document.querySelectorAll(".media-replace-popover").forEach(p => p.style.display = "none");
        replacePopover.style.display = isShown ? "none" : "flex";
      });

      replaceFileInput.addEventListener("change", async (e) => {
        const file = e.target.files[0];
        if (file) {
          if (file.size > 50 * 1024 * 1024) {
            alert("El vídeo supera los 50MB permitidos.");
            return;
          }
          try {
            const oldUrl = currBlock.url;
            const dataService = window.blogDataService || window.adminBlogService;
            const res = await dataService.uploadMedia(file, file.name);
            currBlock.url = res.url;
            this.pushHistory();
            this.renderBlocks();
            this.autosaveDraft();
            if (oldUrl) {
              this.deleteMediaIfUnused(oldUrl, { kind: "draft" }).catch(e => console.warn(e));
            }
          } catch (err) {
            alert("Error al subir el nuevo vídeo.");
          }
        }
      });

      replaceUrlBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        replacePopover.style.display = "none";
        const newUrl = prompt("Introduce la nueva URL del vídeo (YouTube o MP4):", currBlock.url || "");
        if (newUrl !== null && newUrl.trim()) {
          currBlock.url = newUrl.trim();
          this.pushHistory();
          this.renderBlocks();
          this.autosaveDraft();
        }
      });

      delBtn.addEventListener("click", () => {
        const urlToDelete = currBlock.url;
        if (colContext) {
          this.blocks[colContext.parentIndex][colContext.colKey] = this.createDefaultBlock("p");
          this.pushHistory();
          this.renderBlocks();
          this.autosaveDraft();
        } else {
          this.removeBlock(index);
        }
        if (urlToDelete) {
          this.deleteMediaIfUnused(urlToDelete, { kind: "draft" }).catch(err => console.warn(err));
        }
      });

      return box;
    }

    // 8. BLOQUE 2 COLUMNAS MINIMALISTA CON LÍNEA DIVISORIA MOVIBLE (SPLITTER)
    if (block.type === "columns") {
      const wrap = document.createElement("div");
      wrap.className = "editor-columns-wrap";
      
      const splitPct = typeof block.splitPct === "number" ? block.splitPct : (block.ratio === "60-40" ? 60 : (block.ratio === "40-60" ? 40 : 50));
      block.splitPct = splitPct;
      wrap.style.gridTemplateColumns = `${splitPct}% 16px 1fr`;

      // Normalizar / asegurar col1 y col2 como objetos de bloque estándar
      if (!block.col1 || typeof block.col1 !== "object" || !block.col1.type) {
        block.col1 = block.col1Text !== undefined ? { type: "p", text: block.col1Text || "" } : { type: "p", text: "" };
      }
      if (!block.col2 || typeof block.col2 !== "object" || !block.col2.type) {
        if (block.col2Image) {
          block.col2 = { type: "image", url: block.col2Image, caption: block.col2Caption || "", size: "100%", align: "center", customWidth: "100%" };
        } else {
          block.col2 = { type: "p", text: "" };
        }
      }

      wrap.innerHTML = `
        <div class="editor-col-slot col-slot-1"></div>
        <div class="editor-columns-splitter" title="Arrastra hacia los lados para ajustar el ancho de las dos columnas">
          <div class="splitter-line"></div>
        </div>
        <div class="editor-col-slot col-slot-2"></div>
      `;

      const slot1 = wrap.querySelector(".col-slot-1");
      const splitter = wrap.querySelector(".editor-columns-splitter");
      const slot2 = wrap.querySelector(".col-slot-2");

      const col1El = this.createBlockElement(block.col1, index, { parentIndex: index, colKey: "col1" });
      const col2El = this.createBlockElement(block.col2, index, { parentIndex: index, colKey: "col2" });

      slot1.appendChild(col1El);
      slot2.appendChild(col2El);

      // Línea divisoria interactiva movible (Drag & Resize del ancho)
      let isDragging = false;
      splitter.addEventListener("mousedown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        isDragging = true;
        splitter.classList.add("is-dragging");
        document.body.style.cursor = "col-resize";
        document.body.style.userSelect = "none";

        const onMouseMove = (moveEvent) => {
          if (!isDragging) return;
          const rect = wrap.getBoundingClientRect();
          const offsetX = moveEvent.clientX - rect.left;
          const rawPct = Math.round((offsetX / rect.width) * 100);
          const clampedPct = Math.max(15, Math.min(85, rawPct));
          block.splitPct = clampedPct;
          wrap.style.gridTemplateColumns = `${clampedPct}% 16px 1fr`;
        };

        const onMouseUp = () => {
          if (!isDragging) return;
          isDragging = false;
          splitter.classList.remove("is-dragging");
          document.body.style.cursor = "";
          document.body.style.userSelect = "";
          this.blocks[index].splitPct = block.splitPct;
          this.debounceHistory();
          this.autosaveDraft();
          window.removeEventListener("mousemove", onMouseMove);
          window.removeEventListener("mouseup", onMouseUp);
        };

        window.addEventListener("mousemove", onMouseMove);
        window.addEventListener("mouseup", onMouseUp);
      });

      // Permitir arrastrar y soltar archivos de imagen/vídeo directamente sobre los slots
      const bindColDrop = (slotEl, colKey) => {
        slotEl.addEventListener("dragover", (e) => {
          if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files")) {
            e.preventDefault();
            e.stopPropagation();
            slotEl.style.outline = "2px dashed #60a5fa";
            slotEl.style.borderRadius = "4px";
          }
        });
        slotEl.addEventListener("dragleave", (e) => {
          e.preventDefault();
          e.stopPropagation();
          slotEl.style.outline = "";
        });
        slotEl.addEventListener("drop", async (e) => {
          if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            e.preventDefault();
            e.stopPropagation();
            slotEl.style.outline = "";
            const file = e.dataTransfer.files[0];
            if (file && (file.type.startsWith("image/") || file.type.startsWith("video/"))) {
              if (file.size > 50 * 1024 * 1024) {
                alert("El archivo excede los 50MB permitidos.");
                return;
              }
              const isVideo = file.type.startsWith("video/");
              try {
                const dataService = window.blogDataService || window.adminBlogService;
                const res = await dataService.uploadMedia(file, file.name);
                block[colKey] = isVideo
                  ? { type: "video", url: res.url, caption: "", size: "100%", align: "center", customWidth: "100%" }
                  : { type: "image", url: res.url, caption: "", size: "100%", align: "center", customWidth: "100%" };
                this.blocks[index][colKey] = block[colKey];
                this.pushHistory();
                this.renderBlocks();
                this.autosaveDraft();
              } catch (err) {
                alert("Error al subir archivo a la columna.");
              }
            }
          }
        });
      };

      bindColDrop(slot1, "col1");
      bindColDrop(slot2, "col2");

      return wrap;
    }

    // 9. BLOQUE SEPARADOR
    if (block.type === "divider") {
      const box = document.createElement("div");
      box.className = "editor-divider-box";
      box.style.cssText = "flex: 1; padding: 14px 0; cursor: pointer;";
      box.innerHTML = `<hr class="block-divider" style="border:none; height:1px; background:rgba(255,255,255,0.1); margin:0;" />`;
      return box;
    }

    // BLOQUE LABORATORIO INTERACTIVO (CyberLab Studio)
    if (block.type === "interactive-lab") {
      const box = document.createElement("div");
      box.className = "block-interactive-lab editor-lab-card";
      
      const scenesCount = (currBlock.labData && currBlock.labData.scenes) ? currBlock.labData.scenes.length : 1;
      
      box.innerHTML = `
        <div class="editor-lab-header">
          <div style="display:flex; align-items:center; gap:8px;">
            <span style="font-size:16px;">🧪</span>
            <input type="text" class="input-lab-badge" value="${currBlock.badgeText || 'LABORATORIO ASIR'}" placeholder="ETIQUETA (EJ: LAB ASIR)" title="Etiqueta superior del laboratorio" />
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="lab-scenes-badge" style="font-family:var(--font-mono, monospace); font-size:11px; color:#38bdf8; background:rgba(56,189,248,0.1); padding:2px 8px; border-radius:4px; border:1px solid rgba(56,189,248,0.25);">
              ${scenesCount} ${scenesCount === 1 ? 'escena' : 'escenas'}
            </span>
            <button type="button" class="btn-open-studio btn-primary-sm" style="display:inline-flex; align-items:center; gap:6px; background:linear-gradient(135deg, #0284c7, #2563eb); color:#fff; border:none; border-radius:6px; padding:5px 12px; font-size:12px; font-weight:600; cursor:pointer;" title="Abrir editor visual de animación">
              🧪 Abrir Studio
            </button>
          </div>
        </div>

        <div style="margin-top:14px; display:flex; flex-direction:column; gap:10px;">
          <input type="text" class="input-lab-title" value="${currBlock.title || 'Simulación interactiva'}" placeholder="Título del laboratorio interactivo..." style="background:transparent; border:none; border-bottom:1px solid rgba(255,255,255,0.15); color:#fafafa; font-size:15px; font-weight:600; padding:4px 0; outline:none;" />
          <input type="text" class="input-lab-desc" value="${currBlock.description || ''}" placeholder="Breve descripción de la práctica o arquitectura simulada..." style="background:transparent; border:none; border-bottom:1px solid rgba(255,255,255,0.08); color:#a1a1aa; font-size:13px; padding:3px 0; outline:none;" />
          
          <div style="display:flex; align-items:center; gap:8px;">
            <span style="font-size:11.5px; color:#71717a; font-family:var(--font-mono, monospace);">Texto Botón:</span>
            <input type="text" class="input-lab-btn-text" value="${currBlock.buttonText || 'PUSH TO ENGAGE'}" placeholder="Texto del botón..." style="background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.1); border-radius:6px; color:#4ade80; font-family:var(--font-mono, monospace); font-size:12px; padding:4px 10px; outline:none; flex:1;" />
          </div>

          <!-- Opciones avanzadas de presentación y comportamiento -->
          <div style="margin-top:4px; padding-top:10px; border-top:1px dashed rgba(255,255,255,0.08); display:flex; flex-wrap:wrap; gap:16px; font-size:12px; color:#cbd5e1;">
            <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer;" title="Muestra la tarjeta con fondo transparente en vez de color sólido de chasis">
              <input type="checkbox" class="input-lab-transparent" ${currBlock.transparent ? 'checked' : ''} style="cursor:pointer; accent-color:#10b981;">
              <span>Tarjeta transparente</span>
            </label>

            <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer;" title="Oculta toda la tarjeta y muestra únicamente el botón industrial PUSH TO ENGAGE">
              <input type="checkbox" class="input-lab-only-button" ${currBlock.onlyButton ? 'checked' : ''} style="cursor:pointer; accent-color:#10b981;">
              <span>Solo botón (ocultar caja)</span>
            </label>

            <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer;" title="Al entrar al artículo, se abre automáticamente la práctica en pantalla completa">
              <input type="checkbox" class="input-lab-auto-launch" ${currBlock.autoLaunch ? 'checked' : ''} style="cursor:pointer; accent-color:#10b981;">
              <span>⚡ Pantalla completa al entrar</span>
            </label>
          </div>
        </div>
      `;

      // Inputs listeners
      box.querySelector(".input-lab-badge").addEventListener("input", (e) => {
        currBlock.badgeText = e.target.value;
        this.autosaveDraft();
      });

      box.querySelector(".input-lab-title").addEventListener("input", (e) => {
        currBlock.title = e.target.value;
        this.autosaveDraft();
      });

      box.querySelector(".input-lab-desc").addEventListener("input", (e) => {
        currBlock.description = e.target.value;
        this.autosaveDraft();
      });

      box.querySelector(".input-lab-btn-text").addEventListener("input", (e) => {
        currBlock.buttonText = e.target.value;
        this.autosaveDraft();
      });

      box.querySelector(".input-lab-transparent").addEventListener("change", (e) => {
        currBlock.transparent = e.target.checked;
        this.autosaveDraft();
      });

      box.querySelector(".input-lab-only-button").addEventListener("change", (e) => {
        currBlock.onlyButton = e.target.checked;
        this.autosaveDraft();
      });

      box.querySelector(".input-lab-auto-launch").addEventListener("change", (e) => {
        currBlock.autoLaunch = e.target.checked;
        this.autosaveDraft();
      });

      // Abrir Studio en ventana/pestaña separada
      box.querySelector(".btn-open-studio").addEventListener("click", () => {
        const initial = currBlock.labData || {
          title: currBlock.title || "Laboratorio Interactivo",
          duration: 5,
          scenes: [{ id: "scene_1", name: "Escena 1", duration: 5, items: [] }]
        };

        const activePayload = {
          blockIndex: index,
          labData: initial,
          title: currBlock.title || "Laboratorio Interactivo",
          openedAt: Date.now()
        };

        localStorage.setItem("asir_active_lab_editing", JSON.stringify(activePayload));
        localStorage.removeItem("asir_lab_saved_result");

        if (window.matchMedia("(max-width: 860px)").matches) {
          window.location.href = "studio.html?from=editor";
          return;
        }

        const studioWindow = window.open("studio.html", "_blank");
        if (!studioWindow) window.location.href = "studio.html?from=editor";
      });

      return box;
    }

    // 10. BLOQUES ESTÁNDAR DE TEXTO (p, h1, h2, h3)
    const editable = document.createElement("div");
    editable.className = "block-editable";
    editable.contentEditable = "true";
    editable.setAttribute("data-placeholder", block.type === "p" ? (colContext ? "Escribe texto o pulsa '/' para elegir bloque..." : "Escribe o pulsa '/' para comandos de bloque...") : "Encabezado...");
    editable.innerHTML = this.sanitizeEditorHtml(block.text || "");

    editable.addEventListener("input", (e) => {
      block.text = editable.innerHTML;
      if (colContext) {
        this.blocks[colContext.parentIndex][colContext.colKey].text = block.text;
      } else {
        this.blocks[index].text = block.text;
      }
      this.debounceHistory();
      this.handleSlashTrigger(e, editable, index, colContext);
      this.autosaveDraft();
    });

    editable.addEventListener("keydown", (e) => {
      this.handleKeydown(e, index, editable, colContext);
    });

    return editable;
  }

  debounceHistory() {
    clearTimeout(this._historyDebounce);
    this._historyDebounce = setTimeout(() => {
      this.pushHistory();
    }, 600);
  }

  // Sincroniza el contenido del editable con el bloque correspondiente
  // (útil tras Enter en listas donde el navegador modifica el DOM antes del event input).
  syncBlockContent(index, editable, colContext) {
    if (colContext) {
      this.blocks[colContext.parentIndex][colContext.colKey].text = editable.innerHTML;
    } else {
      this.blocks[index].text = editable.innerHTML;
    }
    this.debounceHistory();
    this.autosaveDraft();
  }

  // ¿Está la selección dentro de un <li> de este editable? Devuelve el <li>.
  getClosestListItem(editable) {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return null;
    let node = selection.getRangeAt(0).startContainer;
    // El caret suele vivir en un nodo de texto: subir al elemento y caminar
    // hacia arriba buscando el <li> (antes el loop moría con el textNode).
    if (node.nodeType === 3) node = node.parentNode;
    while (node && node !== editable) {
      if (node.nodeName === "LI") return node;
      node = node.parentNode;
    }
    return null;
  }

  // Divide el <li> en la posición del caret: el contenido posterior al caret
  // va a un <li> nuevo justo debajo. Todo manual, sin execCommand.
  splitListAtCaret(listItem) {
    const newLi = document.createElement("li");
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && sel.isCollapsed && listItem.contains(sel.getRangeAt(0).startContainer)) {
      const r = sel.getRangeAt(0);
      const after = document.createRange();
      after.setStart(r.startContainer, r.startOffset);
      after.setEnd(listItem, listItem.childNodes.length);
      newLi.appendChild(after.extractContents());
    }
    listItem.parentNode.insertBefore(newLi, listItem.nextSibling);
    return newLi;
  }

  // ¿El caret está dentro de una lista de este editor? (para el botón de estilo)
  selectionIsInList() {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return false;
    let node = sel.getRangeAt(0).startContainer;
    if (node.nodeType === 3) node = node.parentNode;
    const list = node && node.closest ? node.closest("ul, ol") : null;
    return !!list && !!list.closest(".block-editable");
  }

  // Botones de toolbar: mover el item actual de lista un nivel arriba/abajo
  // (los equivalentes a los botones de sangría de LibreOffice Writer).
  adjustListLevel(dir) {
    this.restoreFormatSelection();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    let node = sel.getRangeAt(0).startContainer;
    if (node.nodeType === 3) node = node.parentNode;
    const li = node ? node.closest("li") : null;
    const editable = li ? li.closest(".block-editable") : null;
    if (!li || !editable) return;
    if (dir > 0) this.indentListItem(li);
    else this.outdentListItem(li);
    const blockEl = editable.closest(".editor-block");
    const idx = blockEl ? parseInt(blockEl.getAttribute("data-index"), 10) : -1;
    if (idx >= 0 && idx < this.blocks.length) this.blocks[idx].text = editable.innerHTML;
    this.debounceHistory();
    this.autosaveDraft();
    this.updateToolbarState();
  }

  // =========================================================================
  // Índice (TOC): título automático de secciones a partir de los h1/h2/h3
  // =========================================================================
  // Lee los encabezados actuales del post: [{index, level, text}]
  getTocHeadings() {
    const heads = [];
    for (let i = 0; i < this.blocks.length; i++) {
      const b = this.blocks[i];
      if (!b || (b.type !== "h1" && b.type !== "h2" && b.type !== "h3")) continue;
      const tmp = document.createElement("div");
      tmp.innerHTML = b.text || "";
      const text = (tmp.textContent || "").trim();
      if (!text) continue;
      heads.push({ index: i, level: parseInt(b.type[1], 10), text });
    }
    return heads;
  }

  // Numeración tipo "1.", "1.1": contadores por nivel, se resetean al volver
  tocNumberItems(items) {
    const counters = [0, 0, 0];
    return items.map((item) => {
      counters[item.level - 1] += 1;
      for (let l = item.level; l < 3; l++) counters[l] = 0;
      return { ...item, number: counters.slice(0, item.level).join(".") };
    });
  }

  // HTML del índice (usado por la vista previa del editor). El renderer del
  // artículo lleva su propia copia para no acoplar los dos ficheros.
  buildTocPreviewHtml(headings, opts) {
    const depth = Math.min(3, Math.max(1, opts.depth || 2));
    let items = headings.filter((h) => h.level <= depth);
    if (opts.numbered) items = this.tocNumberItems(items);
    let html = "";
    let openLevel = 0;
    items.forEach((item) => {
      while (openLevel < item.level) { html += "<ul>"; openLevel++; }
      while (openLevel > item.level) { html += "</ul>"; openLevel--; }
      const label = opts.numbered ? `<span class="toc-num">${item.number}</span> ` : "";
      html += `<li>${label}<span class="toc-txt">${item.text}</span></li>`;
    });
    while (openLevel > 0) { html += "</ul>"; openLevel--; }
    return html || '<div class="toc-empty">Añade títulos con la barra de bloques (h1, h2 o h3) para rellenar el índice.</div>';
  }

  // Cambia el estilo de viñeta/numeración de la lista donde está el caret:
  // viñetas disc -> circle -> square -> none; números 1. -> a. -> I. -> i.
  cycleBulletStyle() {
    this.restoreFormatSelection();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    let node = sel.getRangeAt(0).startContainer;
    if (node.nodeType === 3) node = node.parentNode;
    const list = node && node.closest ? node.closest("ul, ol") : null;
    if (!list || !list.closest(".block-editable")) return;
    const styles = list.nodeName === "OL"
      ? ["decimal", "lower-alpha", "upper-roman", "lower-roman"]
      : ["disc", "circle", "square", "none"];
    let current = null;
    try { current = getComputedStyle(list).listStyleType; } catch (err) { /* default */ }
    const idx = styles.indexOf(current);
    list.style.listStyleType = styles[(idx + 1) % styles.length];
    // Guardar el cambio en el bloque correspondiente
    const editable = list.closest(".block-editable");
    const blockEl = editable ? editable.closest(".editor-block") : null;
    const idx2 = blockEl ? parseInt(blockEl.getAttribute("data-index"), 10) : -1;
    if (idx2 >= 0 && idx2 < this.blocks.length) {
      this.blocks[idx2].text = editable.innerHTML;
    }
    this.debounceHistory();
    this.autosaveDraft();
  }

  // ==========================================================================
  // Anidado manual de listas: execCommand("indent"/"outdent") es inconsistente
  // en Chrome (genera estructura <ul><ul> sin <li> contenedor y el outdent
  // falla), así que movemos los <li> a mano.
  // ==========================================================================
  indentListItem(li) {
    const original = li.parentNode;
    if (!original || (original.nodeName !== "UL" && original.nodeName !== "OL")) return;

    // Normalizar estructuras raras tipo <ul><ul> (Chrome a veces las crea):
    // subir los <li> al nivel externo y eliminar la lista sin envoltorio.
    if (original.parentNode && (original.parentNode.nodeName === "UL" || original.parentNode.nodeName === "OL")) {
      const grand = original.parentNode;
      Array.prototype.slice.call(original.childNodes).forEach((child) => {
        grand.insertBefore(child, original.nextSibling);
      });
      original.remove();
    }

    // Lista vigente tras la normalización + items a mover (este y los siguientes)
    const list = li.parentNode;
    if (!list || (list.nodeName !== "UL" && list.nodeName !== "OL")) return;
    const items = [];
    for (let n = li; n && n.parentNode === list; n = n.nextElementSibling) {
      items.push(n);
    }

    const prev = li.previousElementSibling;
    if (!prev) {
      // Primer item de su lista: se envuelve en un nivel nuevo (estilo Notion).
      // Si la lista ya está anidada dentro de un <li>, no hay más que rascar.
      if (list.parentNode && (list.parentNode.nodeName === "LI" || list.parentNode.nodeName === "UL" || list.parentNode.nodeName === "OL")) {
        return;
      }
      const outer = document.createElement(list.nodeName);
      const wrapper = document.createElement("li");
      const nested = document.createElement(list.nodeName);
      outer.appendChild(wrapper);
      wrapper.appendChild(nested);
      list.parentNode.insertBefore(outer, list);
      items.forEach((item) => nested.appendChild(item));
      list.remove();
      return;
    }

    let container = prev.querySelector("ul:last-child, ol:last-child");
    if (!container || container.parentNode !== prev) {
      container = document.createElement(list.nodeName);
      prev.appendChild(container);
    }
    // Mover este <li> y los que vayan detrás al subnivel
    items.forEach((item) => container.appendChild(item));
  }

  outdentListItem(li) {
    const list = li.parentNode;
    if (!list || (list.nodeName !== "UL" && list.nodeName !== "OL")) return;
    const host = list.parentNode;
    if (host && host.nodeName === "LI") {
      // Lista anidada dentro de un <li>: subir este item (y los suyos) un nivel
      while (li && li.parentNode === list) {
        const next = li.nextElementSibling;
        host.parentNode.insertBefore(li, host.nextSibling);
        li = next;
      }
      if (!list.firstElementChild) list.remove();
      // Si el <li> envoltorio quedó vacío tras subir el item, quitarlo
      if (!host.textContent.trim() && !host.firstElementChild) host.remove();
    } else if (host && (host.nodeName === "UL" || host.nodeName === "OL")) {
      // Estructura plana rara <ul><ul><li>: subir al nivel externo
      while (li && li.parentNode === list) {
        const next = li.nextElementSibling;
        host.insertBefore(li, list.nextSibling);
        li = next;
      }
      if (!list.firstElementChild) list.remove();
    }
    // Si la lista está en el nivel superior del bloque, no hay nada qué desanidar
  }

  handleKeydown(e, index, editable, colContext = null) {
    if (this.slashMenu.classList.contains("active")) {
      const items = Array.from(this.slashMenu.querySelectorAll(".slash-item"));
      const selectedIndex = items.findIndex(el => el.classList.contains("selected"));

      if (e.key === "ArrowDown") {
        e.preventDefault();
        const next = (selectedIndex + 1) % items.length;
        items.forEach(el => el.classList.remove("selected"));
        items[next].classList.add("selected");
        items[next].scrollIntoView({ block: "nearest" });
        return;
      }

      if (e.key === "ArrowUp") {
        e.preventDefault();
        const prev = (selectedIndex - 1 + items.length) % items.length;
        items.forEach(el => el.classList.remove("selected"));
        items[prev].classList.add("selected");
        items[prev].scrollIntoView({ block: "nearest" });
        return;
      }

      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        const selItem = items[selectedIndex >= 0 ? selectedIndex : 0];
        if (selItem) {
          selItem.click();
        }
        return;
      }

      if (e.key === "Escape") {
        e.preventDefault();
        this.hideSlashMenu();
        return;
      }
    }

    // Dentro de una lista (<ul>/<ol>): Enter crea el siguiente <li>, no un bloque nuevo.
    const listItem = this.getClosestListItem(editable);
    if (e.key === "Enter" && listItem) {
      // Ctrl+Enter: salir de la lista. El item conserva su texto; lo que va
      // DESPUÉS del caret se mueve al nuevo párrafo (split, como Notion).
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const parentList = listItem.parentNode;
        let restHtml = "";
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && sel.isCollapsed && listItem.contains(sel.getRangeAt(0).startContainer)) {
          const r = sel.getRangeAt(0);
          const after = document.createRange();
          after.setStart(r.startContainer, r.startOffset);
          after.setEnd(listItem, listItem.childNodes.length);
          const frag = after.extractContents();
          const tmp = document.createElement("div");
          tmp.appendChild(frag);
          restHtml = tmp.innerHTML;
        }
        // Si la lista queda sin items (el texto se fue al párrafo), eliminarla
        if (parentList && !parentList.querySelector("li")) parentList.remove();
        this.syncBlockContent(index, editable, colContext);
        const newBlock = this.createDefaultBlock("p");
        newBlock.text = restHtml;
        this.blocks.splice(index + 1, 0, newBlock);
        this.pushHistory();
        this.renderBlocks();
        this.autosaveDraft();
        setTimeout(() => {
          const newEditable = this.container.querySelector(`[data-index="${index + 1}"] .block-editable`);
          if (newEditable) {
            newEditable.focus();
            const ns = window.getSelection();
            const nr = document.createRange();
            nr.selectNodeContents(newEditable);
            nr.collapse(true);
            ns.removeAllRanges();
            ns.addRange(nr);
          }
        }, 50);
        return;
      }
      if (e.shiftKey) {
        // Shift+Enter: salto de línea manual dentro del mismo item (<br> a mano)
        e.preventDefault();
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0) {
          const r = sel.getRangeAt(0);
          r.deleteContents();
          const br = document.createElement("br");
          r.insertNode(br);
          r.setStartAfter(br);
          r.collapse(true);
          sel.removeAllRanges();
          sel.addRange(r);
        }
        this.syncBlockContent(index, editable, colContext);
        return;
      }
      // Enter en un item vacío: salir de la lista y crear un párrafo normal debajo
      const isItemEmpty = !listItem.textContent.trim() && !listItem.querySelector("img");
      if (isItemEmpty) {
        e.preventDefault();
        const parentList = listItem.parentNode;
        listItem.remove();
        if (parentList && !parentList.firstElementChild) parentList.remove();
        this.syncBlockContent(index, editable, colContext);
        this.renderBlocks();
        this.insertBlock(index + 1, "p");
        return;
      }
      // Enter normal: split MANUAL en dos <li> (sin dejar que el navegador
      // decida, que es lo que hacía el comportamiento impredecible).
      e.preventDefault();
      const newLi = this.splitListAtCaret(listItem);
      // División al inicio del texto: el item de arriba queda vacío -> quitarlo
      if (!listItem.textContent.trim() && !listItem.querySelector("img")) {
        listItem.remove();
      }
      // El caret va al principio del nuevo item
      const nr = document.createRange();
      nr.selectNodeContents(newLi);
      nr.collapse(true);
      const ns = window.getSelection();
      ns.removeAllRanges();
      ns.addRange(nr);
      this.syncBlockContent(index, editable, colContext);
      return;
    }

    // Tab / Shift+Tab dentro de una lista: anidar y desanidar niveles
    if (e.key === "Tab" && listItem) {
      e.preventDefault();
      if (e.shiftKey) this.outdentListItem(listItem);
      else this.indentListItem(listItem);
      // Al reinsertar los <li> el navegador pierde el caret: lo devolvemos
      // al final del mismo item.
      const restore = document.createRange();
      restore.selectNodeContents(listItem);
      restore.collapse(false);
      const currentSel = window.getSelection();
      currentSel.removeAllRanges();
      currentSel.addRange(restore);
      if (colContext) {
        this.blocks[colContext.parentIndex][colContext.colKey].text = editable.innerHTML;
      } else {
        this.blocks[index].text = editable.innerHTML;
      }
      this.debounceHistory();
      this.autosaveDraft();
      return;
    }

    if (e.key === "Enter" && !e.shiftKey) {
      if (colContext) {
        // En columnas, Enter inserta un salto de línea en el texto en lugar de romper el layout
        e.preventDefault();
        document.execCommand("insertLineBreak");
        return;
      }
      e.preventDefault();
      this.insertBlock(index + 1, "p");
      return;
    }

    if (e.key === "Enter" && e.shiftKey && !colContext) {
      // Shift+Enter fuera de listas: salto de línea manual (solo <br>, sin bloque nuevo)
      e.preventDefault();
      document.execCommand("insertLineBreak");
      return;
    }

    if (e.key === "Backspace" && editable.innerText.trim() === "") {
      if (colContext) {
        const curr = this.blocks[colContext.parentIndex] && this.blocks[colContext.parentIndex][colContext.colKey];
        if (curr && curr.type !== "p") {
          e.preventDefault();
          this.blocks[colContext.parentIndex][colContext.colKey] = this.createDefaultBlock("p");
          this.renderBlocks();
          this.autosaveDraft();
        }
        return;
      }
      if (this.blocks.length > 1) {
        e.preventDefault();
        this.removeBlock(index);
        return;
      }
    }
  }

  handleSlashTrigger(e, editable, index, colContext = null) {
    const text = editable.innerText;
    const slashIdx = text.lastIndexOf("/");

    if (slashIdx !== -1) {
      const query = text.substring(slashIdx + 1).toLowerCase();
      this.activeBlockIndex = index;
      this.activeColContext = colContext;
      this.activeInputEl = editable;
      this.showSlashMenu(editable, query);
    } else {
      this.hideSlashMenu();
    }
  }

  showSlashMenu(targetEl, query = "") {
    this.slashMenu.classList.add("active");

    const items = Array.from(this.slashMenu.querySelectorAll(".slash-item"));
    let firstVisible = null;
    let visibleCount = 0;

    items.forEach(item => {
      const alias = (item.getAttribute("data-alias") || "").toLowerCase();
      const label = item.textContent.toLowerCase();
      if (!query || alias.includes(query) || label.includes(query)) {
        item.style.display = "flex";
        visibleCount++;
        if (!firstVisible) firstVisible = item;
      } else {
        item.style.display = "none";
      }
      item.classList.remove("selected");
    });

    if (firstVisible) {
      firstVisible.classList.add("selected");
    }

    if (visibleCount === 0) {
      this.hideSlashMenu();
      return;
    }

    const rect = targetEl.getBoundingClientRect();
    const menuHeight = Math.min(320, this.slashMenu.scrollHeight || 280);
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;

    // Si no cabe abajo pero sí cabe arriba, abrir hacia arriba (Flip)
    if (spaceBelow < menuHeight + 20 && spaceAbove > spaceBelow) {
      this.slashMenu.style.top = `${rect.top + window.scrollY - menuHeight - 8}px`;
    } else {
      this.slashMenu.style.top = `${rect.bottom + window.scrollY + 6}px`;
    }

    // Posición horizontal con margen de seguridad
    this.slashMenu.style.left = `${Math.max(16, Math.min(rect.left + window.scrollX, window.innerWidth - 300))}px`;

    // Si aún así queda cerca del borde de la ventana, hacer scroll suave al menú
    setTimeout(() => {
      if (this.slashMenu.classList.contains("active")) {
        const menuRect = this.slashMenu.getBoundingClientRect();
        if (menuRect.bottom > window.innerHeight) {
          window.scrollBy({ top: menuRect.bottom - window.innerHeight + 24, behavior: "smooth" });
        } else if (menuRect.top < 60) {
          window.scrollBy({ top: menuRect.top - 70, behavior: "smooth" });
        }
      }
    }, 20);
  }

  hideSlashMenu() {
    this.slashMenu.classList.remove("active");
  }

  // Devuelve el HTML del bloque quitando el "/" y lo que se haya escrito
  // detrás para filtrar el menú. Sirve para no perder el texto al convertir
  // un párrafo en h2 (o al revés).
  getSlashPrefixHtml(editable) {
    if (!editable) return "";
    const clone = editable.cloneNode(true);
    const walker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);
    for (let i = textNodes.length - 1; i >= 0; i--) {
      const node = textNodes[i];
      const slashIdx = node.nodeValue.lastIndexOf("/");
      if (slashIdx === -1) continue;
      node.nodeValue = node.nodeValue.slice(0, slashIdx);
      for (let j = i + 1; j < textNodes.length; j++) textNodes[j].nodeValue = "";
      break;
    }
    return clone.innerHTML;
  }

  // Al cambiar de tipo conservamos lo que el usuario ya había escrito.
  applySlashPrefixToBlock(block, prefixHtml) {
    if (!block || !prefixHtml) return block;
    if (["p", "h1", "h2", "h3", "callout", "todo"].includes(block.type)) {
      block.text = prefixHtml;
    } else if (block.type === "code") {
      const tmp = document.createElement("div");
      tmp.innerHTML = prefixHtml;
      block.code = tmp.innerText;
    } else if (block.type === "toggle") {
      block.title = prefixHtml;
    } else if (block.type === "troubleshooting") {
      block.error = prefixHtml;
    } else if (block.type === "columns") {
      block.col1 = block.col1 || { type: "p", text: "" };
      block.col1.text = prefixHtml;
    }
    return block;
  }

  // ==========================================================================
  // Barra Flotante de Formato (Bold, Italic, Underline, Strike, Code, Color, Highlight, Link, Clear)
  // ==========================================================================
  // ¿Qué color de texto tiene la selección? Para representarlo en la toolbar.
  detectTextColor() {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return null;
    if (typeof document.queryCommandValue === "function") {
      try {
        const value = document.queryCommandValue("foreColor");
        if (value && value !== "inherit" && value !== "transparent") return this.rgbToHex(value);
      } catch (err) { /* algunos navegadores ignoran foreColor */ }
    }
    let node = selection.anchorNode;
    if (node && node.nodeType === 3) node = node.parentNode;
    if (node && node.nodeType === 1) {
      return this.rgbToHex(getComputedStyle(node).color);
    }
    return null;
  }

  // rgb(...) → #hex (o devuelve el valor tal cual si no matchea)
  rgbToHex(value) {
    const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(String(value || ""));
    if (!m) return value;
    return "#" + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, "0")).join("");
  }

  // La muestra del botón "Color de texto" refleja el color actual
  updateTextColorSwatch(color) {
    const swatch = document.getElementById("text-color-swatch");
    if (!swatch) return;
    const hex = this.rgbToHex(color);
    if (hex && hex !== "transparent" && hex !== "inherit") swatch.style.background = hex;
  }

  // Botones activos según el formato de la selección (negrita, cursiva...)
  updateToolbarState() {
    const toggles = ["bold", "italic", "underline", "strikeThrough", "subscript", "superscript", "insertOrderedList", "insertUnorderedList"];
    this.formatToolbar.querySelectorAll(".format-btn[data-cmd]").forEach((btn) => {
      const cmd = btn.getAttribute("data-cmd");
      btn.classList.toggle("active", toggles.includes(cmd) && this.queryCommandSafe(cmd));
    });
    // Los botones de nivel/estilo de lista solo aparecen con el caret dentro
    // de una lista (outdent, indent y estilo de viñeta)
    const inList = this.selectionIsInList();
    ["btn-bullet-style", "btn-list-outdent", "btn-list-indent"].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) btn.style.display = inList ? "flex" : "none";
    });
  }

  queryCommandSafe(cmd) {
    try {
      return document.queryCommandState(cmd) === true;
    } catch (err) {
      return false;
    }
  }

  // Recupera la selección guardada de la toolbar (la que se pierde al clicar
  // en controles del propio menú, como el input de color personalizado).
  restoreFormatSelection() {
    const range = this._savedFormatRange;
    const selection = window.getSelection();
    if (!range || !selection) return;
    try {
      selection.removeAllRanges();
      selection.addRange(range);
    } catch (err) { /* rango ya inválido: se ignora */ }
  }

  initFormattingToolbar() {
    if (!this.formatToolbar) return;

    const textColorPopover = document.getElementById("text-color-popover");
    const bgColorPopover = document.getElementById("bg-color-popover");
    const textColorTrigger = document.getElementById("btn-text-color-trigger");
    const bgColorTrigger = document.getElementById("btn-bg-color-trigger");
    const linkPopover = document.getElementById("link-popover");
    const linkUrlInput = document.getElementById("link-url-input");
    const linkTrigger = document.getElementById("btn-link-trigger");

    const hidePopovers = () => {
      if (textColorPopover) textColorPopover.style.display = "none";
      if (bgColorPopover) bgColorPopover.style.display = "none";
      if (linkPopover) linkPopover.style.display = "none";
      this._linkPopoverOpen = false;
    };

    // Actualizar posición de la barra al seleccionar texto
    document.addEventListener("selectionchange", () => {
      if (this._linkPopoverOpen) return;
      const selection = window.getSelection();
      if (!selection.rangeCount || selection.isCollapsed) {
        // Solo ocultar si no estamos interactuando dentro del toolbar
        if (!this.formatToolbar.matches(":hover")) {
          this.formatToolbar.style.display = "none";
          hidePopovers();
        }
        return;
      }

      const text = selection.toString().trim();
      if (text.length === 0) {
        if (!this.formatToolbar.matches(":hover")) {
          this.formatToolbar.style.display = "none";
          hidePopovers();
        }
        return;
      }

      // Comprobar que la selección está dentro de un bloque editable
      let node = selection.anchorNode;
      if (node.nodeType === 3) node = node.parentNode;
      if (!node.closest(".block-editable")) {
        this.formatToolbar.style.display = "none";
        hidePopovers();
        return;
      }

      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();

      // Guardamos la selección para poder aplicarla aunque el usuario clice
      // en controles de la propia toolbar (que pueden robar el foco).
      this._savedFormatRange = range.cloneRange();
      this.updateTextColorSwatch(this.detectTextColor());
      this.updateToolbarState();

      this.formatToolbar.style.display = "flex";
      this.formatToolbar.style.top = `${rect.top + window.scrollY - 44}px`;
      this.formatToolbar.style.left = `${rect.left + rect.width / 2 + window.scrollX}px`;
    });

    // Toggle popover Color de texto
    if (textColorTrigger && textColorPopover) {
      textColorTrigger.addEventListener("mousedown", (e) => {
        e.preventDefault();
        const isOpen = textColorPopover.style.display === "flex";
        hidePopovers();
        if (!isOpen) textColorPopover.style.display = "flex";
      });
    }

    // Toggle popover Resaltado de fondo
    if (bgColorTrigger && bgColorPopover) {
      bgColorTrigger.addEventListener("mousedown", (e) => {
        e.preventDefault();
        const isOpen = bgColorPopover.style.display === "flex";
        hidePopovers();
        if (!isOpen) bgColorPopover.style.display = "flex";
      });
    }

    // Opciones de Color de texto
    if (textColorPopover) {
      textColorPopover.querySelectorAll(".color-option").forEach(opt => {
        opt.addEventListener("mousedown", (e) => {
          e.preventDefault();
          const color = opt.getAttribute("data-color");
          if (color) {
            this.restoreFormatSelection();
            this.execFormat("foreColor", color);
            this.updateTextColorSwatch(color);
          }
          hidePopovers();
        });
      });

      // Color personalizado: al elegir un color se aplica directamente
      const customColor = document.getElementById("text-custom-color");
      if (customColor) {
        customColor.addEventListener("input", (e) => {
          const color = e.target.value;
          if (color) {
            // El input roba la selección al clicarlo: la restauramos para que
            // el color se aplique al texto seleccionado y no a la vista.
            this.restoreFormatSelection();
            this.execFormat("foreColor", color);
            this.updateTextColorSwatch(color);
          }
        });
        // Evitar que el popover se cierre al hacer clic en el input y que el
        // mousedown global de la toolbar quite el foco (el picker lo necesita).
        customColor.addEventListener("mousedown", (e) => e.stopPropagation());
      }
    }

    // Opciones de Resaltado de fondo
    if (bgColorPopover) {
      bgColorPopover.querySelectorAll(".highlight-option").forEach(opt => {
        opt.addEventListener("mousedown", (e) => {
          e.preventDefault();
          const bg = opt.getAttribute("data-bg");
          const selection = window.getSelection();

          if (bg === "transparent") {
            this.restoreFormatSelection();
            this.execFormat("removeFormat");
          } else if (selection && !selection.isCollapsed && selection.rangeCount > 0) {
            const range = selection.getRangeAt(0);
            const selectedHtml = range.cloneContents();
            const mark = document.createElement("mark");
            mark.style.backgroundColor = bg;
            mark.style.color = "inherit";
            mark.style.padding = "2px 4px";
            mark.style.borderRadius = "3px";
            mark.appendChild(selectedHtml);
            range.deleteContents();
            range.insertNode(mark);

            this.flushPendingHistory();
            this.pushHistory(true);
            this.autosaveDraft();
          }

          hidePopovers();
        });
      });
    }

    // Popover de enlaces
    if (linkTrigger) {
      linkTrigger.addEventListener("mousedown", (e) => {
        e.preventDefault();
        const isOpen = linkPopover && linkPopover.style.display === "flex";
        hidePopovers();
        if (!isOpen) this.openLinkPopover();
      });
    }
    const linkApply = document.getElementById("btn-link-apply");
    if (linkApply) linkApply.addEventListener("click", () => this.applyLink());
    const linkRemove = document.getElementById("btn-link-remove");
    if (linkRemove) linkRemove.addEventListener("click", () => this.removeLink());
    if (linkUrlInput) {
      linkUrlInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          this.applyLink();
        } else if (e.key === "Escape") {
          e.preventDefault();
          this.closeLinkPopover();
        }
      });
    }

    // Clic sobre un enlace existente: no navegar, abrir el editor de enlace.
    // Ctrl/Cmd + clic sí deja abrirlo en otra pestaña.
    if (this.container) {
      this.container.addEventListener("click", (e) => {
        const anchor = e.target.closest("a");
        if (!anchor) return;
        if (e.metaKey || e.ctrlKey) return;
        e.preventDefault();
        const range = document.createRange();
        range.selectNodeContents(anchor);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        this.openLinkPopover();
      });
    }

    // Cambiar el estilo de viñeta / numeración de la lista actual
    const bulletStyleBtn = document.getElementById("btn-bullet-style");
    if (bulletStyleBtn) {
      bulletStyleBtn.addEventListener("mousedown", (e) => {
        e.preventDefault();
        this.cycleBulletStyle();
      });
    }

    // Nivel de lista: quitar / añadir un nivel (como en Writer)
    const bindListLevel = (id, dir) => {
      const btn = document.getElementById(id);
      if (btn) {
        btn.addEventListener("mousedown", (e) => {
          e.preventDefault();
          this.adjustListLevel(dir);
        });
      }
    };
    bindListLevel("btn-list-outdent", -1);
    bindListLevel("btn-list-indent", 1);

    // Clics en botones de formato estándar
    this.formatToolbar.querySelectorAll(".format-btn").forEach(btn => {
      btn.addEventListener("mousedown", (e) => {
        const cmd = btn.getAttribute("data-cmd");
        if (!cmd) return; // Triggers de color no tienen data-cmd

        e.preventDefault(); // Evitar perder la selección

        if (cmd === "code") {
          const selection = window.getSelection();
          if (selection && !selection.isCollapsed) {
            const selectedText = selection.toString();
            this.execFormat("insertHTML", `<code>${selectedText}</code>`);
          }
        } else {
          this.execFormat(cmd);
        }

        hidePopovers();
        this.updateToolbarState();
      });
    });

    // Clic en cualquier zona de la toolbar: no robar el foco ni la selección
    // (solo el input de color personalizado necesita su mousedown nativo).
    this.formatToolbar.addEventListener("mousedown", (e) => {
      if (e.target.closest("input")) return;
      e.preventDefault();
    });

    // Ocultar popovers al hacer clic fuera del toolbar
    document.addEventListener("mousedown", (e) => {
      if (!this.formatToolbar.contains(e.target)) {
        hidePopovers();
      }
    });
  }

  // ==========================================================================
  // Enlaces: popover propio (sin prompt) para crear, editar y quitar
  // ==========================================================================
  getSelectedLinkRange() {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return null;
    const range = selection.getRangeAt(0);
    let node = range.commonAncestorContainer;
    if (node.nodeType === 3) node = node.parentNode;
    if (!node || !node.closest || !node.closest(".block-editable")) return null;
    return range;
  }

  openLinkPopover() {
    const range = this.getSelectedLinkRange();
    if (!range) return;
    this._savedLinkRange = range.cloneRange();
    let node = range.commonAncestorContainer;
    if (node.nodeType === 3) node = node.parentNode;
    this._activeLinkEl = node && node.closest ? node.closest("a") : null;

    const popover = document.getElementById("link-popover");
    const input = document.getElementById("link-url-input");
    if (input) {
      input.value = this._activeLinkEl ? (this._activeLinkEl.getAttribute("href") || "") : "https://";
    }
    if (popover) popover.style.display = "flex";
    this._linkPopoverOpen = true;

    const rect = range.getBoundingClientRect();
    if (rect && this.formatToolbar) {
      this.formatToolbar.style.display = "flex";
      this.formatToolbar.style.top = `${rect.top + window.scrollY - 44}px`;
      this.formatToolbar.style.left = `${rect.left + rect.width / 2 + window.scrollX}px`;
    }
    if (input) {
      setTimeout(() => {
        input.focus();
        input.select();
      }, 10);
    }
  }

  closeLinkPopover() {
    const popover = document.getElementById("link-popover");
    if (popover) popover.style.display = "none";
    this._linkPopoverOpen = false;
    this._savedLinkRange = null;
    this._activeLinkEl = null;
  }

  normalizeLinkUrl(value) {
    const url = String(value || "").trim();
    if (!url) return "";
    if (/^(https?:|mailto:|tel:|\/|#|\.\/|\.\.\/)/i.test(url)) return url;
    return "https://" + url;
  }

  applyLink() {
    const input = document.getElementById("link-url-input");
    const url = this.normalizeLinkUrl(input ? input.value : "");
    if (!url || !this._savedLinkRange) return;

    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(this._savedLinkRange);

    let anchor = this._activeLinkEl;
    if (anchor && anchor.isConnected) {
      anchor.setAttribute("href", url);
      anchor.setAttribute("target", "_blank");
      anchor.setAttribute("rel", "noopener");
    } else {
      anchor = document.createElement("a");
      anchor.setAttribute("href", url);
      anchor.setAttribute("target", "_blank");
      anchor.setAttribute("rel", "noopener");
      if (this._savedLinkRange.collapsed) {
        anchor.textContent = url;
        this._savedLinkRange.insertNode(anchor);
        const after = document.createRange();
        after.setStartAfter(anchor);
        after.collapse(true);
        selection.removeAllRanges();
        selection.addRange(after);
      } else {
        const fragment = this._savedLinkRange.extractContents();
        anchor.appendChild(fragment);
        this._savedLinkRange.insertNode(anchor);
      }
    }

    const editable = anchor.closest ? anchor.closest(".block-editable") : null;
    this.closeLinkPopover();
    if (editable) editable.dispatchEvent(new Event("input", { bubbles: true }));
  }

  removeLink() {
    const anchor = this._activeLinkEl;
    if (!anchor || !anchor.isConnected) {
      this.closeLinkPopover();
      return;
    }
    const editable = anchor.closest ? anchor.closest(".block-editable") : null;
    const parent = anchor.parentNode;
    if (parent) {
      while (anchor.firstChild) parent.insertBefore(anchor.firstChild, anchor);
      parent.removeChild(anchor);
    }
    this.closeLinkPopover();
    if (editable) editable.dispatchEvent(new Event("input", { bubbles: true }));
  }

  // ==========================================================================
  // Atajos de Teclado Globales
  // ==========================================================================
  initKeyboardShortcuts() {
    document.addEventListener("keydown", (e) => {
      // Ctrl + Z (Deshacer)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        this.undo();
        return;
      }

      // Ctrl + Y o Ctrl + Shift + Z (Rehacer)
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))) {
        e.preventDefault();
        this.redo();
        return;
      }

      // Ctrl + S (Guardar borrador inmediatamente)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        this.autosaveDraft();
        const statusEl = document.getElementById("autosave-status");
        if (statusEl) {
          statusEl.innerHTML = `<span>✓</span><span>Guardado manual OK</span>`;
          statusEl.style.color = "#34d399";
        }
        return;
      }

      // Ctrl + B (Negrita)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        const sel = window.getSelection();
        if (sel && sel.anchorNode && sel.anchorNode.parentNode && sel.anchorNode.parentNode.closest(".block-editable")) {
          e.preventDefault();
          this.execFormat("bold");
        }
      }

      // Ctrl + I (Cursiva)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "i") {
        const sel = window.getSelection();
        if (sel && sel.anchorNode && sel.anchorNode.parentNode && sel.anchorNode.parentNode.closest(".block-editable")) {
          e.preventDefault();
          this.execFormat("italic");
        }
      }

      // Ctrl + U (Subrayado)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "u") {
        const sel = window.getSelection();
        if (sel && sel.anchorNode && sel.anchorNode.parentNode && sel.anchorNode.parentNode.closest(".block-editable")) {
          e.preventDefault();
          this.execFormat("underline");
        }
      }

      // Ctrl + E (Código inline)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "e") {
        const sel = window.getSelection();
        if (sel && !sel.isCollapsed && sel.anchorNode && sel.anchorNode.parentNode && sel.anchorNode.parentNode.closest(".block-editable")) {
          e.preventDefault();
          const selectedText = sel.toString();
          this.execFormat("insertHTML", `<code>${selectedText}</code>`);
        }
      }

      // Ctrl + K (Enlace)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        const sel = window.getSelection();
        if (sel && sel.anchorNode && sel.anchorNode.parentNode && sel.anchorNode.parentNode.closest(".block-editable")) {
          e.preventDefault();
          this.openLinkPopover();
        }
      }
    });
  }

  bindGlobalEvents() {
    window.addEventListener("beforeunload", (e) => {
      if (!this._publishedDirty) return;
      e.preventDefault();
      e.returnValue = "";
    });

    // Sincronizaci�n autom�tica con Studio abierto en pesta�a/ventana separada
    window.addEventListener("message", (e) => {
      if (e.origin !== window.location.origin) return;
      if (e.data && e.data.type === "LAB_SAVED" && e.data.labData) {
        const blockIdx = typeof e.data.blockIndex === 'number' ? e.data.blockIndex : this.blocks.findIndex(b => b.type === 'interactive-lab');
        if (blockIdx >= 0 && this.blocks[blockIdx]) {
          this.blocks[blockIdx].labData = e.data.labData;
          if (e.data.labData.title && (!this.blocks[blockIdx].title || this.blocks[blockIdx].title === "Simulación interactiva")) {
            this.blocks[blockIdx].title = e.data.labData.title;
          }
          this.pushHistory();
          this.renderBlocks();
          this.autosaveDraft();
        }
      }
    });

    window.addEventListener("focus", () => {
      this.applySavedLabResult();
    });

    // Botones de deshacer / rehacer
    const btnUndo = document.getElementById("btn-undo");
    const btnRedo = document.getElementById("btn-redo");
    if (btnUndo) btnUndo.addEventListener("click", () => this.undo());
    if (btnRedo) btnRedo.addEventListener("click", () => this.redo());

    // Botones del Gestor de Entradas & Borradores
    const btnNewPost = document.getElementById("btn-new-post") || document.getElementById("btn-new-draft");
    if (btnNewPost) btnNewPost.addEventListener("click", () => this.createNewPost());

    const btnOpenPosts = document.getElementById("btn-open-posts-modal") || document.getElementById("btn-open-drafts");
    if (btnOpenPosts) {
      btnOpenPosts.addEventListener("click", () => this.openDraftsModal("published"));
    }

    const btnModalNew = document.getElementById("btn-modal-new-draft");
    if (btnModalNew) btnModalNew.addEventListener("click", () => this.createNewPost());

    const btnCleanStorage = document.getElementById("btn-modal-clean-storage");
    if (btnCleanStorage) {
      btnCleanStorage.addEventListener("click", async () => {
        const confirmClean = confirm("¿Deseas escanear y eliminar los archivos huérfanos de Storage que no se utilizan en ninguna entrada publicada ni borrador?");
        if (!confirmClean) return;
        const origText = btnCleanStorage.innerHTML;
        btnCleanStorage.innerHTML = "⏳ Limpiando...";
        try {
          const dataService = window.blogDataService || window.adminBlogService;
          const activeUrls = new Set();
          this.getDrafts().forEach(d => {
            if (d.coverImage) activeUrls.add(d.coverImage);
            (d.blocks || []).forEach(b => {
              if (b.url) activeUrls.add(b.url);
              if (b.col1 && b.col1.url) activeUrls.add(b.col1.url);
              if (b.col2 && b.col2.url) activeUrls.add(b.col2.url);
              if (b.col2Image) activeUrls.add(b.col2Image);
            });
          });
          const posts = await dataService.getPosts();
          (posts || []).forEach(p => {
            if (p.coverImage) activeUrls.add(p.coverImage);
            (p.blocks || []).forEach(b => {
              if (b.url) activeUrls.add(b.url);
              if (b.col1 && b.col1.url) activeUrls.add(b.col1.url);
              if (b.col2 && b.col2.url) activeUrls.add(b.col2.url);
              if (b.col2Image) activeUrls.add(b.col2Image);
            });
          });
          const res = await dataService.cleanOrphanMedia(activeUrls);
          alert(`Limpieza de Storage completada:\nSe han eliminado ${res.deletedCount} archivo(s) huérfano(s).`);
        } catch (err) {
          alert("Error al limpiar Storage: " + (err.message || err));
        } finally {
          btnCleanStorage.innerHTML = origText;
        }
      });
    }

    const btnCloseModal = document.getElementById("btn-close-drafts-modal");
    if (btnCloseModal) btnCloseModal.addEventListener("click", () => this.closeDraftsModal());

    const tabPubBtn = document.getElementById("tab-btn-published");
    if (tabPubBtn) tabPubBtn.addEventListener("click", () => this.switchPostsModalTab("published"));

    const tabDraftsBtn = document.getElementById("tab-btn-drafts");
    if (tabDraftsBtn) tabDraftsBtn.addEventListener("click", () => this.switchPostsModalTab("drafts"));

    if (this.draftsModal) {
      this.draftsModal.addEventListener("click", (e) => {
        if (e.target === this.draftsModal) {
          this.closeDraftsModal();
        }
      });
    }

    // Clics en el menú Slash
    this.slashMenu.querySelectorAll(".slash-item").forEach(item => {
      item.addEventListener("click", () => {
        const type = item.getAttribute("data-type");
        const prefixHtml = this.getSlashPrefixHtml(this.activeInputEl);

        if (this.activeColContext) {
          const { parentIndex, colKey } = this.activeColContext;
          const chosenType = (type === "columns") ? "p" : type;
          const converted = this.applySlashPrefixToBlock(this.createDefaultBlock(chosenType), prefixHtml);
          this.blocks[parentIndex][colKey] = converted;
          this.activeColContext = null;
          this.hideSlashMenu();
          this.pushHistory();
          this.renderBlocks();
          this.autosaveDraft();
          if (type === "image" || type === "attachment") {
            setTimeout(() => this.openPickerForBlock(type, converted), 100);
          }
          return;
        }

        if (this.activeBlockIndex !== null) {
          const converted = this.applySlashPrefixToBlock(this.createDefaultBlock(type), prefixHtml);
          this.blocks[this.activeBlockIndex] = converted;
          this.hideSlashMenu();
          this.pushHistory();
          this.renderBlocks();
          this.autosaveDraft();
          if (type === "image" || type === "attachment") {
            setTimeout(() => this.openPickerForBlock(type, converted), 100);
          }
        }
      });
    });

    // Cerrar slash menu al hacer clic fuera
    document.addEventListener("click", (e) => {
      if (!this.slashMenu.contains(e.target)) {
        this.hideSlashMenu();
      }
    });


    // Botón Publicar / Guardar
    const publishBtn = document.getElementById("btn-publish-post");
    if (publishBtn) {
      publishBtn.addEventListener("click", () => this.savePost());
    }

    // Pegado directo de imágenes desde portapapeles (Ctrl+V capturas de pantalla)
    // Inserta un placeholder de carga en el bloque actual, sube la imagen y
    // lo reemplaza por un bloque imagen al 25% (redimensionable con tiradores).
    window.addEventListener("paste", async (e) => {
      const items = (e.clipboardData || e.originalEvent.clipboardData).items;
      for (const item of items) {
        if (item.type.indexOf("image") === 0) {
          e.preventDefault();
          const file = item.getAsFile();
          if (!file) break;

          // Determinar índice de inserción: bloque activo o final
          const insertIdx = this.activeBlockIndex !== null ? this.activeBlockIndex : this.blocks.length - 1;
          const placeholderId = `img-loading-${Date.now()}`;

          // 1) Insertar placeholder de carga INMEDIATAMENTE en el bloque actual
          this.blocks.splice(insertIdx + 1, 0, {
            type: "image",
            _loading: true,
            _placeholderId: placeholderId,
            url: "",
            caption: "Subiendo…",
            hasBorder: false,
            size: "25%"
          });
          this.renderBlocks();

          // Localizar el wrapper del placeholder para poner el spinner
          const phEl = document.getElementById(placeholderId);
          if (phEl) {
            phEl.innerHTML = `
              <div class="media-loading" style="width:100%; aspect-ratio: 16/9; background:var(--bg-surface); border:1px dashed var(--border-subtle); border-radius:8px; display:flex; align-items:center; justify-content:center; gap:10px; color:var(--text-muted); font-family:var(--font-mono); font-size:12px;">
                <span class="spin-icon" style="animation:spin 1s linear infinite;">⏳</span>
                <span>Subiendo captura a Storage…</span>
              </div>`;
          }

          try {
            const dataService = window.blogDataService || window.adminBlogService;
            const res = await dataService.uploadMedia(file, `captura_${Date.now()}.png`);

            // 2) Reemplazar placeholder por bloque imagen real al 25%
            const blockIdx = this.blocks.findIndex(b => b._placeholderId === placeholderId);
            if (blockIdx >= 0) {
              this.blocks[blockIdx] = {
                type: "image",
                url: res.url,
                caption: "Captura de laboratorio",
                hasBorder: false,
                size: "25%"   // ← 25% por defecto, redimensionable con tiradores
              };
              this.pushHistory();
              this.renderBlocks();
              this.autosaveDraft();
            }
          } catch (err) {
            console.error("Error procesando captura pegada:", err);
            // En error, quitar placeholder
            const failIdx = this.blocks.findIndex(b => b._placeholderId === placeholderId);
            if (failIdx >= 0) this.blocks.splice(failIdx, 1);
            this.renderBlocks();
          }
          break;
        }
      }
    });

    // Prevenir que el navegador abra el archivo en una pestaña nueva si se suelta en cualquier zona del editor
    window.addEventListener("dragover", (e) => {
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files")) {
        e.preventDefault();
      }
    });

    window.addEventListener("drop", (e) => {
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        e.preventDefault();
      }
    });

    // Permitir soltar imágenes/vídeos al final del contenedor de bloques
    if (this.container) {
      this.container.addEventListener("drop", async (e) => {
        if (e.target === this.container && e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          e.preventDefault();
          const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith("image/") || f.type.startsWith("video/"));
          if (files.length > 0) {
            const dataService = window.blogDataService || window.adminBlogService;
            for (const file of files) {
              if (file.size > 50 * 1024 * 1024) continue;
              try {
                const isVideo = file.type.startsWith("video/");
                const res = await dataService.uploadMedia(file, file.name);
                this.blocks.push(isVideo
                  ? { type: "video", url: res.url, caption: "", size: "100%", align: "center", customWidth: "100%" }
                  : { type: "image", url: res.url, caption: "", size: "100%", align: "center", customWidth: "100%" }
                );
              } catch (err) {
                console.error("Error al subir archivo soltado al contenedor:", err);
              }
            }
            this.pushHistory();
            this.renderBlocks();
            this.autosaveDraft();
          }
        }
      });
    }

    // Título autoguardado dinámico
    const titleInput = document.getElementById("editor-title");
    if (titleInput) {
      titleInput.addEventListener("input", () => {
        this.autosaveDraft();
      });
    }
  }

  autosaveDraft() {
    if (this.currentPostId) {
      this._publishedDirty = true;
      clearTimeout(this._publishedSaveTimer);
      const statusEl = document.getElementById("autosave-status");
      if (statusEl) {
        statusEl.innerHTML = `<span>?</span><span>Guardando cambios...</span>`;
        statusEl.style.color = "#a1a1aa";
      }
      this._publishedSaveTimer = setTimeout(() => {
        this.savePost(true).catch((err) => console.error("Autosave publicado:", err));
      }, 1200);
      return;
    }
    const title = document.getElementById("editor-title") ? document.getElementById("editor-title").value : "";
    const descEl = document.getElementById("editor-description");
    const description = descEl ? descEl.value.trim() : (this.description || "");
    
    if (!this.currentDraftId) {
      this.currentDraftId = "draft_" + Date.now();
      localStorage.setItem("asir_active_draft_id", this.currentDraftId);
    }

    const drafts = this.getDrafts();
    const draftIndex = drafts.findIndex(d => d.id === this.currentDraftId);

    const draftData = {
      id: this.currentDraftId,
      title: title,
      icon: this.selectedIcon || "🐧",
      coverImage: this.coverImage || null,
      description: description,
      isPrivate: Boolean(this.isPrivate),
      layoutWidth: this.layoutWidth || "centered",
      toc: this.toc || null,
      tag: this.selectedTag,
      blocks: this.blocks,
      updatedAt: Date.now()
    };

    if (draftIndex >= 0) {
      drafts[draftIndex] = draftData;
    } else {
      drafts.unshift(draftData);
    }

    if (!this.saveDraftsList(drafts)) return;

    // Feedback visual en el header
    const statusEl = document.getElementById("autosave-status");
    if (statusEl) {
      statusEl.innerHTML = `<span>⏳</span><span>Guardando borrador...</span>`;
      statusEl.style.color = "#a1a1aa";
      clearTimeout(this._saveTimer);
      this._saveTimer = setTimeout(() => {
        statusEl.innerHTML = `<span>✓</span><span>Borrador listo</span>`;
        statusEl.style.color = "#a1a1aa";
      }, 400);
    }
  }

  async savePost(silent = false) {
    if (!silent) clearTimeout(this._publishedSaveTimer);
    const title = document.getElementById("editor-title").value.trim() || "Sin título";
    const descEl = document.getElementById("editor-description");
    const description = descEl ? descEl.value.trim() : (this.description || "");
    const statusEl = document.getElementById("autosave-status");

    if (statusEl) {
      statusEl.innerHTML = `<span>?</span><span>Guardando medios en Storage...</span>`;
      statusEl.style.color = "#a1a1aa";
    }

    try {
      await this.ensurePostMedia();
    } catch (err) {
      console.error("No se pudieron guardar los medios en Storage:", err);
      if (statusEl) {
        statusEl.innerHTML = `<span>!</span><span>Error al guardar medios</span>`;
        statusEl.style.color = "#f87171";
      }
      if (silent) throw err;
      alert("No se pudieron guardar las imágenes o archivos en Firebase Storage. La entrada no se ha publicado.");
      return;
    }
    
    // Filtrar bloques vacíos.
    // Un párrafo vacío INTERIOR es una línea en blanco intencional y se conserva
    // (antes se borraban y el texto se juntaba). Solo se recortan los del final,
    // que es el hueco que el editor deja siempre tras el último bloque.
    const isEmptyParagraph = (t) => !t || !String(t).replace(/<br\s*\/?>|&nbsp;|\s/gi, "").length;
    let cleanBlocks = this.blocks.filter((b, idx) => {
      if (b.type === "code") return Boolean(b.code && b.code.trim());
      if (b.type === "image") return Boolean(b.url);
      if (b.type === "video") return Boolean(b.url);
      if (b.type === "attachment") return Boolean(b.url);
      if (b.type === "divider") return true;
      if (b.type === "interactive-lab") return true;
      if (b.type === "troubleshooting") return Boolean((b.error && b.error.trim()) || (b.solution && b.solution.trim()));
      if (b.type === "toggle") return Boolean((b.title && b.title.trim()) || (b.body && b.body.trim()));
      if (b.type === "columns") {
        const has1 = b.col1 && (b.col1.text || b.col1.url || b.col1.code || b.col1.title);
        const has2 = b.col2 && (b.col2.text || b.col2.url || b.col2.code || b.col2.title);
        return Boolean(has1 || has2 || b.col1Text || b.col2Image);
      }
      if (b.type === "table") return Boolean(b.rows && b.rows.length > 0);
      if (b.type === "p") {
        if (!isEmptyParagraph(b.text)) return true;
        // Párrafo vacío: se conserva como salto de línea salvo si es el último.
        return idx !== this.blocks.length - 1;
      }
      return Boolean(b.text && b.text.trim());
    });
    // Recorte de colas: sin párrafos vacíos al final del artículo.
    while (cleanBlocks.length > 0) {
      const last = cleanBlocks[cleanBlocks.length - 1];
      if (last.type === "p" && isEmptyParagraph(last.text)) cleanBlocks.pop();
      else break;
    }

    const postPayload = {
      id: this.currentPostId || ("post_" + Date.now()),
      title: title,
      icon: this.selectedIcon || "🐧",
      coverImage: this.coverImage || "",
      description: description,
      isPrivate: Boolean(this.isPrivate),
      layoutWidth: this.layoutWidth || "centered",
      toc: this.toc || null,
      tag: this.selectedTag,
      readTime: `${Math.max(1, Math.ceil(cleanBlocks.length * 0.5))} min`,
      blocks: cleanBlocks.length > 0 ? cleanBlocks : [{ type: "p", text: "Entrada vacía..." }],
      content: cleanBlocks.length > 0 ? cleanBlocks : [{ type: "p", text: "Entrada vacía..." }]
    };

    const saveService = window.blogDataService || window.adminBlogService;

    if (silent) {
      try {
        await saveService.savePost(postPayload);
        this._publishedDirty = false;
        if (statusEl) {
          statusEl.innerHTML = `<span>V</span><span>Cambios guardados</span>`;
          statusEl.style.color = "#34d399";
        }
      } catch (err) {
        this._publishedDirty = true;
        if (statusEl) {
          statusEl.innerHTML = `<span>!</span><span>Error al guardar</span>`;
          statusEl.style.color = "#f87171";
        }
        throw err;
      }
      return;
    }

    const publishBtn = document.getElementById("btn-publish-post");
    const originalText = publishBtn.innerText;
    publishBtn.innerText = "Guardando...";
    publishBtn.disabled = true;

    try {
      await saveService.savePost(postPayload);
      this._publishedDirty = false;
      
      // Si ven�a de un borrador, retirarlo de la lista activa
      if (this.currentDraftId && !this.currentPostId) {
        let drafts = this.getDrafts();
        drafts = drafts.filter(d => d.id !== this.currentDraftId);
        this.saveDraftsList(drafts);
      }
      localStorage.removeItem("asir_editor_draft"); // Limpiar borrador temporal

      publishBtn.innerText = "✓ Publicado";
      publishBtn.style.background = "#fafafa";
      publishBtn.style.color = "#09090b";
      setTimeout(() => {
        window.location.href = "articulo.html?id=" + encodeURIComponent(postPayload.id) + "&preview=1";
      }, 700);
    } catch (err) {
      console.error(err);
      alert("Error al guardar la entrada.");
      publishBtn.innerText = originalText;
      publishBtn.disabled = false;
    }
  }

  initMobileEditorUI() {
    const menuBtn = document.getElementById("btn-editor-menu");
    const sheet = document.getElementById("editor-mobile-sheet");
    const bar = document.getElementById("editor-mobile-bar");
    if (!menuBtn || !sheet) return;

    const syncPrivacyLabel = () => {
      const source = document.getElementById("header-privacy-text");
      const target = document.getElementById("editor-mobile-privacy-label");
      if (source && target) target.textContent = source.textContent.trim();
    };

    const openSheet = () => {
      syncPrivacyLabel();
      sheet.classList.add("open");
      sheet.setAttribute("aria-hidden", "false");
      document.body.classList.add("editor-sheet-open");
      menuBtn.setAttribute("aria-expanded", "true");
    };

    const closeSheet = () => {
      sheet.classList.remove("open");
      sheet.setAttribute("aria-hidden", "true");
      document.body.classList.remove("editor-sheet-open");
      menuBtn.setAttribute("aria-expanded", "false");
    };

    const runTarget = (targetId) => {
      const target = document.getElementById(targetId);
      if (target && !target.disabled) target.click();
    };

    menuBtn.addEventListener("click", () => {
      if (sheet.classList.contains("open")) closeSheet();
      else openSheet();
    });

    if (bar) {
      bar.addEventListener("click", (event) => {
        const button = event.target.closest("button");
        if (!button) return;
        if (button.dataset.editorMobileAction === "menu") {
          openSheet();
          return;
        }
        const targetId = button.dataset.editorTarget;
        if (targetId) runTarget(targetId);
      });
    }

    sheet.addEventListener("click", (event) => {
      if (event.target.closest("[data-editor-sheet-close]")) {
        closeSheet();
        return;
      }
      const button = event.target.closest("[data-editor-target]");
      if (!button) return;
      runTarget(button.dataset.editorTarget);
      closeSheet();
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && sheet.classList.contains("open")) closeSheet();
    });

    const desktopStatus = document.getElementById("autosave-status");
    const mobileStatus = document.getElementById("editor-mobile-autosave");
    if (desktopStatus && mobileStatus) {
      const syncStatus = () => {
        mobileStatus.textContent = desktopStatus.textContent.trim() || "Borrador listo";
      };
      syncStatus();
      new MutationObserver(syncStatus).observe(desktopStatus, {
        childList: true,
        subtree: true,
        characterData: true
      });
    }

    const desktopPrivacy = document.getElementById("header-privacy-text");
    if (desktopPrivacy) {
      new MutationObserver(syncPrivacyLabel).observe(desktopPrivacy, {
        childList: true,
        subtree: true,
        characterData: true
      });
    }
  }

  applySavedLabResult() {
    const savedResultRaw = localStorage.getItem("asir_lab_saved_result");
    if (!savedResultRaw) return false;
    try {
      const res = JSON.parse(savedResultRaw);
      if (!res || !res.labData) return false;
      let blockIdx = typeof res.blockIndex === "number" ? res.blockIndex : -1;
      if (!this.blocks[blockIdx] || this.blocks[blockIdx].type !== "interactive-lab") {
        blockIdx = this.blocks.findIndex(b => b.type === "interactive-lab");
      }
      if (blockIdx < 0 || !this.blocks[blockIdx]) return false;
      this.blocks[blockIdx].labData = res.labData;
      if (res.labData.title && (!this.blocks[blockIdx].title || this.blocks[blockIdx].title === "Simulación interactiva")) {
        this.blocks[blockIdx].title = res.labData.title;
      }
      this.pushHistory();
      this.renderBlocks();
      this.autosaveDraft();
      localStorage.removeItem("asir_lab_saved_result");
      localStorage.removeItem("asir_active_lab_editing");
      return true;
    } catch (e) {
      return false;
    }
  }

  async checkAuth() {
    const pinGate = document.getElementById("pin-gate");
    const editorHeader = document.getElementById("editor-header");
    const editorWorkspace = document.getElementById("editor-workspace");
    const btnLock = document.getElementById("btn-lock-editor");
    const authForm = document.getElementById("auth-form");
    const emailInput = document.getElementById("auth-email");
    const passwordInput = document.getElementById("auth-password");
    const authError = document.getElementById("pin-error");
    const resetBtn = document.getElementById("auth-reset");
    const dataService = window.blogDataService || window.adminBlogService;

    const showGate = () => {
      if (pinGate) pinGate.style.display = "flex";
      if (editorHeader) editorHeader.style.display = "none";
      if (editorWorkspace) editorWorkspace.style.display = "none";
    };

    const unlock = () => {
      if (pinGate) pinGate.style.display = "none";
      if (editorHeader) editorHeader.style.display = "block";
      if (editorWorkspace) editorWorkspace.style.display = "block";
      document.body.classList.add("editor-authenticated");
      this.updatePostsBadges();
    };

    if (btnLock) {
      btnLock.onclick = async () => {
        if (dataService && dataService.signOut) await dataService.signOut();
        localStorage.removeItem("asir_admin_authenticated");
        window.location.reload();
      };
    }

    if (!dataService || !dataService.auth) {
      showGate();
      if (authError) {
        authError.style.display = "block";
        authError.style.color = "#f87171";
        authError.innerText = "Firebase Auth no está disponible. Revisa la conexión.";
      }
      return false;
    }

    if (await dataService.isAdmin()) {
      unlock();
      const next = new URLSearchParams(window.location.search).get("next");
      if (next && /^[a-z0-9_-]+\.html$/i.test(next) && next !== "editor.html") {
        window.location.href = next;
        return false;
      }
      return true;
    }

    showGate();
    if (emailInput && !emailInput.value && window.PORTFOLIO_CONFIG && window.PORTFOLIO_CONFIG.adminEmail) {
      emailInput.value = window.PORTFOLIO_CONFIG.adminEmail;
    }
    if (emailInput) emailInput.focus();

    return new Promise((resolve) => {
      if (!authForm || !emailInput || !passwordInput) return resolve(false);

      authForm.onsubmit = async (e) => {
        e.preventDefault();
        if (authError) authError.style.display = "none";
        const submitBtn = authForm.querySelector("button[type=submit]");
        if (submitBtn) { submitBtn.disabled = true; submitBtn.innerText = "Entrando..."; }
        try {
          await dataService.signIn(emailInput.value, passwordInput.value);
          unlock();
          const next = new URLSearchParams(window.location.search).get("next");
          if (next && /^[a-z0-9_-]+\.html$/i.test(next) && next !== "editor.html") {
            window.location.href = next;
            resolve(false);
            return;
          }
          resolve(true);
        } catch (err) {
          if (authError) {
            authError.style.display = "block";
            authError.style.color = "#f87171";
            authError.innerText = err && err.code === "auth/wrong-password"
              ? "Contraseña incorrecta."
              : "No se pudo iniciar sesión. Comprueba el correo y la contraseña.";
          }
          passwordInput.value = "";
          passwordInput.focus();
        } finally {
          if (submitBtn) { submitBtn.disabled = false; submitBtn.innerText = "Entrar al Editor"; }
        }
      };

      if (resetBtn) {
        resetBtn.onclick = async () => {
          const email = (emailInput.value || "").trim();
          if (!email) { emailInput.focus(); return; }
          try {
            await dataService.auth.sendPasswordResetEmail(email);
            if (authError) {
              authError.style.display = "block";
              authError.style.color = "#34d399";
              authError.innerText = "Te he enviado un correo para restablecer la contraseña.";
            }
          } catch (err) {
            if (authError) {
              authError.style.display = "block";
              authError.style.color = "#f87171";
              authError.innerText = "No se pudo enviar el correo de recuperación.";
            }
          }
        };
      }
    });
  }
}

document.addEventListener("DOMContentLoaded", () => {
  window.blockEditor = new BlockEditor();
});

window.insertBlockAtEnd = (type) => {
  const ed = window.blockEditor || window.editorInstance;
  if (ed) {
    ed.insertBlock(ed.blocks.length, type);
  }
};

window.getEditorData = () => {
  const ed = window.blockEditor || window.editorInstance;
  if (ed) {
    const titleEl = document.getElementById("editor-title");
    const blocksCopy = JSON.parse(JSON.stringify(ed.blocks));
    const hasAutoLab = blocksCopy.some(b => b && b.type === 'interactive-lab' && b.autoLaunch);
    return {
      title: titleEl ? titleEl.value : "",
      autoLaunchLab: hasAutoLab,
      blocks: blocksCopy,
      content: blocksCopy
    };
  }
  return null;
};

