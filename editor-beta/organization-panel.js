const groups = {
  courses: { label: 'Cursos', item: 'curso' },
  subjects: { label: 'Asignaturas', item: 'asignatura', parent: 'courseId' },
  topics: { label: 'Temas', item: 'tema', parent: 'subjectId' },
  tags: { label: 'Etiquetas', item: 'etiqueta' },
};
const maxBatch = 50;
const colorPattern = /^#[0-9a-f]{6}$/i;
const itemLabel = item => item.number ? `Tema ${item.number} · ${item.name}` : item.name;
const postTitle = ({ title }) => (typeof title === 'string' ? title.trim() : '') || 'Sin título';

function button(text, action, label = '') {
  const node = document.createElement('button');
  node.type = 'button';
  node.textContent = text;
  if (label) node.setAttribute('aria-label', label);
  node.addEventListener('click', action);
  return node;
}

function swatch(color) {
  const node = document.createElement('span');
  node.className = 'organization-swatch';
  node.setAttribute('aria-hidden', 'true');
  if (colorPattern.test(color)) node.style.backgroundColor = color;
  return node;
}

function setOptions(select, items, selected, placeholder) {
  select.replaceChildren(new Option(placeholder, ''), ...items.map(item =>
    new Option(itemLabel(item) + (item.archived ? ' (archivado)' : ''), item.id)));
  if (selected && !items.some(item => item.id === selected)) {
    select.add(new Option('Selección no disponible', selected));
  }
  select.value = selected;
}

function createDialog(id, title, markup) {
  const dialog = document.createElement('dialog');
  dialog.className = 'organization organization-dialog';
  dialog.setAttribute('aria-labelledby', `${id}-title`);
  dialog.innerHTML = `
    <header class="organization-heading">
      <h2 id="${id}-title">${title}</h2>
      <button type="button" data-close>Cerrar</button>
    </header>
    ${markup}`;
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  document.body.append(dialog);
  return dialog;
}

function classificationFields(container, model, onChange, tagsLabel = 'Etiquetas', propertyRows = false) {
  const practiceFields = `
      <label data-practice data-property="course"><span class="article-property-label">Curso</span><select data-course></select></label>
      <label data-practice data-property="subject"><span class="article-property-label">Asignatura</span><select data-subject></select></label>
      <label data-practice data-property="topic"><span class="article-property-label">Tema</span><select data-topic></select></label>`;
  container.innerHTML = `
    <div class="organization-selects">
      <label data-property="kind"><span class="article-property-label">Tipo</span>
        <select data-kind>
          <option value="entry">Entrada de blog</option>
          <option value="practice">Práctica</option>
        </select>
      </label>
      ${propertyRows ? `<div class="article-property-context">${practiceFields}</div>` : practiceFields}
    </div>
    <div class="organization-tags-row" data-property="tags">
      ${propertyRows ? '<span class="article-property-label">Etiquetas</span>' : ''}
      <details class="organization-tags">
        <summary aria-label="${tagsLabel}"><span data-tags-caption></span></summary>
        <div class="organization-tags-list" data-tags-list></div>
      </details>
    </div>`;
  const query = selector => container.querySelector(selector);
  const kind = query('[data-kind]');
  const course = query('[data-course]');
  const subject = query('[data-subject]');
  const topic = query('[data-topic]');
  const tags = query('[data-tags-list]');
  let current = model.classificationOf(null);
  let catalog;

  function renderTags(focusedId) {
    const caption = query('[data-tags-caption]');
    caption.className = 'organization-tags-caption';
    caption.replaceChildren(propertyRows ? (current.tagIds.length ? '' : 'Elegir etiquetas') : tagsLabel);
    for (const id of current.tagIds) {
      const tag = catalog.tags.find(item => item.id === id);
      const chip = document.createElement('span');
      chip.className = 'organization-chip';
      chip.append(swatch(tag?.color), tag?.name || 'Etiqueta no disponible');
      caption.append(chip);
    }
    tags.replaceChildren();
    const choices = catalog.tags.filter(tag => !tag.archived || current.tagIds.includes(tag.id));
    for (const id of current.tagIds) {
      if (!choices.some(tag => tag.id === id)) choices.push({ id, name: 'Etiqueta no disponible', archived: true });
    }
    for (const tag of choices) {
      const label = document.createElement('label');
      label.className = 'organization-checkbox';
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.value = tag.id;
      check.checked = current.tagIds.includes(tag.id);
      check.disabled = !check.checked && current.tagIds.length >= model.LIMITS.perPost;
      check.addEventListener('change', () => {
        current.tagIds = check.checked ? [...current.tagIds, tag.id] : current.tagIds.filter(id => id !== tag.id);
        renderTags(tag.id);
        onChange();
      });
      label.append(check, swatch(tag.color), tag.name + (tag.archived ? ' (archivada)' : ''));
      tags.append(label);
    }
    if (!choices.length) tags.textContent = 'Todavía no hay etiquetas disponibles.';
    if (current.tagIds.length >= model.LIMITS.perPost) {
      const limit = document.createElement('p');
      limit.textContent = `Puedes seleccionar hasta ${model.LIMITS.perPost} etiquetas.`;
      tags.append(limit);
    }
    if (focusedId) {
      const next = [...tags.querySelectorAll('input')].find(input => input.value === focusedId);
      (next || query('summary')).focus({ preventScroll: true });
    }
  }

  function render() {
    const practice = current.kind === 'practice';
    kind.value = current.kind;
    container.querySelectorAll('[data-practice]').forEach(label => { label.hidden = !practice; });
    const path = [
      [course, catalog.courses, current.courseId, 'Elige un curso', true],
      [subject, catalog.subjects.filter(item => item.courseId === current.courseId), current.subjectId, 'Elige una asignatura', !catalog.courses.find(item => item.id === current.courseId)?.archived],
      [topic, catalog.topics.filter(item => item.subjectId === current.subjectId), current.topicId, 'Elige un tema', !catalog.subjects.find(item => item.id === current.subjectId)?.archived && !catalog.courses.find(item => item.id === current.courseId)?.archived],
    ];
    const emptyLabels = ['Sin cursos disponibles', 'Sin asignaturas disponibles', 'Sin temas disponibles'];
    for (const [index, [select, items, selected, placeholder, activeParent]] of path.entries()) {
      const choices = items.filter(item => item.id === selected || (activeParent && !item.archived));
      setOptions(select, choices, selected, choices.length ? placeholder : emptyLabels[index]);
      select.disabled = !selected && select.options.length < 2;
    }
    renderTags();
  }

  kind.addEventListener('change', () => {
    const defaultCourse = catalog.courses.find(item => item.id === model.DEFAULT_COURSE && !item.archived);
    current.kind = kind.value;
    current.courseId = current.kind === 'practice' ? defaultCourse?.id || '' : '';
    current.subjectId = '';
    current.topicId = '';
    render();
    onChange();
  });
  course.addEventListener('change', () => {
    current.courseId = course.value;
    current.subjectId = '';
    current.topicId = '';
    render();
    onChange();
  });
  subject.addEventListener('change', () => {
    current.subjectId = subject.value;
    current.topicId = '';
    render();
    onChange();
  });
  topic.addEventListener('change', () => {
    current.topicId = topic.value;
    onChange();
  });

  return {
    render(value, nextCatalog) {
      current = { ...value, tagIds: [...value.tagIds] };
      catalog = nextCatalog;
      render();
    },
    value: () => ({ ...current, tagIds: [...current.tagIds] }),
    showTags(visible) { query('.organization-tags-row').hidden = !visible; },
  };
}

export function createOrganizationPanel({ editor, model, catalog, onChange, readPosts, readCatalog, saveCatalog, saveBatch }) {
  const host = document.getElementById('editor-tags-row');
  const editorFieldsHost = document.createElement('div');
  editorFieldsHost.className = 'organization-fields';
  const editorFields = classificationFields(editorFieldsHost, model, onChange, 'Etiquetas', true);
  const managerButton = button('Gestionar clasificación', showManager);
  managerButton.classList.add('organization-open-manager');
  managerButton.setAttribute('aria-haspopup', 'dialog');
  host.classList.add('organization');
  host.replaceChildren(editorFieldsHost, managerButton);

  let loadedPost = null;
  let savedPosts = [];
  const displayCatalog = () => model.catalogWithLegacyTags(catalog, [
    ...savedPosts.filter(post => !post.isPrivate || editor.connectedAdmin !== false),
    ...editor.getDrafts(), loadedPost,
  ]);
  const fieldCatalog = post => model.catalogWithLegacyTags(catalog, [post]);

  const manager = createDialog('organization-manager', 'Gestionar clasificación', `
    <fieldset class="organization-stage" data-manager-stage>
      <div class="organization-navigation" role="group" aria-label="Catálogo"></div>
      <div class="organization-scopes">
        <label data-course-scope>Curso <select></select></label>
        <label data-subject-scope>Asignatura <select></select></label>
      </div>
      <div class="organization-edit"></div>
      <div class="organization-list" data-catalog-items></div>
      <section class="organization-usage" hidden></section>
    </fieldset>
    <p class="organization-status" data-manager-status role="status"></p>
    <p class="organization-status" data-usage-status role="status"></p>`);
  const managerQuery = selector => manager.querySelector(selector);
  const managerStage = managerQuery('[data-manager-stage]');
  const managerStatus = managerQuery('[data-manager-status]');
  const usageStatus = managerQuery('[data-usage-status]');
  const courseScope = managerQuery('[data-course-scope] select');
  const subjectScope = managerQuery('[data-subject-scope] select');
  const editArea = managerQuery('.organization-edit');
  const itemsArea = managerQuery('[data-catalog-items]');
  const usageArea = managerQuery('.organization-usage');
  let group = 'courses';
  let managerRequest = 0;
  let usageLoaded = false;
  let editing = null;
  let usageId = '';
  let scopeCourse = model.DEFAULT_COURSE;
  let scopeSubject = '';

  const nav = Object.entries(groups).map(([name, { label }]) => {
    const tab = button(label, () => { group = name; resetManagerSelection(); });
    managerQuery('.organization-navigation').append(tab);
    return [name, tab];
  });
  courseScope.addEventListener('change', () => {
    scopeCourse = courseScope.value;
    scopeSubject = '';
    resetManagerSelection();
  });
  subjectScope.addEventListener('change', () => {
    scopeSubject = subjectScope.value;
    resetManagerSelection();
  });
  manager.addEventListener('cancel', event => { if (managerQuery('[data-close]').disabled) event.preventDefault(); });

  function resetManagerSelection() {
    editing = null;
    usageId = '';
    managerStatus.textContent = '';
    renderManager();
  }

  async function showManager() {
    group = 'courses';
    usageLoaded = false;
    resetManagerSelection();
    usageStatus.textContent = 'Consultando entradas guardadas…';
    manager.showModal();
    const request = ++managerRequest;
    const active = () => request === managerRequest && manager.open;
    refreshDialogCatalog(managerStage, managerStatus, active);
    try {
      const posts = await readPosts();
      if (!active()) return;
      savedPosts = posts;
      usageLoaded = true;
      usageStatus.textContent = '';
      refreshEditorFields();
      renderManagerItems();
    } catch (error) {
      if (!active()) return;
      usageStatus.textContent = `No se pudieron consultar las entradas guardadas. ${error?.message || error}`;
      renderManagerItems();
    }
  }

  function usageById() {
    const usages = new Map();
    const sources = [
      ...editor.getDrafts().map(post => ({ post, draft: true })),
      ...(usageLoaded ? savedPosts.map(post => ({ post, draft: false })) : []),
    ];
    for (const source of sources) {
      const value = model.classificationOf(source.post);
      const ids = { courses: [value.courseId], subjects: [value.subjectId], topics: [value.topicId], tags: value.tagIds }[group];
      for (const id of ids) {
        if (!id) continue;
        if (!usages.has(id)) usages.set(id, []);
        usages.get(id).push(source);
      }
    }
    return usages;
  }

  function renderUsage(item, usages, focus = false) {
    usageArea.replaceChildren();
    usageArea.hidden = !item;
    if (!item) return;
    const title = document.createElement('h3');
    title.tabIndex = -1;
    title.textContent = `Usos de ${itemLabel(item)}`;
    usageArea.append(title, button('Volver al catálogo', () => {
      usageId = '';
      renderUsage(null, []);
      focusRow(item.id, 'usage');
    }));
    for (const { post, draft } of usages) {
      const open = button(`${postTitle(post)} · ${draft ? 'Borrador' : 'Entrada guardada'}`, async () => {
        const loaded = await (draft ? editor.loadDraftData(post) : editor.loadPostData(post));
        if (loaded === false) return;
        manager.close();
        editor.closeDraftsModal();
      });
      usageArea.append(open);
    }
    if (!usages.length) usageArea.append('No hay usos registrados.');
    if (focus) title.focus();
  }

  function managerItems() {
    const items = displayCatalog()[group];
    if (group === 'subjects') return items.filter(item => item.courseId === scopeCourse);
    if (group === 'topics') return items.filter(item => item.subjectId === scopeSubject);
    return items;
  }

  function renderManagerItems() {
    const items = managerItems();
    const usages = usageById();
    itemsArea.replaceChildren();
    for (const [index, item] of items.entries()) {
      const row = document.createElement('div');
      row.className = 'organization-item';
      const name = document.createElement('span');
      name.className = 'organization-name';
      name.append(swatch(item.color), itemLabel(item));
      if (item.archived) {
        const state = document.createElement('span');
        state.className = 'organization-chip';
        state.textContent = 'Archivado';
        name.append(state);
      }
      const sources = usages.get(item.id) || [];
      const countText = `${sources.length} ${sources.length === 1 ? 'uso' : 'usos'}`;
      const usage = button(usageLoaded ? countText : `${sources.length} borr.`, () => {
        usageId = item.id;
        renderUsage(item, sources, true);
      }, `${usageLoaded ? countText : `${sources.length} borradores`} de ${itemLabel(item)}`);
      const edit = button('Editar', () => { editing = item; renderManagerEditor(true); }, `Editar ${itemLabel(item)}`);
      const archiveLabel = item.archived ? 'Restaurar' : 'Archivar';
      const archive = button(archiveLabel, () => changeItem(item, { archived: !item.archived }), `${archiveLabel} ${itemLabel(item)}`);
      const up = button('↑', () => moveItem(item, items[index - 1]), `Subir ${itemLabel(item)}`);
      const down = button('↓', () => moveItem(item, items[index + 1]), `Bajar ${itemLabel(item)}`);
      up.disabled = index === 0;
      down.disabled = index === items.length - 1;
      for (const [action, node] of Object.entries({ usage, edit, archive, up, down })) {
        node.dataset.item = item.id;
        node.dataset.action = action;
      }
      const actions = document.createElement('div');
      actions.className = 'organization-item-actions';
      actions.append(usage, edit, archive, up, down);
      row.append(name, actions);
      itemsArea.append(row);
    }
    if (!items.length) itemsArea.textContent = `Todavía no hay ${groups[group].label.toLowerCase()} en esta selección.`;
    renderUsage(items.find(item => item.id === usageId), usages.get(usageId) || []);
  }

  function renderManagerEditor(focus = false) {
    editArea.replaceChildren();
    const { item, parent } = groups[group];
    const parentId = group === 'subjects' ? scopeCourse : scopeSubject;
    if (!editing) {
      const add = button(`Crear ${item}`, () => {
        editing = { name: '', color: '', number: '' };
        renderManagerEditor(true);
      });
      add.disabled = Boolean(parent && !parentId) || displayCatalog()[group].length >= model.LIMITS[group];
      editArea.append(add);
      return;
    }
    const form = document.createElement('form');
    form.className = 'organization-item-form';
    form.innerHTML = `
      <div class="organization-selects">
        <label>Nombre <input name="name" type="text" maxlength="${model.LIMITS.name}" required></label>
        ${group === 'topics' ? '<label>Número de tema <input name="number" type="number" min="1" max="999" step="1" required></label>' : ''}
        <label>Color <input name="color" type="color" value="#60a5fa"></label>
        <label class="organization-checkbox"><input name="useColor" type="checkbox"> Usar color</label>
      </div>
      <div class="organization-item-actions">
        <button type="submit" class="organization-primary">Guardar cambios</button>
      </div>`;
    const formFields = form.elements;
    formFields.name.value = editing.name;
    formFields.useColor.checked = Boolean(editing.color);
    if (editing.color) formFields.color.value = editing.color;
    if (formFields.number) formFields.number.value = editing.number;
    formFields.color.addEventListener('input', () => { formFields.useColor.checked = true; });
    form.querySelector('.organization-item-actions').append(button('Cancelar', () => {
      const id = editing.id;
      editing = null;
      renderManagerEditor();
      focusRow(id, 'edit');
    }));
    form.addEventListener('submit', event => {
      event.preventDefault();
      const name = formFields.name.value.trim();
      if (!name) {
        managerStatus.textContent = 'Escribe un nombre.';
        formFields.name.focus();
        return;
      }
      const changes = { name, color: formFields.useColor.checked ? formFields.color.value : '' };
      if (formFields.number) changes.number = formFields.number.valueAsNumber;
      if (editing.id) {
        changeItem(editing, changes);
      } else {
        const id = Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(16).padStart(8, '0')).join('');
        const next = editableCatalog();
        next[group].push({ id, archived: false, ...changes, ...(parent ? { [parent]: parentId } : {}) });
        persistItems(next, id, 'edit', true);
      }
    });
    editArea.append(form);
    if (focus) formFields.name.focus();
  }

  function renderManager(preserveEditor = false) {
    const courseItems = catalog.courses;
    if (!courseItems.some(item => item.id === scopeCourse)) scopeCourse = courseItems[0]?.id || '';
    setOptions(courseScope, courseItems, scopeCourse, 'Elige un curso');
    const subjectItems = catalog.subjects.filter(item => item.courseId === scopeCourse);
    if (!subjectItems.some(item => item.id === scopeSubject)) scopeSubject = subjectItems[0]?.id || '';
    setOptions(subjectScope, subjectItems, scopeSubject, 'Elige una asignatura');
    courseScope.parentElement.hidden = !groups[group].parent;
    subjectScope.parentElement.hidden = group !== 'topics';
    for (const [name, tab] of nav) tab.setAttribute('aria-pressed', String(group === name));
    if (!preserveEditor) renderManagerEditor();
    renderManagerItems();
  }

  const editableCatalog = () => structuredClone(group === 'tags' ? displayCatalog() : catalog);

  function changeItem(item, changes) {
    const next = editableCatalog();
    const selected = next[group].find(candidate => candidate.id === item.id);
    Object.assign(selected, changes);
    persistItems(next, item.id, editing?.id === item.id && 'name' in changes ? 'edit' : 'archive', 'name' in changes);
  }

  function moveItem(item, neighbor) {
    const next = editableCatalog();
    const items = next[group];
    const index = items.findIndex(candidate => candidate.id === item.id);
    const target = items.findIndex(candidate => candidate.id === neighbor.id);
    [items[index], items[target]] = [items[target], items[index]];
    persistItems(next, item.id, index < target ? 'down' : 'up');
  }

  function focusRow(id, action) {
    const rowControls = [...itemsArea.querySelectorAll('button')].filter(node => node.dataset.item === id);
    (rowControls.find(node => node.dataset.action === action && !node.disabled) || rowControls[0] || editArea.querySelector('button'))?.focus();
  }

  async function persistItems(next, focusId, action, closeEditor = false) {
    if (managerStage.disabled) return;
    if (next[group].length > model.LIMITS[group]) {
      managerStatus.textContent = `El catálogo admite hasta ${model.LIMITS[group]} ${groups[group].label.toLowerCase()}.`;
      return;
    }
    managerStage.disabled = true;
    managerQuery('[data-close]').disabled = true;
    managerStatus.textContent = 'Guardando cambios…';
    let saved = false;
    try {
      catalog = await saveCatalog(next, next.revision);
      if (closeEditor) editing = null;
      permanentCatalogChanged();
      managerStatus.textContent = 'Cambios guardados.';
      saved = true;
    } catch (error) {
      managerStatus.textContent = `No se pudieron guardar los cambios. ${error.message || error}`;
    } finally {
      managerStage.disabled = false;
      managerQuery('[data-close]').disabled = false;
      if (saved) focusRow(focusId, action);
      else (editArea.querySelector('input') || itemsArea.querySelector('button'))?.focus();
    }
  }

  const batch = createDialog('organization-batch', 'Clasificar en lote', `
    <form class="organization-batch">
      <fieldset class="organization-stage" data-batch-stage>
        <div class="organization-batch-select">
          <label>Buscar entradas guardadas <input type="search" autocomplete="off" data-batch-search></label>
          <p data-batch-count role="status"></p>
          <div class="organization-batch-list" data-batch-items></div>
        </div>
        <div class="organization-fields" data-batch-fields></div>
        <label class="organization-checkbox"><input type="checkbox" data-keep-tags checked> Conservar etiquetas actuales</label>
        <div class="organization-item-actions">
          <button type="submit" class="organization-primary" disabled>Aplicar clasificación</button>
        </div>
      </fieldset>
      <p class="organization-status" data-batch-catalog-status role="status"></p>
      <p class="organization-status" data-batch-status role="status"></p>
    </form>`);
  const batchQuery = selector => batch.querySelector(selector);
  const batchStage = batchQuery('[data-batch-stage]');
  const batchStatus = batchQuery('[data-batch-status]');
  const batchCatalogStatus = batchQuery('[data-batch-catalog-status]');
  const batchList = batchQuery('[data-batch-items]');
  const batchSearch = batchQuery('[data-batch-search]');
  const batchSubmit = batchQuery('[type="submit"]');
  const keepTags = batchQuery('[data-keep-tags]');
  const batchFields = classificationFields(batchQuery('[data-batch-fields]'), model, () => {
    batchStatus.textContent = '';
  }, 'Etiquetas nuevas');
  const batchButton = button('Clasificar en lote', showBatch);
  batchButton.className = 'btn-secondary btn-sm organization-batch-button';
  batchButton.setAttribute('aria-haspopup', 'dialog');
  document.querySelector('#btn-close-drafts-modal')?.before(batchButton);
  const selectedPosts = new Set();
  let batchPosts = null;
  let batchRequest = 0;

  function renderBatchList() {
    batchList.replaceChildren();
    batchQuery('[data-batch-count]').textContent = `${selectedPosts.size} de ${maxBatch} seleccionadas`;
    batchSubmit.disabled = !selectedPosts.size;
    if (!batchPosts) return;
    const query = batchSearch.value.trim().toLocaleLowerCase('es');
    const matches = batchPosts.filter(post => postTitle(post).toLocaleLowerCase('es').includes(query));
    for (const post of matches) {
      const label = document.createElement('label');
      label.className = 'organization-checkbox';
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.value = post.id;
      check.checked = selectedPosts.has(post.id);
      check.disabled = !check.checked && selectedPosts.size >= maxBatch;
      check.addEventListener('change', () => {
        if (check.checked) selectedPosts.add(post.id);
        else selectedPosts.delete(post.id);
        batchQuery('[data-batch-count]').textContent = `${selectedPosts.size} de ${maxBatch} seleccionadas`;
        batchSubmit.disabled = !selectedPosts.size;
        batchList.querySelectorAll('input').forEach(input => { input.disabled = !input.checked && selectedPosts.size >= maxBatch; });
      });
      label.append(check, postTitle(post));
      batchList.append(label);
    }
    if (!matches.length) batchList.textContent = 'No se encontraron entradas guardadas.';
  }

  async function readBatchPosts(success = '') {
    const request = ++batchRequest;
    batchPosts = null;
    renderBatchList();
    batchStatus.textContent = success || 'Cargando entradas guardadas…';
    try {
      const posts = await readPosts();
      if (request !== batchRequest || !batch.open) return;
      batchPosts = posts;
      savedPosts = posts;
      refreshEditorFields();
      batchFields.render(batchFields.value(), catalog);
      renderBatchList();
      batchStatus.textContent = success;
    } catch (error) {
      if (request !== batchRequest || !batch.open) return;
      batchStatus.textContent = [success, `No se pudieron cargar las entradas guardadas. ${error.message || error}`].filter(Boolean).join(' ');
    }
  }

  function showBatch() {
    selectedPosts.clear();
    batchSearch.value = '';
    keepTags.checked = true;
    batchFields.render(model.classificationOf(null), catalog);
    batchFields.showTags(false);
    batch.showModal();
    readBatchPosts();
    const request = batchRequest;
    refreshDialogCatalog(batchStage, batchCatalogStatus, () => request === batchRequest && batch.open);
  }

  keepTags.addEventListener('change', () => { batchFields.showTags(!keepTags.checked); });
  batchSearch.addEventListener('input', renderBatchList);
  batchSearch.addEventListener('keydown', event => { if (event.key === 'Enter') event.preventDefault(); });
  batch.addEventListener('cancel', event => { if (batchQuery('[data-close]').disabled) event.preventDefault(); });
  batchQuery('form').addEventListener('submit', async event => {
    event.preventDefault();
    if (!batchPosts || batchStage.disabled) return;
    const posts = batchPosts.filter(post => selectedPosts.has(post.id));
    if (!posts.length || posts.length > maxBatch) return;
    const value = batchFields.value();
    if (keepTags.checked) value.tagIds = [];
    const error = model.validateClassification(value, catalog);
    if (error) {
      batchStatus.textContent = error;
      return;
    }
    batchStage.disabled = true;
    batchQuery('[data-close]').disabled = true;
    batchStatus.textContent = 'Aplicando clasificación…';
    try {
      await saveBatch(posts, value, catalog.revision, { keepTags: keepTags.checked });
      selectedPosts.clear();
      const success = posts.length === 1 ? '1 entrada clasificada.' : `${posts.length} entradas clasificadas.`;
      readBatchPosts(success);
    } catch (error) {
      batchStatus.textContent = `No se pudo aplicar la clasificación. ${error.message || error}`;
    } finally {
      batchStage.disabled = false;
      batchQuery('[data-close]').disabled = false;
      batchQuery('[data-close]').focus();
    }
  });

  function refreshEditorFields() {
    editorFields.render(editorFields.value(), fieldCatalog(loadedPost));
  }

  function permanentCatalogChanged() {
    refreshEditorFields();
    if (manager.open) renderManager(Boolean(editing));
    if (batch.open) batchFields.render(batchFields.value(), catalog);
  }

  async function refreshDialogCatalog(stage, status, active) {
    if (!readCatalog) return;
    stage.disabled = true;
    status.textContent = 'Cargando catálogo…';
    try {
      const next = await readCatalog();
      if (!active()) return;
      if (next.revision >= catalog.revision) {
        catalog = next;
        permanentCatalogChanged();
      }
      status.textContent = '';
    } catch (error) {
      if (active()) status.textContent = `No se pudo cargar el catálogo. ${error?.message || error}`;
    } finally {
      if (active()) stage.disabled = false;
    }
  }

  refreshEditorFields();
  return {
    load(post) {
      loadedPost = post;
      editorFields.render(model.classificationOf(post), fieldCatalog(post));
    },
    value: editorFields.value,
    tagsFor: (post) => model.tagsFor(post, fieldCatalog(post)),
    validate: () => model.validateClassification(editorFields.value(), fieldCatalog(loadedPost)),
    updateCatalog(nextCatalog) {
      catalog = nextCatalog;
      permanentCatalogChanged();
    },
  };
}
