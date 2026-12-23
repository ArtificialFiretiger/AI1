import { useEffect, useState } from 'react';
import { BookmarkPlus, Play, Trash2, X } from 'lucide-react';
import { getGenreById } from '../data/genres.js';
import { SOUND_KITS } from '../data/channels.js';

function formatTime(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

export default function HistoryDrawer({
  isOpen,
  history,
  activeHistoryId,
  onClose,
  onLoadEntry,
  onBookmarkEntry,
  onDeleteEntry,
  onClearHistory,
  onSnapshotCurrent,
}) {
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setConfirmClear(false);
      return;
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-drawer-title"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col border-l border-line bg-rack shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2
              id="history-drawer-title"
              className="font-display text-lg font-bold text-ink"
            >
              Generation History
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
              {history.length} {history.length === 1 ? 'take' : 'takes'} saved locally · up to 50 most recent
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close history"
            className="rounded-md p-2 text-ink-muted hover:bg-panel hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-3">
          <button
            type="button"
            onClick={onSnapshotCurrent}
            className="rounded-md border border-line bg-panel px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-amber-accent hover:text-amber-bright whitespace-nowrap shrink-0 cursor-pointer"
          >
            Save Current Take
          </button>

          {history.length > 0 && (
            confirmClear ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClearHistory();
                    setConfirmClear(false);
                  }}
                  className="rounded-md border border-red-500/60 bg-red-500/20 px-2.5 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-500/30 cursor-pointer"
                >
                  Clear All
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-md border border-line bg-well px-2.5 py-1.5 text-xs text-ink-muted hover:text-ink cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="rounded-md px-2.5 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-red-300 cursor-pointer"
              >
                Clear History
              </button>
            )
          )}
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2.5">
          {history.length === 0 ? (
            <div className="rounded-lg border border-dashed border-line bg-well px-5 py-12 text-center">
              <p className="text-sm font-medium text-ink">No generations yet</p>
              <p className="mt-1 text-xs text-ink-muted">
                Every time you click Generate, switch genres, add a fill, or re-roll a channel, it
                will appear here automatically.
              </p>
            </div>
          ) : (
            history.map((entry, idx) => {
              const genre = getGenreById(entry.genreId);
              const kit = SOUND_KITS.find((k) => k.id === entry.kitId);
              const isActive = entry.id === activeHistoryId;
              const kickRow = (entry.pattern?.kick || []).slice(0, 16);
              const snareRow = (entry.pattern?.snare || []).slice(0, 16);
              const hatRow = (entry.pattern?.chh || []).slice(0, 16);
              const takeNumber = history.length - idx;

              return (
                <article
                  key={entry.id}
                  className={`rounded-lg border p-3 transition-colors ${
                    isActive
                      ? 'border-amber-accent/60 bg-panel'
                      : 'border-line bg-well hover:border-line-strong'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-ink tabular-nums">
                          #{takeNumber}
                        </span>
                        <span className="truncate text-xs font-semibold text-ink">
                          {entry.source || 'Generated'}
                        </span>
                        {isActive && (
                          <span className="text-[11px] font-medium text-amber-bright">
                            Current
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[11px] text-ink-muted tabular-nums">
                        <span>{genre.name}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{entry.bpm} BPM</span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.bars} {entry.bars === 1 ? 'Bar' : 'Bars'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{kit ? kit.name : entry.kitId}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{formatTime(entry.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Mini rhythm preview */}
                  <div className="mt-2.5 space-y-1 rounded border border-line bg-rack p-2">
                    {[kickRow, snareRow, hatRow].map((row, rowIdx) => (
                      <div key={rowIdx} className="grid grid-cols-16 gap-0.5">
                        {row.map((cell, i) => (
                          <div
                            key={i}
                            className={`h-1.5 rounded-[1px] ${
                              cell?.active
                                ? rowIdx === 0
                                  ? 'bg-amber-accent'
                                  : rowIdx === 1
                                  ? 'bg-ink/85'
                                  : 'bg-ink-muted/75'
                                : i % 4 === 0
                                ? 'bg-panel'
                                : 'bg-well'
                            }`}
                          />
                        ))}
                      </div>
                    ))}
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onLoadEntry(entry)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-line bg-rack px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-amber-accent hover:text-amber-bright cursor-pointer"
                    >
                      <Play className="h-3 w-3 fill-current" />
                      Restore
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onBookmarkEntry(entry)}
                        title="Save to Library"
                        aria-label={`Save take ${takeNumber} to Library`}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium text-ink-muted transition-colors hover:bg-rack hover:text-amber-bright cursor-pointer"
                      >
                        <BookmarkPlus className="h-3.5 w-3.5" />
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteEntry(entry.id)}
                        title="Remove from history"
                        aria-label={`Delete take ${takeNumber}`}
                        className="rounded-md p-1.5 text-ink-muted transition-colors hover:bg-red-500/15 hover:text-red-300 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
