const keywords = new Set('and as assert async await break case class continue def del elif else except False finally for from global if import in is lambda match None nonlocal not or pass raise return True try while with yield'.split(' '));
const builtins = new Set('bool dict enumerate float input int len list max min print range reversed round set sorted str sum tuple zip'.split(' '));
const tokens = /(#[^\n]*|(?:[rRbBuUfF]{0,2})(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|\b\d+(?:\.\d+)?\b|[\p{L}_][\p{L}\p{N}_]*)/gu;

export function showSource(target, source) {
  target.replaceChildren();
  const code = document.createElement('code');
  let number = 0, row, offset = 0, named = false;
  function nextLine() {
    row = document.createElement('span');
    row.className = 'code-line';
    row.dataset.line = ++number;
    code.append(row);
  }
  function append(text, style) {
    for (const [index, part] of text.split('\n').entries()) {
      if (index) nextLine();
      if (!part) continue;
      if (style) {
        const span = document.createElement('span');
        span.className = style;
        span.textContent = part;
        row.append(span);
      } else row.append(document.createTextNode(part));
    }
  }
  nextLine();
  const text = source.replace(/\r\n?/g, '\n').replace(/\n$/, '');
  for (const match of text.matchAll(tokens)) {
    append(text.slice(offset, match.index));
    const token = match[0];
    let style = '';
    if (token.startsWith('#')) style = 't-comment';
    else if (/^[rRbBuUfF]{0,2}["']/.test(token)) style = 't-str';
    else if (/^\d/.test(token)) style = 't-num';
    else if (keywords.has(token)) style = 't-key';
    else if (named) style = 't-name';
    else if (builtins.has(token)) style = 't-call';
    named = token === 'def' || token === 'class';
    append(token, style);
    offset = match.index + token.length;
  }
  append(text.slice(offset));
  target.append(code);
  target.scrollTop = target.scrollLeft = 0;
  return number;
}

export function readPython(bytes) {
  const hint = new TextDecoder('latin1').decode(bytes.subarray(0, 300)).split(/\r?\n/, 2)
    .map(line => /^\s*#.*?coding[:=]\s*([-\w.]+)/i.exec(line)?.[1]).find(Boolean);
  try { return new TextDecoder(hint || 'utf-8').decode(bytes); }
  catch { return new TextDecoder().decode(bytes); }
}
