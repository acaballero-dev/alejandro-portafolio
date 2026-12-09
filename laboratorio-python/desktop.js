import { showSource, readPython } from './editor.js';
import { closeInterpreter, prepareInterpreter, resetConsole, run, running, stop } from './execution.js';
import { showApp, maximize, setOverview, reducedMotion } from './windows.js';
import { openPdf } from './pdf-viewer.js';

const $ = selector => document.querySelector(selector);
const files = new Map();
const folders = new Map([['', { folders: new Set(), files: new Set() }]]);
const byName = new Intl.Collator('es', { numeric: true });
const openTabs = [];
const expanded = new Set();
const selected = { tree: '', 'file-grid': '' };
const folderName = $('#folder-name').textContent;
const localGroup = 'Del equipo';
const menus = [...document.querySelectorAll('.menubar details')];
let current = '';
let folder = '';
let folderMotion;
let toastTimer;
const mobile = matchMedia('(max-width: 720px)');

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function icon(name, alt = '') {
  const img = document.createElement('img');
  img.src = 'assets/' + name;
  img.alt = alt;
  return img;
}
function glyph(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', 'assets/iconos.svg#' + name);
  svg.append(use);
  return svg;
}
function button(label, action) {
  const el = element('button');
  el.type = 'button';
  el.setAttribute('aria-label', label);
  el.addEventListener('click', action);
  return el;
}
function toast(message) {
  clearTimeout(toastTimer);
  const el = $('#notification');
  el.textContent = message;
  el.hidden = false;
  toastTimer = setTimeout(() => { el.hidden = true; }, 4500);
}
function pickPane(name) {
  $('#workbench').dataset.mobilePane = name;
  for (const b of document.querySelectorAll('[data-pane]')) {
    b.setAttribute('aria-pressed', String(b.dataset.pane === name));
  }
}
const parentPath = path => path.slice(0, Math.max(0, path.lastIndexOf('/')));
const baseName = path => path.slice(path.lastIndexOf('/') + 1);
const partNames = paths => [...paths].sort((a, b) => byName.compare(baseName(a), baseName(b)));

function addFolder(path) {
  if (folders.has(path)) return;
  const parent = parentPath(path);
  addFolder(parent);
  folders.set(path, { folders: new Set(), files: new Set() });
  folders.get(parent).folders.add(path);
}

function addFile(file) {
  const parent = parentPath(file.path);
  addFolder(parent);
  folders.get(parent).files.add(file.path);
  files.set(file.path, { ...file, name: baseName(file.path) });
}

function expandParents(path) {
  for (let parent = parentPath(path); parent; parent = parentPath(parent)) expanded.add(parent);
}

function selectEntry(view, path) {
  selected[view] = path;
  for (const tile of document.getElementById(view).querySelectorAll('[data-entry]')) {
    tile.setAttribute('aria-pressed', String(tile.dataset.entry === path));
  }
}

function entryButton(view, path, open) {
  let touch = false;
  const item = button(baseName(path), event => {
    selectEntry(view, path);
    if (event.detail === 0 || touch) open();
  });
  item.dataset.entry = path;
  item.setAttribute('aria-pressed', String(selected[view] === path));
  item.addEventListener('pointerdown', event => { touch = event.pointerType === 'touch'; });
  item.addEventListener('pointercancel', () => { touch = false; });
  item.addEventListener('dblclick', event => { if (!event.button && !touch) open(); });
  return item;
}

function openEntry(file) {
  if (isPdf(file)) openPdf(file);
  else if (file.url) window.open(file.url, '_blank', 'noopener,noreferrer');
  else openFile(file.path);
}

function isPdf(file) {
  return Boolean(file.url && /\.pdf$/i.test(file.name));
}

function fileIcon(file) {
  if (isPdf(file)) return icon('pdf.svg');
  if (file.url && /\.txt$/i.test(file.name)) return icon('notepad.png');
  return file.url ? glyph('document') : icon('python.png');
}

function renderTree() {
  const tree = $('#tree');
  tree.replaceChildren();
  function renderLevel(parent, container) {
    const branch = folders.get(parent);
    for (const path of partNames(branch.folders)) {
      const name = baseName(path);
      const group = button(name, () => {
        if (expanded.has(path)) expanded.delete(path);
        else expanded.add(path);
        renderTree();
        [...tree.querySelectorAll('[data-folder]')].find(item => item.dataset.folder === path)?.focus();
      });
      group.dataset.folder = path;
      group.title = name;
      group.setAttribute('aria-expanded', String(expanded.has(path)));
      group.append(element('span', undefined, 'chevron'), icon('carpeta.svg'), element('span', name, 'tree-label'));
      container.append(group);
      if (expanded.has(path)) {
        const level = element('div', undefined, 'tree-level');
        renderLevel(path, level);
        container.append(level);
      }
    }
    for (const path of partNames(branch.files)) {
      const file = files.get(path);
      const leaf = entryButton('tree', path, () => openEntry(file));
      leaf.className = 'file-leaf';
      leaf.setAttribute('aria-current', String(current === file.path));
      leaf.title = file.name;
      leaf.append(fileIcon(file), element('span', file.name, 'tree-label'));
      container.append(leaf);
    }
  }
  renderLevel('', tree);
}
function openFile(path) {
  if (!files.get(path)?.bytes) return;
  if (!openTabs.includes(path)) openTabs.push(path);
  current = path;
  selected.tree = path;
  expandParents(path);
  pickPane('editor');
  renderEditor();
  showApp('ide');
}
function closeTab(path) {
  const index = openTabs.indexOf(path);
  if (index < 0) return;
  openTabs.splice(index, 1);
  if (current === path) current = openTabs[index] || openTabs[index - 1] || '';
  renderEditor();
  ($('#tabs [aria-selected="true"]') || $('#source')).focus({ preventScroll: true });
}
function renderEditor() {
  const tabs = $('#tabs');
  tabs.replaceChildren();
  for (const path of openTabs) {
    const f = files.get(path);
    const tab = element('div', undefined, current === path ? 'tab selected' : 'tab');
    const activate = button(f.name, () => openFile(path));
    activate.setAttribute('role', 'tab');
    activate.setAttribute('aria-selected', String(current === path));
    activate.setAttribute('aria-controls', 'source');
    activate.tabIndex = current === path ? 0 : -1;
    activate.title = path;
    activate.append(element('span', f.name, 'tree-label'));
    const close = button('Cerrar ' + f.name, () => closeTab(path));
    close.title = 'Cerrar pestaña';
    close.append(glyph('x'));
    tab.append(activate, close);
    tabs.append(tab);
  }
  const f = files.get(current);
  const source = $('#source');
  if (f) {
    showSource(source, f.text);
    source.setAttribute('aria-label', 'Código de ' + f.name + ', solo lectura');
    tabs.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  } else {
    const empty = element('div', undefined, 'empty-editor');
    const open = button(files.size ? 'Abrir explorador' : 'Abrir un .py del equipo…',
      files.size ? commands.files : commands.local);
    open.textContent = open.getAttribute('aria-label');
    empty.append(icon('thonny.png'), element('p', 'Ningún archivo abierto'), open);
    source.replaceChildren(empty);
    source.setAttribute('aria-label', 'Editor sin archivos abiertos');
  }
  const path = '~/' + folderName + (f ? '/' + f.path : '');
  $('#caption').textContent = f ? 'Thonny - ' + path : 'Thonny';
  $('#file-status').textContent = path;
  renderTree();
  commandsState();
}
function animateFolder(grid, previous, scrollTop, backwards) {
  const offset = backwards ? -22 : 22;
  const timing = { duration: 185, easing: 'cubic-bezier(.2, .75, .3, 1)' };
  previous.removeAttribute('id');
  previous.inert = true;
  grid.after(previous);
  previous.scrollTop = scrollTop;
  const leave = previous.animate([
    { opacity: 1, transform: 'none' },
    { opacity: 0, transform: 'translateX(' + -offset + 'px)' },
  ], { ...timing, fill: 'forwards' });
  const enter = grid.animate([
    { opacity: 0, transform: 'translateX(' + offset + 'px)' },
    { opacity: 1, transform: 'none' },
  ], timing);
  const cancel = () => {
    leave.cancel();
    enter.cancel();
    previous.remove();
    if (folderMotion === cancel) folderMotion = null;
  };
  folderMotion = cancel;
  enter.finished.then(cancel, cancel);
}

function renderFolder(path = folder) {
  const changed = folder !== path;
  const backwards = changed && (!path || folder.startsWith(path + '/'));
  const oldFolder = folder;
  folder = path;
  const branch = folders.get(path);
  const grid = $('#file-grid');
  const crumbs = $('#crumbs');
  const up = $('#up');
  const active = document.activeElement;
  const restoreFocus = changed && (grid.contains(active) || crumbs.contains(active) || (active === up && !path));
  const shouldAnimate = changed && !reducedMotion.matches && !$('#files').hidden && !$('#files').inert;
  if (changed) {
    folderMotion?.();
    selected[grid.id] = backwards ? oldFolder.split('/').slice(0, path ? path.split('/').length + 1 : 1).join('/') : '';
  }
  const previous = shouldAnimate ? grid.cloneNode(true) : null;
  const scrollTop = grid.scrollTop;
  grid.replaceChildren();
  const root = button(folderName, () => renderFolder(''));
  root.textContent = folderName;
  crumbs.replaceChildren(root);
  up.disabled = !path;
  if (path) {
    let location = '';
    for (const name of path.split('/')) {
      location = location ? location + '/' + name : name;
      const target = location;
      const separator = element('span', '›');
      separator.setAttribute('aria-hidden', 'true');
      const crumb = target === path ? element('span', name, 'crumb-current') : button(name, () => renderFolder(target));
      if (target === path) crumb.setAttribute('aria-current', 'location');
      else crumb.textContent = name;
      crumb.title = name;
      crumbs.append(separator, crumb);
    }
    crumbs.scrollLeft = crumbs.scrollWidth;
  }
  for (const child of partNames(branch.folders)) {
    const name = baseName(child);
    const tile = entryButton('file-grid', child, () => renderFolder(child));
    tile.append(icon('carpeta.svg'), element('span', name));
    grid.append(tile);
  }
  for (const child of partNames(branch.files)) {
    const file = files.get(child);
    const tile = entryButton('file-grid', child, () => openEntry(file));
    tile.append(fileIcon(file), element('span', file.name));
    grid.append(tile);
  }
  const count = branch.folders.size + branch.files.size;
  if (!count) grid.append(element('p', 'Esta carpeta está vacía.', 'folder-empty'));
  $('#file-count').textContent = count + (count === 1 ? ' elemento' : ' elementos');
  if (changed) grid.scrollTop = 0;
  if (restoreFocus) (grid.querySelector('[aria-pressed="true"]') || grid.querySelector('button') || grid).focus();
  if (previous) animateFolder(grid, previous, scrollTop, backwards);
}
function commandsState() {
  const hasFile = files.has(current);
  for (const item of document.querySelectorAll('[data-command]')) {
    const command = item.dataset.command;
    if (command === 'run') item.disabled = !hasFile || running();
    if (command === 'stop') item.disabled = !running();
    if (['close-tab', 'download', 'select-code', 'copy-code'].includes(command)) item.disabled = !hasFile;
  }
}
function download() {
  const file = files.get(current);
  if (!file) return;
  const link = document.createElement('a');
  const url = URL.createObjectURL(new Blob([file.bytes], { type: 'application/octet-stream' }));
  link.href = url;
  link.download = file.originalName || file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function showShell(focus = false) {
  $('#workbench').classList.remove('hide-console');
  if (mobile.matches) pickPane('shell');
  if (focus) $('.transcript').focus({ preventScroll: true });
}

function selectCode() {
  const range = document.createRange();
  range.selectNodeContents($('#source'));
  window.getSelection().removeAllRanges();
  window.getSelection().addRange(range);
}

const commands = {
  files: () => { renderFolder(); showApp('files'); },
  local: () => $('#file-picker').click(),
  download,
  'close-tab': () => closeTab(current),
  'select-code': selectCode,
  'copy-code': async () => {
    try { await navigator.clipboard.writeText(files.get(current).text); }
    catch { selectCode(); }
  },
  'toggle-tree': () => { if (mobile.matches) pickPane('tree'); else $('#workbench').classList.toggle('show-tree'); },
  console: () => showShell(true),
  assistant: () => { $('#workbench').classList.remove('hide-assistant'); if (mobile.matches) pickPane('assistant'); },
  'hide-console': () => { $('#workbench').classList.add('hide-console'); if (mobile.matches) pickPane('editor'); },
  'hide-assistant': () => { $('#workbench').classList.add('hide-assistant'); if (mobile.matches) pickPane('editor'); },
  maximize: () => maximize($('#ide')),
  run: () => run(files.get(current), [...files.values()].filter(file => file.bytes), folderName, showShell),
  stop,
  clear: resetConsole,
  help: () => $('#about').showModal(),
};

for (const node of document.querySelectorAll('[data-command]')) {
  node.addEventListener('click', () => {
    menus.forEach(menu => menu.open = false);
    commands[node.dataset.command]();
  });
}
for (const node of document.querySelectorAll('[data-pane]')) {
  node.addEventListener('click', () => pickPane(node.dataset.pane));
}
const shutdown = $('#pc-shutdown');
for (const link of document.querySelectorAll('[data-return-to-portfolio]')) {
  link.addEventListener('click', async event => {
    if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (shutdown.hidden && reducedMotion.matches) return;

    event.preventDefault();
    if (!shutdown.hidden) return;

    shutdown.hidden = false;
    const [animation] = shutdown.getAnimations();
    await animation?.finished.catch(() => {});
    if (!shutdown.hidden) location.assign(link.href);
  });
}
window.addEventListener('pagehide', () => { shutdown.hidden = true; });

for (const menu of menus) {
  menu.addEventListener('toggle', () => {
    if (menu.open) for (const other of menus) if (other !== menu) other.open = false;
  });
}
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('.menubar')) menus.forEach(menu => menu.open = false);
});
document.addEventListener('keydown', event => {
  if ($('#about').open) return;
  if (event.key === 'Escape') {
    menus.forEach(menu => menu.open = false);
    if (!$('#overview').hidden) { setOverview(false); $('#activities').focus(); }
    return;
  }
  if ($('#ide').hidden || !$('#ide').classList.contains('focused') || !$('#overview').hidden) return;
  if (event.key === 'F5' && !event.ctrlKey && !event.metaKey) { event.preventDefault(); commands.run(); }
  else if (event.key === 'F2' && event.ctrlKey) { event.preventDefault(); stop(); }
  else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'o') { event.preventDefault(); commands.local(); }
});
$('#tabs').addEventListener('keydown', event => {
  if (!event.target.matches('[role="tab"]')) return;
  const idx = openTabs.indexOf(current);
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    openFile(openTabs[(idx + (event.key === 'ArrowRight' ? 1 : -1) + openTabs.length) % openTabs.length]);
  } else if (event.key === 'Delete') closeTab(current);
});
document.addEventListener('runstatechange', commandsState);
document.addEventListener('openide', prepareInterpreter);
document.addEventListener('closeide', closeInterpreter);
$('#system-info').addEventListener('click', commands.help);
$('#close-about').addEventListener('click', () => $('#about').close());
$('#up').addEventListener('click', () => {
  renderFolder(parentPath(folder));
});
const grid = $('#file-grid');
grid.addEventListener('click', event => {
  if (event.target === grid) selectEntry(grid.id, '');
});
grid.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    selectEntry(grid.id, '');
    return;
  }
  const tiles = [...grid.querySelectorAll('[data-entry]')];
  const index = tiles.indexOf(event.target);
  if (index < 0) return;
  const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
  const destination = {
    ArrowLeft: index - 1, ArrowRight: index + 1,
    ArrowUp: index - columns, ArrowDown: index + columns,
    Home: 0, End: tiles.length - 1,
  }[event.key];
  if (destination === undefined) return;
  event.preventDefault();
  const tile = tiles[Math.max(0, Math.min(tiles.length - 1, destination))];
  selectEntry(grid.id, tile.dataset.entry);
  tile.focus();
});
$('#file-picker').addEventListener('change', async event => {
  const selected = Array.from(event.target.files);
  event.target.value = '';
  let last;
  try {
    for (const picked of selected) {
      if (!/\.py$/i.test(picked.name)) { toast('Elige un archivo con extensión .py.'); continue; }
      const bytes = new Uint8Array(await picked.arrayBuffer());
      const originalName = picked.name.replace(/[\\/\u0000]/g, '_');
      const existing = [...(folders.get(localGroup)?.files || [])].map(path => files.get(path)).find(file => file.originalName === originalName
        && file.bytes.length === bytes.length && file.bytes.every((byte, index) => byte === bytes[index]));
      if (existing) {
        if (!openTabs.includes(existing.path)) openTabs.push(existing.path);
        last = existing.path;
        continue;
      }
      let name = originalName, counter = 2;
      while (files.has(localGroup + '/' + name)) name = originalName.replace(/\.py$/i, ' (' + counter++ + ').py');
      const path = localGroup + '/' + name;
      addFile({ originalName, path, text: readPython(bytes), bytes });
      if (!openTabs.includes(path)) openTabs.push(path);
      last = path;
    }
  } catch { toast('No se pudo leer uno de los archivos seleccionados.'); }
  if (last) { renderFolder(); openFile(last); }
});

function tick() {
  const date = new Date();
  $('#clock').dateTime = date.toISOString();
  const day = date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
  const hour = date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  $('#clock').textContent = day.replace('.', '') + '  ' + hour;
}
tick();
setInterval(tick, 15000);
pickPane('editor');
renderFolder();
renderEditor();

try {
  const response = await fetch('catalogo.json');
  if (!response.ok) throw new Error();
  const catalog = await response.json();
  $('#version').textContent = catalog.python;
  if (!running() && !$('#output').hasChildNodes()) resetConsole();
  const published = await fetch('catalogo-publico.json');
  if (!published.ok) throw new Error();
  const { directories, files: entries } = await published.json();
  for (const path of directories) addFolder(path);
  for (const entry of entries) {
    if (entry.url) {
      addFile(entry);
    } else {
      const bytes = Uint8Array.from(atob(entry.content), c => c.charCodeAt(0));
      addFile({ path: entry.path, text: readPython(bytes), bytes });
    }
  }
  renderFolder();
  renderEditor();
} catch {
  toast('No se pudo cargar la carpeta. Puedes abrir un .py del equipo.');
}
