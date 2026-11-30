import { DOMSerializer, Fragment } from '@tiptap/pm/model';
import { createRichTextEditor } from './rich-text.js';
import { importWriterOdt } from './odt.js';
import { createPreviewDataService, preparePreviewMedia } from './preview-storage.js';
import { createControls } from './controls.js';
import { legacyTextHtml, renderBetaRichText, richMarkup } from './document.js';
import { convertWriterDraftBlocks, convertWriterPaperBlocks, writerHtmlToBlocks } from './writer-blocks.js';
import { createColumnBlock } from './columns.js';
import { createWriterMedia } from './writer-media.js';
import { postVersion, publishPost } from './publish.js';
import { createOrganizationStore } from './organization-store.js';
import { createOrganizationPanel } from './organization-panel.js';
import { createPostProperties } from './post-properties-panel.js';

const live = document.body.classList.contains('editor-live');
const liveEditor = 'https://alejandro-portafolio.web.app/editor.html';
const previousEditor = live ? 'editor-anterior.html' : liveEditor;
const richTypes = new Set(['p', 'h1', 'h2', 'h3', 'table', 'list', 'image-row', 'rich-text']);
const simpleCommands = {
  p: (editor) => editor.chain().focus().setParagraph().run(),
  h1: (editor) => editor.chain().focus().setHeading({ level: 1 }).run(),
  h2: (editor) => editor.chain().focus().setHeading({ level: 2 }).run(),
  h3: (editor) => editor.chain().focus().setHeading({ level: 3 }).run(),
  bulletList: (editor) => editor.chain().focus().toggleBulletList().run(),
  orderedList: (editor) => editor.chain().focus().toggleOrderedList().run(),
  table: (editor) => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
  spoiler: (editor) => editor.chain().focus().toggleSpoiler().run(),
};

function serializeFragment(editor, nodes) {
  const wrapper = document.createElement('div');
  wrapper.append(DOMSerializer.fromSchema(editor.schema).serializeFragment(Fragment.fromArray(nodes)));
  return { type: 'rich-text', html: wrapper.innerHTML, text: wrapper.textContent || '' };
}

function createTableHtml(block) {
  const table = document.createElement('table');
  const head = table.createTHead().insertRow();
  for (const value of block.headers || ['Equipo / Parámetro', 'IP / Valor', 'Función / Notas']) {
    const cell = document.createElement('th');
    cell.append(richMarkup(value).content);
    head.append(cell);
  }
  const body = table.createTBody();
  for (const row of block.rows || []) {
    const tr = body.insertRow();
    for (const value of row) tr.insertCell().append(richMarkup(value).content);
  }
  return table.outerHTML;
}

function activeMediaUrls(value, urls) {
  if (Array.isArray(value)) return value.forEach((entry) => activeMediaUrls(entry, urls));
  if (value && typeof value === 'object') return Object.values(value).forEach((entry) => activeMediaUrls(entry, urls));
  if (typeof value !== 'string') return;
  for (const match of value.matchAll(/(?:https?:\/\/[^/"'\s<]+)?\/_editor-beta-media\/[a-z0-9_-]+/gi)) urls.add(match[0]);
}

function chooseImportStart() {
  const dialog = document.createElement('dialog');
  dialog.className = 'writer-import-dialog';
  dialog.setAttribute('aria-labelledby', 'writer-import-title');
  dialog.innerHTML = `<form method="dialog">
    <h2 id="writer-import-title">¿Desde dónde quieres importar?</h2>
    <div class="writer-import-choices">
      <button class="btn-publish" value="start">Desde el inicio</button>
      <button class="btn-secondary" value="after-toc">Después del índice</button>
      <button class="btn-secondary" value="cancel">Cancelar</button>
    </div>
  </form>`;
  document.body.append(dialog);
  dialog.showModal();
  return new Promise((resolve) => dialog.addEventListener('close', () => {
    resolve(dialog.returnValue);
    dialog.remove();
  }, { once: true }));
}

function configureArticleCanvas(editor) {
  const workspace = document.getElementById('editor-workspace');
  const metadata = workspace.querySelector('.editor-meta-bar');
  workspace.classList.add('container');
  metadata.classList.add('article-header');
  editor.container.classList.add('article-content', 'layout-centered');

  const cover = document.getElementById('editor-cover-wrapper');
  cover.classList.add('article-cover-banner');
  metadata.before(cover);
  const tags = metadata.querySelector('.editor-tags-and-visibility');

  const previousTitle = document.getElementById('editor-title');
  const title = document.createElement('textarea');
  title.id = previousTitle.id;
  title.className = previousTitle.className;
  title.rows = 1;
  title.placeholder = previousTitle.placeholder;
  title.setAttribute('aria-label', 'Título de la entrada');
  title.value = previousTitle.value;
  const heading = document.createElement('div');
  heading.className = 'beta-article-title';
  previousTitle.replaceWith(heading);
  heading.append(document.getElementById('editor-icon-row'), title);
  const fiche = document.createElement('section');
  fiche.className = 'article-properties article-properties-editor';
  fiche.setAttribute('aria-label', 'Ficha de la publicación');
  const details = document.createElement('div');
  details.className = 'article-property-details';
  const propertyFields = document.createElement('div');
  propertyFields.className = 'article-property-extras';
  const files = document.createElement('div');
  files.className = 'article-property-materials';
  const privacy = document.getElementById('btn-toggle-privacy');
  const visibilityRow = document.createElement('div');
  visibilityRow.className = 'article-property-row article-visibility-row';
  visibilityRow.dataset.property = 'visibility';
  const visibilityLabel = document.createElement('span');
  visibilityLabel.className = 'article-property-label';
  visibilityLabel.textContent = 'Visibilidad';
  visibilityRow.append(visibilityLabel, privacy);
  tags.append(visibilityRow);
  details.append(tags, propertyFields);
  fiche.append(details, files);
  heading.after(fiche);
  const slugRow = document.createElement('div');
  slugRow.className = 'beta-slug-field';
  slugRow.innerHTML = `<label for="editor-slug">URL de la publicación</label>
    <div class="beta-slug-input"><span aria-hidden="true">/articulos/</span><input id="editor-slug" type="text" maxlength="80" autocapitalize="none" spellcheck="false" aria-describedby="editor-slug-help editor-slug-error"></div>
    <small id="editor-slug-help">Vacío: se genera al guardar. Las URLs anteriores se conservan.</small>
    <small id="editor-slug-error" role="alert"></small><a class="beta-slug-preview" target="_blank" rel="noopener"></a>`;
  fiche.after(slugRow);
  const slugInput = slugRow.querySelector('input');
  const slugError = slugRow.querySelector('[role="alert"]');
  const slugPreview = slugRow.querySelector('a');
  editor.syncSlugPreview = () => {
    const suggestion = window.blogRoutes.slugify(title.value) || 'articulo';
    slugInput.placeholder = suggestion;
    const slug = slugInput.value || editor.previewSource?.slug || suggestion;
    slugPreview.hidden = !window.blogRoutes.validSlug(slug);
    slugPreview.href = window.blogRoutes.articleUrl({ id: editor.currentPostId || '', slug });
    slugPreview.textContent = '/articulos/' + slug;
  };
  editor.loadSlug = source => {
    slugInput.value = source?.slug || '';
    slugError.textContent = '';
    slugInput.setCustomValidity('');
    slugInput.removeAttribute('aria-invalid');
    editor.syncSlugPreview();
  };
  editor.validateSlug = () => {
    const error = slugInput.value && !window.blogRoutes.validSlug(slugInput.value)
      ? 'Usa letras minúsculas, números y guiones, hasta 80 caracteres.' : '';
    slugInput.setCustomValidity(error);
    slugInput.setAttribute('aria-invalid', String(Boolean(error)));
    slugError.textContent = error;
    return error;
  };
  slugInput.addEventListener('input', () => {
    editor.validateSlug();
    editor.syncSlugPreview();
    editor.autosaveDraft();
  });
  const description = document.getElementById('editor-description');
  description.classList.add('article-lead');

  const status = document.createElement('div');
  status.className = 'article-meta beta-article-meta';
  const label = document.createElement('span');
  status.append(label);
  description.closest('.editor-desc-wrapper').after(status);
  editor.syncArticleCanvas = () => {
    editor.syncSlugPreview();
    title.style.height = 'auto';
    title.style.height = `${title.scrollHeight}px`;
    const date = editor.previewSource?.createdAt;
    label.textContent = date ? `📅 ${window.blogRenderer.dateLabel(date, { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Borrador';
  };
  title.addEventListener('input', editor.syncArticleCanvas);
  title.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    editor.activeRichEditor({ create: true })?.commands.focus('start');
  });
  new ResizeObserver(editor.syncArticleCanvas).observe(heading);
  return { host: propertyFields, filesHost: files };
}

function configureHeader(service, editor) {
  const header = document.getElementById('editor-header');
  const gate = document.getElementById('pin-gate');
  const form = document.getElementById('auth-form');
  const gateError = document.getElementById('pin-error');
  const accountButton = document.getElementById('btn-lock-editor');
  const productionLink = document.createElement('a');
  const notice = document.createElement('span');
  notice.className = 'beta-mode-label';
  notice.textContent = live ? 'Editor' : 'Vista previa';
  productionLink.className = 'beta-legacy-link';
  productionLink.href = previousEditor;
  productionLink.textContent = 'Editor anterior ↗';
  const identity = header.querySelector('.editor-header-inner > div');
  identity.replaceChildren(notice, productionLink);
  new ResizeObserver(() => document.body.style.setProperty('--beta-header-height', `${header.getBoundingClientRect().height}px`)).observe(header);
  if (live) return;
  const mobileAccount = document.querySelector('[data-editor-target="btn-lock-editor"] span');
  const save = document.getElementById('btn-publish-post');
  save.textContent = 'Guardar copia';
  save.title = 'Guardar una copia en esta vista previa';
  document.querySelector('.pin-gate-title').textContent = 'Conectar tu cuenta';
  document.querySelector('.pin-gate-sub').textContent = 'Inicia sesión para abrir tus entradas privadas en la vista previa.';
  document.querySelector('.pin-btn-submit').textContent = 'Conectar';

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'pin-help-link';
  close.textContent = 'Volver al borrador';
  gate.querySelector('.pin-gate-card').append(close);
  close.addEventListener('click', () => { gate.style.display = 'none'; });

  const syncAccount = async () => {
    const connected = await service.isConnectedAdmin();
    editor.connectedAdmin = connected;
    const label = connected ? 'Cerrar sesión' : 'Conectar cuenta';
    accountButton.textContent = label;
    accountButton.title = label;
    if (mobileAccount) mobileAccount.textContent = label;
    return connected;
  };
  accountButton.textContent = 'Conectar cuenta';
  syncAccount().catch(() => {});
  accountButton.addEventListener('click', async () => {
    try {
      if (editor.attachmentsBusy()) return;
      if (await service.isConnectedAdmin()) {
        if (editor.attachmentsBusy()) return;
        if (editor.currentPostId && editor._publishedDirty) await editor.savePost(true);
        await service.signOut();
        let handoff = null;
        try { handoff = JSON.parse(localStorage.getItem('asir_active_lab_editing') || 'null'); } catch { /* ignore invalid state */ }
        if (handoff?.privateSource) {
          localStorage.removeItem('asir_active_lab_editing');
          localStorage.removeItem('asir_lab_saved_result');
        }
        editor.connectedAdmin = false;
        editor.createNewPost({ resetAccount: true });
        editor.publishedPostsLoaded = false;
        await syncAccount();
        editor.updatePostsBadges();
      } else {
        gateError.style.display = 'none';
        gate.style.display = 'flex';
        document.getElementById('auth-email').focus();
      }
    } catch (error) {
      editor.controls?.status(error.message, true);
    }
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    gateError.style.display = 'none';
    try {
      await service.signIn(document.getElementById('auth-email').value, document.getElementById('auth-password').value);
      document.getElementById('auth-password').value = '';
      gate.style.display = 'none';
      editor.publishedPostsLoaded = false;
      await syncAccount();
      await editor.updatePostsBadges();
      if (editor.draftsModal?.style.display !== 'none') await editor.renderPublishedPostsList(true);
    } catch (error) {
      gateError.style.display = 'block';
      gateError.textContent = error.message || 'No se pudo conectar la cuenta.';
    } finally {
      submit.disabled = false;
    }
  });
  document.getElementById('auth-reset').addEventListener('click', () => {
    window.location.href = liveEditor;
  });
  gate.style.display = 'none';
  header.style.display = 'block';
  const workspace = document.getElementById('editor-workspace');
  workspace.style.display = 'block';
  document.body.classList.add('editor-authenticated');
  const instructions = document.createElement('p');
  instructions.className = 'beta-safety-note';
  instructions.textContent = 'Las copias y los documentos importados se guardan en este navegador.';
  workspace.prepend(instructions);
}

function makeEditor(BaseEditor, service, writerMedia) {
  return class PreviewEditor extends BaseEditor {
    async checkAuth() {
      this.richEditors = new Map();
      this.richEditorMounts = new Map();
      if (live && !await super.checkAuth()) return false;
      this.connectedAdmin = live || await service.isConnectedAdmin().catch(() => false);
      const draft = new URLSearchParams(location.search).get('draft');
      if (draft && this.getDrafts().some((item) => item.id === draft)) localStorage.setItem('asir_active_draft_id', draft);
      configureHeader(service, this);
      const propertyHosts = configureArticleCanvas(this);
      this.controls = createControls(this);
      if (window.blogProperties) {
        const properties = window.blogProperties;
        this.postProperties = createPostProperties({
          ...propertyHosts,
          model: properties,
          onChange: () => this.autosaveDraft(),
          readPosts: async () => {
            const posts = await service.getPosts({ requireServer: live });
            return posts.filter(post => post.isPrivate === false && post.id !== this.currentPostId);
          },
          upload: async (file, options, apply) => {
            if (this.importing) throw new Error('Espera a que termine la importación para añadir archivos.');
            const { blob, name } = await properties.prepareFile(file, options);
            if (live) return writerMedia.uploadDocument(blob, name, apply);
            const uploaded = await service.uploadMedia(blob, name, { folder: 'blog-files' });
            if (!uploaded.success || !properties.fileUrl(uploaded.url)) {
              throw new Error('No se pudo guardar el adjunto.');
            }
            const added = apply({ name, url: uploaded.url, size: blob.size });
            if (added && this.currentPostId && !await this.savePost(true)) {
              throw new Error(`Se subió «${name}», pero la copia sigue sin guardar.`);
            }
            return added;
          },
        });
      }
      const model = window.blogOrganization;
      if (model) {
        const store = createOrganizationStore(service, model, live);
        let catalog = model.defaultCatalog();
        try { catalog = await store.readCatalog(); }
        catch (error) { console.warn('No se pudo cargar la organización.', error.code || error.name); }
        this.organization = createOrganizationPanel({
          editor: this, model, catalog,
          onChange: () => this.autosaveDraft(),
          readPosts: () => service.getPosts({ requireServer: live }),
          readCatalog: store.readCatalog,
          saveCatalog: store.saveCatalog,
          saveBatch: async (posts, value, revision, options) => {
            const pending = new Set(this.getDrafts().map(draft => draft.writerSourceId).filter(Boolean));
            if (posts.some(post => pending.has(post.id))) throw new Error('Guarda los cambios pendientes de las entradas seleccionadas antes de clasificarlas en lote.');
            const saved = await store.saveBatch(posts, value, revision, options);
            const updates = new Map(saved.map(post => [post.id, post]));
            this.publishedPostsCache = this.publishedPostsCache.map(post => ({ ...post, ...updates.get(post.id) }));
            const active = updates.get(this.currentPostId);
            if (active && postVersion(posts.find(post => post.id === active.id)) === this.publishVersion) {
              this.previewSource = { ...this.previewSource, ...active };
              this.publishVersion = postVersion(active);
              this.organization.load(this.previewSource);
            }
            this.renderManagerStats();
            this.renderPublishedFromCache();
            return saved;
          },
        });
      }
      return true;
    }

    renderTagsSelector() {
      if (!this.organization) super.renderTagsSelector();
    }

    buildManagerCard(item, kind = 'published') {
      const template = document.createElement('template');
      template.innerHTML = super.buildManagerCard(item, kind);
      const link = template.content.querySelector('.btn-view-post');
      if (link && !item.isPrivate) link.setAttribute('href', window.blogRoutes.articleUrl(item));
      return template.innerHTML;
    }

    async changeManagerPrivacy(post, service) {
      if (this.postProperties?.uploading) throw new Error('Espera a que termine la subida de los adjuntos.');
      if (live && this.getDrafts().some(draft => draft.writerSourceId === post.id)) {
        throw new Error('Guarda o descarta los cambios pendientes de esta entrada antes de cambiar su visibilidad.');
      }
      return super.changeManagerPrivacy(post, service);
    }

    getDrafts() {
      return super.getDrafts().filter((draft) => !draft.betaPrivateSource || this.connectedAdmin);
    }

    isPrivateLabSource() {
      return Boolean(this.previewSource?.isPrivate || this.previewSource?.betaPrivateSource || this.getDrafts().find((draft) => draft.id === this.currentDraftId)?.betaPrivateSource);
    }

    saveDraftsList(drafts) {
      const existing = super.getDrafts();
      const privateIds = new Set(existing.filter((draft) => draft.betaPrivateSource).map((draft) => draft.id));
      const next = drafts.map((draft) => privateIds.has(draft.id) ? { ...draft, betaPrivateSource: true } : draft);
      if (!this.connectedAdmin) next.push(...existing.filter((draft) => privateIds.has(draft.id)));
      return super.saveDraftsList(next);
    }

    duplicateItem(id, kind = 'published') {
      const source = kind === 'published' ? this.publishedPostsCache.find((post) => post.id === id) : this.getDrafts().find((draft) => draft.id === id);
      if (!source) return;
      const privateCopy = Boolean(source.betaPrivateSource || source.isPrivate && this.connectedAdmin && kind === 'published');
      if (!this.organization && !privateCopy && !(live && (source.writerSourceId || source.writerPublishId))) return super.duplicateItem(id, kind);
      const copy = { ...structuredClone(source), id: `draft_${crypto.randomUUID()}`, title: `${source.title || 'Sin título'} (copia)`,
        updatedAt: Date.now(), createdAt: Date.now(), betaPrivateSource: privateCopy };
      delete copy.writerPublishId;
      delete copy.writerSourceId;
      delete copy.writerVersion;
      if (!this.saveDraftsList([copy, ...this.getDrafts()])) return;
      this.switchPostsModalTab('drafts');
    }

    async prepareSource(source) {
      if (!live) return { source };
      try { return { source: await service.preparePrivateMedia(source) }; }
      catch (error) { return { source, error }; }
    }

    attachmentsBusy() {
      if (!this.postProperties?.uploading) return false;
      this.controls.status('Espera a que termine la subida de los adjuntos.', true);
      return true;
    }

    openDraftsModal(...args) {
      if (!this.attachmentsBusy()) return super.openDraftsModal(...args);
    }

    async loadPostData(post) {
      if (this.attachmentsBusy()) return false;
      this.flushCopy();
      const pending = live && this.getDrafts().find((draft) => draft.writerSourceId === post.id);
      const load = this.sourceLoad = Symbol();
      const { source, error } = await this.prepareSource(pending || post);
      if (load !== this.sourceLoad || this.attachmentsBusy()) return false;
      this.previewSource = structuredClone(post);
      this.publishVersion = pending ? pending.writerVersion : postVersion(post);
      this.organization?.load(source);
      this.postProperties?.load(source.properties);
      this.loadSlug?.(source);
      const convertBlocks = pending ? convertWriterDraftBlocks : convertWriterPaperBlocks;
      super.loadPostData({ ...source, id: post.id, blocks: convertBlocks(structuredClone(source.blocks || source.content || [])) });
      this.setAddress('id', post.id);
      this.controls?.status(error?.message || (live ? (pending ? 'Borrador de cambios recuperado.' : '') : 'Estás editando una copia de esta entrada.'), Boolean(error));
    }

    async loadDraftData(draft) {
      if (this.attachmentsBusy()) return false;
      this.flushCopy();
      const load = this.sourceLoad = Symbol();
      const { source, error } = await this.prepareSource(draft);
      if (load !== this.sourceLoad || this.attachmentsBusy()) return false;
      this.previewSource = null;
      this.writerPublishId = draft.writerPublishId;
      const copy = structuredClone(source);
      this.organization?.load(copy);
      this.postProperties?.load(copy.properties);
      this.loadSlug?.(copy);
      copy.blocks = convertWriterDraftBlocks(copy.blocks || copy.content || []);
      super.loadDraftData(copy);
      if (live && draft.writerSourceId) {
        this.currentPostId = draft.writerSourceId;
        this.currentDraftId = null;
        this.previewSource = draft;
        this.publishVersion = draft.writerVersion;
        this.setAddress('id', draft.writerSourceId);
      } else {
        this.setAddress('draft', draft.id);
      }
      this.controls?.status(error?.message || '', Boolean(error));
    }

    createNewPost({ resetAccount = false } = {}) {
      if (!resetAccount && this.attachmentsBusy()) return false;
      this.flushCopy();
      this.sourceLoad = null;
      this.previewSource = null;
      this.writerPublishId = null;
      this.organization?.load(null);
      this.postProperties?.load();
      this.loadSlug?.(null);
      super.createNewPost();
      this.setToc(null);
      this.autosaveDraft();
      if (this.currentDraftId) this.setAddress('draft', this.currentDraftId);
      this.controls?.status('');
    }

    createNewDraft(...arguments_) {
      super.createNewDraft(...arguments_);
      this.syncArticleCanvas?.();
    }

    setLayoutWidth(value) {
      super.setLayoutWidth(value);
      this.container.classList.toggle('layout-full', this.layoutWidth === 'full');
      this.container.classList.toggle('layout-centered', this.layoutWidth !== 'full');
    }

    setAddress(key, value) {
      const current = new URL(location.href);
      current.searchParams.delete('id');
      current.searchParams.delete('draft');
      current.searchParams.delete('next');
      if (value) current.searchParams.set(key, value);
      history.replaceState(null, '', current);
    }

    renderBlocks() {
      this.controls?.closeCommands();
      for (const editor of this.richEditors?.values() || []) editor.destroy();
      this.richEditors?.clear();
      this.richEditorMounts?.clear();
      this.lastRichIndex = null;
      super.renderBlocks();
      this.container.querySelectorAll(':scope > .editor-block > .block-handle').forEach((actions, index) => {
        const toggle = document.createElement('button');
        toggle.className = 'beta-block-menu-toggle';
        toggle.type = 'button';
        toggle.textContent = '•••';
        toggle.setAttribute('aria-label', `Acciones del bloque ${index + 1}`);
        toggle.setAttribute('aria-expanded', 'false');
        toggle.addEventListener('click', () => {
          toggle.focus();
          toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'));
        });
        const block = actions.parentElement;
        block.addEventListener('focusout', event => {
          if (event.relatedTarget !== toggle && !actions.contains(event.relatedTarget)) {
            toggle.setAttribute('aria-expanded', 'false');
          }
        });
        block.addEventListener('keydown', event => {
          if (event.key !== 'Escape' || toggle.getAttribute('aria-expanded') !== 'true') return;
          toggle.setAttribute('aria-expanded', 'false');
          toggle.focus();
        });
        block.insertBefore(toggle, actions);
      });
      this.syncArticleCanvas?.();
    }

    createDefaultBlock(type) {
      const block = super.createDefaultBlock(type);
      if (type === 'columns') block.columnCount = 2;
      return block;
    }

    createBlockElement(block, index, colContext = null) {
      if (block.type === 'columns' && !colContext) return createColumnBlock(this, block, index);
      if (!richTypes.has(block.type)) {
        const element = super.createBlockElement(block, index, colContext);
        if (block.type === 'image' && block.odtAsset) {
          const image = element.querySelector('img');
          if (image) {
            image.dataset.odtAsset = block.odtAsset;
            image.alt = block.alt || '';
          }
        }
        return element;
      }

      const shell = document.createElement('div');
      shell.className = 'beta-rich-surface';
      const editorKey = colContext ? `${index}-${colContext.colKey}` : index;
      const content = block.type === 'table' && !block.html ? createTableHtml(block) : legacyTextHtml(block);
      const target = document.createElement('div');
      shell.append(target);
      const mount = () => {
        if (this.richEditors.has(editorKey)) return this.richEditors.get(editorKey);
        target.replaceChildren();
        const editor = createRichTextEditor({
          element: target,
          content,
          onUpdate: (editor) => {
            if (!colContext && !block.html && block.type !== 'table') block.type = 'rich-text';
            block.html = editor.getHTML();
            block.text = editor.getText();
            shell.dataset.empty = String(editor.isEmpty);
            if (!colContext) shell.closest('.editor-block')?.setAttribute('data-type', block.type);
            this.lastRichIndex = editorKey;
            if (!colContext) this.controls.updateSlash(editor, index);
            this.debounceHistory();
            this.autosaveDraft();
          },
          onSelectionUpdate: (editor) => {
            if (!editor.isFocused) return;
            this.lastRichIndex = editorKey;
            if (!colContext) this.controls.updateSlash(editor, index);
            this.controls.refreshSelection();
          },
          onFocus: () => {
            this.lastRichIndex = editorKey;
            this.activeBlockIndex = index;
            this.activeInputEl = null;
            this.controls.refreshSelection();
          },
          onBlur: () => this.controls.refreshSelection(),
          onKeyDown: (event) => this.controls.keydown(event),
        });
        editor.view.dom.classList.add('beta-rich-document');
        shell.dataset.empty = String(editor.isEmpty);
        this.richEditors.set(editorKey, editor);
        return editor;
      };

      this.richEditorMounts.set(editorKey, mount);
      if (this.blocks.length <= 30) {
        mount();
      } else {
        target.innerHTML = renderBetaRichText({ ...block, html: content }, editorKey);
        const display = target.firstElementChild;
        display.classList.add('beta-unmounted-text');
        display.tabIndex = 0;
        const startEditing = (event) => {
          const pointer = event.type === 'pointerdown' || event.type === 'click';
          const editor = mount();
          const coordinates = pointer ? editor.view.posAtCoords({ left: event.clientX, top: event.clientY }) : null;
          editor.commands.focus(coordinates?.pos ?? 'start', { scrollIntoView: false });
        };
        display.addEventListener('pointerdown', (event) => {
          if (event.pointerType !== 'mouse' || event.button !== 0) return;
          event.preventDefault();
          startEditing(event);
        });
        display.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') mount(); });
        display.addEventListener('click', startEditing);
        display.addEventListener('focus', startEditing);
      }
      shell.addEventListener('keydown', (event) => {
        if ((event.ctrlKey || event.metaKey) && /^(z|y)$/i.test(event.key)) event.stopPropagation();
      });
      return shell;
    }

    activeRichEditor({ create = false } = {}) {
      const last = this.richEditors?.get(this.lastRichIndex);
      if (last && !last.isDestroyed) return last;
      const first = this.richEditors?.values().next().value;
      if (first && !first.isDestroyed) return first;
      if (create) {
        const lazy = this.richEditorMounts?.values().next().value;
        if (lazy) return lazy();
        this.insertBlock(this.blocks.length, 'p');
        return this.richEditors.get(this.blocks.length - 1);
      }
      return null;
    }

    runWritingCommand(editor, command, index) {
      if (simpleCommands[command]) {
        const active = editor || this.activeRichEditor({ create: true });
        if (active) simpleCommands[command](active);
        return;
      }
      const activeIndex = index ?? [...this.richEditors].find(([, candidate]) => candidate === editor)?.[0];
      const widget = this.createDefaultBlock(command);
      if (editor && Number.isInteger(activeIndex)) {
        const doc = editor.state.doc;
        const caret = editor.state.selection.$from;
        const sectionIndex = caret.index(0);
        const emptyParagraph = caret.depth === 1 && caret.parent.type.name === 'paragraph' && caret.parent.content.size === 0;
        const nodes = [];
        doc.forEach((child) => nodes.push(child));
        const above = nodes.slice(0, sectionIndex + (emptyParagraph ? 0 : 1));
        const below = nodes.slice(sectionIndex + 1);
        const parts = [];
        if (above.length) parts.push(serializeFragment(editor, above));
        parts.push(widget);
        parts.push(below.length ? serializeFragment(editor, below) : { type: 'p', text: '' });
        this.blocks.splice(activeIndex, 1, ...parts);
      } else {
        this.blocks.push(widget, { type: 'p', text: '' });
      }
      this.pushHistory();
      this.renderBlocks();
      this.autosaveDraft();
      if (['image', 'attachment', 'video'].includes(command)) this.openPickerForBlock(command, widget);
      else this.container.querySelector(`[data-index="${this.blocks.indexOf(widget)}"] input, [data-index="${this.blocks.indexOf(widget)}"] textarea`)?.focus();
    }

    getTocHeadings() {
      return window.blogRenderer.gatherTocHeadings(this.blocks);
    }

    async importOdt(file, showStatus) {
      if (this.importing) return;
      if (this.postProperties?.uploading) {
        showStatus('Espera a que se guarden los adjuntos antes de importar.', true);
        return;
      }
      this.importing = true;
      const trigger = document.querySelector('[data-action="import"]');
      try {
        const start = await chooseImportStart();
        if (!['start', 'after-toc'].includes(start)) return;
        trigger.disabled = true;
        showStatus('Leyendo el documento de Writer…');
        const result = await importWriterOdt(file, { afterToc: start === 'after-toc' });
        const emptyDraft = !this.currentPostId && this.blocks.length === 1 && this.blocks[0].type === 'p'
          && !this.blocks[0].text?.trim() && !this.blocks[0].html?.replace(/<[^>]*>/g, '').trim()
          && !/<img\b/i.test(this.blocks[0].html || '');
        const classification = emptyDraft ? this.organization?.value() : null;
        const properties = emptyDraft ? this.postProperties?.value() : null;
        const slug = emptyDraft ? document.getElementById('editor-slug')?.value : '';
        const privateDraft = emptyDraft && this.isPrivate;
        const importDraft = async (upload) => {
          const documentHtml = richMarkup(result.html);
          const urls = new Map();
          for (let i = 0; i < result.assets.length; i += 4) {
            showStatus(`${live ? 'Optimizando y subiendo a Storage' : 'Preparando las imágenes'} · ${i} de ${result.assets.length}…`);
            const batch = result.assets.slice(i, i + 4);
            await Promise.all(batch.map(async (asset) => urls.set(asset.id, (await upload(asset, file)).url)));
          }
          for (const image of documentHtml.content.querySelectorAll('img[data-odt-asset]')) {
            const url = urls.get(image.dataset.odtAsset);
            if (!url) throw new Error('No se pudo recuperar una de las imágenes del documento.');
            image.setAttribute('src', url);
          }
          const blocks = writerHtmlToBlocks(documentHtml.innerHTML);
          this.createNewDraft(result.title || file.name.replace(/\.odt$/i, ''), false);
          if (classification) this.organization.load({ classification });
          if (properties && Object.keys(properties).length) this.postProperties.load(properties);
          if (slug) this.loadSlug({ slug });
          if (privateDraft) this.setPrivacy(true);
          this.blocks = blocks;
          this.setLayoutWidth('full');
          this.pushHistory(true);
          this.renderBlocks();
          if (this.autosaveDraft() === false) throw new Error('No se pudo guardar el borrador en este navegador.');
          this.setAddress('draft', this.currentDraftId);
        };
        if (live) await writerMedia.withImport(importDraft);
        else await importDraft((asset) => service.uploadMedia(asset.blob, asset.name, { folder: 'blog-images' }));
        const tableCount = result.stats.tables || 0;
        const counts = `${result.stats.images} imágenes${tableCount ? ` · ${tableCount} ${tableCount === 1 ? 'tabla' : 'tablas'}` : ''}`;
        showStatus(`Importado · ${counts}${result.warnings.length ? ` · ${result.warnings.join(' ')}` : ''}`);
      } catch (error) {
        console.error(error);
        showStatus(error.message || 'No se pudo importar el documento.', true);
      } finally {
        this.importing = false;
        trigger.disabled = false;
      }
    }

    snapshot(id) {
      const source = this.previewSource || {};
      const blocks = structuredClone(this.blocks);
      const properties = this.postProperties?.value();
      return {
        ...(!live && {
          ...source,
          betaPrivateSource: Boolean(source.betaPrivateSource || this.getDrafts().find((draft) => draft.id === this.currentDraftId)?.betaPrivateSource),
          content: blocks,
        }),
        id,
        title: document.getElementById('editor-title').value.trim() || 'Sin título',
        ...(document.getElementById('editor-slug')?.value && { slug: document.getElementById('editor-slug').value }),
        description: document.getElementById('editor-description').value.trim(),
        icon: this.selectedIcon || '🐧',
        coverImage: this.coverImage || '',
        isPrivate: Boolean(this.isPrivate),
        layoutWidth: this.layoutWidth || 'centered',
        toc: this.toc || null,
        tag: this.selectedTag,
        ...(this.organization && { classification: this.organization.value() }),
        ...(properties && (Object.keys(properties).length || source.properties) && { properties }),
        readTime: source.readTime || `${Math.max(1, Math.ceil(blocks.length * 0.5))} min`,
        blocks,
      };
    }

    flushCopy() {
      if (!live && this.currentPostId && this._publishedDirty) this.savePost(true).catch((error) => this.controls?.status(error.message, true));
    }

    localDraftId() {
      return this.currentPostId ? `draft_writer_${this.currentPostId}` : this.currentDraftId;
    }

    autosaveDraft() {
      if (!live && this.currentPostId) return super.autosaveDraft();
      const id = this.localDraftId();
      if (!id) return false;
      const draft = { ...this.snapshot(id), updatedAt: Date.now() };
      if (this.currentPostId) {
        draft.writerSourceId = this.currentPostId;
        draft.writerVersion = this.publishVersion;
        if (this.previewSource?.createdAt) draft.createdAt = this.previewSource.createdAt;
      } else if (this.writerPublishId) {
        draft.writerPublishId = this.writerPublishId;
      }
      const drafts = [draft, ...this.getDrafts().filter((entry) => entry.id !== id)];
      if (!this.saveDraftsList(drafts)) return false;
      document.getElementById('autosave-status').textContent = this.currentPostId ? '✓ Cambios en borrador' : '✓ Borrador guardado';
      return true;
    }

    async saveLivePost() {
      if (this.savingLive) return false;
      const classificationError = this.validateSlug?.() || this.postProperties?.validate?.() || this.organization?.validate();
      if (classificationError) {
        this.controls.status(classificationError, true);
        return false;
      }
      const draft = this.localDraftId();
      if (this.currentPostId && !this.getDrafts().some((entry) => entry.id === draft)) {
        this.controls.status('La entrada está al día.');
        return true;
      }
      if (!this.currentPostId && !this.writerPublishId) this.writerPublishId = `post_${crypto.randomUUID()}`;
      if (!this.autosaveDraft()) return false;
      const id = this.currentPostId || this.writerPublishId;
      const post = this.snapshot(id);
      const version = this.currentPostId ? this.publishVersion : null;
      const header = document.getElementById('editor-header');
      const workspace = document.getElementById('editor-workspace');
      const button = document.getElementById('btn-publish-post');
      const status = document.getElementById('autosave-status');
      this.savingLive = true;
      header.inert = workspace.inert = button.disabled = true;
      status.textContent = 'Guardando entrada…';
      try {
        const prepared = post.isPrivate ? await service.preparePrivateMedia(post) : await service.preparePublicMedia(post);
        const saved = await publishPost(service, prepared, version, { serverValidation: true });
        this.currentPostId = id;
        this.currentDraftId = null;
        this.previewSource = saved;
        this.loadSlug?.(saved);
        this.postProperties?.load(saved.properties);
        this.publishVersion = postVersion(saved);
        this.publishedPostsLoaded = false;
        this.saveDraftsList(this.getDrafts().filter((entry) => entry.id !== draft));
        localStorage.removeItem('asir_active_draft_id');
        this.setAddress('id', id);
        if (JSON.stringify([prepared.blocks, prepared.coverImage]) !== JSON.stringify([post.blocks, post.coverImage])) {
          this.blocks = structuredClone(saved.blocks);
          this.setCoverImage(saved.coverImage || '');
          this.renderBlocks();
        }
        this.syncArticleCanvas?.();
        status.textContent = '✓ Entrada guardada';
        this.controls.status(post.isPrivate ? 'Entrada privada guardada.' : 'Entrada publicada.');
        return true;
      } catch (error) {
        status.textContent = '✓ Cambios en borrador';
        this.controls.status(error.message || 'No se pudo guardar la entrada en Firebase.', true);
        return false;
      } finally {
        this.savingLive = false;
        header.inert = workspace.inert = button.disabled = false;
      }
    }

    async savePost(silent = false) {
      if (!silent && this.attachmentsBusy()) return false;
      const propertyError = !silent && this.postProperties?.validate?.();
      if (propertyError) {
        this.controls.status(propertyError, true);
        return false;
      }
      if (live) return silent ? this.autosaveDraft() : this.saveLivePost();
      clearTimeout(this._publishedSaveTimer);
      const draft = this.currentDraftId;
      const id = this.currentPostId || `beta_${draft || Date.now()}`;
      const snapshot = this.snapshot(id);
      this._publishedDirty = false;
      const button = document.getElementById('btn-publish-post');
      if (!silent) button.disabled = true;
      try {
        await service.savePost(snapshot);
        this.publishedPostsLoaded = false;
        if (!silent) {
          this.currentPostId = id;
          this.currentDraftId = null;
          this.previewSource = snapshot;
          if (draft) this.saveDraftsList(this.getDrafts().filter((item) => item.id !== draft));
          this.setAddress('id', id);
          this.controls.status('Copia guardada en la vista previa.');
        }
        const status = document.getElementById('autosave-status');
        status.textContent = '✓ Copia guardada';
        this.updatePostsBadges();
        return true;
      } catch (error) {
        this.controls.status(error.message || 'No se pudo guardar la copia.', true);
        return false;
      } finally {
        if (!silent) button.disabled = false;
      }
    }

    async openCurrentPreview() {
      if (this.attachmentsBusy()) return;
      const propertyError = this.postProperties?.validate?.();
      if (propertyError) { this.controls.status(propertyError, true); return; }
      const popup = window.open('about:blank', '_blank');
      if (!popup) { this.controls.status('Permite abrir ventanas para ver el borrador.', true); return; }
      popup.opener = null;
      const url = new URL(live ? 'borrador.html' : 'articulo.html', location.href);
      if (live) {
        if (!this.autosaveDraft()) { popup.close(); return; }
        url.searchParams.set('draft', this.localDraftId());
        popup.location.replace(url.href);
        return;
      }
      if (this.currentPostId) {
        const ok = await this.savePost(true);
        if (!ok) { popup.close(); return; }
        url.searchParams.set('id', this.currentPostId);
      } else {
        if (this.autosaveDraft() === false) { popup.close(); return; }
        url.searchParams.set('draft', this.currentDraftId);
      }
      popup.location.replace(url.href);
    }

    async deleteMediaIfUnused(url, options) {
      if (!live) return super.deleteMediaIfUnused(url, options);
    }

    async deleteStorageItem(item) {
      if (!live) return super.deleteStorageItem(item);
    }

    async cleanWriterStorage(button) {
      if (!confirm('¿Eliminar las imágenes y los adjuntos del editor que no usen tus artículos ni borradores de este navegador?')) return;
      button.disabled = true;
      const label = button.textContent;
      button.textContent = 'Limpiando Storage…';
      try {
        const result = await writerMedia.cleanOrphanMedia();
        const failure = result.errors.length ? ` No se pudieron borrar ${result.errors.length}.` : '';
        alert(`Archivos sin uso eliminados: ${result.deletedCount}.${failure}`);
      } catch (error) {
        alert(error.message || 'No se pudo comprobar qué imágenes están en uso.');
      } finally {
        button.textContent = label;
        button.disabled = false;
      }
    }
  };
}

window.startEditorBeta = async (BaseEditor) => {
  try {
    const service = live ? window.blogDataService : await createPreviewDataService(window.blogDataService);
    const writerMedia = live ? createWriterMedia(service, {
      getDrafts: () => window.blockEditor ? BaseEditor.prototype.getDrafts.call(window.blockEditor) : [],
      getCurrentBlocks: () => [window.blockEditor?.blocks, window.blockEditor?.history, window.blockEditor?.postProperties?.value()],
      getCurrentCover: () => window.blockEditor?.coverImage,
    }) : null;
    if (!live) {
      const originalClean = service.cleanOrphanMedia.bind(service);
      service.cleanOrphanMedia = (active) => {
        const editor = window.blockEditor;
        if (editor) activeMediaUrls(BaseEditor.prototype.getDrafts.call(editor), active);
        activeMediaUrls(editor?.blocks, active);
        activeMediaUrls(editor?.coverImage, active);
        activeMediaUrls(editor?.postProperties?.value(), active);
        return originalClean(active);
      };
    }
    window.blogDataService = window.adminBlogService = service;
    const PreviewEditor = makeEditor(BaseEditor, service, writerMedia);
    window.blockEditor = new PreviewEditor();
    if (!live) preparePreviewMedia().catch(() => {});
  } catch (error) {
    console.error(error);
    const message = document.getElementById('pin-error');
    message.style.display = 'block';
    message.textContent = 'El editor no pudo iniciarse. Recarga o abre el editor anterior.';
    const link = document.querySelector('.pin-back-link');
    link.href = previousEditor;
    link.textContent = 'Abrir el editor anterior';
  }
};
