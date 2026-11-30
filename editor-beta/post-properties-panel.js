function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content != null) node.textContent = content;
  return node;
}

function button(text, action, accessibleName) {
  const control = element('button', 'article-property-action', text);
  control.type = 'button';
  if (accessibleName) control.setAttribute('aria-label', accessibleName);
  control.addEventListener('click', action);
  return control;
}

function row(label, value) {
  const field = element('div', 'article-property-row');
  const contents = element('div', 'article-property-value');
  contents.append(value);
  field.append(element('span', 'article-property-label', label), contents);
  return field;
}

function labelled(text, input) {
  const label = element('label', 'article-property-form-field');
  label.append(element('span', 'article-property-label', text), input);
  return label;
}

function makeDialog(title, action) {
  const dialog = element('dialog', 'article-property-dialog');
  dialog.setAttribute('aria-label', title);
  const form = element('form', 'article-property-form');
  const heading = element('h3', 'article-property-dialog-title', title);
  const fields = element('div', 'article-property-form-fields');
  const feedback = element('div', 'article-property-feedback');
  feedback.setAttribute('role', 'status');
  const footer = element('div', 'article-property-dialog-actions');
  const submit = element('button', 'article-property-action article-property-pick-primary', action);
  submit.type = 'submit';
  footer.append(button('Cerrar', () => dialog.close()), submit);
  form.append(heading, fields, feedback, footer);
  dialog.append(form);
  return { dialog, form, heading, fields, feedback, submit };
}

function selectInput(options, value, emptyLabel = 'Sin seleccionar') {
  const input = element('select');
  input.append(new Option(emptyLabel, ''), ...options.map(([key, label]) => new Option(label, key)));
  input.value = value ?? '';
  return input;
}

function linkItem(label, url, detail, remove, fileType, primary = false) {
  const item = element('div', 'article-property-item');
  const link = element('a', 'article-property-chip');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  const title = element('span', 'article-property-chip-title', label);
  const meta = detail && element('span', 'article-property-chip-meta', detail);
  if (fileType) {
    link.classList.add('article-property-file');
    if (primary) link.classList.add('article-property-file-primary');
    link.download = label;
    const mark = element('span', 'article-property-chip-mark', fileType);
    const copy = element('span', 'article-property-chip-body');
    const purpose = element('span', 'article-property-chip-purpose', primary ? 'Enunciado' : 'Archivo adjunto');
    const arrow = element('span', 'article-property-chip-arrow', '↓');
    mark.setAttribute('aria-hidden', 'true');
    arrow.setAttribute('aria-hidden', 'true');
    copy.append(purpose, title, meta);
    link.append(mark, copy, arrow);
  } else {
    link.append(title);
    if (meta) link.append(meta);
  }
  item.append(link, button('×', remove, `Quitar ${label}`));
  return item;
}

export function createPostProperties({ host, filesHost = host, model, upload, onChange, status, readPosts = async () => [] }) {
  const limits = model.LIMITS;
  let current;
  let generation = 0;
  let uploading = false;
  host.classList.add('article-post-editor');
  filesHost.classList.add('article-post-editor');

  const feedback = element('div', 'article-property-feedback');
  feedback.setAttribute('role', 'status');
  feedback.hidden = Boolean(status);
  const report = status || ((message, error) => {
    feedback.textContent = message;
    feedback.dataset.error = String(Boolean(error));
  });

  function makeFileField(statement) {
    const label = statement ? 'Enunciado' : 'Archivos adjuntos';
    const field = element('div', 'article-property-editor-field');
    const list = element('div', 'article-property-list');
    const input = element('input');
    input.type = 'file';
    input.accept = statement ? '.pdf,application/pdf' : model.fileAccept;
    input.multiple = !statement;
    input.hidden = true;
    input.setAttribute('aria-label', label);
    const pick = button('', () => input.click());
    pick.title = statement ? 'Seleccionar un PDF' : `Hasta ${limits.attachments} archivos`;
    field.append(list, pick, input);
    input.addEventListener('change', () => {
      const files = Array.from(input.files);
      input.value = '';
      addFiles(files, statement);
    });
    function render() {
      const files = statement ? [current.statement].filter(Boolean) : current.attachments || [];
      list.replaceChildren(...files.map((file, index) => {
        const detail = model.formatFileSize(file.size);
        const item = linkItem(file.name, file.url, detail, () => {
          if (statement) delete current.statement;
          else current.attachments.splice(index, 1);
          render();
          (list.children[index]?.querySelector('button') || pick).focus();
          onChange();
        }, model.fileTypeLabel(file.name), statement);
        item.querySelector('button').disabled = uploading;
        return item;
      }));
      const full = !statement && files.length >= limits.attachments;
      pick.disabled = input.disabled = uploading || full;
      pick.textContent = statement
        ? (files.length ? 'Cambiar PDF' : '+ Subir PDF')
        : (full ? `Límite de ${limits.attachments} archivos` : '+ Añadir archivos');
      pick.classList.toggle('article-property-pick-primary', statement && !files.length);
    }
    const root = row(label, field);
    root.dataset.property = statement ? 'statement' : 'attachments';
    return { root, render };
  }

  const statementField = makeFileField(true);
  const attachmentField = makeFileField(false);

  function renderFiles() {
    statementField.render();
    attachmentField.render();
  }

  async function addFiles(files, statement) {
    if (uploading || !files.length) return;
    const token = generation;
    const errors = [];
    uploading = true;
    renderFiles();
    report(statement ? 'Subiendo PDF…' : 'Subiendo archivos…');
    try {
      for (const file of files) {
        if (token !== generation) return;
        if (!statement && (current.attachments?.length || 0) >= limits.attachments) {
          errors.push(`Puedes adjuntar hasta ${limits.attachments} archivos.`);
          break;
        }
        try {
          await upload(file, { statement }, record => {
            if (token !== generation) return false;
            if (statement) current.statement = record;
            else (current.attachments ||= []).push(record);
            if (onChange() === false) errors.push(`Se subió «${file.name}», pero el borrador sigue sin guardar.`);
            return true;
          });
        } catch (error) {
          errors.push(error?.message || `No se pudo subir «${file.name}».`);
        }
      }
    } finally {
      if (token === generation) {
        uploading = false;
        renderFiles();
        report(errors.join(' ') || (statement ? 'PDF guardado.' : 'Archivos guardados.'), Boolean(errors.length));
      }
    }
  }

  const resourceBox = element('div', 'article-property-editor-field');
  const resourceList = element('div', 'article-property-list');
  const resourceControls = element('div', 'article-property-resource-controls');
  const resourceLabel = element('input');
  resourceLabel.maxLength = limits.label;
  resourceLabel.placeholder = 'Nombre (opcional)';
  resourceLabel.setAttribute('aria-label', 'Nombre del enlace');
  const resourceUrl = element('input');
  resourceUrl.type = 'url';
  resourceUrl.maxLength = limits.url;
  resourceUrl.placeholder = 'https://…';
  resourceUrl.setAttribute('aria-label', 'URL del enlace');
  const resourceError = element('div', 'article-property-feedback');
  resourceError.dataset.error = 'true';
  resourceError.setAttribute('role', 'status');
  const addResource = button('Añadir enlace', () => {
    const url = model.resourceUrl(resourceUrl.value);
    if (!url || current.resources?.some(resource => resource.url === url)) {
      resourceUrl.setAttribute('aria-invalid', 'true');
      resourceError.textContent = url ? 'Este enlace ya está añadido.' : 'Introduce una URL válida que empiece por https:// o http://.';
      resourceUrl.focus();
      return;
    }
    if ((current.resources?.length || 0) >= limits.resources) return;
    const label = resourceLabel.value.trim() || new URL(url).hostname.slice(0, limits.label);
    keepActive('resources');
    (current.resources ||= []).push({ label, url });
    resetResourceInput();
    renderResources();
    (resourceControls.hidden ? resourceList.lastElementChild.querySelector('button') : resourceLabel).focus();
    onChange();
  });
  for (const input of [resourceLabel, resourceUrl]) {
    input.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      addResource.click();
    });
  }
  resourceUrl.addEventListener('input', clearResourceError);
  resourceControls.append(resourceLabel, resourceUrl, addResource);
  resourceBox.append(resourceList, resourceControls, resourceError);

  function clearResourceError() {
    resourceUrl.removeAttribute('aria-invalid');
    resourceError.textContent = '';
  }

  function resetResourceInput() {
    resourceLabel.value = resourceUrl.value = '';
    clearResourceError();
  }

  function renderResources() {
    const resources = current.resources || [];
    resourceControls.hidden = resources.length >= limits.resources;
    resourceList.replaceChildren(...resources.map(({ label, url }, index) => {
      const hostname = new URL(url).hostname;
      return linkItem(label, url, label === hostname ? '' : hostname, () => {
        keepActive('resources');
        resources.splice(index, 1);
        renderResources();
        (resourceList.children[index]?.querySelector('button') || resourceLabel).focus();
        onChange();
      });
    }));
  }

  const menu = element('details', 'article-property-menu');
  const summary = element('summary', 'article-property-action', '+ Añadir propiedad');
  const options = element('div', 'article-property-menu-options');
  menu.append(summary, options);

  const fields = element('div', 'article-property-fields');
  fields.setAttribute('role', 'group');
  fields.setAttribute('aria-label', 'Propiedades adicionales');
  const invalidEdits = new Map();
  const activeIds = () => model.entries(current, { includeEmpty: true }).map(field => field.id);

  function keepActive(id) {
    if (!current.order?.includes(id)) current.order = [...new Set([...activeIds(), id])];
  }

  function fieldRow(id) {
    return fields.querySelector(`[data-property="${CSS.escape(id)}"]`);
  }

  function focusField(id) {
    fieldRow(id)?.querySelector('[data-property-input]')?.focus();
  }

  function writeValue(field, value) {
    if (field.custom) {
      const target = current.custom.find(item => item.id === field.id);
      target.value = value;
    } else {
      keepActive(field.id);
      current[field.id] = value;
    }
    onChange();
  }

  function validate({ focus = true } = {}) {
    const invalid = fields.querySelector('[data-property-input][aria-invalid="true"]');
    if (!invalid) return '';
    if (focus) invalid.focus();
    const expected = {
      url: 'un enlace válido que empiece por https:// o http://',
      number: 'un número entre −10¹⁵ y 10¹⁵',
      date: 'una fecha válida',
    }[invalid.type];
    return `Introduce ${expected} en «${invalid.getAttribute('aria-label')}».`;
  }

  function multiInput(field) {
    const picker = element('details', 'article-property-choice-picker');
    const caption = element('summary', 'article-property-action');
    caption.setAttribute('aria-label', field.name);
    caption.dataset.propertyInput = '';
    const choices = element('div', 'article-property-choice-list');
    const checks = field.options.map(option => {
      const check = element('input');
      check.type = 'checkbox';
      check.value = option;
      check.checked = field.value?.includes(option) || false;
      const label = element('label', 'article-property-choice');
      label.append(check, element('span', '', option));
      choices.append(label);
      check.addEventListener('change', () => {
        const selected = selectedOptions();
        showSelection(selected);
        writeValue(field, selected);
      });
      return check;
    });
    const selectedOptions = () => checks.filter(check => check.checked).map(check => check.value);
    function showSelection(selected) {
      caption.textContent = selected.length ? selected.join(', ') : 'Sin seleccionar';
    }
    showSelection(selectedOptions());
    if (!checks.length) choices.append(element('span', 'article-property-feedback', 'Añade opciones al editar esta propiedad.'));
    picker.append(caption, choices);
    return picker;
  }

  function valueInput(field) {
    if (field.type === 'resources') return resourceBox;
    if (field.type === 'related') return relatedBox;
    if (field.type === 'multi') return multiInput(field);
    if (field.type === 'checkbox') {
      const input = element('input');
      input.type = 'checkbox';
      input.setAttribute('aria-label', field.name);
      input.dataset.propertyInput = '';
      input.checked = field.value === true;
      input.indeterminate = field.value === null;
      const value = element('span', '', field.value === null ? 'Sin seleccionar' : model.formatValue(field));
      input.addEventListener('change', () => {
        value.textContent = model.formatValue({ ...field, value: input.checked });
        writeValue(field, input.checked);
      });
      const label = element('label', 'article-property-checkbox-value');
      label.append(input, value);
      return label;
    }
    let input;
    if (field.type === 'select') {
      const choices = field.custom ? field.options.map(option => [option, option]) : Object.entries(field.options);
      input = selectInput(choices, field.value);
    } else {
      input = element(field.type === 'textarea' ? 'textarea' : 'input');
      if (field.type === 'textarea') input.rows = 2;
      else input.type = field.type;
      if (field.type === 'date') {
        input.min = '0001-01-01';
        input.max = '9999-12-31';
      }
      if (field.type === 'number') {
        input.step = 'any';
        input.min = String(-1e15);
        input.max = String(1e15);
      }
      const maxLength = field.maxLength || { text: limits.customText, url: limits.url }[field.type];
      if (maxLength) input.maxLength = maxLength;
      if (field.placeholder) input.placeholder = field.placeholder;
      input.value = field.value ?? '';
    }
    input.setAttribute('aria-label', field.name);
    input.dataset.propertyInput = '';
    if (invalidEdits.has(field.id)) {
      input.value = invalidEdits.get(field.id);
      input.setAttribute('aria-invalid', 'true');
    }
    input.addEventListener(input.tagName === 'SELECT' ? 'change' : 'input', () => {
      const value = input.value;
      const invalidUrl = field.type === 'url' && value !== '' && !model.resourceUrl(value);
      const invalidNative = ['number', 'date'].includes(field.type) && !input.validity.valid;
      if (invalidUrl || invalidNative) {
        invalidEdits.set(field.id, value);
        input.setAttribute('aria-invalid', 'true');
        return;
      }
      invalidEdits.delete(field.id);
      input.removeAttribute('aria-invalid');
      writeValue(field, field.type === 'number' ? (value === '' ? null : input.valueAsNumber) : value);
    });
    return input;
  }

  const customBuilder = makeDialog('Crear propiedad propia', 'Guardar propiedad');
  const customName = element('input');
  customName.required = true;
  customName.maxLength = limits.label;
  customName.placeholder = 'Nombre de la propiedad';
  const customType = element('select');
  customType.append(...Object.entries(model.customTypes).map(([key, label]) => new Option(label, key)));
  const customColorEnabled = element('input');
  customColorEnabled.type = 'checkbox';
  const customColor = element('input');
  customColor.type = 'color';
  const customColors = element('div', 'article-property-color-fields');
  customColors.append(labelled('Personalizar color', customColorEnabled), labelled('Color', customColor));
  const customChoices = element('textarea');
  customChoices.rows = 4;
  customChoices.placeholder = 'Una opción por línea';
  const choicesField = labelled(`Opciones (hasta ${limits.choices})`, customChoices);
  customBuilder.fields.append(labelled('Nombre', customName), labelled('Tipo de propiedad', customType), customColors, choicesField);
  customBuilder.feedback.dataset.error = 'true';
  let editingId = null;

  function renderDefinitionControls() {
    const needsChoices = customType.value === 'select' || customType.value === 'multi';
    choicesField.hidden = customChoices.disabled = !needsChoices;
    customColor.disabled = !customColorEnabled.checked;
    customBuilder.feedback.textContent = '';
  }

  customType.addEventListener('change', renderDefinitionControls);
  customColorEnabled.addEventListener('change', renderDefinitionControls);

  function editCustom(field) {
    editingId = field?.id || null;
    const title = field ? 'Editar propiedad propia' : 'Crear propiedad propia';
    customBuilder.heading.textContent = title;
    customBuilder.dialog.setAttribute('aria-label', title);
    customName.value = field?.name || '';
    customType.value = field?.type || 'text';
    customColorEnabled.checked = Boolean(field?.color);
    customColor.value = field?.color || '#7dd3fc';
    customChoices.value = field?.options.join('\n') || '';
    renderDefinitionControls();
    customBuilder.dialog.showModal();
    customName.focus();
  }

  customBuilder.form.addEventListener('submit', event => {
    event.preventDefault();
    const previous = current.custom?.find(field => field.id === editingId);
    if (!previous && (current.custom?.length || 0) >= limits.custom) return;
    const type = customType.value;
    const choices = customChoices.disabled ? [] : [...new Set(customChoices.value.split('\n').map(option => option.trim()).filter(Boolean))];
    if (!customChoices.disabled && (!choices.length || choices.length > limits.choices || choices.some(option => option.length > limits.choice))) {
      customBuilder.feedback.textContent = `Escribe de 1 a ${limits.choices} opciones distintas de hasta ${limits.choice} caracteres cada una.`;
      customChoices.focus();
      return;
    }
    const field = model.normalizeCustom({
      id: previous?.id || 'custom_' + crypto.randomUUID(),
      name: customName.value,
      type,
      color: customColorEnabled.checked ? customColor.value : '',
      options: choices,
      value: previous?.type === type ? previous.value : type === 'checkbox' ? false : null,
    });
    if (!field) {
      customBuilder.feedback.textContent = 'Escribe un nombre para la propiedad.';
      customName.focus();
      return;
    }
    const order = activeIds();
    if (previous && previous.type !== type) invalidEdits.delete(field.id);
    if (previous) current.custom[current.custom.indexOf(previous)] = field;
    else {
      (current.custom ||= []).push(field);
      order.push(field.id);
    }
    current.order = order;
    customBuilder.dialog.close();
    renderFields();
    focusField(field.id);
    onChange();
  });

  const relatedBox = element('div', 'article-property-editor-field');
  const relatedList = element('div', 'article-property-list');
  const relatedButton = button('+ Elegir publicación', openRelated);
  relatedButton.dataset.propertyInput = '';
  resourceLabel.dataset.propertyInput = '';
  relatedBox.append(relatedList, relatedButton);
  const relatedBuilder = makeDialog('Añadir publicación relacionada', 'Añadir publicación');
  const relatedSearch = element('input');
  relatedSearch.type = 'search';
  relatedSearch.placeholder = 'Buscar por título';
  const relatedSelect = element('select');
  relatedSelect.required = true;
  relatedBuilder.fields.append(labelled('Buscar publicaciones', relatedSearch), labelled('Publicación', relatedSelect));
  relatedSearch.addEventListener('input', renderRelatedOptions);
  relatedSelect.addEventListener('change', () => { relatedBuilder.submit.disabled = !relatedSelect.value; });
  let publicPosts = new Map();
  let relatedRequest = 0;

  function renderRelated() {
    const related = current.related || [];
    relatedButton.disabled = related.length >= limits.related;
    relatedButton.textContent = relatedButton.disabled ? `Límite de ${limits.related} publicaciones` : '+ Elegir publicación';
    relatedList.replaceChildren(...related.map((id, index) => {
      const remove = () => {
        keepActive('related');
        related.splice(index, 1);
        renderRelated();
        (relatedList.children[index]?.querySelector('button') || relatedButton).focus();
        onChange();
      };
      const title = publicPosts.get(id);
      if (title) return linkItem(title, `articulo.html?id=${encodeURIComponent(id)}`, '', remove);
      const item = element('div', 'article-property-item');
      item.append(element('span', 'article-property-chip', 'Publicación no disponible'),
        button('×', remove, `Quitar publicación no disponible ${index + 1}`));
      return item;
    }));
  }

  function renderRelatedOptions() {
    const existing = new Set(current.related);
    const search = relatedSearch.value.trim().toLocaleLowerCase('es');
    const results = [...publicPosts].filter(([id, title]) => !existing.has(id) && title.toLocaleLowerCase('es').includes(search));
    relatedSelect.replaceChildren(new Option(results.length ? 'Selecciona una publicación' : 'No hay publicaciones disponibles', ''),
      ...results.map(([id, title]) => new Option(title, id)));
    relatedSelect.disabled = !results.length;
    relatedBuilder.submit.disabled = true;
  }

  async function refreshPublicPosts() {
    const request = ++relatedRequest;
    const token = generation;
    const isCurrent = () => request === relatedRequest && token === generation;
    try {
      const posts = await readPosts();
      if (!isCurrent()) return false;
      const candidates = new Map();
      for (const post of Array.isArray(posts) ? posts : []) {
        if (post?.isPrivate !== false || typeof post.id !== 'string') continue;
        const id = model.normalize({ related: [post.id] }).related?.[0];
        const title = typeof post.title === 'string' ? post.title.trim().slice(0, 200) : '';
        if (id) candidates.set(id, title || 'Sin título');
      }
      publicPosts = new Map([...candidates].sort((first, second) => first[1].localeCompare(second[1], 'es')));
      renderRelated();
      return true;
    } catch (error) {
      if (!isCurrent()) return false;
      throw error;
    }
  }

  async function openRelated() {
    publicPosts.clear();
    renderRelated();
    relatedSearch.value = '';
    renderRelatedOptions();
    relatedBuilder.feedback.dataset.error = 'false';
    relatedBuilder.feedback.textContent = 'Cargando publicaciones públicas…';
    relatedBuilder.dialog.showModal();
    relatedSearch.focus();
    const token = generation;
    const lookup = refreshPublicPosts();
    const request = relatedRequest;
    const isOpen = () => request === relatedRequest && token === generation && relatedBuilder.dialog.open;
    try {
      if (!await lookup || !isOpen()) return;
      relatedBuilder.feedback.textContent = '';
      renderRelatedOptions();
    } catch {
      if (!isOpen()) return;
      relatedBuilder.feedback.dataset.error = 'true';
      relatedBuilder.feedback.textContent = 'No se pudieron cargar las publicaciones públicas.';
    }
  }

  relatedBuilder.form.addEventListener('submit', event => {
    event.preventDefault();
    const id = relatedSelect.value;
    if (!publicPosts.has(id) || current.related?.includes(id) || (current.related?.length || 0) >= limits.related) return;
    keepActive('related');
    (current.related ||= []).push(id);
    renderRelated();
    relatedBuilder.dialog.close();
    (relatedButton.disabled ? relatedList.lastElementChild.querySelector('button') : relatedButton).focus();
    onChange();
  });

  function removeField(field) {
    current.order = activeIds().filter(id => id !== field.id);
    invalidEdits.delete(field.id);
    if (field.custom) current.custom = current.custom.filter(item => item.id !== field.id);
    else delete current[field.id];
    if (field.type === 'resources') resetResourceInput();
    renderFields();
    summary.focus();
    onChange();
  }

  function fieldActions(field, position, order) {
    const actions = element('details', 'article-property-field-actions');
    actions.name = 'article-property-field-actions';
    const trigger = element('summary', 'article-property-action', '⋯');
    trigger.setAttribute('aria-label', `Acciones de ${field.name}`);
    actions.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !actions.open) return;
      event.stopPropagation();
      actions.open = false;
      trigger.focus();
    });
    const items = element('div', 'article-property-field-actions-list');
    if (field.custom) items.append(button('Editar propiedad', () => editCustom(field)));
    if (field.type === 'checkbox') {
      items.append(button('Vaciar valor', () => {
        writeValue(field, null);
        renderFields();
        focusField(field.id);
      }));
    }
    for (const [step, caption] of [[-1, 'Subir'], [1, 'Bajar']]) {
      const next = position + step;
      const move = button(caption, () => {
        [order[position], order[next]] = [order[next], order[position]];
        current.order = order;
        renderFields();
        const updated = fieldRow(field.id).querySelector('.article-property-field-actions');
        updated.open = true;
        (updated.querySelector(`[data-step="${step}"]:not(:disabled)`) || updated.firstElementChild).focus();
        onChange();
      }, `${caption} ${field.name}`);
      move.dataset.step = String(step);
      move.disabled = next < 0 || next >= order.length;
      items.append(move);
    }
    items.append(button('Quitar propiedad', () => removeField(field), `Quitar ${field.name}`));
    actions.append(trigger, items);
    return actions;
  }

  function renderFields() {
    const entries = model.entries(current, { includeEmpty: true });
    const order = entries.map(field => field.id);
    fields.replaceChildren(...entries.map((field, index) => {
      const root = row(field.name, valueInput(field));
      root.dataset.property = field.id;
      root.dataset.propertyType = field.type;
      if (field.color) root.style.setProperty('--article-custom-color', field.color);
      root.append(fieldActions(field, index, order));
      return root;
    }));
    const addCustom = button('+ Crear propiedad propia', () => {
      menu.open = false;
      summary.focus();
      editCustom();
    });
    addCustom.classList.add('article-property-pick-primary');
    addCustom.disabled = (current.custom?.length || 0) >= limits.custom;
    if (addCustom.disabled) addCustom.textContent = `Límite de ${limits.custom} propiedades propias`;
    const presetOptions = Object.entries(model.presetFields).filter(([id]) => !order.includes(id)).map(([id, field]) => (
      button(field.name, () => {
        keepActive(id);
        menu.open = false;
        renderFields();
        focusField(id);
        onChange();
      })
    ));
    options.replaceChildren(addCustom, ...presetOptions);
    renderResources();
    renderRelated();
  }

  filesHost.append(statementField.root, attachmentField.root, feedback);
  host.append(fields, menu, customBuilder.dialog, relatedBuilder.dialog);

  function load(properties) {
    generation += 1;
    uploading = false;
    current = model.normalize(properties);
    invalidEdits.clear();
    publicPosts.clear();
    menu.open = false;
    if (customBuilder.dialog.open) customBuilder.dialog.close();
    if (relatedBuilder.dialog.open) relatedBuilder.dialog.close();
    feedback.textContent = '';
    resetResourceInput();
    renderFields();
    renderFiles();
    if (current.related?.length) refreshPublicPosts().catch(() => {});
  }

  load();
  return {
    load,
    validate,
    value: () => model.normalize(current),
    get uploading() { return uploading; },
  };
}
