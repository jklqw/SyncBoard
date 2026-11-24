import * as Y from 'yjs';
import {
  buildCodeBoardState,
  buildMarkdownBoardState,
  CODE_META_ROOT,
  CODE_TEXT_ROOT,
  DEFAULT_CODE_LANGUAGE,
  DEFAULT_MARKDOWN_LANGUAGE,
  copyCodeBoardRoots,
} from './templates';

describe('buildCodeBoardState', () => {
  it('seeds a collaborative text root and editor metadata', () => {
    const doc = new Y.Doc();
    Y.applyUpdate(doc, new Uint8Array(buildCodeBoardState()));

    expect(doc.getText(CODE_TEXT_ROOT).toString()).toBe('');
    expect(doc.getMap(CODE_META_ROOT).get('language')).toBe(DEFAULT_CODE_LANGUAGE);
    expect(doc.getMap(CODE_META_ROOT).get('title')).toBe('Code board');
  });

  it('seeds markdown boards with the preview language', () => {
    const doc = new Y.Doc();
    Y.applyUpdate(doc, new Uint8Array(buildMarkdownBoardState()));

    expect(doc.getText(CODE_TEXT_ROOT).toString()).toBe('');
    expect(doc.getMap(CODE_META_ROOT).get('language')).toBe(DEFAULT_MARKDOWN_LANGUAGE);
    expect(doc.getMap(CODE_META_ROOT).get('title')).toBe('Markdown board');
  });

  it('replaces live code and metadata when a snapshot is restored', () => {
    const snapshot = new Y.Doc();
    const sourceText = snapshot.getText(CODE_TEXT_ROOT);
    const sourceMeta = snapshot.getMap<string>(CODE_META_ROOT);
    sourceText.insert(0, 'const answer = 42;');
    sourceMeta.set('language', 'typescript');
    sourceMeta.set('title', 'Original');

    const live = new Y.Doc();
    const liveText = live.getText(CODE_TEXT_ROOT);
    const liveMeta = live.getMap<string>(CODE_META_ROOT);
    liveText.insert(0, 'const changed = 7;\n// extra');
    liveMeta.set('language', 'python');
    liveMeta.set('title', 'Changed');
    liveMeta.set('stale', 'value');

    live.transact(() => copyCodeBoardRoots(live, snapshot), 'test-restore');

    expect(liveText.toString()).toBe('const answer = 42;');
    expect(liveMeta.toJSON()).toEqual({ language: 'typescript', title: 'Original' });
  });
});
