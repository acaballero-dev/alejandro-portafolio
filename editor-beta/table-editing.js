import { isInTable, moveTableColumn, moveTableRow, selectedRect } from '@tiptap/pm/tables';

export const borderSides = ['borderTop', 'borderRight', 'borderBottom', 'borderLeft'];

export function tableSelection(editor) {
  if (editor && !editor.isDestroyed && isInTable(editor.state)) return selectedRect(editor.state);
  return null;
}

export function selectedTableCell({ table, map, top, left }) {
  return table.nodeAt(map.map[top * map.width + left]);
}

function tableCells(rect, scope) {
  const { map, table } = rect;
  const allRows = scope === 'table' || scope === 'column';
  const allColumns = scope === 'table' || scope === 'row';
  const left = allColumns ? 0 : rect.left;
  const right = allColumns ? map.width : rect.right;
  const top = allRows ? 0 : rect.top;
  const bottom = allRows ? map.height : rect.bottom;
  const offsets = new Set();
  for (let row = top; row < bottom; row++) {
    for (let col = left; col < right; col++) offsets.add(map.map[row * map.width + col]);
  }
  return [...offsets].map(offset => ({ offset, cell: table.nodeAt(offset) })).filter(({ cell }) => cell);
}

export function styleTableCells(editor, scope, changes) {
  const rect = tableSelection(editor);
  if (!rect) return;
  const { tr } = editor.state;
  for (const { offset, cell } of tableCells(rect, scope)) {
    const pos = rect.tableStart + offset;
    tr.setNodeMarkup(pos, null, { ...cell.attrs, ...changes });
    if ('align' in changes) {
      cell.descendants((node, childOffset) => {
        if (node.type.name === 'table') return false;
        if (node.attrs.textAlign) {
          tr.setNodeMarkup(pos + 1 + childOffset, null, { ...node.attrs, textAlign: null });
        }
      });
    }
  }
  if (tr.docChanged) editor.view.dispatch(tr);
}

export function setTableColumnWidth(editor, width) {
  const rect = tableSelection(editor);
  if (!rect) return;
  const { tr } = editor.state;
  for (const { offset, cell } of tableCells(rect, 'column')) {
    const bounds = rect.map.findCell(offset);
    const colwidth = Array.from({ length: cell.attrs.colspan }, (_, column) => {
      const logicalColumn = bounds.left + column;
      return logicalColumn >= rect.left && logicalColumn < rect.right ? width : (cell.attrs.colwidth?.[column] ?? 0);
    });
    tr.setNodeMarkup(rect.tableStart + offset, null, {
      ...cell.attrs,
      colwidth: colwidth.some(Boolean) ? colwidth : null,
    });
  }
  if (tr.docChanged) editor.view.dispatch(tr);
}

export function tableMove(editor, axis, direction) {
  const rect = tableSelection(editor);
  if (!rect) return null;
  const column = axis === 'column';
  const from = column ? rect.left : rect.top;
  const end = column ? rect.right : rect.bottom;
  const limit = column ? rect.map.width : rect.map.height;
  const to = from + direction;
  if (end !== from + 1 || to < 0 || to >= limit) return null;
  const move = column ? moveTableColumn : moveTableRow;
  return move({ from, to });
}

export { fillInk as tableFillInk } from './document.js';
