import { showSource, readPython } from './editor.js';
import { resetConsole, run, running, stop } from './execution.js';
import { showApp, maximize, setOverview } from './windows.js';

const $ = selector => document.querySelector(selector);
const files = new Map();
const openTabs = [];
const expanded = new Set();
const folderName = $('#folder-name').textContent;
const localGroup = 'Del equipo';
const menus = [...document.querySelectorAll('.menubar details')];
let current = '';
let folder = '';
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
function groups() {
  return [...new Set([...files.values()].map(file => file.folder))];
}
function inFolder(name) {
  return [...files.values()].filter(file => file.folder === name);
}
function renderTree() {
  const tree = $('#tree');
  tree.replaceChildren();
  for (const name of groups()) {
    const group = button(name, () => {
      if (expanded.has(name)) expanded.delete(name);
      else expanded.add(name);
      renderTree();
      [...tree.querySelectorAll('[aria-expanded]')].find(item => item.getAttribute('aria-label') === name)?.focus();
    });
    group.setAttribute('aria-expanded', String(expanded.has(name)));
    group.append(element('span', undefined, 'chevron'), icon('carpeta.svg'), element('span', name, 'tree-label'));
    tree.append(group);
    if (!expanded.has(name)) continue;
    for (const file of inFolder(name)) {
      const leaf = button(file.name, () => openFile(file.path));
      leaf.className = 'file-leaf';
      leaf.setAttribute('aria-current', String(current === file.path));
      leaf.append(icon('python.png'), element('span', file.name, 'tree-label'));
      tree.append(leaf);
    }
  }
}
function openFile(path) {
  if (!files.has(path)) return;
  if (!openTabs.includes(path)) openTabs.push(path);
  current = path;
  expanded.add(files.get(path).folder);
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
function renderFolder(name = folder) {
  folder = name;
  const grid = $('#file-grid');
  const crumbs = $('#crumbs');
  grid.replaceChildren();
  const root = button(folderName, () => renderFolder(''));
  root.textContent = folderName;
  crumbs.replaceChildren(root);
  $('#up').disabled = !name;
  if (name) {
    crumbs.append(element('span', '›'), element('span', name));
  }
  function tile(label, detail, image, action) {
    const item = button(label, action);
    item.append(icon(image), element('span', label));
    if (detail) item.append(element('small', detail));
    grid.append(item);
  }
  if (name) {
    for (const f of inFolder(name)) tile(f.name, '', 'python.png', () => openFile(f.path));
  } else {
    for (const group of groups()) {
      const count = inFolder(group).length;
      tile(group, count + (count === 1 ? ' archivo' : ' archivos'), 'carpeta.svg', () => renderFolder(group));
    }
  }
  const count = grid.children.length;
  if (!count) grid.append(element('p', 'Esta carpeta está vacía.', 'folder-empty'));
  $('#file-count').textContent = !count ? '0 elementos' : count + (name ? (count === 1 ? ' archivo' : ' archivos') : (count === 1 ? ' carpeta' : ' carpetas'));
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
  run: () => run(files.get(current), files.values(), folderName, showShell),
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
document.addEventListener('closeide', stop);
$('#system-info').addEventListener('click', commands.help);
$('#close-about').addEventListener('click', () => $('#about').close());
$('#up').addEventListener('click', () => renderFolder(''));
$('#file-picker').addEventListener('change', async event => {
  const selected = Array.from(event.target.files);
  event.target.value = '';
  let last;
  try {
    for (const picked of selected) {
      if (!/\.py$/i.test(picked.name)) { toast('Elige un archivo con extensión .py.'); continue; }
      const bytes = new Uint8Array(await picked.arrayBuffer());
      const originalName = picked.name.replace(/[\\/\u0000]/g, '_');
      const existing = inFolder(localGroup).find(file => file.originalName === originalName
        && file.bytes.length === bytes.length && file.bytes.every((byte, index) => byte === bytes[index]));
      if (existing) {
        if (!openTabs.includes(existing.path)) openTabs.push(existing.path);
        last = existing.path;
        continue;
      }
      let name = originalName, counter = 2;
      while (files.has(localGroup + '/' + name)) name = originalName.replace(/\.py$/i, ' (' + counter++ + ').py');
      const path = localGroup + '/' + name;
      files.set(path, { name, originalName, folder: localGroup, path, text: readPython(bytes), bytes });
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
maximize($('#ide'));
showApp('ide', false);
commandsState();

try {
  const response = await fetch('catalogo.json');
  if (!response.ok) throw new Error();
  const catalog = await response.json();
  $('#version').textContent = catalog.python;
  for (const example of catalog.files) {
    const [group, name] = example.path.split('/');
    files.set(example.path, { ...example, name, folder: group, bytes: new TextEncoder().encode(example.text) });
  }
  if (!openTabs.length && files.has(catalog.initial)) {
    current = catalog.initial;
    openTabs.push(current);
    expanded.add(files.get(current).folder);
  }
  renderFolder();
  renderEditor();
  if (!running() && !$('#output').hasChildNodes()) resetConsole();
} catch {
  renderEditor();
  renderFolder();
  toast('No se pudo cargar la carpeta. Puedes abrir un .py del equipo.');
}
