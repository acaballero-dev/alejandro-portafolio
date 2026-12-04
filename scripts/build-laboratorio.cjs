const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = path.join(root, 'laboratorio-python');
const destination = path.join(root, 'public-laboratorio');
const app = path.join(destination, 'laboratorio');

fs.rmSync(destination, { recursive: true, force: true });
fs.mkdirSync(app, { recursive: true });
fs.writeFileSync(path.join(destination, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
for (const name of ['index.html', 'desktop.css', 'desktop.js', 'execution.js', 'editor.js',
  'windows.js', 'python-worker.js', 'web_backend.py', 'assets', 'licencias', 'vendor']) {
  fs.cpSync(path.join(source, name), path.join(app, name), { recursive: true });
}

// Serve the pinned runtime and standard library from the desktop's own origin.
const runtime = path.dirname(require.resolve('pyodide/package.json'));
fs.mkdirSync(path.join(app, 'runtime'), { recursive: true });
for (const name of ['pyodide.js', 'pyodide.asm.js', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']) {
  fs.copyFileSync(path.join(runtime, name), path.join(app, 'runtime', name));
}
const catalog = JSON.parse(fs.readFileSync(path.join(source, 'catalogo.json'), 'utf8'));
const { info } = JSON.parse(fs.readFileSync(path.join(runtime, 'pyodide-lock.json'), 'utf8'));
fs.writeFileSync(path.join(app, 'catalogo.json'), JSON.stringify({ ...catalog, python: info.python }));
console.log('PC preparado en ' + destination + ' (' + catalog.files.length + ' archivos en la carpeta).');
