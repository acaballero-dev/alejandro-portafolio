const workspace = document.querySelector('#workspace');
const shortcuts = document.querySelector('.shortcuts');
const overview = document.querySelector('#overview');
const activities = document.querySelector('#activities');
const windows = [...document.querySelectorAll('.window')];
const mobile = window.matchMedia('(max-width: 720px)');
let selectedShortcut = null;

function selectShortcut(shortcut) {
  selectedShortcut?.classList.remove('selected');
  selectedShortcut = shortcut;
  selectedShortcut?.classList.add('selected');
}

export function setOverview(show) {
  overview.hidden = !show;
  activities.setAttribute('aria-expanded', String(show));
  if (show) {
    selectShortcut(null);
    overview.querySelector('button').focus();
  }
}

function focusWindow(win) {
  for (const item of windows) {
    item.classList.toggle('focused', item === win);
    item.style.zIndex = item === win ? '3' : '2';
  }
}

function dockIndicators() {
  for (const item of document.querySelectorAll('.dock [data-app]')) {
    item.classList.toggle('running', document.getElementById(item.dataset.app).dataset.open === 'true');
  }
}

export function showApp(id) {
  const win = document.getElementById(id);
  selectShortcut(null);
  setOverview(false);
  win.hidden = false;
  win.dataset.open = 'true';
  focusWindow(win);
  dockIndicators();
  const control = win.querySelector('[aria-selected="true"]') ||
    win.querySelector('.toolbar [data-command="local"], .file-navigation button:not(:disabled)');
  control?.focus({ preventScroll: true });
}

function hideWindow(win, close) {
  win.hidden = true;
  if (close) {
    win.dataset.open = 'false';
    setMaximized(win, false);
  }
  if (close && win.id === 'ide') document.dispatchEvent(new Event('closeide'));
  const other = windows.find(item => !item.hidden);
  focusWindow(other);
  dockIndicators();
  const focus = other?.querySelector('button') || document.querySelector('.dock [data-app="' + win.id + '"]');
  focus?.focus({ preventScroll: true });
}

export function maximize(win) {
  if (mobile.matches) return;
  setMaximized(win, !win.classList.contains('maximized'));
}

function setMaximized(win, max) {
  win.classList.toggle('maximized', max);
  const label = (max ? 'Restaurar ' : 'Maximizar ') + (win.id === 'ide' ? 'Thonny' : 'Archivos');
  const button = win.querySelector('[data-win="max"]');
  button.title = label;
  button.setAttribute('aria-label', label);
}

function keepVisible(win, x, y) {
  const width = workspace.clientWidth, height = workspace.clientHeight;
  win.style.left = Math.max(0, Math.min(x, width - win.offsetWidth)) + 'px';
  win.style.top = Math.max(0, Math.min(y, height - win.offsetHeight)) + 'px';
}

for (const win of windows) {
  win.addEventListener('pointerdown', () => focusWindow(win));
  win.addEventListener('focusin', () => focusWindow(win));
  for (const control of win.querySelectorAll('[data-win]')) {
    control.addEventListener('click', () => {
      if (control.dataset.win === 'max') maximize(win);
      else hideWindow(win, control.dataset.win === 'close');
    });
  }
  const header = win.querySelector('.titlebar');
  let drag = null;
  header.addEventListener('dblclick', event => { if (!event.target.closest('a, button')) maximize(win); });
  header.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.target.closest('a, button') || win.classList.contains('maximized') || mobile.matches) return;
    drag = { x: event.clientX - win.offsetLeft, y: event.clientY - win.offsetTop };
    header.setPointerCapture(event.pointerId);
  });
  header.addEventListener('pointermove', event => {
    if (drag) keepVisible(win, event.clientX - drag.x, event.clientY - drag.y);
  });
  header.addEventListener('lostpointercapture', () => { drag = null; });
}
window.addEventListener('resize', () => {
  if (mobile.matches) return;
  for (const win of windows) {
    if (win.style.left && !win.hidden && !win.classList.contains('maximized')) keepVisible(win, win.offsetLeft, win.offsetTop);
  }
});
activities.addEventListener('click', () => setOverview(overview.hidden));
document.querySelector('#dock-activities').addEventListener('click', () => setOverview(overview.hidden));
overview.addEventListener('click', event => { if (event.target === overview) setOverview(false); });
workspace.addEventListener('click', event => {
  if (event.target === workspace || event.target === shortcuts) selectShortcut(null);
});
for (const item of shortcuts.querySelectorAll('[data-app]')) {
  let touch = false;
  item.addEventListener('pointerdown', event => { touch = event.pointerType === 'touch'; });
  item.addEventListener('pointercancel', () => { touch = false; });
  item.addEventListener('click', event => {
    if (event.detail === 0 || touch) showApp(item.dataset.app);
    else selectShortcut(item);
    touch = false;
  });
  item.addEventListener('dblclick', () => {
    if (selectedShortcut === item) showApp(item.dataset.app);
  });
}
for (const item of document.querySelectorAll('.dock [data-app], .overview-apps [data-app]')) {
  item.addEventListener('click', () => showApp(item.dataset.app));
}
