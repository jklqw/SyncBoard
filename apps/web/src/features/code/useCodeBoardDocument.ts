import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCollab } from '../collab/CollabProvider';
import { LOCAL_ORIGIN } from '../collab/types';
import {
  applyCodeTextChange,
  CODE_META_ROOT,
  CODE_TEXT_ROOT,
  DEFAULT_CODE_LANGUAGE,
  DEFAULT_CODE_TITLE,
  readCodeDocument,
  type CodeDocumentState,
} from './codeDocument';

export interface CodeBoardDocument {
  state: CodeDocumentState;
  setText: (next: string) => void;
  setLanguage: (next: string) => void;
  setTitle: (next: string) => void;
}

export function useCodeBoardDocument(
  canWrite: boolean,
  defaults: Pick<CodeDocumentState, 'language' | 'title'> = {
    language: DEFAULT_CODE_LANGUAGE,
    title: DEFAULT_CODE_TITLE,
  },
): CodeBoardDocument {
  const { doc } = useCollab();
  const text = useMemo(() => doc.getText(CODE_TEXT_ROOT), [doc]);
  const meta = useMemo(() => doc.getMap<string>(CODE_META_ROOT), [doc]);
  const { language, title } = defaults;

  const read = useCallback(
    () => readCodeDocument(text, meta, { language, title }),
    [text, meta, language, title],
  );
  const [state, setState] = useState<CodeDocumentState>(read);
  const stateRef = useRef(state);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const sync = (): void => {
      const next = read();
      stateRef.current = next;
      setState(next);
    };
    sync();
    text.observe(sync);
    meta.observe(sync);
    return () => {
      text.unobserve(sync);
      meta.unobserve(sync);
    };
  }, [text, meta, read]);

  useEffect(() => {
    if (!canWrite) return;
    doc.transact(() => {
      if (!meta.has('language')) meta.set('language', language);
      if (!meta.has('title')) meta.set('title', title);
    }, LOCAL_ORIGIN);
  }, [canWrite, doc, meta, language, title]);

  const setText = useCallback(
    (next: string) => {
      if (!canWrite) return;
      const before = stateRef.current.text;
      if (before === next) return;
      stateRef.current = { ...stateRef.current, text: next };
      setState(stateRef.current);
      doc.transact(() => applyCodeTextChange(text, before, next), LOCAL_ORIGIN);
    },
    [canWrite, doc, text],
  );

  const setField = useCallback(
    (key: 'language' | 'title', value: string) => {
      if (!canWrite || stateRef.current[key] === value) return;
      stateRef.current = { ...stateRef.current, [key]: value };
      setState(stateRef.current);
      doc.transact(() => meta.set(key, value), LOCAL_ORIGIN);
    },
    [canWrite, doc, meta],
  );

  const setLanguage = useCallback((next: string) => setField('language', next), [setField]);
  const setTitle = useCallback((next: string) => setField('title', next), [setField]);

  return useMemo(
    () => ({ state, setText, setLanguage, setTitle }),
    [state, setText, setLanguage, setTitle],
  );
}
