import { describe, expect, it } from 'vitest';
import {
  BOARD_TYPES,
  CreateBoardSchema,
  ElementSchema,
  LIMITS,
  TOOL_IDS,
  canComment,
  canWriteDocument,
  parseElement,
  roleAtLeast,
} from '../src/index';

const base = {
  id: 'el-1',
  x: 0,
  y: 0,
  width: 10,
  height: 10,
  rotation: 0,
  zIndex: 'aV',
  style: { fill: '#fff', stroke: '#18181B', strokeWidth: 1, opacity: 1, roughness: 0 },
  locked: false,
  updatedAt: 1,
};

describe('shared schemas and roles', () => {
  it('parses a valid rectangle and rejects invalid payloads', () => {
    const parsed = ElementSchema.parse({ ...base, type: 'rectangle' });
    expect(parsed.type).toBe('rectangle');
    expect(() =>
      ElementSchema.parse({
        ...base,
        type: 'rectangle',
        style: { ...base.style, opacity: 2 },
      }),
    ).toThrow();
    expect(() => parseElement({ ...base, type: 'unknown' })).toThrow();
  });

  it('validates arrow bindings and point arrays', () => {
    const arrow = parseElement({
      ...base,
      type: 'arrow',
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 10 },
      ],
      startBinding: { elementId: 'r1', anchor: 'right' },
      endBinding: null,
    });
    expect(arrow.type).toBe('arrow');
    if (arrow.type === 'arrow') expect(arrow.startBinding?.anchor).toBe('right');
    expect(() => parseElement({ ...base, type: 'arrow', points: [{ x: 0, y: 0 }] })).toThrow();
  });

  it('parses collaborative code elements and inline image fallbacks', () => {
    const code = parseElement({
      ...base,
      type: 'code',
      text: 'const answer = 42;',
      language: 'typescript',
      title: 'Example',
    });
    expect(code.type).toBe('code');
    if (code.type === 'code') expect(code.language).toBe('typescript');
    expect(() => parseElement({ ...base, type: 'code', text: 'x' })).toThrow();

    const image = parseElement({
      ...base,
      type: 'image',
      src: `data:image/webp;base64,${'A'.repeat(1000)}`,
    });
    expect(image.type).toBe('image');
  });

  it('enforces the role hierarchy', () => {
    expect(roleAtLeast('OWNER', 'EDITOR')).toBe(true);
    expect(roleAtLeast('VIEWER', 'COMMENTER')).toBe(false);
    expect(canWriteDocument('EDITOR')).toBe(true);
    expect(canWriteDocument('COMMENTER')).toBe(false);
    expect(canComment('COMMENTER')).toBe(true);
    expect(canComment('VIEWER')).toBe(false);
  });

  it('exposes protocol limits', () => {
    expect(LIMITS.MAX_WS_FRAME_BYTES).toBe(1024 * 1024);
    expect(LIMITS.CURSOR_HZ).toBe(30);
  });

  it('creates CODE and MARKDOWN boards without offering a code canvas tool', () => {
    expect(BOARD_TYPES).toContain('CODE');
    expect(BOARD_TYPES).toContain('MARKDOWN');
    expect(TOOL_IDS).not.toContain('code');
    expect(CreateBoardSchema.parse({ title: 'Snippets', type: 'CODE' }).type).toBe('CODE');
    expect(CreateBoardSchema.parse({ title: 'Notes', type: 'MARKDOWN' }).type).toBe('MARKDOWN');
    expect(() => CreateBoardSchema.parse({ title: 'Bad', type: 'SNIPPET' })).toThrow();
  });
});
