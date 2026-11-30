import { bindTablePanel, tablePanelMarkup } from './table-panel.js';

const colors = [
  '#f8fafc', '#cbd5e1', '#94a3b8', '#64748b', '#0f172a', '#fecaca', '#fda4af', '#fb7185', '#ef4444', '#be123c',
  '#fed7aa', '#fb923c', '#fbbf24', '#d97706', '#92400e', '#d9f99d', '#a3e635', '#4ade80', '#22c55e', '#047857',
  '#99f6e4', '#22d3ee', '#38bdf8', '#60a5fa', '#2563eb', '#c7d2fe', '#a5b4fc', '#c084fc', '#d946ef', '#9333ea',
];
const highlights = ['#713f12', '#78350f', '#7f1d1d', '#831843', '#581c87', '#312e81', '#1e3a8a', '#155e75', '#14532d', '#334155',
  '#fef3c7', '#ffedd5', '#ffe4e6', '#fce7f3', '#f3e8ff', '#e0e7ff', '#dbeafe', '#cffafe', '#dcfce7', '#e2e8f0'];

const actions = {
  bold: ['B', 'Negrita', 'toggleBold'], italic: ['I', 'Cursiva', 'toggleItalic'], underline: ['U', 'Subrayado', 'toggleUnderline'],
  strike: ['S', 'Tachado', 'toggleStrike'], code: ['‹/›', 'Código en línea', 'toggleCode'], spoiler: ['◒', 'Spoiler', 'toggleSpoiler'],
  bulletList: ['☷', 'Lista con viñetas', 'toggleBulletList'], orderedList: ['≡', 'Lista numerada', 'toggleOrderedList'],
  indent: ['⇥', 'Aumentar nivel de lista', 'sinkListItem'], outdent: ['⇤', 'Reducir nivel de lista', 'liftListItem'],
  subscript: ['x₂', 'Subíndice', 'toggleSubscript'], superscript: ['x²', 'Superíndice', 'toggleSuperscript'],
  quote: ['❞', 'Cita', 'toggleBlockquote'],
  reset: ['Tx', 'Quitar formato', 'unsetAllMarks'],
};

export const commands = [
  { key: 'p', name: 'Párrafo', icon: '¶', terms: 'texto normal escribir' },
  { key: 'h1', name: 'Título', icon: 'H1', terms: 'encabezado' },
  { key: 'h2', name: 'Subtítulo', icon: 'H2', terms: 'encabezado seccion' },
  { key: 'h3', name: 'Encabezado pequeño', icon: 'H3', terms: 'subseccion' },
  { key: 'bulletList', name: 'Lista con viñetas', icon: '•', terms: 'lista puntos bullet unordered' },
  { key: 'orderedList', name: 'Lista numerada', icon: '1.', terms: 'ordenada enumerar numbered' },
  { key: 'table', name: 'Tabla editable', icon: '▦', terms: 'table celdas filas columnas subred' },
  { key: 'image', name: 'Imagen', icon: '▧', terms: 'foto captura imagen archivo' },
  { key: 'columns', name: 'Columnas', icon: '▥', terms: 'dos tres cuatro lado paralelo layout' },
  { key: 'code', name: 'Bloque de código', icon: '‹/›', terms: 'terminal script bash comandos' },
  { key: 'interactive-lab', name: 'Simulador', icon: '◈', terms: 'lab practica simulacion interactivo studio' },
  { key: 'callout', name: 'Nota destacada', icon: '✦', terms: 'aviso alerta consejo callout' },
  { key: 'troubleshooting', name: 'Problema y solución', icon: '↳', terms: 'error troubleshooting fix' },
  { key: 'toggle', name: 'Desplegable', icon: '▸', terms: 'acordeon toggle detalles' },
  { key: 'spoiler', name: 'Spoiler de texto', icon: '◒', terms: 'ocultar revelar' },
  { key: 'todo', name: 'Tarea', icon: '☐', terms: 'check pendientes casilla' },
  { key: 'video', name: 'Vídeo', icon: '▶', terms: 'youtube mp4 video grabacion' },
  { key: 'attachment', name: 'Archivo adjunto', icon: '↧', terms: 'adjunto pdf descarga fichero' },
  { key: 'divider', name: 'Separador', icon: '—', terms: 'linea horizontal' },
];

const button = (label, attrs = '', text = label) => `<button type="button" ${attrs} title="${label}" aria-label="${label}">${text}</button>`;
const formats = (names) => names.map((name) => button(actions[name][1], `data-format="${name}"`, actions[name][0])).join('');
const swatches = (kind, palette) => palette.map((value) => button(value, `class="beta-swatch" data-${kind}="${value}" style="--swatch:${value}"`, '')).join('');
const normalize = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function createControls(owner) {
  const band = document.createElement('section');
  band.className = 'beta-writing-controls';
  band.setAttribute('aria-label', 'Herramientas de escritura');
  band.innerHTML = `
    <div class="beta-document-actions">
      <div class="beta-action-group">
        ${button('Insertar bloque', 'data-action="insert" class="beta-insert"', '<span aria-hidden="true">＋</span> Insertar')}
        ${button('Editar tabla', 'data-action="table" aria-controls="beta-table-menu" aria-expanded="false"', '<span aria-hidden="true">▦</span> Tabla')}
        ${button('Importar ODT', 'data-action="import"', '<span aria-hidden="true">⇧</span> Importar ODT')}
        <input type="file" accept=".odt,application/vnd.oasis.opendocument.text" class="beta-file-input" hidden aria-label="Documento de Writer">
      </div>
      <div class="beta-action-group">
        ${button('Formato', 'data-action="format" aria-controls="beta-format-row" aria-expanded="false"')}
        ${button('Ver borrador', 'data-action="preview"', 'Ver borrador <span aria-hidden="true">↗</span>')}
      </div>
    </div>
    <div class="beta-format-row" id="beta-format-row" role="toolbar" aria-label="Formato de escritura" hidden>
      ${formats(['bold', 'italic', 'underline', 'strike', 'code', 'bulletList', 'orderedList', 'indent', 'outdent', 'spoiler'])}
      ${button('Añadir enlace', 'data-format="link"', 'Enlace')}
      <span class="beta-divider"></span>
      ${button('Color y resaltado', 'data-format="palette"', '<span class="beta-color-mark">A</span> Color')}
    </div>
    ${tablePanelMarkup}
    <p class="beta-work-status" role="status" aria-live="polite" hidden></p>`;
  document.querySelector('.editor-meta-bar').after(band);

  const popup = document.createElement('div');
  popup.className = 'beta-format-popup';
  popup.hidden = true;
  popup.setAttribute('role', 'toolbar');
  popup.setAttribute('aria-label', 'Formato de la selección');
  popup.innerHTML = `${formats(['bold', 'italic', 'underline', 'strike', 'code', 'subscript', 'superscript', 'quote', 'spoiler', 'reset'])}${button('Color y resaltado de la selección', 'data-format="palette"', 'Color')}`;

  const palette = document.createElement('div');
  palette.className = 'beta-palette';
  palette.hidden = true;
  palette.setAttribute('role', 'group');
  palette.setAttribute('aria-label', 'Colores del texto y resaltado');
  palette.innerHTML = `<strong>Color de texto</strong><div class="beta-swatches">${swatches('color', colors)}</div>
    <strong>Resaltado</strong><div class="beta-swatches">${swatches('highlight', highlights)}</div>
    <div class="beta-palette-footer"><label>Color personalizado <input type="color" label="Color personalizado" value="#38bdf8" data-custom-color></label>
    ${button('Quitar color', 'data-format="unsetColor"')}${button('Quitar resaltado', 'data-format="unsetHighlight"')}</div>`;

  const menu = document.createElement('div');
  menu.className = 'beta-command-menu';
  menu.hidden = true;
  menu.innerHTML = `<label class="beta-command-search"><span aria-hidden="true">⌕</span><input type="search" placeholder="Buscar un bloque…" aria-label="Buscar un bloque" autocomplete="off" aria-controls="beta-command-options"></label>
    <div class="beta-command-options" id="beta-command-options" role="listbox" aria-label="Bloques disponibles"></div>
    <div class="beta-command-keys"><kbd>↑</kbd><kbd>↓</kbd> navegar <kbd>Intro</kbd> insertar <kbd>Esc</kbd> cerrar</div>`;
  document.body.append(popup, palette, menu);

  const queryInput = menu.querySelector('input');
  const optionList = menu.querySelector('.beta-command-options');
  const formatRow = band.querySelector('.beta-format-row');
  const tableMenu = band.querySelector('.beta-table-menu');
  const tablePanel = bindTablePanel(tableMenu, band.querySelector('[data-action="table"]'),
    (create = false) => owner.activeRichEditor({ create }), refreshSelection);
  const fileInput = band.querySelector('.beta-file-input');
  const statusElement = band.querySelector('.beta-work-status');
  let menuContext = null;
  let items = [];
  let active = 0;
  let pointerDown = false;
  let dismissedSlash = null;
  let selectionFrame = 0;

  function status(text, error = false) {
    statusElement.hidden = !text;
    statusElement.textContent = text;
    statusElement.classList.toggle('has-error', error);
  }

  function position(panel, rect, { above = false, gap = 8 } = {}) {
    const wide = panel.offsetWidth;
    const tall = panel.offsetHeight;
    const enoughAbove = rect.top - tall - gap >= 8;
    const enoughBelow = rect.bottom + tall + gap <= innerHeight - 8;
    const putAbove = enoughAbove && (above || !enoughBelow);
    panel.style.left = `${Math.max(8, Math.min(rect.left, innerWidth - wide - 8))}px`;
    panel.style.top = `${Math.max(8, Math.min(putAbove ? rect.top - tall - gap : rect.bottom + gap, innerHeight - tall - 8))}px`;
  }

  function placeFormat(panel, range) {
    const headerBottom = document.getElementById('editor-header').getBoundingClientRect().bottom;
    const controls = band.getBoundingClientRect();
    const top = Math.max(8, headerBottom + 6, controls.top <= headerBottom + 16 ? controls.bottom + 6 : 0);
    const mobileBar = document.querySelector('.editor-mobile-bar').getBoundingClientRect();
    const bottom = Math.min(innerHeight - 8, mobileBar.height ? mobileBar.top - 6 : innerHeight);
    const parts = [...range.getClientRects()].filter((part) => part.width > 0 && part.bottom > top && part.top < bottom);
    if (!parts.length) return false;

    const first = parts[0];
    const last = parts.at(-1);
    const width = panel.offsetWidth;
    const height = panel.offsetHeight;
    const gap = 8;
    let x = first.left;
    let y = first.top - gap - height;
    if (y < top) {
      y = last.bottom + gap;
      x = last.left;
      if (y + height > bottom) {
        const right = Math.max(...parts.map((part) => part.right)) + gap;
        const left = Math.min(...parts.map((part) => part.left)) - gap - width;
        if (right + width <= innerWidth - 8) x = right;
        else if (left >= 8) x = left;
        else return false;
        y = Math.max(top, Math.min(first.top, bottom - height));
      }
    }
    panel.style.left = `${Math.max(8, Math.min(x, innerWidth - width - 8))}px`;
    panel.style.top = `${y}px`;
    return true;
  }

  function updateActive() {
    const options = [...optionList.querySelectorAll('[role="option"]')];
    options.forEach((option, index) => {
      const selected = index === active;
      option.setAttribute('aria-selected', String(selected));
      if (selected) option.scrollIntoView({ block: 'nearest' });
    });
    const id = options[active]?.id;
    if (id) queryInput.setAttribute('aria-activedescendant', id);
    else queryInput.removeAttribute('aria-activedescendant');
  }

  function filter(query) {
    const normalized = normalize(query.trim());
    items = commands.filter((command) => normalize(`${command.name} ${command.terms}`).includes(normalized));
    optionList.replaceChildren();
    active = 0;
    items.forEach((command, index) => {
      const option = document.createElement('button');
      option.type = 'button';
      option.id = `beta-command-${index}`;
      option.dataset.optionIndex = index;
      option.setAttribute('role', 'option');
      option.innerHTML = `<span class="beta-command-icon" aria-hidden="true">${command.icon}</span><span>${command.name}</span>`;
      optionList.append(option);
    });
    if (!items.length) optionList.textContent = 'Sin bloques para esa búsqueda.';
    updateActive();
  }

  function closeCommands(dismiss = false) {
    if (dismiss && menuContext?.range) dismissedSlash = { ...menuContext.range, editor: menuContext.editor };
    menu.hidden = true;
    menuContext = null;
  }

  function openCommands(context, query = '') {
    palette.hidden = true;
    popup.hidden = true;
    menuContext = context;
    queryInput.value = query;
    menu.hidden = false;
    filter(query);
    position(menu, context.rect);
    if (!context.range) queryInput.focus({ preventScroll: true });
  }

  function chooseCommand(index = active) {
    const command = items[index];
    const context = menuContext;
    if (!command || !context) return;
    closeCommands();
    if (context.range && !context.editor.isDestroyed) context.editor.chain().focus().deleteRange(context.range).run();
    owner.runWritingCommand(context.editor, command.key, context.index);
  }

  function keydown(event) {
    if (!menuContext) {
      if (event.key !== 'Escape' || tableMenu.hidden) return false;
      tablePanel.setOpen(false);
      event.preventDefault();
      return true;
    }
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        if (items.length) active = (active + items.length + (event.key === 'ArrowDown' ? 1 : -1)) % items.length;
        updateActive();
        break;
      }
      case 'Enter': chooseCommand(); break;
      case 'Escape': {
        const editor = menuContext.editor;
        closeCommands(true);
        editor?.commands.focus();
        break;
      }
      default: return false;
    }
    event.preventDefault();
    event.stopPropagation();
    return true;
  }

  function updateSlash(editor, index) {
    if (menuContext && !menuContext.range) return;
    const { selection } = editor.state;
    const { $from } = selection;
    const query = selection.empty && $from.parent.isTextblock && $from.parent.textBetween(0, $from.parentOffset).match(/^\/([^/\n]*)$/);
    if (!query) {
      if (menuContext?.range) closeCommands();
      dismissedSlash = null;
      return;
    }
    const from = selection.from - query[0].length;
    if (dismissedSlash?.editor === editor && dismissedSlash.from === from) return;
    const rect = editor.view.coordsAtPos(selection.from);
    openCommands({ editor, index, rect, range: { from, to: selection.from } }, query[1]);
  }

  function refreshSelection() {
    cancelAnimationFrame(selectionFrame);
    selectionFrame = requestAnimationFrame(() => {
      const editor = owner.activeRichEditor();
      tablePanel.refresh();
      const busy = pointerDown || !palette.hidden || !menu.hidden;
      const selection = document.getSelection();
      const activeEditor = editor?.isFocused && editor.view.dom.contains(selection?.anchorNode);
      const legacyToolbar = document.getElementById('format-toolbar');
      const text = selection?.toString().trim();
      if (!busy && !activeEditor && text && selection?.rangeCount && owner.container.contains(selection.anchorNode) && legacyToolbar?.offsetHeight) {
        legacyToolbar.style.visibility = placeFormat(legacyToolbar, selection.getRangeAt(0)) ? '' : 'hidden';
      } else if (legacyToolbar) {
        legacyToolbar.style.visibility = '';
      }
      if (busy || !activeEditor || editor.state.selection.empty || !selection.rangeCount || !text) {
        popup.hidden = true;
        return;
      }
      popup.hidden = false;
      popup.hidden = !placeFormat(popup, selection.getRangeAt(0));
    });
  }

  function format(event) {
    const control = event.target.closest('button');
    const editor = owner.activeRichEditor({ create: Boolean(control) });
    if (!control || !editor) return;
    const format = control.dataset.format;
    if (actions[format]) {
      const command = editor.chain().focus();
      if (format === 'indent' || format === 'outdent') command[actions[format][2]]('listItem').run();
      else command[actions[format][2]]().run();
    }
    if (format === 'link') {
      const url = prompt('Dirección del enlace', editor.getAttributes('link').href || 'https://');
      if (url === '') editor.chain().focus().unsetLink().run();
      else if (url && /^(https?:\/\/|mailto:|#)/i.test(url)) editor.chain().focus().setLink({ href: url }).run();
    }
    if (format === 'palette') {
      palette.hidden = !palette.hidden;
      if (!palette.hidden) position(palette, control.getBoundingClientRect());
      return;
    }
    if (control.dataset.color) editor.chain().focus().setColor(control.dataset.color).run();
    if (control.dataset.highlight) editor.chain().focus().setHighlight({ color: control.dataset.highlight }).run();
    if (format === 'unsetColor' || format === 'unsetHighlight') editor.chain().focus()[format]().run();
    palette.hidden = true;
    refreshSelection();
  }

  [popup, palette, formatRow].forEach((controls) => {
    controls.addEventListener('mousedown', (event) => { if (event.target.closest('button')) event.preventDefault(); });
    controls.addEventListener('click', format);
  });
  palette.querySelector('[data-custom-color]').addEventListener('change', (event) => {
    owner.activeRichEditor()?.chain().focus().setColor(event.target.value).run();
    palette.hidden = true;
  });
  band.querySelector('[data-action="insert"]').addEventListener('click', (event) => {
    const editor = owner.activeRichEditor();
    openCommands({ editor, rect: event.currentTarget.getBoundingClientRect() });
  });
  band.querySelector('[data-action="import"]').addEventListener('click', () => fileInput.click());
  band.querySelector('[data-action="format"]').addEventListener('click', (event) => {
    formatRow.hidden = !formatRow.hidden;
    event.currentTarget.setAttribute('aria-expanded', String(!formatRow.hidden));
    refreshSelection();
  });
  band.querySelector('[data-action="preview"]').addEventListener('click', () => owner.openCurrentPreview());
  fileInput.addEventListener('change', () => {
    const [file] = fileInput.files;
    if (file) owner.importOdt(file, status);
    fileInput.value = '';
  });
  menu.addEventListener('mousedown', (event) => { if (event.target.closest('[role="option"]')) event.preventDefault(); });
  menu.addEventListener('click', (event) => {
    const option = event.target.closest('[data-option-index]');
    if (option) chooseCommand(Number(option.dataset.optionIndex));
  });
  menu.addEventListener('keydown', keydown);
  queryInput.addEventListener('input', () => filter(queryInput.value));
  document.addEventListener('pointerdown', (event) => {
    if (owner.container.contains(event.target)) {
      pointerDown = true;
      document.body.classList.add('beta-selecting');
      popup.hidden = true;
    }
    if (!menu.contains(event.target) && !event.target.closest('[data-action="insert"]')) closeCommands();
    if (!palette.contains(event.target) && !event.target.closest('[data-format="palette"]')) palette.hidden = true;
  });
  function endSelection() {
    pointerDown = false;
    document.body.classList.remove('beta-selecting');
    refreshSelection();
  }
  document.addEventListener('pointerup', endSelection);
  document.addEventListener('pointercancel', endSelection);
  document.addEventListener('selectionchange', refreshSelection);
  window.addEventListener('scroll', refreshSelection, { passive: true });

  return { keydown, updateSlash, refreshSelection, closeCommands, status, fileInput };
}
