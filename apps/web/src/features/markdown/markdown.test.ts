import { describe, expect, it } from 'vitest';
import { renderMarkdown } from './markdown';

describe('renderMarkdown', () => {
  it('renders block structure and inline emphasis', () => {
    const html = renderMarkdown(
      '# Heading\n\nSome **bold** and `code`.\n\n- first\n- second\n\n> quoted',
    );
    expect(html).toContain('<h1>Heading</h1>');
    expect(html).toContain('<strong>bold</strong>');
    expect(html).toContain('<code>code</code>');
    expect(html).toContain('<ul><li>first</li><li>second</li></ul>');
    expect(html).toContain('<blockquote>');
  });

  it('escapes document content so collaborative text cannot inject markup', () => {
    const html = renderMarkdown('<script>alert(1)</script>\n\n[click](javascript:alert(1))');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('href="javascript:');
  });

  it('keeps fenced code literal and allows safe links', () => {
    const html = renderMarkdown('```ts\nconst x = 1 < 2;\n```\n\n[docs](https://example.com)');
    expect(html).toContain('<pre><code class="language-ts">const x = 1 &lt; 2;</code></pre>');
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it('renders safe raw HTML while stripping scripts, handlers and unsafe styles', () => {
    const html = renderMarkdown(
      '<div class="callout"><b>Tip</b> <span style="color: red; background-image: url(javascript:alert(1))">note</span></div>\n\n' +
        '<img src="https://example.com/p.png" onerror="alert(1)">',
    );
    expect(html).toContain('<div class="callout"><b>Tip</b>');
    expect(html).toContain('style="color: red"');
    expect(html).toContain('<img src="https://example.com/p.png"');
    expect(html).not.toContain('onerror');
    expect(html).not.toContain('background-image');
    expect(html).not.toContain('<script');
  });

  it('renders full TeX math with KaTeX layout intact', () => {
    const html = renderMarkdown(
      'Euler: $e^{i\\pi}+1=0$.\n\n$$\\frac{a}{b}+\\sqrt{x} \\leq \\infty$$',
    );
    expect(html).toContain('<span class="sb-math-inline"><span class="katex">');
    expect(html).toContain('<div class="sb-math-block"><span class="katex-display">');
    expect(html).toContain('class="mfrac"');
    expect(html).toContain('class="mord sqrt"');
    expect(html).toContain('class="frac-line"');
    expect(html).toContain('height:');
    expect(html).toContain('\\frac{a}{b}+\\sqrt{x} \\leq \\infty');
    expect(html).not.toContain('sb-math-frac');

    const inlineDisplay = renderMarkdown('Value $$x^2$$ here');
    expect(inlineDisplay).toContain('<div class="sb-math-block">');
    expect(inlineDisplay).toContain('class="katex-display"');
  });

  it('supports Obsidian-style delimiters and multiline blocks', () => {
    const html = renderMarkdown(
      'Inline \\(\\sum_{i=1}^{n} i\\) and then:\n\n\\[\n\\int_0^1 x^2\\,dx\n\\]\n\n$$\n\\begin{matrix}1 & 2 \\\\ 3 & 4\n\\end{matrix}\n$$',
    );
    expect(html.match(/class="sb-math-inline"/g)).toHaveLength(1);
    expect(html.match(/class="sb-math-block"/g)).toHaveLength(2);
    expect(html).toContain('\\sum_{i=1}^{n} i');
    expect(html).toContain('\\int_0^1 x^2\\,dx');
    expect(html).toContain('\\begin{matrix}');
    expect(html).toContain('class="mtable"');
  });

  it('does not let literal placeholder text become rendered math', () => {
    const html = renderMarkdown('SYNCBOARD_MATH_0__');
    expect(html).toContain('SYNCBOARD_MATH_0__');
    expect(html).not.toContain('class="katex"');
  });

  it('renders untrusted TeX commands without creating links or handlers', () => {
    const html = renderMarkdown('$\\href{javascript:alert(1)}{click}$');
    expect(html).toContain('class="katex"');
    expect(html).not.toContain('href="javascript:');
    expect(html).not.toContain('onclick=');
  });

  it('renders GFM tables with alignment classes', () => {
    const html = renderMarkdown('| Name | Score |\n| :--- | ----: |\n| Ada | 98 |\n| Lin | 100 |');
    expect(html).toContain('<table><thead><tr><th class="sb-ta-left">Name</th>');
    expect(html).toContain('<th class="sb-ta-right">Score</th>');
    expect(html).toContain('<td class="sb-ta-right">100</td>');
  });
});
