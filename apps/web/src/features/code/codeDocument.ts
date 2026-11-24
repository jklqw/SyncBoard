import type * as Y from 'yjs';

export const CODE_TEXT_ROOT = 'code';
export const CODE_META_ROOT = 'codeMeta';
export const DEFAULT_CODE_LANGUAGE = 'typescript';
export const DEFAULT_CODE_TITLE = 'Code board';
export const DEFAULT_MARKDOWN_LANGUAGE = 'markdown';
export const DEFAULT_MARKDOWN_TITLE = 'Markdown board';

export interface CodeDocumentState {
  text: string;
  language: string;
  title: string;
}

export interface TextEdit {
  prefix: number;
  removed: number;
  inserted: string;
}

/** Minimal single-range edit turning `before` into `after`. */
export function diffTextChange(before: string, after: string): TextEdit {
  let prefix = 0;
  const minLength = Math.min(before.length, after.length);
  while (prefix < minLength && before[prefix] === after[prefix]) prefix += 1;

  let suffix = 0;
  while (
    suffix < minLength - prefix &&
    before[before.length - 1 - suffix] === after[after.length - 1 - suffix]
  ) {
    suffix += 1;
  }

  return {
    prefix,
    removed: before.length - prefix - suffix,
    inserted: after.slice(prefix, after.length - suffix),
  };
}

/** Apply a textarea edit to a Y.Text without replacing the whole document. */
export function applyCodeTextChange(text: Y.Text, before: string, after: string): void {
  if (before === after) return;
  const edit = diffTextChange(before, after);
  if (edit.removed > 0) text.delete(edit.prefix, edit.removed);
  if (edit.inserted.length > 0) text.insert(edit.prefix, edit.inserted);
}

export function readCodeDocument(
  text: Y.Text,
  meta: Y.Map<string>,
  defaults: Pick<CodeDocumentState, 'language' | 'title'> = {
    language: DEFAULT_CODE_LANGUAGE,
    title: DEFAULT_CODE_TITLE,
  },
): CodeDocumentState {
  return {
    text: text.toString(),
    language: String(meta.get('language') ?? defaults.language),
    title: String(meta.get('title') ?? defaults.title),
  };
}
