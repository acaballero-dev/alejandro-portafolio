import { columnIsHeader, rowIsHeader } from '@tiptap/pm/tables';
import { borderSides, selectedTableCell, setTableColumnWidth, styleTableCells, tableMove, tableSelection } from './table-editing.js';

const command = (name, label, text = label) => (
  `<button type="button" data-table="${name}" title="${label}" aria-label="${label}">${text}</button>`
);
const move = (axis, direction, label, text) => (
  `<button type="button" data-table-move="${axis}" data-direction="${direction}" title="${label}" aria-label="${label}">${text}</button>`
);

export const tablePanelMarkup = `
  <section class="beta-table-menu" id="beta-table-menu" aria-label="Editar tabla" hidden>
    <div class="beta-table-create" data-table-create>
      <label>Filas <input type="number" min="1" max="40" value="3" data-table-size="rows"></label>
      <label>Columnas <input type="number" min="1" max="12" value="3" data-table-size="cols"></label>
      <label><input type="checkbox" data-table-new-header checked> Cabecera</label>
      ${command('insertTable', 'Insertar tabla')}
    </div>
    <div data-table-edit hidden>
      <div class="beta-table-nav">
        <div role="group" aria-label="Opciones de tabla">
          <button type="button" data-table-tab="structure" aria-pressed="true">Estructura</button>
          <button type="button" data-table-tab="appearance" aria-pressed="false">Aspecto</button>
        </div>
        <p data-table-count></p>
      </div>
      <div class="beta-table-groups" data-table-view="structure">
        <fieldset>
          <legend>Filas</legend>
          ${command('addRowBefore', 'Añadir fila arriba', '+ Arriba')}
          ${command('addRowAfter', 'Añadir fila', '+ Abajo')}
          ${move('row', -1, 'Mover fila arriba', '↑')}
          ${move('row', 1, 'Mover fila abajo', '↓')}
          ${command('deleteRow', 'Eliminar fila', 'Eliminar')}
        </fieldset>
        <fieldset>
          <legend>Columnas</legend>
          ${command('addColumnBefore', 'Añadir columna a la izquierda', '+ Izquierda')}
          ${command('addColumnAfter', 'Añadir columna', '+ Derecha')}
          ${move('column', -1, 'Mover columna a la izquierda', '←')}
          ${move('column', 1, 'Mover columna a la derecha', '→')}
          ${command('deleteColumn', 'Eliminar columna', 'Eliminar')}
        </fieldset>
        <fieldset>
          <legend>Cabeceras</legend>
          ${command('toggleHeaderRow', 'Primera fila como cabecera', 'Primera fila')}
          ${command('toggleHeaderColumn', 'Primera columna como cabecera', 'Primera columna')}
          ${command('toggleHeaderCell', 'Selección como cabecera', 'Selección')}
        </fieldset>
        <fieldset class="beta-table-cells">
          <legend>Celdas</legend>
          ${command('mergeCells', 'Combinar celdas', 'Combinar')}
          ${command('splitCell', 'Dividir celda', 'Dividir')}
          <p>Arrastra entre celdas para combinarlas.</p>
        </fieldset>
        <fieldset>
          <legend>Tabla</legend>
          ${command('deleteTable', 'Eliminar tabla')}
        </fieldset>
      </div>
      <div class="beta-table-groups" data-table-view="appearance" hidden>
        <div class="beta-table-scope">
          <label>Aplicar a
            <select data-table-scope>
              <option value="cells">Celdas seleccionadas</option>
              <option value="row">Fila</option>
              <option value="column">Columna</option>
              <option value="table">Toda la tabla</option>
            </select>
          </label>
        </div>
        <fieldset>
          <legend>Colores</legend>
          <label>Fondo <input type="color" value="#27272a" data-table-color="backgroundColor"></label>
          <label>Texto <input type="color" value="#fafafa" data-table-color="color"></label>
          <button type="button" data-table-reset="colors">Restablecer colores</button>
        </fieldset>
        <fieldset>
          <legend>Alineación</legend>
          <label>Horizontal
            <select data-table-style="align" aria-label="Alineación horizontal">
              <option value="">Predeterminada</option>
              <option value="left">Izquierda</option>
              <option value="center">Centro</option>
              <option value="right">Derecha</option>
            </select>
          </label>
          <label>Vertical
            <select data-table-style="verticalAlign" aria-label="Alineación vertical">
              <option value="">Predeterminada</option>
              <option value="top">Arriba</option>
              <option value="middle">Centro</option>
              <option value="bottom">Abajo</option>
            </select>
          </label>
        </fieldset>
        <fieldset>
          <legend>Bordes</legend>
          <label>Trazo
            <select data-table-border="style">
              <option value="solid">Continuo</option>
              <option value="dashed">Guiones</option>
              <option value="dotted">Puntos</option>
              <option value="double">Doble</option>
              <option value="none">Sin bordes</option>
            </select>
          </label>
          <label>Grosor <input type="number" min="1" max="8" value="1" data-table-border="width"> px</label>
          <label>Color del borde <input type="color" value="#94a3b8" data-table-border="color"></label>
          <button type="button" data-table-border="apply">Aplicar bordes</button>
          <button type="button" data-table-reset="border">Restablecer bordes</button>
        </fieldset>
        <fieldset>
          <legend>Tamaño</legend>
          <label>Ancho de columna <input type="number" min="50" max="1000" placeholder="Auto" data-table-dimension="width"> px</label>
          <label>Alto mínimo de fila <input type="number" min="20" max="600" placeholder="Auto" data-table-dimension="height"> px</label>
          <label>Relleno de celda <input type="number" min="0" max="36" placeholder="Auto" data-table-dimension="padding"> px</label>
        </fieldset>
      </div>
    </div>
  </section>`;

function boundedNumber(input, fallback) {
  if (input.value === '') return fallback;
  return Math.min(Number(input.max), Math.max(Number(input.min), Math.round(input.valueAsNumber)));
}

function swatchColor(value, fallback) {
  if (/^#[a-f\d]{6}$/i.test(value)) return value;
  const rgb = value?.match(/^rgb\((\d+), (\d+), (\d+)\)$/i);
  return rgb ? '#' + rgb.slice(1).map(channel => Number(channel).toString(16).padStart(2, '0')).join('') : fallback;
}

const pixels = (value) => /^\d+px$/.test(value) ? parseInt(value, 10) : '';

export function bindTablePanel(panel, toggle, getEditor, refreshSelection) {
  const query = (selector) => panel.querySelector(selector);
  const create = query('[data-table-create]');
  const edit = query('[data-table-edit]');
  const scope = query('[data-table-scope]');
  const count = query('[data-table-count]');
  const commandButtons = [...edit.querySelectorAll('[data-table]')];
  const moveButtons = [...edit.querySelectorAll('[data-table-move]')];
  const styleFields = [...edit.querySelectorAll('[data-table-style]')];
  const colorFields = [...edit.querySelectorAll('[data-table-color]')];
  const dimensionFields = [...edit.querySelectorAll('[data-table-dimension]')];
  const tabs = [...edit.querySelectorAll('[data-table-tab]')];
  const views = [...edit.querySelectorAll('[data-table-view]')];
  let lastState = null;
  let editingTable = false;

  function refresh(force = false) {
    if (panel.hidden) return;
    const editor = getEditor();
    const state = editor?.state ?? null;
    if (!force && lastState === state) return;
    lastState = state;
    const rect = tableSelection(editor);
    if (!rect && editingTable) {
      setOpen(false);
      return;
    }
    editingTable = Boolean(rect);
    create.hidden = Boolean(rect);
    edit.hidden = !rect;
    if (!rect) return;
    const { map, table, left } = rect;
    const { attrs, type } = selectedTableCell(rect);
    count.textContent = `${map.height} ${map.height === 1 ? 'fila' : 'filas'} · ${map.width} ${map.width === 1 ? 'columna' : 'columnas'}`;
    const can = editor.can();
    const headers = {
      toggleHeaderRow: rowIsHeader(map, table, 0),
      toggleHeaderColumn: columnIsHeader(map, table, 0),
      toggleHeaderCell: type.name === 'tableHeader',
    };
    commandButtons.forEach(button => {
      const name = button.dataset.table;
      button.disabled = !can[name]();
      if (name in headers) button.setAttribute('aria-pressed', String(headers[name]));
    });
    moveButtons.forEach(button => {
      const move = tableMove(editor, button.dataset.tableMove, Number(button.dataset.direction));
      button.disabled = !move?.(state);
    });
    styleFields.forEach(field => { field.value = attrs[field.dataset.tableStyle] || ''; });
    colorFields.forEach(field => {
      if (field !== document.activeElement) field.value = swatchColor(attrs[field.dataset.tableColor], field.defaultValue);
    });
    const colOffset = map.findCell(map.map[rect.top * map.width + left]).left;
    const dimensions = { width: attrs.colwidth?.[left - colOffset] || '', height: pixels(attrs.height), padding: pixels(attrs.padding) };
    dimensionFields.forEach(field => {
      if (field !== document.activeElement) field.value = dimensions[field.dataset.tableDimension];
    });
  }

  function setOpen(open) {
    panel.hidden = !open;
    if (!open) editingTable = false;
    toggle.setAttribute('aria-expanded', String(open));
    refresh(true);
    refreshSelection();
  }

  toggle.addEventListener('mousedown', event => event.preventDefault());
  toggle.addEventListener('click', () => setOpen(panel.hidden));
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    setOpen(false);
    toggle.focus();
  });
  panel.addEventListener('mousedown', event => { if (event.target.closest('button')) event.preventDefault(); });
  panel.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const { table, tableTab, tableMove: axis, direction, tableBorder, tableReset } = button.dataset;
    if (tableTab) {
      tabs.forEach(tab => tab.setAttribute('aria-pressed', String(tab === button)));
      views.forEach(view => { view.hidden = view.dataset.tableView !== tableTab; });
      return;
    }
    const editor = getEditor(table === 'insertTable');
    if (!editor) return;
    if (table === 'insertTable' && !tableSelection(editor)) {
      editor.chain().focus().insertTable({
        rows: boundedNumber(query('[data-table-size="rows"]'), 3),
        cols: boundedNumber(query('[data-table-size="cols"]'), 3),
        withHeaderRow: query('[data-table-new-header]').checked,
      }).run();
    } else if (table && tableSelection(editor)) {
      editor.chain().focus()[table]().run();
    } else if (axis) {
      tableMove(editor, axis, Number(direction))?.(editor.state, editor.view.dispatch);
    } else if (tableBorder || tableReset) {
      const style = query('[data-table-border="style"]').value;
      const width = boundedNumber(query('[data-table-border="width"]'), 1);
      const color = query('[data-table-border="color"]').value;
      const border = tableReset === 'border' ? null : style === 'none' ? 'hidden' : `${width}px ${style} ${color}`;
      const changes = tableReset === 'colors'
        ? { backgroundColor: null, customFill: false, color: null }
        : Object.fromEntries(borderSides.map(side => [side, border]));
      styleTableCells(editor, scope.value, changes);
    }
    refresh(true);
  });
  panel.addEventListener('change', ({ target }) => {
    const { tableStyle, tableColor, tableDimension } = target.dataset;
    const editor = getEditor();
    if (!editor) return;
    if (tableStyle) styleTableCells(editor, scope.value, { [tableStyle]: target.value || null });
    if (tableColor) {
      const changes = tableColor === 'backgroundColor'
        ? { backgroundColor: target.value, customFill: true }
        : { color: target.value };
      styleTableCells(editor, scope.value, changes);
    }
    if (tableDimension) {
      const value = boundedNumber(target, 0);
      if (tableDimension === 'width') setTableColumnWidth(editor, value);
      else styleTableCells(editor, tableDimension === 'height' ? 'row' : scope.value, {
        [tableDimension]: target.value === '' ? null : `${value}px`,
      });
      if (target.value !== '') target.value = value;
    }
    refresh(true);
  });
  return { refresh, setOpen };
}
