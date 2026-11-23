import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, Copy, History, MessageCircle, Presentation, Share2 } from 'lucide-react';
import type { BoardSummary, Role } from '@syncboard/shared';
import { boardsApi } from '../../app/api';
import { Avatar, Badge, IconButton } from '../../components/ui';
import { useUiStore } from '../../stores/useUiStore';
import type { Camera } from '../../stores/useViewportStore';
import { useCollab } from '../collab/CollabProvider';
import { CommentsPanel } from '../canvas/CommentsPanel';
import { VersionHistoryDrawer } from '../canvas/VersionHistoryDrawer';
import { ShareModal } from '../dashboard/ShareModal';
import { CodeEditorSurface, type CodeScrollPosition } from './CodeEditorSurface';
import { CODE_LANGUAGES } from './languages';
import { useCodeBoardDocument } from './useCodeBoardDocument';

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

interface CodeBoardWorkspaceProps {
  board: BoardSummary;
  watching: boolean;
  onBoardChange: (board: BoardSummary) => void;
}

export function CodeBoardWorkspace({ board, watching, onBoardChange }: CodeBoardWorkspaceProps) {
  const { canWrite, role, peers, presenter, status, setPresenting, broadcastViewport } =
    useCollab();
  const { state, setText, setLanguage, setTitle } = useCodeBoardDocument(canWrite);
  const modal = useUiStore((store) => store.modal);
  const openModal = useUiStore((store) => store.openModal);
  const closeModal = useUiStore((store) => store.closeModal);
  const showToast = useUiStore((store) => store.showToast);
  const syncStatus = useUiStore((store) => store.syncStatus);
  const presenting = useUiStore((store) => store.presenting);
  const followingName = useUiStore((store) => store.followingName);
  const setFollowingName = useUiStore((store) => store.setFollowingName);
  const [boardTitle, setBoardTitle] = useState(board.title);
  const titleRef = useRef(board.title);
  const editorScrollRef = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState(false);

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

  const copyCode = (): void => {
    void navigator.clipboard.writeText(state.text).then(() => setCopied(true));
  };

  // Code boards reuse the canvas presentation channel: x/y carry the editor's
  // scroll offsets so followers land on the same lines immediately.
  const viewportFromScroll = useCallback((): Camera => {
    const textarea = editorScrollRef.current;
    return { x: textarea?.scrollLeft ?? 0, y: textarea?.scrollTop ?? 0, scale: 1 };
  }, []);

  const handleEditorScroll = useCallback(
    ({ left, top }: CodeScrollPosition) => {
      broadcastViewport({ x: left, y: top, scale: 1 });
    },
    [broadcastViewport],
  );

  useEffect(() => {
    if (!followingName || presenting || !presenter?.viewport) return;
    const textarea = editorScrollRef.current;
    if (!textarea) return;
    textarea.scrollLeft = presenter.viewport.x;
    textarea.scrollTop = presenter.viewport.y;
  }, [followingName, presenter?.viewport, presenting]);

  const togglePresenting = (): void => {
    setPresenting(!presenting, viewportFromScroll());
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

      <main className="mx-auto flex min-h-0 w-full max-w-[1200px] flex-1 flex-col gap-3 p-5">
        <section className="sb-panel flex min-h-0 flex-1 flex-col overflow-hidden p-0">
          <div className="flex items-center gap-2 border-b px-3 py-2">
            <input
              className="min-w-0 flex-1 border-none bg-transparent text-[13px] font-medium outline-none disabled:opacity-70"
              value={state.title}
              disabled={!canWrite}
              placeholder="Code document title"
              aria-label="Code document title"
              onChange={(event) => setTitle(event.target.value)}
            />
            <select
              className="sb-input h-7 w-auto flex-none py-0 text-[11px]"
              value={state.language}
              disabled={!canWrite}
              aria-label="Code language"
              onChange={(event) => setLanguage(event.target.value)}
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
              onClick={copyCode}
            >
              <Copy size={12} className="mr-1 inline" />
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <CodeEditorSurface
            value={state.text}
            language={state.language}
            label="Code board editor"
            autoFocus={canWrite}
            readOnly={!canWrite}
            onChange={canWrite ? setText : undefined}
            scrollRef={editorScrollRef}
            onScroll={handleEditorScroll}
          />
        </section>
        <p className="text-[11px]" style={{ color: 'var(--sb-secondary)' }}>
          Edits are shared live with everyone who has access. Share a watch link for read-only
          viewing, or grant edit access to a registered collaborator.
        </p>
      </main>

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
