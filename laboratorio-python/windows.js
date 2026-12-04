const workspace = document.querySelector('#workspace');
const shortcuts = document.querySelector('.shortcuts');
const overview = document.querySelector('#overview');
const activities = document.querySelector('#activities');
const windows = [...document.querySelectorAll('.window')];
const dock = document.querySelector('.dock');
const dockApps = [...dock.querySelectorAll('[data-app]')];
const mobile = window.matchMedia('(max-width: 720px)');
export const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const windowName = win => win.getAttribute('aria-label');
const appWindow = item => document.getElementById(item.dataset.app);
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const windowMotions = new WeakMap();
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

function focusWindow(win, raise = true) {
  if (win && raise && !win.classList.contains('focused')) {
    windows.splice(windows.indexOf(win), 1);
    windows.push(win);
  }
  windows.forEach((item, index) => {
    item.classList.toggle('focused', item === win);
    item.style.zIndex = String(2 + index);
  });
  dockIndicators();
}

function dockIndicators() {
  for (const item of dockApps) {
    const win = appWindow(item);
    const running = win.dataset.open === 'true';
    const active = running && !win.hidden && !win.inert && win.classList.contains('focused');
    item.classList.toggle('running', running);
    item.classList.toggle('active', active);
    if (item.hasAttribute('data-transient')) item.hidden = !running;
    const label = (active ? 'Minimizar ' : 'Mostrar ') + windowName(win);
    item.setAttribute('aria-label', label);
    item.title = label;
  }
}

function moveWindow(win, show, dockMotion, after) {
  const previous = windowMotions.get(win);
  const style = previous && getComputedStyle(win);
  const current = style && { opacity: style.opacity, transform: style.transform };
  previous?.cancel();
  windowMotions.delete(win);
  if (reducedMotion.matches) {
    after?.();
    return;
  }
  const visible = { opacity: 1, transform: 'none' };
  const recessed = { opacity: 0, transform: dockMotion ? 'translateY(26px) scale(.93)' : 'translateY(10px) scale(.96)' };
  const motion = win.animate([current || (show ? recessed : visible), show ? visible : recessed], {
    duration: show ? 195 : 150,
    easing: show ? 'cubic-bezier(.16, 1, .3, 1)' : 'cubic-bezier(.4, 0, .7, .4)',
    fill: 'both',
  });
  windowMotions.set(win, motion);
  motion.finished.then(() => {
    if (windowMotions.get(win) !== motion) return;
    windowMotions.delete(win);
    after?.();
    motion.cancel();
  }, () => {});
}

export function showApp(id) {
  const win = document.getElementById(id);
  const revealing = win.hidden || win.inert;
  const restoring = win.dataset.open === 'true';
  selectShortcut(null);
  setOverview(false);
  win.hidden = false;
  win.inert = false;
  win.dataset.open = 'true';
  focusWindow(win);
  fitWindow(win);
  if (revealing) {
    moveWindow(win, true, restoring);
    document.dispatchEvent(new Event('open' + id));
  }
  const control = win.querySelector('[aria-selected="true"]') ||
    win.querySelector('.toolbar [data-command="local"], .file-navigation button:not(:disabled), .pdf-viewport');
  control?.focus({ preventScroll: true });
}

function hideWindow(win, close) {
  win.inert = true;
  if (close) win.dataset.open = 'false';
  const other = windows.findLast(item => !item.hidden && !item.inert);
  focusWindow(other, false);
  const focus = dockApps.find(item => appWindow(item) === win && !item.hidden) ||
    other?.querySelector('button') || shortcuts.querySelector('button');
  focus?.focus({ preventScroll: true });
  moveWindow(win, false, !close, () => {
    win.hidden = true;
    if (close) {
      setMaximized(win, false);
      document.dispatchEvent(new Event('close' + win.id));
    }
  });
}

export function maximize(win) {
  if (mobile.matches) return;
  setMaximized(win, !win.classList.contains('maximized'));
}

function setMaximized(win, max) {
  win.classList.toggle('maximized', max);
  const label = (max ? 'Restaurar ' : 'Maximizar ') + windowName(win);
  const button = win.querySelector('[data-win="max"]');
  button.title = label;
  button.setAttribute('aria-label', label);
  fitWindow(win);
}

function bounds() {
  return { width: workspace.clientWidth, height: Math.max(0, dock.offsetTop - 8) };
}

function fitWindow(win) {
  if (mobile.matches || win.hidden || win.inert || win.classList.contains('maximized')) return;
  const { width, height } = bounds();
  if (win.offsetWidth > width) win.style.width = width + 'px';
  if (win.offsetHeight > height) win.style.height = height + 'px';
  if (win.offsetLeft + win.offsetWidth > width || win.offsetTop + win.offsetHeight > height) {
    keepVisible(win, win.offsetLeft, win.offsetTop);
  }
}

function keepVisible(win, x, y) {
  const { width, height } = bounds();
  win.style.left = clamp(x, 0, Math.max(0, width - win.offsetWidth)) + 'px';
  win.style.top = clamp(y, 0, Math.max(0, height - win.offsetHeight)) + 'px';
}

function windowRect(win) {
  const { offsetLeft: left, offsetTop: top, offsetWidth: width, offsetHeight: height } = win;
  return { left, top, right: left + width, bottom: top + height };
}

function resizeWindow(win, edge, rect, dx, dy) {
  const { width, height } = bounds();
  const minWidth = Math.min(340, rect.right - rect.left);
  const minHeight = Math.min(230, rect.bottom - rect.top);
  const left = edge.includes('w') ? clamp(rect.left + dx, 0, rect.right - minWidth) : rect.left;
  const right = edge.includes('e') ? clamp(rect.right + dx, left + minWidth, width) : rect.right;
  const top = edge.includes('n') ? clamp(rect.top + dy, 0, rect.bottom - minHeight) : rect.top;
  const bottom = edge.includes('s') ? clamp(rect.bottom + dy, top + minHeight, height) : rect.bottom;
  win.style.left = left + 'px';
  win.style.top = top + 'px';
  win.style.width = (right - left) + 'px';
  win.style.height = (bottom - top) + 'px';
}

function addResizeHandles(win) {
  for (const edge of ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']) {
    const grip = document.createElement(edge === 'se' ? 'button' : 'span');
    grip.className = 'window-grip';
    grip.dataset.resize = edge;
    if (edge === 'se') {
      grip.type = 'button';
      grip.title = 'Redimensionar con las flechas';
      grip.setAttribute('aria-label', 'Redimensionar ' + windowName(win) + ' con las flechas');
      grip.addEventListener('keydown', event => {
        const offsets = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] };
        if (!offsets[event.key]) return;
        event.preventDefault();
        resizeWindow(win, edge, windowRect(win), ...offsets[event.key]);
      });
    } else grip.setAttribute('aria-hidden', 'true');

    let start;
    grip.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !event.isPrimary) return;
      event.preventDefault();
      start = { rect: windowRect(win), x: event.clientX, y: event.clientY };
      grip.setPointerCapture(event.pointerId);
    });
    grip.addEventListener('pointermove', event => {
      if (start && grip.hasPointerCapture(event.pointerId)) {
        resizeWindow(win, edge, start.rect, event.clientX - start.x, event.clientY - start.y);
      }
    });
    grip.addEventListener('lostpointercapture', () => { start = null; });
    win.append(grip);
  }
}

for (const win of windows) {
  addResizeHandles(win);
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
window.addEventListener('resize', () => windows.forEach(fitWindow));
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
for (const item of dockApps) {
  item.addEventListener('click', () => {
    const win = appWindow(item);
    if (overview.hidden && !win.hidden && !win.inert && win.classList.contains('focused')) hideWindow(win, false);
    else showApp(win.id);
  });
}
for (const item of document.querySelectorAll('.overview-apps [data-app]')) {
  item.addEventListener('click', () => showApp(item.dataset.app));
}
