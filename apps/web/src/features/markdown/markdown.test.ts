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

  it('renders inline and display math with common TeX constructs', () => {
    const html = renderMarkdown(
      'Euler: $e^{i\\pi}+1=0$.\n\n$$\\frac{a}{b}+\\sqrt{x} \\leq \\infty$$',
    );
    expect(html).toContain('<span class="sb-math-inline">');
    expect(html).toContain('<sup>iπ</sup>');
    expect(html).toContain('π');
    expect(html).toContain('<div class="sb-math-block">');
    expect(html).toContain('<span class="sb-math-frac">');
    expect(html).toContain('<span class="sb-math-sqrt">');
    expect(html).toContain('≤');
    expect(html).toContain('∞');

    const inlineDisplay = renderMarkdown('Value $$x^2$$ here');
    expect(inlineDisplay).toContain('<div class="sb-math-block">');
    expect(inlineDisplay).toContain('<sup>2</sup>');
  });

  it('renders GFM tables with alignment classes', () => {
    const html = renderMarkdown('| Name | Score |\n| :--- | ----: |\n| Ada | 98 |\n| Lin | 100 |');
    expect(html).toContain('<table><thead><tr><th class="sb-ta-left">Name</th>');
    expect(html).toContain('<th class="sb-ta-right">Score</th>');
    expect(html).toContain('<td class="sb-ta-right">100</td>');
  });
});
