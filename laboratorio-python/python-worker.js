/* Each run gets a fresh filesystem, interpreter and Thonny backend. */
const outputLimit = 64000;
let written = 0;
let pending = [];
let lastFlush = 0;

function flush() {
  if (pending.length) {
    self.postMessage({ type: 'output', chunks: pending });
    pending = [];
  }
  lastFlush = performance.now();
}

function write(stream, value) {
  if (!value || written >= outputLimit) return;
  const text = value.slice(0, outputLimit - written);
  written += text.length;
  const previous = pending.at(-1);
  if (previous?.stream === stream) previous.text += text;
  else pending.push({ stream, text });
  if (written === outputLimit) {
    pending.push({ stream: 'notice', text: '\nSalida limitada a 64 000 caracteres.\n' });
  }
  if (performance.now() - lastFlush > 40 || written === outputLimit) flush();
}

function readLine(shared) {
  flush();
  if (!shared) throw new Error('Abre el laboratorio en una pestaña independiente para usar input().');
  const control = new Int32Array(shared, 0, 2);
  Atomics.store(control, 0, 0);
  self.postMessage({ type: 'input' });
  Atomics.wait(control, 0, 0);
  if (Atomics.load(control, 0) === 2) return undefined;
  const length = Atomics.load(control, 1);
  return new TextDecoder().decode(new Uint8Array(shared, 8, length).slice());
}

async function getAsset(root, name) {
  const response = await fetch(new URL(name, root));
  if (!response.ok) throw new Error('No se pudo cargar ' + name);
  return response;
}

async function runProgram({ folderName, files, path }, python, backend, version) {
  try {
    const home = '/home/alejandro/' + folderName;
    for (const file of files) {
      if (!file.path.split('/').every(part => part && part !== '.' && part !== '..' && !part.includes('\\'))) {
        throw new Error('Ruta de ejercicio no válida.');
      }
      const filename = home + '/' + file.path;
      python.FS.mkdirTree(filename.slice(0, filename.lastIndexOf('/')));
      python.FS.writeFile(filename, file.bytes);
      python.FS.chmod(filename, 0o444);
    }
    self.postMessage({ type: 'started', version });
    const ok = backend.run_file(home + '/' + path);
    flush();
    self.postMessage({ type: 'done', ok });
  } catch (error) {
    flush();
    self.postMessage({ type: 'failure', message: String(error.message || error) });
  } finally {
    backend.destroy();
  }
}

self.onmessage = async ({ data }) => {
  self.onmessage = null;
  try {
    const root = new URL(data.runtimeRoot);
    importScripts(new URL('runtime/pyodide.js', root).href);
    const [python, archive, bridge] = await Promise.all([
      loadPyodide({ indexURL: new URL('runtime/', root).href }),
      getAsset(root, 'vendor/thonny-backend-4.1.7.zip').then(r => r.arrayBuffer()),
      getAsset(root, 'web_backend.py').then(r => r.text()),
    ]);
    python.FS.mkdirTree('/opt/thonny');
    python.unpackArchive(archive, 'zip', { extractDir: '/opt/thonny' });
    python.FS.writeFile('/opt/thonny/web_backend.py', bridge);
    python.registerJsModule('lab_io', { write, read_line: () => readLine(data.shared) });
    python.runPython("import sys\nsys.path.insert(0, '/opt/thonny')");
    const backend = python.pyimport('web_backend');
    const version = python.runPython("sys.version.split()[0]");
    if (Array.isArray(data.files)) {
      runProgram(data, python, backend, version);
      return;
    }
    self.onmessage = ({ data }) => {
      if (data.type !== 'run') return;
      self.onmessage = null;
      runProgram(data.program, python, backend, version);
    };
    self.postMessage({ type: 'ready' });
  } catch (error) {
    flush();
    self.postMessage({ type: 'failure', message: String(error.message || error) });
  }
};
