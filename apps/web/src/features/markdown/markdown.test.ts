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
});
