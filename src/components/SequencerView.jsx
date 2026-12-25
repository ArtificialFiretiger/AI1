import { useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Dices,
  Eraser,
  History,
  ListMusic,
  Lock,
  Minus,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Scissors,
  Square,
  Unlock,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { DRUM_CHANNELS, SOUND_KITS } from '../data/channels.js';
import { GENRES } from '../data/genres.js';
import { drumEngine } from '../audio/synthEngine.js';
import WaveformScope from './WaveformScope.jsx';
import SampleWaveformEditor from './SampleWaveformEditor.jsx';

export default function SequencerView({
  isPlaying,
  currentStep,
  bpm,
  onBpmChange,
  onTapTempo,
  bars,
  onBarsChange,
  activePage,
  onPageChange,
  genreId,
  onGenreChange,
  kitId,
  onKitChange,
  density,
  onDensityChange,
  swing,
  onSwingChange,
  humanize,
  onHumanizeChange,
  pattern,
  lockedChannels,
  selectedChannelId,
  onSelectChannel,
  mixer,
  masterParams,
  onUpdateMaster,
  customSamples,
  onTogglePlay,
  onStop,
  onGenerate,
  onRegenerateChannel,
  onToggleLock,
  onToggleStep,
  onSetStepVelocity,
  onSetStepPitch,
  onResetChannelPitch,
  onSetStepPan,
  onResetChannelPan,
  onCycleStepRoll,
  onAddFill,
  onClearPattern,
  onUpdateChannel,
  onAudition,
  onLoadSample,
  onClearSample,
  onOpenSampleBrowser,
  onOpenSampleTrim,
  onOpenLaneRhythm,
  onSaveGroove,
  historyCount,
  canStepBack,
  canStepForward,
  onStepHistoryBack,
  onStepHistoryForward,
  onOpenHistory,
}) {
  const [quickSaveName, setQuickSaveName] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [laneMode, setLaneMode] = useState('velocity');
  const draggingVelocityRef = useRef(false);
  const draggingPitchRef = useRef(false);
  const draggingPanRef = useRef(false);

  const pageOffset = bars === 2 ? activePage * 16 : 0;
  const anySolo = DRUM_CHANNELS.some((ch) => mixer[ch.id]?.solo);
  const selectedChannel =
    DRUM_CHANNELS.find((ch) => ch.id === selectedChannelId) || DRUM_CHANNELS[0];
  const selectedSteps = (pattern[selectedChannel.id] || []).slice(
    pageOffset,
    pageOffset + 16
  );
  const hasAnyPitchedStep = (pattern[selectedChannel.id] || []).some(
    (s) => s?.active && Math.round(s.pitch || 0) !== 0
  );
  const hasAnyPannedStep = (pattern[selectedChannel.id] || []).some(
    (s) => s?.active && Math.abs(Number(s.pan) || 0) >= 0.02
  );
  const playingPage = Math.floor(Math.max(0, currentStep) / 16);

  const handleVelocityPointer = (localIdx, e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = 1 - (e.clientY - rect.top) / rect.height;
    const vel = Math.max(16, Math.min(127, Math.round(ratio * 127)));
    onSetStepVelocity(selectedChannel.id, pageOffset + localIdx, vel);
  };

  const handlePitchPointer = (localIdx, e) => {
    if (!onSetStepPitch) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = 1 - (e.clientY - rect.top) / rect.height;
    const clamped = Math.max(0, Math.min(1, ratio));
    const semi = Math.max(-12, Math.min(12, Math.round(clamped * 24 - 12)));
    onSetStepPitch(selectedChannel.id, pageOffset + localIdx, semi);
  };

  const handlePanPointer = (localIdx, e) => {
    if (!onSetStepPan) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = 1 - (e.clientY - rect.top) / rect.height;
    const clamped = Math.max(0, Math.min(1, ratio));
    const pan = Math.round((clamped * 2 - 1) * 50) / 50;
    onSetStepPan(selectedChannel.id, pageOffset + localIdx, Math.abs(pan) < 0.03 ? 0 : pan);
  };

  const handleQuickSave = (e) => {
    e.preventDefault();
    const cleaned = quickSaveName.trim();
    if (!cleaned) return;
    onSaveGroove(cleaned);
    setQuickSaveName('');
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="mx-auto w-full max-w-[1380px] px-4 py-5 sm:px-6 space-y-4">
      {/* Transport + Generator Rack */}
      <section className="rounded-xl border border-line bg-rack p-4 space-y-4">
        {/* Row 1: Transport & Scope */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? 'Pause playback' : 'Start playback'}
                className={`inline-flex h-10 items-center gap-2 rounded-md px-4 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isPlaying
                    ? 'bg-amber-bright text-canvas'
                    : 'bg-panel text-ink border border-line hover:border-amber-accent'
                }`}
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-4 w-4 fill-current" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 fill-current" />
                    Play
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onStop}
                aria-label="Stop and rewind"
                className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-line bg-well text-ink-muted transition-colors hover:border-line-strong hover:text-ink cursor-pointer"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
              </button>
            </div>

            {/* BPM Readout */}
            <div className="flex items-center rounded-md border border-line bg-well h-10">
              <button
                type="button"
                onClick={() => onBpmChange(Math.max(60, bpm - 1))}
                aria-label="Decrease BPM"
                className="px-2.5 text-ink-muted hover:text-ink cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <div className="flex items-baseline gap-1 px-1">
                <input
                  type="number"
                  min={60}
                  max={200}
                  value={bpm}
                  aria-label="Tempo BPM"
                  onChange={(e) => {
                    const n = parseInt(e.target.value, 10);
                    if (!Number.isNaN(n)) onBpmChange(Math.max(60, Math.min(200, n)));
                  }}
                  className="w-11 bg-transparent text-center font-mono text-sm font-semibold text-ink tabular-nums focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <span className="font-mono text-[11px] text-ink-subtle">BPM</span>
              </div>
              <button
                type="button"
                onClick={() => onBpmChange(Math.min(200, bpm + 1))}
                aria-label="Increase BPM"
                className="px-2.5 text-ink-muted hover:text-ink cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={onTapTempo}
              className="h-10 rounded-md border border-line bg-panel px-3 text-xs font-medium text-ink transition-colors hover:border-line-strong whitespace-nowrap shrink-0 cursor-pointer"
            >
              Tap
            </button>

            {/* Bar Length */}
            <div className="flex items-center rounded-md border border-line bg-well p-1 h-10">
              {[1, 2].map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => onBarsChange(count)}
                  className={`h-full rounded px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    bars === count
                      ? 'bg-panel text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {count} {count === 1 ? 'Bar' : 'Bars'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden lg:inline font-mono text-[11px] text-ink-subtle tabular-nums">
              Space: Play · G: Generate · 1–8: Pads
            </span>
            <WaveformScope isPlaying={isPlaying} />
          </div>
        </div>

        {/* Row 2: 1-Click Genre Generator Controls */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-medium text-ink-muted">Genre</span>
              <select
                value={genreId}
                onChange={(e) => onGenreChange(e.target.value)}
                className="h-10 min-w-[148px] rounded-md border border-line bg-well px-3 text-sm font-medium text-ink focus:border-amber-accent focus:outline-none cursor-pointer"
              >
                {GENRES.map((g) => (
                  <option key={g.id} value={g.id} className="bg-rack text-ink">
                    {g.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-medium text-ink-muted">Sound Kit</span>
              <select
                value={kitId}
                onChange={(e) => onKitChange(e.target.value)}
                className="h-10 min-w-[152px] rounded-md border border-line bg-well px-3 text-sm font-medium text-ink focus:border-amber-accent focus:outline-none cursor-pointer"
              >
                {SOUND_KITS.map((k) => (
                  <option key={k.id} value={k.id} className="bg-rack text-ink">
                    {k.name}
                  </option>
                ))}
              </select>
            </label>

            <SliderControl
              label="Density"
              value={`${Math.round(density * 100)}%`}
              min={0.1}
              max={1}
              step={0.05}
              num={density}
              onChange={onDensityChange}
            />
            <SliderControl
              label="Swing"
              value={`${swing}%`}
              min={0}
              max={60}
              step={1}
              num={swing}
              onChange={onSwingChange}
            />
            <SliderControl
              label="Humanize"
              value={`${Math.round(humanize * 100)}%`}
              min={0}
              max={1}
              step={0.05}
              num={humanize}
              onChange={onHumanizeChange}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Quick History Prev / Next + Drawer */}
            <div className="flex items-center rounded-md border border-line bg-well h-10">
              <button
                type="button"
                disabled={!canStepBack}
                onClick={onStepHistoryBack}
                title="Previous generation"
                aria-label="Previous generation"
                className="inline-flex h-full w-8 items-center justify-center text-ink-muted transition-colors hover:text-ink disabled:opacity-30 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onOpenHistory}
                className="inline-flex h-full items-center gap-1.5 border-x border-line px-2.5 text-xs font-medium text-ink transition-colors hover:text-amber-bright whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
              >
                <History className="h-3.5 w-3.5 text-ink-muted" />
                History
                {historyCount > 0 && (
                  <span className="font-mono text-[11px] text-ink-subtle">
                    {historyCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                disabled={!canStepForward}
                onClick={onStepHistoryForward}
                title="Next generation"
                aria-label="Next generation"
                className="inline-flex h-full w-8 items-center justify-center text-ink-muted transition-colors hover:text-ink disabled:opacity-30 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={onAddFill}
              className="inline-flex h-10 items-center gap-1.5 rounded-md border border-line bg-panel px-3.5 text-xs font-medium text-ink transition-colors hover:border-line-strong whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Wand2 className="h-3.5 w-3.5 text-ink-muted" />
              Add Fill
            </button>
            <button
              type="button"
              onClick={onClearPattern}
              className="inline-flex h-10 items-center gap-1.5 rounded-md border border-line bg-panel px-3.5 text-xs font-medium text-ink-muted transition-colors hover:border-line-strong hover:text-ink whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Eraser className="h-3.5 w-3.5" />
              Clear
            </button>
            <button
              type="button"
              onClick={onGenerate}
              className="inline-flex h-10 items-center gap-2 rounded-md bg-amber-accent px-5 text-sm font-semibold text-canvas transition-colors hover:bg-amber-bright whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Dices className="h-4 w-4" />
              Generate
            </button>
          </div>
        </div>
      </section>

      {/* Main Step Sequencer Grid */}
      <section className="rounded-xl border border-line bg-rack p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold text-ink">Step Sequencer</h2>
            <span className="text-xs text-ink-subtle">
              Click pads to toggle · Right-click to add hi-hat roll (2x–4x)
            </span>
          </div>

          {bars === 2 && (
            <div className="flex items-center gap-1 rounded-md border border-line bg-well p-1">
              {[0, 1].map((page) => {
                const isLiveHere = isPlaying && playingPage === page;
                return (
                  <button
                    key={page}
                    type="button"
                    onClick={() => onPageChange(page)}
                    className={`rounded px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                      activePage === page
                        ? 'bg-panel text-ink border border-line-strong'
                        : isLiveHere
                        ? 'text-amber-bright'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    Bar {page + 1} ({page * 16 + 1}–{page * 16 + 16})
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="min-w-[1052px] space-y-1.5">
            {/* Step Number Ruler */}
            <div className="grid grid-cols-[368px_1fr] items-center gap-3 pb-1">
              <div className="px-1 text-[11px] font-medium text-ink-subtle">
                Channel · M / S · Lock · Rhythm · Roll
              </div>
              <div className="grid grid-cols-16 gap-1.5">
                {Array.from({ length: 16 }).map((_, i) => {
                  const globalIdx = pageOffset + i;
                  const isDownbeat = i % 4 === 0;
                  const isCurrent = isPlaying && currentStep === globalIdx;
                  return (
                    <div
                      key={i}
                      className={`text-center font-mono text-[11px] tabular-nums transition-colors ${
                        isCurrent
                          ? 'font-semibold text-amber-bright'
                          : isDownbeat
                          ? 'font-semibold text-ink-muted'
                          : 'text-ink-subtle'
                      } ${i > 0 && i % 4 === 0 ? 'ml-1' : ''}`}
                    >
                      {isDownbeat ? Math.floor(globalIdx / 4) + 1 : i + 1}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 8 Drum Rows */}
            {DRUM_CHANNELS.map((ch, rowIdx) => {
              const chMixer = mixer[ch.id];
              const isLocked = !!lockedChannels[ch.id];
              const isSelected = selectedChannel.id === ch.id;
              const silenced = chMixer.muted || (anySolo && !chMixer.solo);
              const steps = (pattern[ch.id] || []).slice(pageOffset, pageOffset + 16);
              const customName = customSamples[ch.id];

              return (
                <div
                  key={ch.id}
                  className={`grid grid-cols-[368px_1fr] items-center gap-3 rounded-lg border px-2 py-1.5 transition-colors ${
                    isSelected
                      ? 'border-amber-accent/40 bg-panel/70'
                      : 'border-transparent hover:bg-panel/40'
                  }`}
                >
                  {/* Channel Header */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectChannel(ch.id);
                        onAudition(ch.id);
                      }}
                      className={`flex h-9 flex-1 min-w-0 items-center justify-between gap-2 rounded-md border px-2.5 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-amber-accent/60 bg-well text-ink'
                          : 'border-line bg-well/80 text-ink hover:border-line-strong'
                      }`}
                    >
                      <span className="truncate text-xs font-semibold">
                        {ch.name}
                      </span>
                      <span className="font-mono text-[10px] text-ink-subtle tabular-nums shrink-0">
                        {customName ? 'WAV' : `${rowIdx + 1}·${ch.noteName}`}
                      </span>
                    </button>

                    <button
                      type="button"
                      title="Mute channel"
                      onClick={() => onUpdateChannel(ch.id, { muted: !chMixer.muted })}
                      className={`h-8 w-7 rounded border text-[11px] font-semibold transition-colors cursor-pointer shrink-0 ${
                        chMixer.muted
                          ? 'border-red-500/60 bg-red-500/20 text-red-300'
                          : 'border-line bg-well text-ink-subtle hover:text-ink'
                      }`}
                    >
                      M
                    </button>
                    <button
                      type="button"
                      title="Solo channel"
                      onClick={() => onUpdateChannel(ch.id, { solo: !chMixer.solo })}
                      className={`h-8 w-7 rounded border text-[11px] font-semibold transition-colors cursor-pointer shrink-0 ${
                        chMixer.solo
                          ? 'border-amber-accent bg-amber-accent/20 text-amber-bright'
                          : 'border-line bg-well text-ink-subtle hover:text-ink'
                      }`}
                    >
                      S
                    </button>
                    <button
                      type="button"
                      title={isLocked ? 'Unlock channel for generation' : 'Lock channel during generation'}
                      aria-label={isLocked ? `Unlock ${ch.name}` : `Lock ${ch.name}`}
                      onClick={() => onToggleLock(ch.id)}
                      className={`inline-flex h-8 w-7 items-center justify-center rounded border transition-colors cursor-pointer shrink-0 ${
                        isLocked
                          ? 'border-amber-accent/60 bg-amber-accent/15 text-amber-bright'
                          : 'border-line bg-well text-ink-subtle hover:text-ink'
                      }`}
                    >
                      {isLocked ? (
                        <Lock className="h-3.5 w-3.5" />
                      ) : (
                        <Unlock className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      title={`Regenerate ${ch.name} only`}
                      aria-label={`Regenerate ${ch.name}`}
                      onClick={() => onRegenerateChannel(ch.id)}
                      className="inline-flex h-8 w-7 items-center justify-center rounded border border-line bg-well text-ink-subtle transition-colors hover:border-line-strong hover:text-ink cursor-pointer shrink-0"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title={`Choose rhythm pattern for ${ch.name}`}
                      aria-label={`Choose rhythm pattern for ${ch.name}`}
                      onClick={() => {
                        onSelectChannel(ch.id);
                        onOpenLaneRhythm?.(ch.id);
                      }}
                      className="inline-flex h-8 w-7 items-center justify-center rounded border border-line bg-well text-ink-subtle transition-colors hover:border-amber-accent/60 hover:text-amber-bright cursor-pointer shrink-0"
                    >
                      <ListMusic className="h-3.5 w-3.5" />
                    </button>

                    {customName ? (
                      <>
                        <button
                          type="button"
                          title={`Trim sample start/end (${customName})`}
                          aria-label={`Trim sample for ${ch.name}`}
                          onClick={() => {
                            onSelectChannel(ch.id);
                            if (onOpenSampleTrim) onOpenSampleTrim(ch.id);
                            else setLaneMode('trim');
                          }}
                          className={`inline-flex h-8 w-7 items-center justify-center rounded border transition-colors cursor-pointer shrink-0 ${
                            (chMixer.sampleStart ?? 0) > 0.001 ||
                            (chMixer.sampleEnd ?? 1) < 0.999
                              ? 'border-amber-accent bg-amber-accent/25 text-amber-bright'
                              : 'border-amber-accent/50 bg-amber-accent/10 text-amber-bright hover:bg-amber-accent/20'
                          }`}
                        >
                          <Scissors className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title={`Remove custom sample (${customName})`}
                          aria-label={`Remove custom sample for ${ch.name}`}
                          onClick={() => onClearSample(ch.id)}
                          className="inline-flex h-8 w-7 items-center justify-center rounded border border-line bg-well text-ink-subtle hover:border-red-500/50 hover:text-red-300 cursor-pointer shrink-0"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        title={`Choose or upload sample for ${ch.name}`}
                        aria-label={`Choose or upload sample for ${ch.name}`}
                        onClick={() => onOpenSampleBrowser?.(ch.id)}
                        className="inline-flex h-8 w-7 cursor-pointer items-center justify-center rounded border border-line bg-well text-ink-subtle transition-colors hover:border-line-strong hover:text-ink shrink-0"
                      >
                        <Upload className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {/* 16 Step Pads */}
                  <div
                    className={`grid grid-cols-16 gap-1.5 transition-opacity ${
                      silenced ? 'opacity-35' : 'opacity-100'
                    }`}
                  >
                    {steps.map((cell, i) => {
                      const globalIdx = pageOffset + i;
                      const isCurrent = isPlaying && currentStep === globalIdx;
                      const isBeatStart = i % 4 === 0;
                      const isGroupAlt = Math.floor(i / 4) % 2 === 1;
                      const velPct = Math.max(0.28, (cell?.velocity ?? 100) / 127);

                      return (
                        <button
                          key={i}
                          type="button"
                          aria-label={`${ch.name} step ${globalIdx + 1}${cell?.active ? ' active' : ''}`}
                          onClick={() => {
                            onSelectChannel(ch.id);
                            onToggleStep(ch.id, globalIdx);
                          }}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            onSelectChannel(ch.id);
                            onCycleStepRoll(ch.id, globalIdx);
                          }}
                          className={`relative flex h-9 flex-col items-center justify-end overflow-hidden rounded-[5px] border transition-[transform,border-color,background-color] duration-100 active:scale-95 cursor-pointer touch-manipulation select-none ${
                            isBeatStart && i > 0 ? 'ml-1' : ''
                          } ${
                            isCurrent
                              ? 'border-amber-bright ring-1 ring-amber-bright/70'
                              : cell?.active
                              ? 'border-amber-accent/80'
                              : isGroupAlt
                              ? 'border-line bg-well hover:border-line-strong'
                              : 'border-line bg-canvas hover:border-line-strong'
                          }`}
                        >
                          {cell?.active && (
                            <>
                              <div
                                className="absolute inset-x-0 bottom-0 transition-opacity"
                                style={{
                                  height: `${Math.round(velPct * 100)}%`,
                                  backgroundColor: '#F59E0B',
                                  opacity: 0.3 + velPct * 0.62,
                                }}
                              />
                              <div className="relative z-10 mb-1 flex items-center gap-[2px]">
                                {cell.roll > 1 ? (
                                  <span className="font-mono text-[9px] font-bold leading-none text-canvas">
                                    {cell.roll}×
                                  </span>
                                ) : Math.round(cell.pitch || 0) !== 0 ? (
                                  <span className="font-mono text-[8px] font-bold leading-none text-canvas tabular-nums">
                                    {cell.pitch > 0 ? `+${cell.pitch}` : cell.pitch}
                                  </span>
                                ) : Math.abs(Number(cell.pan) || 0) >= 0.03 ? (
                                  <span className="font-mono text-[8px] font-bold leading-none text-canvas tabular-nums">
                                    {cell.pan < 0 ? 'L' : 'R'}
                                    {Math.round(Math.abs(cell.pan) * 100)}
                                  </span>
                                ) : (
                                  <span className="h-[3px] w-3 rounded-full bg-amber-bright/95" />
                                )}
                              </div>
                            </>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            {/* Divider + Aligned Velocity / Pitch / Pan / Trim Lane */}
            <div className="mt-3 border-t border-line pt-3">
              <div className="grid grid-cols-[368px_1fr] items-start gap-3 rounded-lg border border-transparent px-2 py-1">
                {/* Left Control Column aligned with Drum Channel Headers */}
                <div className="flex flex-col gap-2.5 pr-1">
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="text-sm font-semibold text-ink truncate">
                        {laneMode === 'pitch'
                          ? 'Step Pitch'
                          : laneMode === 'pan'
                          ? 'Step Pan'
                          : laneMode === 'trim'
                          ? 'Sample Trim'
                          : 'Velocity & Rolls'}
                      </h2>
                      <span className="font-mono text-[11px] text-ink-subtle tabular-nums shrink-0">
                        {laneMode === 'trim'
                          ? customSamples[selectedChannel.id]
                            ? 'WAV'
                            : 'Synth'
                          : `Bar ${bars === 2 ? activePage + 1 : 1}`}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-amber-bright/90">
                      {selectedChannel.name}
                    </p>
                  </div>

                  <div className="grid grid-cols-4 gap-0.5 rounded-md border border-line bg-well p-0.5">
                    <button
                      type="button"
                      onClick={() => setLaneMode('velocity')}
                      className={`rounded px-1.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                        laneMode === 'velocity'
                          ? 'bg-panel text-ink shadow-xs'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      Vel
                    </button>
                    <button
                      type="button"
                      onClick={() => setLaneMode('pitch')}
                      className={`rounded px-1.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                        laneMode === 'pitch'
                          ? 'bg-panel text-amber-bright shadow-xs'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      Pitch
                    </button>
                    <button
                      type="button"
                      onClick={() => setLaneMode('pan')}
                      className={`rounded px-1.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                        laneMode === 'pan'
                          ? 'bg-panel text-amber-bright shadow-xs'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      Pan
                    </button>
                    <button
                      type="button"
                      onClick={() => setLaneMode('trim')}
                      className={`rounded px-1.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                        laneMode === 'trim'
                          ? 'bg-panel text-amber-bright shadow-xs'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      Trim
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] leading-snug text-ink-subtle">
                      {laneMode === 'pitch'
                        ? 'Drag -12 to +12 st · Click chip to zero'
                        : laneMode === 'pan'
                        ? 'Drag up R / down L · Click chip to center'
                        : laneMode === 'trim'
                        ? 'Click waveform to set Start & End'
                        : 'Drag bars · Click chip for rolls'}
                    </span>
                    {laneMode === 'pitch' && hasAnyPitchedStep && onResetChannelPitch && (
                      <button
                        type="button"
                        onClick={() => onResetChannelPitch(selectedChannel.id)}
                        className="text-[11px] font-medium text-amber-accent transition-colors hover:text-amber-bright whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                    {laneMode === 'pan' && hasAnyPannedStep && onResetChannelPan && (
                      <button
                        type="button"
                        onClick={() => onResetChannelPan(selectedChannel.id)}
                        className="text-[11px] font-medium text-amber-accent transition-colors hover:text-amber-bright whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                {/* Right 16-Column Sliders or Full-Width Waveform Trim Editor */}
                {laneMode === 'trim' ? (
                  <SampleWaveformEditor
                    compact
                    channel={selectedChannel}
                    buffer={drumEngine.getCustomSampleBuffer(selectedChannel.id)}
                    sampleName={customSamples[selectedChannel.id] || ''}
                    sampleStart={mixer[selectedChannel.id]?.sampleStart ?? 0}
                    sampleEnd={mixer[selectedChannel.id]?.sampleEnd ?? 1}
                    sampleHold={mixer[selectedChannel.id]?.sampleHold !== false}
                    sampleGain={mixer[selectedChannel.id]?.sampleGain ?? 1}
                    pitch={mixer[selectedChannel.id]?.pitch ?? 0}
                    volume={mixer[selectedChannel.id]?.volume ?? 0.9}
                    decay={mixer[selectedChannel.id]?.decay ?? 0.5}
                    onChangeTrim={(patch) => onUpdateChannel(selectedChannel.id, patch)}
                    onOpenSampleBrowser={
                      onOpenSampleBrowser
                        ? () => onOpenSampleBrowser(selectedChannel.id)
                        : undefined
                    }
                  />
                ) : laneMode === 'velocity' ? (
                  <div
                    className="grid grid-cols-16 gap-1.5"
                    onPointerUp={() => {
                      draggingVelocityRef.current = false;
                    }}
                    onPointerLeave={() => {
                      draggingVelocityRef.current = false;
                    }}
                  >
                    {selectedSteps.map((cell, i) => {
                      const globalIdx = pageOffset + i;
                      const heightPct = cell?.active
                        ? Math.max(12, Math.round((cell.velocity / 127) * 100))
                        : 0;
                      const isCurrent = isPlaying && currentStep === globalIdx;
                      return (
                        <div
                          key={i}
                          className={`flex flex-col items-center gap-1.5 ${
                            i > 0 && i % 4 === 0 ? 'ml-1' : ''
                          }`}
                        >
                          <div
                            role="slider"
                            tabIndex={0}
                            aria-label={`${selectedChannel.name} step ${globalIdx + 1} velocity`}
                            aria-valuemin={0}
                            aria-valuemax={127}
                            aria-valuenow={cell?.active ? cell.velocity : 0}
                            onPointerDown={(e) => {
                              draggingVelocityRef.current = true;
                              handleVelocityPointer(i, e);
                            }}
                            onPointerMove={(e) => {
                              if (draggingVelocityRef.current) {
                                handleVelocityPointer(i, e);
                              }
                            }}
                            className={`relative flex h-24 w-full cursor-ns-resize items-end overflow-hidden rounded border bg-well touch-none select-none ${
                              isCurrent ? 'border-amber-bright/80' : 'border-line'
                            }`}
                          >
                            {cell?.active && (
                              <div
                                className="w-full bg-amber-accent/85 transition-[height] duration-75"
                                style={{ height: `${heightPct}%` }}
                              />
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={!cell?.active}
                            onClick={() => onCycleStepRoll(selectedChannel.id, globalIdx)}
                            title="Cycle roll subdivision"
                            className={`w-full rounded border py-0.5 font-mono text-[10px] tabular-nums transition-colors cursor-pointer disabled:opacity-25 ${
                              cell?.active && cell.roll > 1
                                ? 'border-amber-accent/60 bg-amber-accent/20 text-amber-bright'
                                : 'border-line bg-well text-ink-subtle hover:text-ink'
                            }`}
                          >
                            {cell?.active ? `${cell.roll}×` : '–'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : laneMode === 'pitch' ? (
                  <div
                    className="grid grid-cols-16 gap-1.5"
                    onPointerUp={() => {
                      draggingPitchRef.current = false;
                    }}
                    onPointerLeave={() => {
                      draggingPitchRef.current = false;
                    }}
                  >
                    {selectedSteps.map((cell, i) => {
                      const globalIdx = pageOffset + i;
                      const stepPitch = Math.max(-12, Math.min(12, Math.round(cell?.pitch || 0)));
                      const isCurrent = isPlaying && currentStep === globalIdx;
                      const absPct = (Math.abs(stepPitch) / 12) * 50;

                      return (
                        <div
                          key={i}
                          className={`flex flex-col items-center gap-1.5 ${
                            i > 0 && i % 4 === 0 ? 'ml-1' : ''
                          }`}
                        >
                          <div
                            role="slider"
                            tabIndex={0}
                            aria-label={`${selectedChannel.name} step ${globalIdx + 1} pitch semitones`}
                            aria-valuemin={-12}
                            aria-valuemax={12}
                            aria-valuenow={stepPitch}
                            onPointerDown={(e) => {
                              draggingPitchRef.current = true;
                              handlePitchPointer(i, e);
                            }}
                            onPointerMove={(e) => {
                              if (draggingPitchRef.current) {
                                handlePitchPointer(i, e);
                              }
                            }}
                            onDoubleClick={() => {
                              if (cell?.active && onSetStepPitch) {
                                onSetStepPitch(selectedChannel.id, globalIdx, 0);
                              }
                            }}
                            className={`relative h-24 w-full cursor-ns-resize overflow-hidden rounded border bg-well touch-none select-none ${
                              isCurrent ? 'border-amber-bright/80' : 'border-line'
                            }`}
                          >
                            {/* Center 0 semitone line */}
                            <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-line-strong" />

                            {cell?.active && stepPitch !== 0 && (
                              <div
                                className="absolute inset-x-0 bg-amber-accent/85 transition-[height,top,bottom] duration-75"
                                style={
                                  stepPitch > 0
                                    ? { bottom: '50%', height: `${absPct}%` }
                                    : { top: '50%', height: `${absPct}%` }
                                }
                              />
                            )}

                            {cell?.active && stepPitch === 0 && (
                              <div className="pointer-events-none absolute inset-x-1 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-amber-bright/60" />
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={!cell?.active}
                            onClick={() => {
                              if (onSetStepPitch) {
                                onSetStepPitch(selectedChannel.id, globalIdx, 0);
                              }
                            }}
                            title="Reset step pitch to 0 st"
                            className={`w-full rounded border py-0.5 font-mono text-[10px] tabular-nums transition-colors cursor-pointer disabled:opacity-25 ${
                              cell?.active && stepPitch !== 0
                                ? 'border-amber-accent/60 bg-amber-accent/20 text-amber-bright'
                                : 'border-line bg-well text-ink-subtle hover:text-ink'
                            }`}
                          >
                            {cell?.active
                              ? stepPitch > 0
                                ? `+${stepPitch}`
                                : `${stepPitch}`
                              : '–'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div
                    className="grid grid-cols-16 gap-1.5"
                    onPointerUp={() => {
                      draggingPanRef.current = false;
                    }}
                    onPointerLeave={() => {
                      draggingPanRef.current = false;
                    }}
                  >
                    {selectedSteps.map((cell, i) => {
                      const globalIdx = pageOffset + i;
                      const stepPan = Math.max(-1, Math.min(1, Number(cell?.pan) || 0));
                      const isCentered = Math.abs(stepPan) < 0.03;
                      const isCurrent = isPlaying && currentStep === globalIdx;
                      const absPct = Math.abs(stepPan) * 50;
                      const label = isCentered
                        ? 'C'
                        : `${stepPan < 0 ? 'L' : 'R'}${Math.round(Math.abs(stepPan) * 100)}`;

                      return (
                        <div
                          key={i}
                          className={`flex flex-col items-center gap-1.5 ${
                            i > 0 && i % 4 === 0 ? 'ml-1' : ''
                          }`}
                        >
                          <div
                            role="slider"
                            tabIndex={0}
                            aria-label={`${selectedChannel.name} step ${globalIdx + 1} pan`}
                            aria-valuemin={-100}
                            aria-valuemax={100}
                            aria-valuenow={Math.round(stepPan * 100)}
                            onPointerDown={(e) => {
                              draggingPanRef.current = true;
                              handlePanPointer(i, e);
                            }}
                            onPointerMove={(e) => {
                              if (draggingPanRef.current) {
                                handlePanPointer(i, e);
                              }
                            }}
                            onDoubleClick={() => {
                              if (cell?.active && onSetStepPan) {
                                onSetStepPan(selectedChannel.id, globalIdx, 0);
                              }
                            }}
                            className={`relative h-24 w-full cursor-ns-resize overflow-hidden rounded border bg-well touch-none select-none ${
                              isCurrent ? 'border-amber-bright/80' : 'border-line'
                            }`}
                          >
                            {/* Center pan line */}
                            <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-line-strong" />

                            {cell?.active && !isCentered && (
                              <div
                                className="absolute inset-x-0 bg-amber-accent/85 transition-[height,top,bottom] duration-75"
                                style={
                                  stepPan > 0
                                    ? { bottom: '50%', height: `${absPct}%` }
                                    : { top: '50%', height: `${absPct}%` }
                                }
                              />
                            )}

                            {cell?.active && isCentered && (
                              <div className="pointer-events-none absolute inset-x-1 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-amber-bright/60" />
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={!cell?.active}
                            onClick={() => {
                              if (onSetStepPan) {
                                onSetStepPan(selectedChannel.id, globalIdx, 0);
                              }
                            }}
                            title="Reset step pan to Center"
                            className={`w-full rounded border py-0.5 font-mono text-[10px] tabular-nums transition-colors cursor-pointer disabled:opacity-25 ${
                              cell?.active && !isCentered
                                ? 'border-amber-accent/60 bg-amber-accent/20 text-amber-bright'
                                : 'border-line bg-well text-ink-subtle hover:text-ink'
                            }`}
                          >
                            {cell?.active ? label : '–'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Master Bus & Quick Save */}
      <section className="grid grid-cols-1 gap-5 rounded-xl border border-line bg-rack p-4 lg:grid-cols-[1fr_320px] lg:items-end">
        <div>
          <h2 className="mb-3 text-sm font-semibold text-ink">Master Bus</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <WideParam
              label="Saturation"
              value={`${Math.round(masterParams.drive * 100)}%`}
              min={0}
              max={1}
              step={0.01}
              num={masterParams.drive}
              onChange={(v) => onUpdateMaster({ drive: v })}
            />
            <WideParam
              label="High Tilt"
              value={`${masterParams.tone > 0 ? '+' : ''}${Math.round(masterParams.tone * 8)} dB`}
              min={-1}
              max={1}
              step={0.05}
              num={masterParams.tone}
              onChange={(v) => onUpdateMaster({ tone: v })}
            />
            <WideParam
              label="Glue Comp"
              value={`${Math.round(masterParams.compression * 100)}%`}
              min={0}
              max={1}
              step={0.01}
              num={masterParams.compression}
              onChange={(v) => onUpdateMaster({ compression: v })}
            />
            <WideParam
              label="Output"
              value={`${Math.round(masterParams.volume * 100)}%`}
              min={0}
              max={1.2}
              step={0.01}
              num={masterParams.volume}
              onChange={(v) => onUpdateMaster({ volume: v })}
            />
          </div>
        </div>

        <form onSubmit={handleQuickSave} className="border-t border-line pt-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5">
          <label className="mb-1.5 block text-[11px] font-medium text-ink-muted">
            Save Groove to Library
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={quickSaveName}
              onChange={(e) => setQuickSaveName(e.target.value)}
              placeholder="Groove name"
              className="min-w-0 flex-1 rounded-md border border-line bg-well px-2.5 py-1.5 text-xs text-ink placeholder:text-ink-subtle focus:border-amber-accent focus:outline-none"
            />
            <button
              type="submit"
              disabled={!quickSaveName.trim()}
              className="rounded-md border border-line bg-panel px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-amber-accent disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Save
            </button>
          </div>
          {savedNotice && (
            <p className="mt-1.5 text-[11px] text-amber-bright" role="status">
              Saved to Library.
            </p>
          )}
        </form>
      </section>
    </div>
  );
}

function SliderControl({ label, value, min, max, step, num, onChange }) {
  return (
    <label className="flex w-[112px] flex-col gap-2">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-medium text-ink-muted">{label}</span>
        <span className="font-mono text-ink tabular-nums">{value}</span>
      </div>
      <div className="flex h-6 items-center">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={num}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="studio-slider w-full"
        />
      </div>
    </label>
  );
}

function WideParam({ label, value, min, max, step, num, onChange }) {
  return (
    <label className="block">
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-ink-muted">{label}</span>
        <span className="font-mono text-ink tabular-nums">{value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={num}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="studio-slider w-full"
      />
    </label>
  );
}
