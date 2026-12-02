// The drawing uses a fixed coordinate system, so the cable follows its jack at
// every responsive size. Only the four native buttons accept pointer or key input.
const ports = [['es', 'Español'], ['en', 'English'], ['fr', 'Français'], ['de', 'Deutsch'], ['pt', 'Português']];
const portX = code => 37 + 48 * ports.findIndex(([id]) => id === code);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

let noiseFrame = 0;
function playTracking(canvas) {
  cancelAnimationFrame(noiseFrame);
  const ctx = canvas.getContext('2d');
  if (!ctx || reduced.matches) return;
  const w = canvas.width = 320;
  const h = canvas.height = Math.min(720, Math.max(100, Math.round(w * innerHeight / innerWidth)));
  const grain = ctx.createImageData(w, h);
  const start = performance.now();
  canvas.hidden = false;
  document.body.classList.add('language-tracking');
  function draw(now) {
    const t = (now - start) / 280;
    if (t >= 1 || reduced.matches) {
      canvas.hidden = true;
      document.body.classList.remove('language-tracking');
      return;
    }
    const band = (.15 + .72 * t) * h;
    for (let y = 0; y < h; y++) {
      const streak = Math.max(0, 1 - Math.abs(y - band) / 5);
      for (let x = 0; x < w; x++) {
        const k = (y * w + x) * 4, v = Math.random();
        grain.data[k] = 180 + v * 60;
        grain.data[k + 1] = 188 + v * 60;
        grain.data[k + 2] = 197 + v * 56;
        grain.data[k + 3] = (v * v * 18 + (y % 3 === 0 ? 6 : 0) + streak * (v > .47 ? 80 : 8)) * (1 - t);
      }
    }
    ctx.putImageData(grain, 0, 0);
    noiseFrame = requestAnimationFrame(draw);
  }
  draw(start);
}

export function mountLanguageRack(header, initial, commit) {
  const rack = header.querySelector('.language-rack');
  if (!rack) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'language-vhs';
  canvas.hidden = true;
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const buttons = [...rack.querySelectorAll('button')];
  const plug = rack.querySelector('[data-plug]');
  const leads = rack.querySelectorAll('[data-lead]');
  const restY = 24;
  let pose, active, target, frame;
  function paint(x, y, angle = 0, bend = 0) {
    pose = { x, y };
    plug.setAttribute('transform', `translate(${x} ${y}) rotate(${angle})`);
    const rad = angle * Math.PI / 180;
    const tailX = x - 18 * Math.sin(rad), tailY = y + 18 * Math.cos(rad);
    const path = `M${tailX} ${tailY} C${tailX} ${tailY + 22}, ${x + 8 + bend} ${66 + bend * .2}, ${x + 25 + bend} 64 S238 49, 274 66`;
    for (const lead of leads) lead.setAttribute('d', path);
  }
  function select(code) {
    cancelAnimationFrame(frame);
    target = null;
    active = code;
    const index = ports.findIndex(([id]) => id === code);
    rack.setAttribute('aria-label', ['Idioma de la interfaz', 'Interface language', 'Langue de l’interface', 'Sprache der Oberfläche', 'Idioma da interface'][index]);
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.language === code)));
    delete rack.dataset.unplugged;
    paint(portX(code), restY);
  }
  rack.addEventListener('click', event => {
    const code = event.target.closest('button')?.dataset.language;
    if (!code || code === target || (!target && code === active)) return;
    cancelAnimationFrame(frame);
    target = code;
    const from = pose, started = performance.now();
    function finish() { select(code); commit(code); if (!reduced.matches) playTracking(canvas); }
    if (reduced.matches) { finish(); return; }
    rack.dataset.unplugged = '';
    function move(now) {
      const t = Math.min(1, (now - started) / 900);
      if (t === 1) { finish(); return; }
      const phase = Math.max(0, Math.min(1, (t - .12) / .75));
      const u = phase * phase * (3 - 2 * phase);
      const loop = Math.sin(2 * Math.PI * u), arc = Math.sin(Math.PI * u);
      const lift = Math.min(t / .12, 1, (1 - t) / .13);
      paint(from.x + (portX(code) - from.x) * u + loop * 12,
        from.y + (restY - from.y) * u + arc * 24 + lift * 6, loop * 28, arc * 37);
      frame = requestAnimationFrame(move);
    }
    frame = requestAnimationFrame(move);
  });
  select(initial);
  return { select };
}
