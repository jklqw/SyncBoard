import * as decoding from 'lib0/decoding';
import * as Y from 'yjs';
import { describe, expect, it } from 'vitest';
import { buildSyncStep2Reply } from './YjsWebSocketProvider';

describe('buildSyncStep2Reply', () => {
  it('frames only the CRDT diff with one MSG_SYNC envelope', () => {
    const doc = new Y.Doc();
    doc.getText('code').insert(0, 'const answer = 42;');

    const frame = buildSyncStep2Reply(doc, Y.encodeStateVector(new Y.Doc()));
    expect(frame).not.toBeNull();

    const decoder = decoding.createDecoder(frame!);
    expect(decoding.readVarUint(decoder)).toBe(0); // MSG_SYNC
    expect(decoding.readVarUint(decoder)).toBe(1); // syncStep2
    const payload = decoding.readVarUint8Array(decoder);
    expect(decoding.hasContent(decoder)).toBe(false);

    const target = new Y.Doc();
    Y.applyUpdate(target, payload); // must be a valid Yjs update, not an awareness frame
    expect(target.getText('code').toString()).toBe('const answer = 42;');
  });

  it('returns null when the peer already has everything', () => {
    const doc = new Y.Doc();
    doc.getMap('codeMeta').set('language', 'typescript');
    expect(buildSyncStep2Reply(doc, Y.encodeStateVector(doc))).toBeNull();
  });
});
