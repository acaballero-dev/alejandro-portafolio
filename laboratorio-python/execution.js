const output = document.querySelector('#output');
const transcript = document.querySelector('.transcript');
const form = document.querySelector('#input-form');
const input = document.querySelector('#console-input');
const state = document.querySelector('#state');
const assistant = document.querySelector('#assistant-output');
let active = null;
let prepared = null;
let keepWarm = false;
let waiting = false;
const startupLimit = 45000;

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

function release(interpreter) {
  clearTimeout(interpreter.timeout);
  interpreter.port.close();
  interpreter.frame.remove();
}

function finish(label) {
  if (active) {
    release(active);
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
  if (label !== 'Error') warmInterpreter();
}

export function stop() {
  if (!active) return;
  line('\nEjecución detenida.\n', 'notice');
  finish('Detenida');
}

function startProgram(interpreter) {
  interpreter.port.postMessage({ type: 'run', program: interpreter.program });
  interpreter.program = null;
}

function fail(interpreter, message) {
  if (prepared === interpreter) {
    release(interpreter);
    prepared = null;
  } else if (active === interpreter) {
    active.error = message;
    line('\n' + message + '\n', 'stderr');
    finish('Error');
  }
}

function receive(interpreter, message) {
  if (message.type === 'ready') {
    interpreter.ready = true;
    if (active === interpreter) startProgram(interpreter);
    else clearTimeout(interpreter.timeout);
    return;
  }
  if (message.type === 'failure') {
    fail(interpreter, String(message.message));
    return;
  }
  if (active !== interpreter) return;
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
    interpreter.showShell();
    input.focus();
    transcript.scrollTop = transcript.scrollHeight;
  } else if (message.type === 'done') {
    finish(message.ok ? 'Terminada' : 'Error');
  }
}

function createInterpreter() {
  const frame = document.createElement('iframe');
  const { port1, port2 } = new MessageChannel();
  const interpreter = { frame, port: port1, ready: false, error: '' };
  frame.hidden = true;
  frame.title = 'Intérprete aislado';
  frame.sandbox = 'allow-scripts';
  frame.allow = 'cross-origin-isolated *';
  frame.src = new URL('./engine/engine.html', import.meta.url);
  port1.onmessage = event => receive(interpreter, event.data);
  frame.addEventListener('load', () => frame.contentWindow.postMessage({ type: 'prepare' }, '*', [port2]), { once: true });
  document.body.append(frame);
  return interpreter;
}

function warmInterpreter() {
  if (!keepWarm || active || prepared) return;
  try {
    const interpreter = createInterpreter();
    prepared = interpreter;
    interpreter.timeout = setTimeout(() => fail(interpreter, 'No se pudo iniciar Python.'), startupLimit);
  } catch {
    // An explicit run can retry and show any startup error in the console.
  }
}

export function prepareInterpreter() {
  keepWarm = true;
  warmInterpreter();
}

export function closeInterpreter() {
  keepWarm = false;
  if (prepared) release(prepared);
  prepared = null;
  stop();
}

export function run(file, files, folderName, showShell) {
  if (active || !file) return;
  try {
    const interpreter = prepared || createInterpreter();
    prepared = null;
    active = interpreter;
    interpreter.showShell = showShell;
    interpreter.program = { folderName, path: file.path, files: files.map(({ path, bytes }) => ({ path, bytes })) };
    clearTimeout(interpreter.timeout);
    interpreter.timeout = setTimeout(() => fail(interpreter, 'No se pudo iniciar Python.'), startupLimit);
    assistant.textContent = '';
    status('Iniciando Python…', true);
    document.dispatchEvent(new Event('runstatechange'));
    showShell();
    if (output.textContent.length > 96000) output.replaceChildren();
    line('%Run ' + file.path + '\n', 'command');

    if (interpreter.ready) startProgram(interpreter);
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
window.addEventListener('pagehide', closeInterpreter);
window.addEventListener('pageshow', event => {
  if (event.persisted && document.querySelector('#ide').dataset.open === 'true') prepareInterpreter();
});
