import { describe, expect, it } from 'vitest';
import { caretAfterValueChange } from './CodeEditorSurface';

describe('caretAfterValueChange', () => {
  it('keeps the native caret for local edits', () => {
    expect(caretAfterValueChange('abcd', 'abZcd', 3, true)).toBe(3);
  });

  it('shifts the caret for remote edits before it but keeps insertion-point boundaries', () => {
    expect(caretAfterValueChange('abcd', 'abZcd', 3)).toBe(4);
    expect(caretAfterValueChange('abcd', 'abZcd', 2)).toBe(2);
  });

  it('leaves the caret alone for remote edits after it', () => {
    expect(caretAfterValueChange('abcd', 'abcZd', 1)).toBe(1);
  });
});
