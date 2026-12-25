import { useEffect, useMemo, useState } from 'react';
import { ListMusic, Search, X } from 'lucide-react';
import { LANE_RHYTHMS, RHYTHM_CATEGORIES } from '../data/rhythms.js';

export default function LaneRhythmModal({
  isOpen,
  channel,
  bars = 2,
  activePage = 0,
  onClose,
  onApplyRhythm,
}) {
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [applyMode, setApplyMode] = useState('replace'); // 'replace' | 'merge'
  const [scope, setScope] = useState('all'); // 'all' | 'page'
  const [includePitch, setIncludePitch] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return LANE_RHYTHMS.filter((r) => {
      if (category !== 'All' && r.category !== category) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.feel.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  if (!isOpen || !channel) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/80 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Apply rhythm to ${channel.name}`}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-line bg-rack shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-amber-accent/40 bg-amber-accent/15 text-amber-bright shrink-0">
              <ListMusic className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-ink truncate">
                Lane Rhythms — {channel.name}
              </h2>
              <p className="text-xs text-ink-muted">
                Choose a traditional or contemporary pattern to stamp onto this drum lane.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close lane rhythms dialog"
            className="rounded-md p-1.5 text-ink-muted transition-colors hover:bg-panel hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search + Options Bar */}
        <div className="space-y-3 border-b border-line bg-well/60 px-5 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="relative flex min-w-[210px] flex-1 items-center">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-ink-subtle" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search clave, tumbao, samba, maqsoum, 6/8..."
                className="h-9 w-full rounded-md border border-line bg-well pl-8 pr-3 text-xs text-ink placeholder:text-ink-subtle focus:border-amber-accent focus:outline-none"
              />
            </label>

            <div className="flex items-center rounded-md border border-line bg-well p-0.5">
              {[
                { id: 'replace', label: 'Replace' },
                { id: 'merge', label: 'Layer' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setApplyMode(opt.id)}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    applyMode === opt.id
                      ? 'bg-panel text-amber-bright shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {bars === 2 && (
              <div className="flex items-center rounded-md border border-line bg-well p-0.5">
                {[
                  { id: 'all', label: 'Both Bars' },
                  { id: 'page', label: `Bar ${activePage + 1}` },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScope(opt.id)}
                    className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      scope === opt.id
                        ? 'bg-panel text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setIncludePitch((v) => !v)}
              title="Apply melodic pitch accents (e.g. heel-toe, dum-tek, bass-to-slap)"
              className={`h-8 rounded-md border px-2.5 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                includePitch
                  ? 'border-amber-accent/50 bg-amber-accent/15 text-amber-bright'
                  : 'border-line bg-well text-ink-muted hover:text-ink'
              }`}
            >
              Pitch Accents: {includePitch ? 'On' : 'Off'}
            </button>
          </div>

          {/* Category Filter Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            {['All', ...RHYTHM_CATEGORIES].map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'border-amber-accent bg-amber-accent/15 text-amber-bright'
                      : 'border-line bg-panel/60 text-ink-muted hover:border-line-strong hover:text-ink'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Rhythm List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {filtered.length === 0 ? (
            <div className="rounded-lg border border-dashed border-line bg-well px-4 py-10 text-center text-xs text-ink-subtle">
              No rhythms match &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {filtered.map((rhythm) => (
                <button
                  key={rhythm.id}
                  type="button"
                  onClick={() => {
                    onApplyRhythm(channel.id, rhythm, {
                      mode: applyMode,
                      scope: bars === 2 ? scope : 'all',
                      includePitch,
                    });
                    onClose();
                  }}
                  className="group flex flex-col justify-between gap-2.5 rounded-lg border border-line bg-well/80 p-3.5 text-left transition-colors hover:border-amber-accent/70 hover:bg-panel/80 cursor-pointer"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-display text-sm font-semibold text-ink transition-colors group-hover:text-amber-bright">
                        {rhythm.name}
                      </span>
                      <span className="rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink-subtle shrink-0">
                        {rhythm.feel}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">
                      {rhythm.description}
                    </p>
                  </div>

                  {/* Mini 16-step bar 1 (+ faint bar 2 badge if distinct) preview */}
                  <div className="space-y-1">
                    <div className="grid grid-cols-16 gap-[3px]">
                      {rhythm.steps.slice(0, 16).map((cell, i) => {
                        const isBeat = i % 4 === 0;
                        const active = Boolean(cell);
                        const velPct = active ? Math.max(0.4, cell.velocity / 127) : 0;
                        return (
                          <div
                            key={i}
                            className={`h-3 rounded-[2px] border ${
                              isBeat && i > 0 ? 'ml-[2px]' : ''
                            } ${
                              active
                                ? 'border-amber-accent/80 bg-amber-accent'
                                : 'border-line bg-canvas'
                            }`}
                            style={active ? { opacity: 0.35 + velPct * 0.65 } : undefined}
                          />
                        );
                      })}
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-ink-subtle">
                      <span>{rhythm.category}</span>
                      <span className="font-mono text-amber-accent opacity-0 transition-opacity group-hover:opacity-100">
                        Apply
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
