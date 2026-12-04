// This document runs inside a sandboxed iframe with an opaque origin.
const root = new URL('./', document.URL);
const bufferSize = 32768;

async function connect(event) {
  if (window.parent === window || event.source !== window.parent || event.origin !== root.origin ||
      !['prepare', 'run'].includes(event.data?.type) || !event.ports[0]) return;
  window.removeEventListener('message', connect);
  const port = event.ports[0];
  try {
    const response = await fetch(new URL('python-worker.js', root), { credentials: 'omit' });
    if (!response.ok) throw new Error('No se pudo cargar el intérprete.');
    const source = URL.createObjectURL(await response.blob());
    const worker = new Worker(source);
    URL.revokeObjectURL(source);
    const shared = window.crossOriginIsolated ? new SharedArrayBuffer(8 + bufferSize) : null;
    let waiting = false;
    let submitted = false;
    const run = program => {
      if (submitted) return;
      submitted = true;
      worker.postMessage({ type: 'run', program });
    };
    worker.onmessage = ({ data }) => {
      waiting = data.type === 'input';
      // Older open tabs send the program in their opening message.
      if (data.type === 'ready' && event.data.type === 'run') run(event.data.program);
      else port.postMessage(data);
    };
    worker.onerror = ({ message }) => {
      port.postMessage({ type: 'failure', message: message || 'No se pudo iniciar Python.' });
    };
    port.onmessage = ({ data }) => {
      if (data.type === 'run') {
        run(data.program);
        return;
      }
      if (data.type !== 'input' || !waiting || !shared) return;
      const bytes = new TextEncoder().encode(data.text);
      if (bytes.length > bufferSize) return;
      waiting = false;
      const control = new Int32Array(shared, 0, 2);
      new Uint8Array(shared, 8).set(bytes);
      Atomics.store(control, 1, bytes.length);
      Atomics.store(control, 0, data.eof ? 2 : 1);
      Atomics.notify(control, 0, 1);
    };
    worker.postMessage({ runtimeRoot: root.href, shared });
    window.addEventListener('pagehide', () => worker.terminate(), { once: true });
  } catch (error) {
    port.postMessage({ type: 'failure', message: error.message });
  }
}

window.addEventListener('message', connect);
