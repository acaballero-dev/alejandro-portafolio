const output = document.querySelector('#output');
const transcript = document.querySelector('.transcript');
const form = document.querySelector('#input-form');
const input = document.querySelector('#console-input');
const state = document.querySelector('#state');
let active = null;
let waiting = false;

export function running() { return active !== null; }

function line(text, style = '') {
  const follow = transcript.scrollHeight - transcript.scrollTop - transcript.clientHeight < 45;
  let last = output.lastElementChild;
  if (!last || last.className !== style) {
    last = document.createElement('span');
    last.className = style;
    output.append(last);
  }
  last.append(document.createTextNode(text));
  if (follow || style === 'command') transcript.scrollTop = transcript.scrollHeight;
}

function status(label, busy = false) {
  state.textContent = label;
  state.classList.toggle('busy', busy);
  state.classList.toggle('error', label === 'Error');
  state.classList.toggle('stopped', label === 'Detenida');
}

export function resetConsole() {
  output.replaceChildren();
  if (!active) {
    line('Thonny 4.1.7 · Python ' + document.querySelector('#version').textContent + '\n', 'notice');
    if (document.querySelector('#tabs [aria-selected="true"]')) line('Pulsa F5 para ejecutar el archivo.\n', 'hint');
  }
}

function finish(label) {
  active?.worker.terminate();
  active = null;
  waiting = false;
  form.hidden = true;
  input.value = '';
  status(label);
  document.dispatchEvent(new Event('runstatechange'));
}

export function stop() {
  if (!active) return;
  line('\nEjecución detenida.\n', 'notice');
  finish('Detenida');
}

export function run(file, files, folderName, showShell) {
  if (active || !file) return;
  let worker;
  try {
    worker = new Worker(new URL('./python-worker.js', import.meta.url));
    const shared = window.crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined'
      ? new SharedArrayBuffer(8 + 32768) : null;
    active = { worker, shared };
    status('Iniciando Python…', true);
    document.dispatchEvent(new Event('runstatechange'));
    showShell();
    if (output.textContent.length > 96000) output.replaceChildren();
    line('\n>>> %Run ' + file.path + '\n', 'command');

    worker.onmessage = event => {
      if (active?.worker !== worker) return;
      const message = event.data;
      if (message.type === 'started') {
        document.querySelector('#version').textContent = message.version;
        status('En ejecución', true);
      } else if (message.type === 'output' && Array.isArray(message.chunks)) {
        for (const { stream, text } of message.chunks) {
          if (typeof text === 'string') line(text, ['stderr', 'notice'].includes(stream) ? stream : 'stdout');
        }
      } else if (message.type === 'input') {
        waiting = true;
        status('Espera una respuesta', true);
        form.hidden = false;
        showShell();
        input.focus();
        transcript.scrollTop = transcript.scrollHeight;
      } else if (message.type === 'done') {
        finish(message.ok ? 'Terminada' : 'Error');
      } else if (message.type === 'failure') {
        line('\n' + message.message + '\n', 'stderr');
        finish('Error');
      }
    };
    worker.onerror = event => {
      if (active?.worker !== worker) return;
      line('\n' + (event.message || 'No se pudo iniciar Python. Vuelve a ejecutar el archivo.') + '\n', 'stderr');
      finish('Error');
    };
    worker.postMessage({ folderName, path: file.path, files: [...files].map(({ path, bytes }) => ({ path, bytes })), shared });
  } catch (error) {
    worker?.terminate();
    line('\n' + error.message + '\n', 'stderr');
    finish('Error');
  }
}

function submit(eof) {
  if (!waiting || !active?.shared) return;
  const control = new Int32Array(active.shared, 0, 2);
  const buffer = new Uint8Array(active.shared, 8);
  const bytes = new TextEncoder().encode(input.value);
  if (!eof && bytes.length > buffer.length) {
    input.setCustomValidity('La respuesta supera el tamaño de la consola.');
    input.reportValidity();
    return;
  }
  line((eof ? '^D' : input.value) + '\n', 'answer');
  buffer.set(bytes);
  Atomics.store(control, 1, bytes.length);
  Atomics.store(control, 0, eof ? 2 : 1);
  waiting = false;
  form.hidden = true;
  input.value = '';
  status('En ejecución', true);
  Atomics.notify(control, 0, 1);
}
form.addEventListener('submit', event => { event.preventDefault(); submit(false); });
document.querySelector('#eof').addEventListener('click', () => submit(true));
input.addEventListener('input', () => input.setCustomValidity(''));
input.addEventListener('keydown', event => {
  if (event.ctrlKey && event.key.toLowerCase() === 'd') { event.preventDefault(); submit(true); }
});
window.addEventListener('pagehide', () => { if (active) stop(); });
