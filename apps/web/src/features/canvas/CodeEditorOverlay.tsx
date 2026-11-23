import { useMemo, type KeyboardEvent } from 'react';
import type { CodeElement } from '@syncboard/shared';
import { useViewportStore } from '../../stores/useViewportStore';
import { CodeEditorSurface } from '../code/CodeEditorSurface';
import { CODE_LANGUAGES } from '../code/languages';
import { worldToScreen } from './utils/geometry';

interface CodeEditorOverlayProps {
  element: CodeElement;
  onChange: (patch: Partial<Pick<CodeElement, 'text' | 'language' | 'title'>>) => void;
  onClose: () => void;
}

export function CodeEditorOverlay({ element, onChange, onClose }: CodeEditorOverlayProps) {
  const cameraX = useViewportStore((state) => state.x);
  const cameraY = useViewportStore((state) => state.y);
  const cameraScale = useViewportStore((state) => state.scale);
  const camera = useMemo(
    () => ({ x: cameraX, y: cameraY, scale: cameraScale }),
    [cameraX, cameraY, cameraScale],
  );
  const screen = worldToScreen({ x: element.x, y: element.y }, camera);
  const width = Math.max(element.width, 320) * camera.scale;
  const height = Math.max(element.height, 200) * camera.scale;

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    }
  }

  return (
    <div
      className="sb-panel pointer-events-auto absolute z-30 flex flex-col overflow-hidden p-0"
      style={{
        left: screen.x,
        top: screen.y,
        width,
        height,
        transform: `rotate(${element.rotation}deg)`,
        transformOrigin: 'top left',
      }}
      onKeyDown={handleKeyDown}
    >
      <div
        className="flex items-center gap-2 border-b px-2 py-1.5"
        style={{ borderColor: 'var(--sb-line)' }}
      >
        <input
          className="min-w-0 flex-1 border-none bg-transparent text-[12px] font-medium outline-none"
          value={element.title ?? ''}
          placeholder="Snippet title"
          aria-label="Code snippet title"
          onChange={(event) => onChange({ title: event.target.value })}
        />
        <select
          className="sb-input h-7 w-auto flex-none py-0 text-[11px]"
          value={element.language}
          aria-label="Code language"
          onChange={(event) => onChange({ language: event.target.value })}
        >
          {CODE_LANGUAGES.map((language) => (
            <option key={language} value={language}>
              {language}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="sb-btn sb-btn--secondary h-7 flex-none px-2 text-[11px]"
          onClick={() => void navigator.clipboard.writeText(element.text)}
        >
          Copy
        </button>
        <button
          type="button"
          className="sb-icon-btn sb-icon-btn--sm"
          aria-label="Close code editor"
          onClick={onClose}
        >
          ✕
        </button>
      </div>
      <CodeEditorSurface
        value={element.text}
        language={element.language}
        label="Edit code snippet"
        autoFocus
        onChange={(text) => onChange({ text })}
      />
    </div>
  );
}
