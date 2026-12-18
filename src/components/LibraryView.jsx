import { useMemo, useState } from 'react';
import { Copy, Play, Trash2 } from 'lucide-react';
import { GENRES, getGenreById } from '../data/genres.js';
import { SOUND_KITS } from '../data/channels.js';

export default function LibraryView({
  presets,
  activePresetId,
  onLoadPreset,
  onDuplicatePreset,
  onDeletePreset,
  onSaveCurrent,
}) {
  const [genreFilter, setGenreFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [saveName, setSaveName] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return presets.filter((p) => {
      if (genreFilter !== 'all' && p.genreId !== genreFilter) return false;
      if (q && !p.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [presets, genreFilter, query]);

  const handleSave = (e) => {
    e.preventDefault();
    const cleaned = saveName.trim();
    if (!cleaned) return;
    onSaveCurrent(cleaned);
    setSaveName('');
  };

  return (
    <section className="mx-auto w-full max-w-[1380px] px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            Groove Library
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Starter grooves and patterns saved to your browser. Click any groove to load it.
          </p>
        </div>

        <form onSubmit={handleSave} className="flex items-center gap-2">
          <input
            type="text"
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            placeholder="Name current groove"
            className="w-52 rounded-md border border-line bg-well px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-amber-accent focus:outline-none"
          />
          <button
            type="submit"
            disabled={!saveName.trim()}
            className="rounded-md bg-amber-accent px-4 py-2 text-sm font-semibold text-canvas transition-colors hover:bg-amber-bright disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Save Groove
          </button>
        </form>
      </div>

      {/* Filters */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setGenreFilter('all')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              genreFilter === 'all'
                ? 'bg-panel text-ink border border-line-strong'
                : 'text-ink-muted hover:text-ink border border-transparent'
            }`}
          >
            All Genres
          </button>
          {GENRES.filter((g) => presets.some((p) => p.genreId === g.id)).map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setGenreFilter(g.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                genreFilter === g.id
                  ? 'bg-panel text-amber-bright border border-amber-accent/50'
                  : 'text-ink-muted hover:text-ink border border-transparent'
              }`}
            >
              {g.name}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search grooves..."
          className="w-56 rounded-md border border-line bg-well px-3 py-1.5 text-xs text-ink placeholder:text-ink-subtle focus:border-amber-accent focus:outline-none"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-line bg-rack px-6 py-12 text-center">
          <p className="text-sm font-medium text-ink">No matching grooves found</p>
          <p className="mt-1 text-xs text-ink-muted">
            Clear your search filter or save the pattern currently loaded in the Sequencer.
          </p>
          <button
            type="button"
            onClick={() => {
              setGenreFilter('all');
              setQuery('');
            }}
            className="mt-4 rounded-md border border-line bg-panel px-4 py-2 text-xs font-medium text-ink hover:border-line-strong cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((preset) => {
            const genre = getGenreById(preset.genreId);
            const kit = SOUND_KITS.find((k) => k.id === preset.kitId);
            const isActive = preset.id === activePresetId;
            const kickSteps = (preset.pattern.kick || []).slice(0, 16);
            const snareSteps = (preset.pattern.snare || []).slice(0, 16);
            const hatSteps = (preset.pattern.chh || []).slice(0, 16);

            return (
              <article
                key={preset.id}
                className={`flex flex-col rounded-lg border bg-rack p-4 transition-colors ${
                  isActive ? 'border-amber-accent/60' : 'border-line hover:border-line-strong'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-ink">{preset.name}</h2>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-ink-muted tabular-nums">
                      <span>{genre.name}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{preset.bpm} BPM</span>
                      <span aria-hidden="true">·</span>
                      <span>{preset.bars} {preset.bars === 1 ? 'Bar' : 'Bars'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{kit ? kit.name : preset.kitId}</span>
                    </div>
                  </div>
                  {preset.isStarter ? (
                    <span className="text-[11px] text-ink-subtle shrink-0">Starter</span>
                  ) : (
                    <span className="text-[11px] text-amber-bright shrink-0">Saved</span>
                  )}
                </div>

                {/* Compact rhythmic preview grid (bar 1: kick, snare, hat) */}
                <div className="mt-4 space-y-1.5 rounded-md border border-line bg-well p-2.5">
                  {[kickSteps, snareSteps, hatSteps].map((row, rowIdx) => (
                    <div key={rowIdx} className="grid grid-cols-16 gap-1">
                      {row.map((cell, i) => (
                        <div
                          key={i}
                          className={`h-2 rounded-[2px] ${
                            cell?.active
                              ? rowIdx === 0
                                ? 'bg-amber-accent'
                                : rowIdx === 1
                                ? 'bg-ink/85'
                                : 'bg-ink-muted/75'
                              : i % 4 === 0
                              ? 'bg-panel'
                              : 'bg-rack'
                          }`}
                        />
                      ))}
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onLoadPreset(preset)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-panel px-3.5 py-2 text-xs font-semibold text-ink border border-line transition-colors hover:border-amber-accent hover:text-amber-bright cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Load & Play
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onDuplicatePreset(preset)}
                      title="Duplicate groove"
                      aria-label={`Duplicate ${preset.name}`}
                      className="rounded-md p-2 text-ink-muted transition-colors hover:bg-panel hover:text-ink cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    {!preset.isStarter && (
                      <button
                        type="button"
                        onClick={() => onDeletePreset(preset.id)}
                        title="Delete groove"
                        aria-label={`Delete ${preset.name}`}
                        className="rounded-md p-2 text-ink-muted transition-colors hover:bg-red-500/15 hover:text-red-300 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
