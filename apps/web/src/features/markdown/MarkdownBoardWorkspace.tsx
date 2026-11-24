import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import 'katex/dist/katex.min.css';
import { ChevronLeft, Copy, Eye, History, MessageCircle, Presentation, Share2 } from 'lucide-react';
import type { BoardSummary, Role } from '@syncboard/shared';
import { boardsApi } from '../../app/api';
import { Avatar, Badge, IconButton } from '../../components/ui';
import { useUiStore } from '../../stores/useUiStore';
import type { Camera } from '../../stores/useViewportStore';
import { useCollab } from '../collab/CollabProvider';
import { CommentsPanel } from '../canvas/CommentsPanel';
import { VersionHistoryDrawer } from '../canvas/VersionHistoryDrawer';
import { CodeEditorSurface, type CodeScrollPosition } from '../code/CodeEditorSurface';
import { DEFAULT_MARKDOWN_LANGUAGE, DEFAULT_MARKDOWN_TITLE } from '../code/codeDocument';
import { useCodeBoardDocument } from '../code/useCodeBoardDocument';
import { ShareModal } from '../dashboard/ShareModal';
import { renderMarkdown } from './markdown';

function syncTone(status: string): 'success' | 'warning' | 'danger' | 'neutral' {
  if (status === 'online') return 'success';
  if (status === 'reconnecting' || status === 'connecting') return 'warning';
  if (status === 'offline') return 'danger';
  return 'neutral';
}

function syncLabel(status: string): string {
  if (status === 'online') return 'Connected';
  if (status === 'reconnecting') return 'Reconnecting…';
  if (status === 'connecting') return 'Connecting…';
  return 'Offline';
}

interface MarkdownBoardWorkspaceProps {
  board: BoardSummary;
  watching: boolean;
  onBoardChange: (board: BoardSummary) => void;
}

export function MarkdownBoardWorkspace({
  board,
  watching,
  onBoardChange,
}: MarkdownBoardWorkspaceProps) {
  const { canWrite, role, peers, presenter, status, setPresenting, broadcastViewport } =
    useCollab();
  const { state, setText, setTitle } = useCodeBoardDocument(canWrite, {
    language: DEFAULT_MARKDOWN_LANGUAGE,
    title: DEFAULT_MARKDOWN_TITLE,
  });
  const html = useMemo(() => renderMarkdown(state.text), [state.text]);
  const modal = useUiStore((store) => store.modal);
  const openModal = useUiStore((store) => store.openModal);
  const closeModal = useUiStore((store) => store.closeModal);
  const showToast = useUiStore((store) => store.showToast);
  const syncStatus = useUiStore((store) => store.syncStatus);
  const presenting = useUiStore((store) => store.presenting);
  const followingName = useUiStore((store) => store.followingName);
  const setFollowingName = useUiStore((store) => store.setFollowingName);
  const [boardTitle, setBoardTitle] = useState(board.title);
  const [copied, setCopied] = useState(false);
  const titleRef = useRef(board.title);
  const sourceScrollRef = useRef<HTMLTextAreaElement>(null);
  const previewScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setBoardTitle(board.title);
    titleRef.current = board.title;
  }, [board.title]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const onTitleChange = useCallback(
    async (title: string) => {
      try {
        const updated = await boardsApi.update(board.id, { title });
        onBoardChange(updated);
      } catch (cause) {
        showToast(cause instanceof Error ? cause.message : 'Could not rename board.');
      }
    },
    [board.id, onBoardChange, showToast],
  );

  const commitTitle = (): void => {
    const next = boardTitle.trim() || 'Untitled board';
    setBoardTitle(next);
    if (next === titleRef.current) return;
    titleRef.current = next;
    void onTitleChange(next);
  };

  const copySource = (): void => {
    void navigator.clipboard.writeText(state.text).then(() => setCopied(true));
  };

  // x/y carry scroll offsets in the shared presentation channel: editors share
  // their source position, viewers their preview position.
  const broadcastScroll = useCallback(
    (left: number, top: number) => {
      if (followingName && !presenting) return;
      broadcastViewport({ x: left, y: top, scale: 1 });
    },
    [broadcastViewport, followingName, presenting],
  );

  const handleSourceScroll = useCallback(
    ({ left, top }: CodeScrollPosition) => broadcastScroll(left, top),
    [broadcastScroll],
  );

  const handlePreviewScroll = (): void => {
    if (!canWrite || !previewScrollRef.current) return;
    broadcastScroll(previewScrollRef.current.scrollLeft, previewScrollRef.current.scrollTop);
  };

  useEffect(() => {
    if (!followingName || presenting || !presenter?.viewport) return;
    const source = sourceScrollRef.current;
    const preview = previewScrollRef.current;
    if (source) {
      source.scrollLeft = presenter.viewport.x;
      source.scrollTop = presenter.viewport.y;
    }
    if (preview) {
      preview.scrollLeft = presenter.viewport.x;
      preview.scrollTop = presenter.viewport.y;
    }
  }, [followingName, presenter?.viewport, presenting]);

  const togglePresenting = (): void => {
    const element: HTMLElement | null = canWrite
      ? sourceScrollRef.current
      : previewScrollRef.current;
    const viewport: Camera = {
      x: element?.scrollLeft ?? 0,
      y: element?.scrollTop ?? 0,
      scale: 1,
    };
    setPresenting(!presenting, viewport);
  };

  const others = peers.filter((peer) => peer.user && !peer.watching);

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[var(--sb-canvas)]">
      {watching ? (
        <div
          role="status"
          className="sb-pill pointer-events-none absolute left-1/2 top-[68px] z-30 -translate-x-1/2 px-3 py-1.5 text-[12px]"
        >
          Watching in read-only mode — your cursor is hidden from editors
        </div>
      ) : null}

      <header className="z-20 flex flex-wrap items-center gap-2 border-b px-4 py-2.5">
        <Link to="/" className="sb-icon-btn" aria-label="Back to dashboard">
          <ChevronLeft size={16} />
        </Link>
        <input
          className="min-w-[140px] max-w-[300px] flex-1 border-none bg-transparent px-1 text-[13px] font-medium outline-none disabled:opacity-70"
          value={boardTitle}
          disabled={!canWrite}
          aria-label="Board title"
          onChange={(event) => setBoardTitle(event.target.value)}
          onBlur={commitTitle}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
          }}
        />
        <Badge tone={syncTone(syncStatus || status)}>{syncLabel(syncStatus || status)}</Badge>
        <div className="ml-auto flex items-center gap-1.5">
          <div className="flex items-center pl-1">
            {others.slice(0, 5).map((peer) => (
              <Avatar
                key={peer.clientId}
                name={peer.user?.name ?? 'Peer'}
                color={peer.user?.color}
                size={26}
                className="-ml-1.5 first:ml-0"
                presence="online"
              />
            ))}
            {others.length > 5 ? (
              <span className="sb-mono ml-1 text-[11px] text-[var(--sb-secondary)]">
                +{others.length - 5}
              </span>
            ) : null}
          </div>
          <IconButton
            label={presenting ? 'Stop presenting' : 'Present'}
            icon={<Presentation size={15} />}
            active={presenting}
            disabled={!canWrite}
            onClick={togglePresenting}
          />
          <IconButton
            label="Share"
            icon={<Share2 size={15} />}
            onClick={() => openModal('share')}
          />
          <IconButton
            label="Comments"
            icon={<MessageCircle size={15} />}
            onClick={() => openModal('comments')}
          />
          <IconButton
            label="Version history"
            icon={<History size={15} />}
            onClick={() => openModal('history')}
          />
        </div>
      </header>

      <main className="mx-auto flex min-h-0 w-full max-w-[1400px] flex-1 gap-3 p-5">
        {canWrite ? (
          <section className="sb-panel flex min-h-0 w-1/2 flex-col overflow-hidden p-0">
            <div className="flex items-center gap-2 border-b px-3 py-2">
              <input
                className="min-w-0 flex-1 border-none bg-transparent text-[13px] font-medium outline-none"
                value={state.title}
                placeholder="Markdown document title"
                aria-label="Markdown document title"
                onChange={(event) => setTitle(event.target.value)}
              />
              <button
                type="button"
                className="sb-btn sb-btn--secondary h-7 flex-none px-2 text-[11px]"
                onClick={copySource}
              >
                <Copy size={12} className="mr-1 inline" />
                {copied ? 'Copied' : 'Copy source'}
              </button>
            </div>
            <CodeEditorSurface
              value={state.text}
              language="markdown"
              label="Markdown source editor"
              autoFocus
              readOnly={false}
              onChange={setText}
              scrollRef={sourceScrollRef}
              onScroll={handleSourceScroll}
            />
          </section>
        ) : null}

        <section className="sb-panel flex min-h-0 flex-1 flex-col overflow-hidden p-0">
          <div
            className="flex items-center gap-2 border-b px-4 py-2 text-[12px]"
            style={{ color: 'var(--sb-secondary)' }}
          >
            <Eye size={13} />
            Preview{canWrite ? '' : ' · read-only'}
          </div>
          <div
            ref={previewScrollRef}
            className="min-h-0 flex-1 overflow-auto p-6"
            onScroll={handlePreviewScroll}
          >
            {state.text.trim() ? (
              <article className="sb-markdown" dangerouslySetInnerHTML={{ __html: html }} />
            ) : (
              <p className="text-[13px]" style={{ color: 'var(--sb-secondary)' }}>
                Nothing to preview yet.
              </p>
            )}
          </div>
        </section>
      </main>

      <p className="px-5 pb-3 text-[11px]" style={{ color: 'var(--sb-secondary)' }}>
        {canWrite
          ? 'Markdown, safe HTML and full TeX (KaTeX) math render live here. Use $inline$, $$display$$, \\(inline\\) or \\[display\\]. Edits are shared with everyone who has access.'
          : 'You are viewing the rendered document. Grant edit access to change the Markdown source.'}
      </p>

      {followingName ? (
        <button
          type="button"
          className="sb-panel pointer-events-auto absolute bottom-6 left-1/2 z-30 -translate-x-1/2 px-4 py-2 text-[13px] sb-fade-in"
          onClick={() => setFollowingName(null)}
        >
          Following <strong>{followingName}</strong> — click to stop
        </button>
      ) : null}

      <CommentsPanel
        boardId={board.id}
        role={role as Role}
        open={modal === 'comments'}
        onClose={closeModal}
      />
      <VersionHistoryDrawer
        boardId={board.id}
        open={modal === 'history'}
        canRestore={canWrite}
        onClose={closeModal}
      />
      <ShareModal
        board={board}
        open={modal === 'share'}
        onClose={closeModal}
        onChanged={() => void boardsApi.get(board.id).then(onBoardChange)}
      />
    </div>
  );
}
