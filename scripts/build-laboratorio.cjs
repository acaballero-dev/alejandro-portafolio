const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = path.join(root, 'laboratorio-python');

function buildLaboratorio(site) {
  const app = path.join(site, 'pc-virtual');
  const engine = path.join(app, 'engine');
  fs.rmSync(app, { recursive: true, force: true });
  fs.mkdirSync(engine, { recursive: true });
  for (const name of ['index.html', 'desktop.css', 'desktop.js', 'execution.js', 'editor.js', 'windows.js', 'pdf-viewer.css', 'pdf-viewer.js', 'assets', 'licencias']) {
    fs.cpSync(path.join(source, name), path.join(app, name), { recursive: true });
  }
  fs.copyFileSync(path.join(root, 'assets', 'icons', 'notepad.png'), path.join(app, 'assets', 'notepad.png'));
  for (const name of ['engine.html', 'engine.js', 'python-worker.js', 'web_backend.py', 'vendor']) {
    fs.cpSync(path.join(source, name), path.join(engine, name), { recursive: true });
  }

  // Keep the interpreter in the same path as the sandbox and its static resources.
  const runtime = path.dirname(require.resolve('pyodide/package.json'));
  fs.mkdirSync(path.join(engine, 'runtime'), { recursive: true });
  for (const name of ['pyodide.js', 'pyodide.asm.js', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']) {
    fs.copyFileSync(path.join(runtime, name), path.join(engine, 'runtime', name));
  }

  const pdfPackage = path.dirname(require.resolve('pdfjs-dist/package.json'));
  const pdfRuntime = path.join(app, 'pdf-runtime');
  fs.mkdirSync(pdfRuntime, { recursive: true });
  for (const name of ['pdf.min.mjs', 'pdf.worker.min.mjs']) {
    fs.copyFileSync(path.join(pdfPackage, 'legacy', 'build', name), path.join(pdfRuntime, name));
  }
  for (const name of ['cmaps', 'iccs', 'standard_fonts', 'wasm']) {
    fs.cpSync(path.join(pdfPackage, name), path.join(pdfRuntime, name), { recursive: true });
  }
  fs.copyFileSync(path.join(pdfPackage, 'LICENSE'), path.join(app, 'licencias', 'PDF.js.txt'));

  const catalog = JSON.parse(fs.readFileSync(path.join(source, 'catalogo.json'), 'utf8'));
  const { info } = JSON.parse(fs.readFileSync(path.join(runtime, 'pyodide-lock.json'), 'utf8'));
  fs.writeFileSync(path.join(app, 'catalogo.json'), JSON.stringify({ ...catalog, python: info.python }));
}

module.exports = { buildLaboratorio };
if (require.main === module) buildLaboratorio(path.join(root, 'public'));
