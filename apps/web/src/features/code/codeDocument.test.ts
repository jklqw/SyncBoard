import * as Y from 'yjs';
import { describe, expect, it } from 'vitest';
import { applyCodeTextChange, diffTextChange, readCodeDocument } from './codeDocument';

describe('code document edits', () => {
  it('turns a textarea edit into a minimal Y.Text change', () => {
    const doc = new Y.Doc();
    const text = doc.getText('code');
    text.insert(0, 'const answer = 42;');

    applyCodeTextChange(text, 'const answer = 42;', 'const answer = 43;');
    expect(text.toString()).toBe('const answer = 43;');
  });

  it('preserves unchanged surroundings when inserting and deleting', () => {
    expect(diffTextChange('hello world', 'hello brave world')).toEqual({
      prefix: 6,
      removed: 0,
      inserted: 'brave ',
    });
    expect(diffTextChange('hello brave world', 'hello world')).toEqual({
      prefix: 6,
      removed: 6,
      inserted: '',
    });
  });

  it('reads language and title from the CRDT metadata map', () => {
    const doc = new Y.Doc();
    const text = doc.getText('code');
    const meta = doc.getMap<string>('codeMeta');
    text.insert(0, 'print("hi")');
    meta.set('language', 'python');
    meta.set('title', 'Example');

    expect(readCodeDocument(text, meta)).toEqual({
      text: 'print("hi")',
      language: 'python',
      title: 'Example',
    });
  });
});
