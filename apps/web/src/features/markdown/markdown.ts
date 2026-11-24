/**
 * Small dependency-free Markdown renderer for board previews.
 *
 * Every literal character is HTML-escaped and only the tags below are emitted,
 * so a collaborative document can never inject script into another viewer's
 * board. URLs are additionally filtered to keep `javascript:`/data payloads
 * out of links and images.
 */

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

function lineAt(lines: string[], index: number): string {
  const line = lines[index];
  if (line === undefined) throw new Error('Markdown renderer reached an invalid line index');
  return line;
}

function startsBlock(line: string): boolean {
  return (
    FENCE.test(line) ||
    RULE.test(line) ||
    HEADING.test(line) ||
    QUOTE.test(line) ||
    UNORDERED.test(line) ||
    ORDERED.test(line)
  );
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

  return blocks.join('\n');
}
