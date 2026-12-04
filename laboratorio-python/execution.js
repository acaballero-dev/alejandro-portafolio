const output = document.querySelector('#output');
const transcript = document.querySelector('.transcript');
const form = document.querySelector('#input-form');
const input = document.querySelector('#console-input');
const state = document.querySelector('#state');
const assistant = document.querySelector('#assistant-output');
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
  assistant.textContent = '';
  if (!active) {
    line('Python ' + document.querySelector('#version').textContent + ' (navegador)\n', 'notice');
    line('>>> ', 'prompt');
  }
}

function finish(label) {
  if (active) {
    clearTimeout(active.timeout);
    active.port.close();
    active.frame.remove();
    if (label === 'Error') assistant.textContent = active.error.trim().split('\n').at(-1);
  }
  active = null;
  waiting = false;
  form.hidden = true;
  input.value = '';
  if (output.textContent && !output.textContent.endsWith('\n')) line('\n');
  line('>>> ', 'prompt');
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
  try {
    const frame = document.createElement('iframe');
    const { port1, port2 } = new MessageChannel();
    const program = { folderName, path: file.path, files: [...files].map(({ path, bytes }) => ({ path, bytes })) };
    frame.hidden = true;
    frame.title = 'Intérprete aislado';
    frame.sandbox = 'allow-scripts';
    frame.allow = 'cross-origin-isolated *';
    frame.src = new URL('./engine/engine.html', import.meta.url);
    const fail = message => {
      active.error = message;
      line('\n' + message + '\n', 'stderr');
      finish('Error');
    };
    active = { frame, port: port1, error: '', timeout: setTimeout(() => fail('No se pudo iniciar Python.'), 45000) };
    assistant.textContent = '';
    status('Iniciando Python…', true);
    document.dispatchEvent(new Event('runstatechange'));
    showShell();
    if (output.textContent.length > 96000) output.replaceChildren();
    line('%Run ' + file.path + '\n', 'command');

    port1.onmessage = event => {
      if (active?.frame !== frame) return;
      const message = event.data;
      if (message.type === 'started') {
        clearTimeout(active.timeout);
        document.querySelector('#version').textContent = message.version;
        status('En ejecución', true);
      } else if (message.type === 'output' && Array.isArray(message.chunks)) {
        for (const { stream, text } of message.chunks) {
          if (typeof text === 'string') {
            if (stream === 'stderr') active.error = (active.error + text).slice(-4096);
            line(text, ['stderr', 'notice'].includes(stream) ? stream : 'stdout');
          }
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
        fail(String(message.message));
      }
    };
    frame.addEventListener('load', () => frame.contentWindow.postMessage({ type: 'run', program }, '*', [port2]), { once: true });
    document.body.append(frame);
  } catch (error) {
    line('\n' + error.message + '\n', 'stderr');
    finish('Error');
  }
}

function submit(eof) {
  if (!waiting || !active) return;
  const bytes = new TextEncoder().encode(input.value);
  if (!eof && bytes.length > 32768) {
    input.setCustomValidity('La respuesta supera el tamaño de la consola.');
    input.reportValidity();
    return;
  }
  line((eof ? '^D' : input.value) + '\n', 'answer');
  active.port.postMessage({ type: 'input', text: input.value, eof });
  waiting = false;
  form.hidden = true;
  input.value = '';
  status('En ejecución', true);
}
form.addEventListener('submit', event => { event.preventDefault(); submit(false); });
document.querySelector('#eof').addEventListener('click', () => submit(true));
input.addEventListener('input', () => input.setCustomValidity(''));
input.addEventListener('keydown', event => {
  if (event.ctrlKey && event.key.toLowerCase() === 'd') { event.preventDefault(); submit(true); }
});
window.addEventListener('pagehide', () => { if (active) stop(); });
