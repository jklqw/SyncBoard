import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type ChangeEvent,
  type RefObject,
} from 'react';
import { cn } from '../../components/ui/cn';
import { CODE_TOKEN_COLORS, tokenizeCode } from '../canvas/utils/codeHighlight';

export interface CodeScrollPosition {
  left: number;
  top: number;
}

/** Map a native caret through a text change. Local edits are already positioned by the browser. */
export function caretAfterValueChange(
  baseline: string,
  next: string,
  caret: number,
  locallyInitiated = false,
): number {
  if (locallyInitiated || baseline === next) return caret;

  let prefix = 0;
  const minLength = Math.min(baseline.length, next.length);
  while (prefix < minLength && baseline[prefix] === next[prefix]) prefix += 1;
  let suffix = 0;
  while (
    suffix < minLength - prefix &&
    baseline[baseline.length - 1 - suffix] === next[next.length - 1 - suffix]
  ) {
    suffix += 1;
  }

  const beforeTail = baseline.length - suffix;
  const afterTail = next.length - suffix;
  return caret <= prefix
    ? caret
    : caret >= beforeTail
      ? afterTail + (caret - beforeTail)
      : afterTail;
}

/** Gutter, highlight layer and textarea must share these or the caret drifts. */
const EDITOR_TYPE = {
  fontSize: '12px',
  lineHeight: 1.5,
  tabSize: 2,
} as const;

interface CodeEditorSurfaceProps {
  value: string;
  language: string;
  onChange?: ((next: string) => void) | undefined;
  readOnly?: boolean;
  autoFocus?: boolean;
  label?: string;
  className?: string;
  scrollRef?: RefObject<HTMLTextAreaElement | null>;
  onScroll?: (position: CodeScrollPosition) => void;
}

/**
 * A highlighted editor surface with a real textarea on top. The textarea text
 * is transparent so native caret, selection and IME behavior are preserved.
 */
export function CodeEditorSurface({
  value,
  language,
  onChange,
  readOnly = false,
  autoFocus = false,
  label = 'Code editor',
  className,
  scrollRef,
  onScroll,
}: CodeEditorSurfaceProps) {
  const localTextareaRef = useRef<HTMLTextAreaElement>(null);
  const textareaRef = scrollRef ?? localTextareaRef;
  const highlightRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const lastValue = useRef(value);
  const localEditValue = useRef<string | null>(null);

  const highlighted = useMemo(() => tokenizeCode(value, language), [value, language]);

  useEffect(() => {
    if (autoFocus && !readOnly) textareaRef.current?.focus();
  }, [autoFocus, readOnly]);

  // Remote CRDT edits change `value` behind the textarea's back. Shift the
  // caret for those edits only: for local keystrokes the browser has already
  // advanced the native caret, and shifting again moves it one extra character.
  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    const before = lastValue.current;
    const localValue = localEditValue.current;
    lastValue.current = value;
    localEditValue.current = null;
    if (!textarea || document.activeElement !== textarea || before === value) return;
    if (localValue === value) return;

    // A local keystroke may have been followed by a remote edit before React
    // rendered. Compare from the local value so only the remote delta shifts.
    const baseline = localValue ?? before;
    const nextCaret = caretAfterValueChange(baseline, value, textarea.selectionStart);
    textarea.setSelectionRange(nextCaret, nextCaret);
  }, [value]);

  const syncScroll = (): void => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    if (highlightRef.current) {
      highlightRef.current.scrollTop = textarea.scrollTop;
      highlightRef.current.scrollLeft = textarea.scrollLeft;
    }
    if (gutterRef.current) gutterRef.current.scrollTop = textarea.scrollTop;
    onScroll?.({ left: textarea.scrollLeft, top: textarea.scrollTop });
  };

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>): void => {
    const next = event.target.value;
    localEditValue.current = next;
    onChange?.(next);
  };

  return (
    <div
      className={cn('relative min-h-0 flex-1 overflow-hidden', className)}
      style={{ background: '#18181B' }}
    >
      <div
        ref={gutterRef}
        aria-hidden="true"
        className="sb-mono pointer-events-none absolute bottom-0 left-0 top-0 w-11 overflow-hidden border-r border-white/5 p-3 pr-2 text-right"
        style={{ color: '#6B7280', ...EDITOR_TYPE }}
      >
        {highlighted.map((_line, index) => (
          <div key={index}>{index + 1}</div>
        ))}
      </div>
      <pre
        ref={highlightRef}
        aria-hidden="true"
        className="sb-mono pointer-events-none absolute bottom-0 left-11 right-0 top-0 m-0 overflow-hidden whitespace-pre p-3"
        style={{ color: '#D4D4D8', ...EDITOR_TYPE }}
      >
        {highlighted.map((tokens, lineIndex) => (
          <span key={lineIndex}>
            {tokens.map((token, column) => (
              <span key={column} style={{ color: CODE_TOKEN_COLORS[token.tone] }}>
                {token.text}
              </span>
            ))}
            {lineIndex < highlighted.length - 1 ? '\n' : null}
          </span>
        ))}
      </pre>
      <textarea
        ref={textareaRef}
        className="sb-code-input sb-mono absolute bottom-0 left-11 right-0 top-0 h-auto w-auto resize-none overflow-auto border-none bg-transparent p-3 outline-none"
        style={EDITOR_TYPE}
        value={value}
        aria-label={label}
        spellCheck={false}
        wrap="off"
        readOnly={readOnly || !onChange}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        onChange={handleChange}
        onScroll={syncScroll}
      />
    </div>
  );
}
