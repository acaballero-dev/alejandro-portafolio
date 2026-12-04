const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = path.join(root, 'laboratorio-python');
const destination = path.join(root, 'public-laboratorio');
const app = path.join(destination, 'laboratorio');

fs.rmSync(destination, { recursive: true, force: true });
fs.mkdirSync(app, { recursive: true });
fs.copyFileSync(path.join(source, 'tema.html'), path.join(destination, 'index.html'));
fs.writeFileSync(path.join(destination, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
for (const name of ['index.html', 'tema.css', 'desktop.css', 'desktop.js', 'execution.js', 'editor.js',
  'windows.js', 'python-worker.js', 'web_backend.py', 'assets', 'licencias', 'vendor']) {
  fs.cpSync(path.join(source, name), path.join(app, name), { recursive: true });
}

// Serve the npm-pinned distribution from the preview origin, including its standard library.
const runtime = path.dirname(require.resolve('pyodide/package.json'));
fs.mkdirSync(path.join(app, 'runtime'), { recursive: true });
for (const name of ['pyodide.js', 'pyodide.asm.js', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']) {
  fs.copyFileSync(path.join(runtime, name), path.join(app, 'runtime', name));
}
const files = [];
const examples = path.join(source, 'ejemplos');
for (const folder of fs.readdirSync(examples, { withFileTypes: true }).filter(item => item.isDirectory())) {
  for (const name of fs.readdirSync(path.join(examples, folder.name)).filter(name => name.endsWith('.py'))) {
    files.push({ path: folder.name + '/' + name, text: fs.readFileSync(path.join(examples, folder.name, name), 'utf8') });
  }
}
const { info } = JSON.parse(fs.readFileSync(path.join(runtime, 'pyodide-lock.json'), 'utf8'));
const initial = 'Cadenas/palindromo.py';
if (!files.some(file => file.path === initial)) throw new Error('Falta el ejercicio inicial.');
fs.writeFileSync(path.join(app, 'catalogo.json'), JSON.stringify({ python: info.python, initial, files }));
console.log('Vista previa preparada en ' + destination + ' (' + files.length + ' ejemplos).');
