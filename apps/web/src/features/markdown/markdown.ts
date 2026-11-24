/**
 * Collaborative Markdown renderer for board previews.
 *
 * Literal text is always HTML-escaped. Raw HTML is supported only through a
 * small allowlist and the complete fragment is sanitized with DOMPurify before
 * it reaches `dangerouslySetInnerHTML`, so a shared document cannot inject
 * scripts, event handlers or unsafe URLs into another viewer's board.
 *
 * Math uses `$inline$` and `$$display$$` delimiters and is rendered with a
 * small, escape-safe TeX subset (fractions, radicals, scripts, Greek letters
 * and common operators).
 */

import DOMPurify from 'isomorphic-dompurify';

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(raw: string): string | null {
  const url = raw.trim();
  if (!url || /[<>"'\s]/.test(url)) return null;
  if (/^(javascript|data|vbscript|file):/i.test(url)) return null;
  return url;
}

const SAFE_STYLE_PROPERTIES = new Set([
  'background-color',
  'border',
  'border-bottom',
  'border-color',
  'border-left',
  'border-radius',
  'border-right',
  'border-style',
  'border-top',
  'border-width',
  'color',
  'display',
  'font-size',
  'font-style',
  'font-weight',
  'height',
  'letter-spacing',
  'line-height',
  'margin',
  'margin-bottom',
  'margin-left',
  'margin-right',
  'margin-top',
  'max-height',
  'max-width',
  'min-height',
  'min-width',
  'padding',
  'padding-bottom',
  'padding-left',
  'padding-right',
  'padding-top',
  'text-align',
  'text-decoration',
  'vertical-align',
  'white-space',
  'width',
]);

function sanitizeInlineStyle(value: string): string {
  return value
    .split(';')
    .map((declaration) => declaration.trim())
    .filter(Boolean)
    .flatMap((declaration) => {
      const colon = declaration.indexOf(':');
      if (colon < 1) return [];
      const property = declaration.slice(0, colon).trim().toLowerCase();
      const setting = declaration.slice(colon + 1).trim();
      if (!SAFE_STYLE_PROPERTIES.has(property)) return [];
      if (/[<>{}]/.test(setting)) return [];
      if (/url\s*\(|expression\s*\(|@import|javascript:/i.test(setting)) return [];
      return [`${property}: ${setting}`];
    })
    .join('; ');
}

let styleHookRegistered = false;
if (!styleHookRegistered) {
  DOMPurify.addHook('uponSanitizeAttribute', (_node, data) => {
    if (data.attrName === 'style') data.attrValue = sanitizeInlineStyle(data.attrValue);
  });
  styleHookRegistered = true;
}

const SANITIZE_CONFIG = {
  USE_PROFILES: { html: true, mathMl: true },
  ADD_ATTR: ['aria-hidden', 'encoding', 'rel', 'target'],
  FORBID_TAGS: [
    'base',
    'button',
    'embed',
    'form',
    'iframe',
    'input',
    'link',
    'meta',
    'object',
    'script',
    'select',
    'style',
    'textarea',
  ],
  FORBID_ATTR: [
    'formaction',
    'onblur',
    'onclick',
    'onerror',
    'onfocus',
    'onload',
    'onmouseenter',
    'onmouseover',
    'srcdoc',
  ],
};

const MATH_SYMBOLS: Record<string, string> = {
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  epsilon: 'ε',
  varepsilon: 'ε',
  zeta: 'ζ',
  eta: 'η',
  theta: 'θ',
  vartheta: 'ϑ',
  iota: 'ι',
  kappa: 'κ',
  lambda: 'λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  pi: 'π',
  varpi: 'ϖ',
  rho: 'ρ',
  varrho: 'ϱ',
  sigma: 'σ',
  varsigma: 'ς',
  tau: 'τ',
  upsilon: 'υ',
  phi: 'φ',
  varphi: 'φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',
  Gamma: 'Γ',
  Delta: 'Δ',
  Theta: 'Θ',
  Lambda: 'Λ',
  Xi: 'Ξ',
  Pi: 'Π',
  Sigma: 'Σ',
  Upsilon: 'Υ',
  Phi: 'Φ',
  Psi: 'Ψ',
  Omega: 'Ω',
  times: '×',
  div: '÷',
  pm: '±',
  mp: '∓',
  cdot: '⋅',
  ast: '∗',
  star: '⋆',
  circ: '∘',
  bullet: '•',
  leq: '≤',
  le: '≤',
  geq: '≥',
  ge: '≥',
  neq: '≠',
  ne: '≠',
  approx: '≈',
  sim: '∼',
  equiv: '≡',
  propto: '∝',
  ll: '≪',
  gg: '≫',
  infty: '∞',
  partial: '∂',
  nabla: '∇',
  forall: '∀',
  exists: '∃',
  nexists: '∄',
  emptyset: '∅',
  varnothing: '∅',
  sum: '∑',
  prod: '∏',
  int: '∫',
  iint: '∬',
  oint: '∮',
  lim: 'lim',
  log: 'log',
  ln: 'ln',
  exp: 'exp',
  sin: 'sin',
  cos: 'cos',
  tan: 'tan',
  to: '→',
  rightarrow: '→',
  leftarrow: '←',
  leftrightarrow: '↔',
  mapsto: '↦',
  implies: '⇒',
  iff: '⇔',
  in: '∈',
  notin: '∉',
  subset: '⊂',
  supset: '⊃',
  subseteq: '⊆',
  supseteq: '⊇',
  cup: '∪',
  cap: '∩',
  setminus: '∖',
  angle: '∠',
  perp: '⊥',
  parallel: '∥',
  degree: '°',
  prime: '′',
  ell: 'ℓ',
  hbar: 'ℏ',
  Re: 'ℜ',
  Im: 'ℑ',
  aleph: 'ℵ',
  ldots: '…',
  cdots: '⋯',
  vdots: '⋮',
  ddots: '⋱',
  quad: '&nbsp;&nbsp;',
  qquad: '&nbsp;&nbsp;&nbsp;&nbsp;',
  ',': '&thinsp;',
  ';': '&thinsp;',
  '!': '',
  ' ': '&nbsp;',
};

type MathToken =
  | { type: 'text'; value: string }
  | { type: 'command'; name: string }
  | { type: 'open' }
  | { type: 'close' }
  | { type: 'script'; marker: '^' | '_' }
  | { type: 'space' };

function tokenizeMath(source: string): MathToken[] {
  const tokens: MathToken[] = [];
  let buffer = '';
  const flush = (): void => {
    if (buffer) tokens.push({ type: 'text', value: buffer });
    buffer = '';
  };

  for (let index = 0; index < source.length; index += 1) {
    const char = source.charAt(index);
    if (char === '\\') {
      flush();
      const next = source.charAt(index + 1);
      if (!next) {
        tokens.push({ type: 'text', value: '\\' });
        break;
      }
      if (/[A-Za-z]/.test(next)) {
        let name = next;
        index += 1;
        while (/[A-Za-z]/.test(source[index + 1] ?? '')) {
          name += source[index + 1];
          index += 1;
        }
        tokens.push({ type: 'command', name });
      } else {
        tokens.push({
          type: 'text',
          value: MATH_SYMBOLS[next] ?? escapeHtml(next),
        });
        index += 1;
      }
      continue;
    }
    if (char === '{') {
      flush();
      tokens.push({ type: 'open' });
      continue;
    }
    if (char === '}') {
      flush();
      tokens.push({ type: 'close' });
      continue;
    }
    if (char === '^' || char === '_') {
      flush();
      tokens.push({ type: 'script', marker: char });
      continue;
    }
    if (/\s/.test(char)) {
      flush();
      tokens.push({ type: 'space' });
      continue;
    }
    buffer += char;
  }
  flush();
  return tokens;
}

/** Render a constrained TeX expression as styled, escaped HTML. */
function renderExpression(source: string): string {
  const tokens = tokenizeMath(source);
  let position = 0;

  const readLiteralGroup = (): string => {
    if (tokens[position]?.type !== 'open') return readAtom();
    position += 1;
    let depth = 1;
    let html = '';
    while (position < tokens.length && depth > 0) {
      const token = tokens[position];
      if (!token) break;
      position += 1;
      if (token.type === 'open') {
        depth += 1;
        html += '{';
      } else if (token.type === 'close') {
        depth -= 1;
        if (depth > 0) html += '}';
      } else if (token.type === 'text') {
        html += token.value;
      } else if (token.type === 'space') {
        html += ' ';
      } else if (token.type === 'script') {
        html += token.marker;
      }
    }
    return html;
  };

  const readCommand = (name: string): string => {
    const symbol = MATH_SYMBOLS[name];
    if (symbol) return symbol;
    switch (name) {
      case 'frac':
      case 'dfrac':
      case 'tfrac': {
        const numerator = readGroup();
        const denominator = readGroup();
        return `<span class="sb-math-frac"><span class="sb-math-num">${numerator}</span><span class="sb-math-den">${denominator}</span></span>`;
      }
      case 'sqrt': {
        const radicand = readGroup();
        return `<span class="sb-math-sqrt"><span class="sb-math-radical">√</span><span class="sb-math-radicand">${radicand}</span></span>`;
      }
      case 'text':
      case 'mathrm':
      case 'mbox':
        return `<span class="sb-math-text">${readLiteralGroup()}</span>`;
      case 'mathbf':
        return `<strong>${readGroup()}</strong>`;
      case 'mathit':
        return `<em>${readGroup()}</em>`;
      case 'overline':
        return `<span class="sb-math-overline">${readGroup()}</span>`;
      case 'hat':
        return `<span class="sb-math-accent">^</span>${readGroup()}`;
      case 'vec':
        return `<span class="sb-math-accent">→</span>${readGroup()}`;
      case 'left':
      case 'right':
      case 'displaystyle':
      case 'textstyle':
        return '';
      default:
        return `<span class="sb-math-command">\\${escapeHtml(name)}</span>`;
    }
  };

  function readGroup(): string {
    if (tokens[position]?.type !== 'open') return readAtom();
    position += 1;
    let html = '';
    while (position < tokens.length && tokens[position]?.type !== 'close') {
      html += readAtomWithScripts();
    }
    if (tokens[position]?.type === 'close') position += 1;
    return html;
  }

  function readAtom(): string {
    const token = tokens[position];
    if (!token) return '';
    position += 1;
    if (token.type === 'text') return token.value;
    if (token.type === 'space') return '&nbsp;';
    if (token.type === 'command') return readCommand(token.name);
    if (token.type === 'script') return '';
    return readGroupBody();
  }

  function readGroupBody(): string {
    let html = '';
    while (position < tokens.length && tokens[position]?.type !== 'close') {
      html += readAtomWithScripts();
    }
    if (tokens[position]?.type === 'close') position += 1;
    return html;
  }

  function readAtomWithScripts(): string {
    let html = readAtom();
    while (true) {
      const scriptToken = tokens[position];
      if (scriptToken?.type !== 'script') break;
      const marker = scriptToken.marker;
      position += 1;
      const script = readAtom();
      html += marker === '^' ? `<sup>${script}</sup>` : `<sub>${script}</sub>`;
    }
    return html;
  }

  let html = '';
  while (position < tokens.length) html += readAtomWithScripts();
  return html;
}

function renderMath(expression: string, display: boolean): string {
  const inner = renderExpression(expression.trim());
  return display
    ? `<div class="sb-math-block"><span class="sb-math-tex">${inner}</span></div>`
    : `<span class="sb-math-inline"><span class="sb-math-tex">${inner}</span></span>`;
}

function isWordChar(char: string | undefined): boolean {
  return Boolean(char && /[A-Za-z0-9_]/.test(char));
}

interface ParsedLink {
  label: string;
  url: string;
  end: number;
}

function parseLink(source: string, start: number, image: boolean): ParsedLink | null {
  const bracket = start + (image ? 1 : 0);
  if (source[bracket] !== '[') return null;
  const labelStart = bracket + 1;
  const labelEnd = source.indexOf(']', labelStart);
  if (labelEnd === -1 || source[labelEnd + 1] !== '(') return null;
  const urlEnd = source.indexOf(')', labelEnd + 2);
  if (urlEnd === -1) return null;
  return {
    label: source.slice(labelStart, labelEnd),
    url: source.slice(labelEnd + 2, urlEnd),
    end: urlEnd + 1,
  };
}

const INLINE_HTML_TAGS = new Set([
  'a',
  'abbr',
  'b',
  'br',
  'cite',
  'code',
  'del',
  'em',
  'hr',
  'i',
  'img',
  'kbd',
  'mark',
  'q',
  's',
  'small',
  'span',
  'strike',
  'strong',
  'sub',
  'sup',
  'time',
  'u',
  'wbr',
]);
const HTML_TAG = /^<\/?([A-Za-z][A-Za-z0-9-]*)\b[^<>]*>/;

function inline(source: string, depth = 0): string {
  if (depth > 3) return escapeHtml(source);
  let result = '';
  let index = 0;

  const wrap = (marker: string, tag: string): boolean => {
    if (!source.startsWith(marker, index)) return false;
    const end = source.indexOf(marker, index + marker.length);
    if (end === -1 || end === index + marker.length) return false;
    if (marker === '_') {
      if (isWordChar(source[index - 1]) || isWordChar(source[end + marker.length])) return false;
    }
    result += `<${tag}>${inline(source.slice(index + marker.length, end), depth + 1)}</${tag}>`;
    index = end + marker.length;
    return true;
  };

  while (index < source.length) {
    if (source[index] === '`') {
      const end = source.indexOf('`', index + 1);
      if (end !== -1) {
        result += `<code>${escapeHtml(source.slice(index + 1, end))}</code>`;
        index = end + 1;
        continue;
      }
    }

    const htmlTag = HTML_TAG.exec(source.slice(index));
    if (htmlTag && INLINE_HTML_TAGS.has(htmlTag[1]?.toLowerCase() ?? '')) {
      result += htmlTag[0];
      index += htmlTag[0].length;
      continue;
    }

    if (source[index] === '\\' && source[index + 1] === '$') {
      result += '$';
      index += 2;
      continue;
    }

    const image = source.startsWith('![', index);
    if (image || source[index] === '[') {
      const link = parseLink(source, index, image);
      if (link) {
        const url = safeUrl(link.url);
        if (image) {
          result += url
            ? `<img src="${escapeHtml(url)}" alt="${escapeHtml(link.label)}" loading="lazy">`
            : escapeHtml(link.label);
        } else {
          result += url
            ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${inline(link.label, depth + 1)}</a>`
            : inline(link.label, depth + 1);
        }
        index = link.end;
        continue;
      }
    }

    if (source.startsWith('$$', index)) {
      const end = source.indexOf('$$', index + 2);
      if (end > index + 2) {
        result += renderMath(source.slice(index + 2, end), true);
        index = end + 2;
        continue;
      }
    }

    if (source[index] === '$' && source[index + 1] !== '$') {
      let end = -1;
      for (let scan = index + 1; scan < source.length; scan += 1) {
        if (source[scan] === '\\') {
          scan += 1;
          continue;
        }
        if (source[scan] === '$' && source[scan - 1] !== '$' && source[scan + 1] !== '$') {
          end = scan;
          break;
        }
      }
      if (end > index + 1) {
        result += renderMath(source.slice(index + 1, end), false);
        index = end + 1;
        continue;
      }
    }

    if (wrap('**', 'strong') || wrap('~~', 'del') || wrap('*', 'em') || wrap('_', 'em')) {
      continue;
    }

    result += escapeHtml(source.charAt(index));
    index += 1;
  }

  return result;
}

const FENCE = /^\s*```/;
const RULE = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const HEADING = /^\s*(#{1,6})\s+(.*)$/;
const QUOTE = /^\s*>\s?/;
const UNORDERED = /^\s*[-*+]\s+(.*)$/;
const ORDERED = /^\s*\d+[.)]\s+(.*)$/;
const MATH_BLOCK = /^\s*\$\$/;
const HTML_BLOCK =
  /^\s*<\/?(?:address|article|aside|blockquote|caption|center|dd|details|dialog|div|dl|dt|fieldset|figcaption|figure|footer|h[1-6]|header|hgroup|hr|li|main|menu|nav|ol|p|pre|section|summary|table|tbody|td|tfoot|th|thead|tr|ul)\b/i;
const TABLE_SEPARATOR = /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/;

function lineAt(lines: string[], index: number): string {
  const line = lines[index];
  if (line === undefined) throw new Error('Markdown renderer reached an invalid line index');
  return line;
}

function startsBlock(line: string): boolean {
  return (
    FENCE.test(line) ||
    MATH_BLOCK.test(line) ||
    HTML_BLOCK.test(line) ||
    RULE.test(line) ||
    HEADING.test(line) ||
    QUOTE.test(line) ||
    UNORDERED.test(line) ||
    ORDERED.test(line)
  );
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function tableAlignment(spec: string): string {
  if (spec.startsWith(':') && spec.endsWith(':')) return 'sb-ta-center';
  if (spec.endsWith(':')) return 'sb-ta-right';
  if (spec.startsWith(':')) return 'sb-ta-left';
  return '';
}

/** Render a Markdown board document to a sanitized HTML fragment. */
export function renderMarkdown(source: string): string {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const blocks: string[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lineAt(lines, index);
    if (!line.trim()) {
      index += 1;
      continue;
    }

    if (MATH_BLOCK.test(line)) {
      const first = line.trim();
      const closing = first.indexOf('$$', 2);
      if (closing !== -1) {
        blocks.push(renderMath(first.slice(2, closing), true));
        index += 1;
        continue;
      }
      const body = [first.slice(2)];
      index += 1;
      while (index < lines.length) {
        const next = lineAt(lines, index);
        const end = next.indexOf('$$');
        if (end !== -1) {
          body.push(next.slice(0, end));
          index += 1;
          break;
        }
        body.push(next);
        index += 1;
      }
      blocks.push(renderMath(body.join('\n'), true));
      continue;
    }

    if (FENCE.test(line)) {
      const language = line
        .trim()
        .slice(3)
        .trim()
        .replace(/[^a-zA-Z0-9+#-]/g, '');
      const body: string[] = [];
      index += 1;
      while (index < lines.length && !FENCE.test(lineAt(lines, index))) {
        body.push(lineAt(lines, index));
        index += 1;
      }
      if (index < lines.length) index += 1;
      const attribute = language ? ` class="language-${escapeHtml(language)}"` : '';
      blocks.push(`<pre><code${attribute}>${escapeHtml(body.join('\n'))}</code></pre>`);
      continue;
    }

    if (HTML_BLOCK.test(line)) {
      const raw = [line];
      index += 1;
      while (index < lines.length && lineAt(lines, index).trim()) {
        raw.push(lineAt(lines, index));
        index += 1;
      }
      blocks.push(raw.join('\n'));
      continue;
    }

    if (RULE.test(line)) {
      blocks.push('<hr>');
      index += 1;
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      const level = heading[1]?.length ?? 0;
      blocks.push(`<h${level}>${inline(heading[2] ?? '')}</h${level}>`);
      index += 1;
      continue;
    }

    if (QUOTE.test(line)) {
      const quoted: string[] = [];
      while (index < lines.length && QUOTE.test(lineAt(lines, index))) {
        quoted.push(lineAt(lines, index).replace(QUOTE, ''));
        index += 1;
      }
      blocks.push(`<blockquote>${renderMarkdown(quoted.join('\n'))}</blockquote>`);
      continue;
    }

    if (
      index + 1 < lines.length &&
      line.includes('|') &&
      TABLE_SEPARATOR.test(lineAt(lines, index + 1))
    ) {
      const headers = splitTableRow(line);
      const alignments = splitTableRow(lineAt(lines, index + 1));
      index += 2;
      const head = headers
        .map((cell, position) => {
          const alignment = tableAlignment(alignments[position] ?? '');
          const attribute = alignment ? ` class="${alignment}"` : '';
          return `<th${attribute}>${inline(cell)}</th>`;
        })
        .join('');
      const rows: string[] = [];
      while (
        index < lines.length &&
        lineAt(lines, index).includes('|') &&
        lineAt(lines, index).trim()
      ) {
        const cells = splitTableRow(lineAt(lines, index));
        rows.push(
          `<tr>${headers
            .map((_header, position) => {
              const alignment = tableAlignment(alignments[position] ?? '');
              const attribute = alignment ? ` class="${alignment}"` : '';
              return `<td${attribute}>${inline(cells[position] ?? '')}</td>`;
            })
            .join('')}</tr>`,
        );
        index += 1;
      }
      blocks.push(`<table><thead><tr>${head}</tr></thead><tbody>${rows.join('')}</tbody></table>`);
      continue;
    }

    const unordered = UNORDERED.exec(line);
    const ordered = ORDERED.exec(line);
    if (unordered || ordered) {
      const tag = unordered ? 'ul' : 'ol';
      const matcher = unordered ? UNORDERED : ORDERED;
      const items: string[] = [];
      while (index < lines.length) {
        const item = matcher.exec(lineAt(lines, index));
        if (!item) break;
        items.push(`<li>${inline(item[1] ?? '')}</li>`);
        index += 1;
      }
      blocks.push(`<${tag}>${items.join('')}</${tag}>`);
      continue;
    }

    const paragraph = [line];
    index += 1;
    while (
      index < lines.length &&
      lineAt(lines, index).trim() &&
      !startsBlock(lineAt(lines, index))
    ) {
      paragraph.push(lineAt(lines, index));
      index += 1;
    }
    blocks.push(`<p>${paragraph.map(inline).join('<br>')}</p>`);
  }

  return DOMPurify.sanitize(blocks.join('\n'), SANITIZE_CONFIG);
}
