import { commands } from './controls.js';

const columnKeys = ['col1', 'col2', 'col3', 'col4'];
const columnCounts = [2, 3, 4];
const widgetOptions = commands
  .filter(({ key }) => !['columns', 'bulletList', 'orderedList', 'spoiler'].includes(key))
  .map(({ key, name }) => [key, name]);
const widgetTypes = new Set(widgetOptions.map(([key]) => key));
const textLabels = { 'rich-text': 'Texto', list: 'Lista', 'image-row': 'Fila de imágenes' };

function selectControl(options, value, label, className) {
  const select = document.createElement('select');
  select.className = className;
  select.setAttribute('aria-label', label);
  select.append(...options.map(([key, name]) => new Option(name, key)));
  select.value = value;
  return select;
}

function columnWidget(owner, block, key) {
  const widget = block[key];
  if (widget?.type && widget.type !== 'columns') return widget;
  if (key === 'col2' && !widget && block.col2Image) {
    return { ...owner.createDefaultBlock('image'), url: block.col2Image, caption: block.col2Caption || '' };
  }
  const text = typeof widget === 'string' ? widget : key === 'col1' ? block.col1Text : '';
  return { ...owner.createDefaultBlock('p'), text: text || '' };
}

function hasContent(widget) {
  return widget && (widget.type !== 'p' || widget.text || widget.html);
}

function bindMediaDrop(owner, slot, block, key, save) {
  slot.addEventListener('dragover', (event) => {
    if (!Array.from(event.dataTransfer?.types || []).includes('Files')) return;
    event.preventDefault();
    event.stopPropagation();
    slot.classList.add('is-dragover');
  });
  slot.addEventListener('dragleave', (event) => {
    if (!slot.contains(event.relatedTarget)) slot.classList.remove('is-dragover');
  });
  slot.addEventListener('drop', async (event) => {
    const file = event.dataTransfer?.files[0];
    slot.classList.remove('is-dragover');
    if (!file) return;
    event.preventDefault();
    event.stopPropagation();
    const type = file.type.split('/')[0];
    if (!['image', 'video'].includes(type)) return;
    if (file.size > 50 * 1024 * 1024) {
      alert('El archivo excede los 50 MB permitidos.');
      return;
    }
    const previous = block[key];
    if (hasContent(previous) && !confirm('¿Reemplazar el bloque de esta columna?')) return;
    try {
      const service = window.blogDataService || window.adminBlogService;
      const { url } = await service.uploadMedia(file, file.name);
      if (!owner.blocks.includes(block) || block[key] !== previous) return;
      block[key] = { ...owner.createDefaultBlock(type), url };
      save();
    } catch {
      alert('No se pudo subir el archivo a la columna.');
    }
  });
}

export function createColumnBlock(owner, block, index) {
  const count = columnCounts.includes(block.columnCount) ? block.columnCount : 2;
  const wrap = document.createElement('div');
  wrap.className = 'beta-columns';
  const toolbar = document.createElement('div');
  toolbar.className = 'beta-columns-toolbar';
  const grid = document.createElement('div');
  grid.className = 'editor-columns-wrap beta-columns-grid';
  const updateTracks = widths => grid.style.setProperty('--beta-column-tracks',
    widths.map(width => `minmax(0, ${width}fr)`).join(' '));
  const save = (focusSelector) => {
    owner.pushHistory();
    owner.renderBlocks();
    owner.autosaveDraft();
    if (focusSelector) owner.container.querySelector(`[data-index="${index}"] ${focusSelector}`)?.focus();
  };

  const countLabel = document.createElement('label');
  const countSelect = selectControl(columnCounts.map(value => [value, value]), count, 'Número de columnas', 'beta-columns-count');
  countLabel.append('Columnas', countSelect);
  toolbar.append(countLabel);
  countSelect.addEventListener('change', () => {
    const nextCount = Number(countSelect.value);
    if (!columnCounts.includes(nextCount) || nextCount === count) return;
    const removed = columnKeys.slice(nextCount, count);
    if (removed.some(key => hasContent(block[key])) && !confirm('¿Quitar las columnas y su contenido?')) {
      countSelect.value = count;
      return;
    }
    removed.forEach(key => { delete block[key]; });
    for (const key of columnKeys.slice(count, nextCount)) block[key] = owner.createDefaultBlock('p');
    block.columnCount = nextCount;
    delete block.columnWidths;
    save('.beta-columns-count');
  });

  if (count === 2) {
    const fallback = block.ratio === '60-40' ? 60 : block.ratio === '40-60' ? 40 : 50;
    const split = Number.isFinite(block.splitPct) ? Math.max(15, Math.min(85, block.splitPct)) : fallback;
    updateTracks([split, 100 - split]);
    const widthLabel = document.createElement('label');
    widthLabel.className = 'beta-columns-width';
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '15';
    slider.max = '85';
    slider.value = split;
    slider.setAttribute('aria-label', 'Ancho de la primera columna');
    slider.addEventListener('input', () => {
      block.splitPct = Number(slider.value);
      updateTracks([block.splitPct, 100 - block.splitPct]);
    });
    slider.addEventListener('change', () => {
      owner.debounceHistory();
      owner.autosaveDraft();
    });
    widthLabel.append('Ancho', slider);
    toolbar.append(widthLabel);
  } else {
    const widths = block.columnWidths;
    updateTracks(Array.isArray(widths) && widths.length === count && widths.every(width => Number.isFinite(width) && width > 0)
      ? widths : Array(count).fill(1));
  }

  for (const [position, key] of columnKeys.slice(0, count).entries()) {
    const child = columnWidget(owner, block, key);
    if (child !== block[key]) block[key] = child;
    const slot = document.createElement('div');
    slot.className = `editor-col-slot col-slot-${position + 1}`;
    const label = Object.hasOwn(textLabels, child.type) ? textLabels[child.type] : 'Bloque';
    const options = widgetTypes.has(child.type) ? widgetOptions : [...widgetOptions, [child.type, label]];
    const type = selectControl(options, child.type, `Bloque de la columna ${position + 1}`, 'beta-column-type');
    type.addEventListener('change', () => {
      if (!widgetTypes.has(type.value) || type.value === child.type) return;
      if (hasContent(child) && !confirm('¿Reemplazar el bloque de esta columna?')) {
        type.value = child.type;
        return;
      }
      block[key] = owner.createDefaultBlock(type.value);
      save(`.col-slot-${position + 1} .beta-column-type`);
    });
    slot.append(type, owner.createBlockElement(child, index, { parentIndex: index, colKey: key }));
    bindMediaDrop(owner, slot, block, key, save);
    grid.append(slot);
  }

  wrap.append(toolbar, grid);
  return wrap;
}
