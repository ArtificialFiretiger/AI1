import { useEffect, useState } from 'react';
import { FolderOpen, RotateCcw, Scissors, X } from 'lucide-react';
import { DRUM_CHANNELS } from '../data/channels.js';
import {
  DELAY_SYNC_OPTIONS,
  drumEngine,
  getDelayTimeSeconds,
  getReverbSeconds,
} from '../audio/synthEngine.js';

export default function MixerView({
  mixer,
  onUpdateChannel,
  onResetMixer,
  masterParams,
  onUpdateMaster,
  onAudition,
  customSamples,
  onOpenSampleBrowser,
  onOpenSampleTrim,
  onClearSample,
  isPlaying,
  bpm = 120,
}) {
  const [peaks, setPeaks] = useState({});

  useEffect(() => {
    let rafId;
    const tick = () => {
      const current = drumEngine.decayPeaks();
      setPeaks({ ...current });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const anySolo = DRUM_CHANNELS.some((ch) => mixer[ch.id]?.solo);

  return (
    <section className="mx-auto w-full max-w-[1380px] px-4 py-6 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            Console Mixer
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Shape pitch, decay, saturation, pan, send reverb &amp; delay, and bus compression across
            all eight channels.
          </p>
        </div>
        <button
          type="button"
          onClick={onResetMixer}
          className="inline-flex items-center gap-2 rounded-md border border-line bg-panel px-4 py-2 text-xs font-medium text-ink transition-colors hover:border-line-strong hover:bg-rack whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Mixer
        </button>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="grid min-w-[980px] grid-cols-9 gap-3">
          {DRUM_CHANNELS.map((ch) => {
            const state = mixer[ch.id];
            const peak = peaks[ch.id] || 0;
            const silenced = state.muted || (anySolo && !state.solo);
            const customName = customSamples[ch.id];

            return (
              <div
                key={ch.id}
                className={`flex flex-col rounded-lg border border-line bg-rack p-3 transition-opacity ${
                  silenced ? 'opacity-60' : 'opacity-100'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onAudition(ch.id)}
                  className="mb-2 flex w-full flex-col items-start rounded-md border border-line bg-panel px-2.5 py-2 text-left transition-colors hover:border-amber-accent/60 cursor-pointer"
                >
                  <span className="text-xs font-semibold text-ink truncate w-full">
                    {ch.name}
                  </span>
                  <span className="mt-0.5 font-mono text-[11px] text-ink-subtle tabular-nums">
                    {ch.short} · {ch.noteName}
                  </span>
                </button>

                {/* Sample Chooser (Browse Folder, Trim Waveform, or Remove) */}
                <div className="mb-3 flex h-7 items-center gap-1">
                  {customName ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenSampleBrowser(ch.id)}
                        title={`Change sample (${customName})`}
                        className="flex-1 min-w-0 truncate rounded border border-amber-accent/35 bg-amber-accent/10 px-1.5 py-1 text-left font-mono text-[10px] text-amber-bright hover:border-amber-accent cursor-pointer"
                      >
                        {customName}
                      </button>
                      {onOpenSampleTrim && (
                        <button
                          type="button"
                          onClick={() => onOpenSampleTrim(ch.id)}
                          title="Trim sample start & end on waveform"
                          aria-label={`Trim sample for ${ch.name}`}
                          className={`rounded p-1 transition-colors cursor-pointer ${
                            (state.sampleStart ?? 0) > 0.001 ||
                            (state.sampleEnd ?? 1) < 0.999
                              ? 'bg-amber-accent/20 text-amber-bright'
                              : 'text-ink-subtle hover:bg-panel hover:text-amber-bright'
                          }`}
                        >
                          <Scissors className="h-3 w-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onClearSample(ch.id)}
                        aria-label={`Remove custom sample for ${ch.name}`}
                        className="rounded p-1 text-ink-subtle hover:bg-panel hover:text-ink cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenSampleBrowser(ch.id)}
                      className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded border border-dashed border-line px-2 py-1 text-[11px] text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
                    >
                      <FolderOpen className="h-3 w-3 shrink-0" />
                      <span className="truncate">Sample</span>
                    </button>
                  )}
                </div>

                {/* Rotary-style horizontal parameter sliders */}
                <div className="space-y-3 border-t border-line pt-3">
                  <ParamRow
                    label="Pitch"
                    value={`${state.pitch > 0 ? '+' : ''}${state.pitch} st`}
                    min={-12}
                    max={12}
                    step={1}
                    num={state.pitch}
                    onChange={(v) => onUpdateChannel(ch.id, { pitch: v })}
                  />
                  <ParamRow
                    label="Decay"
                    value={`${Math.round(state.decay * 100)}%`}
                    min={0.08}
                    max={1}
                    step={0.01}
                    num={state.decay}
                    onChange={(v) => onUpdateChannel(ch.id, { decay: v })}
                  />
                  <ParamRow
                    label="Drive"
                    value={`${Math.round(state.drive * 100)}%`}
                    min={0}
                    max={1}
                    step={0.01}
                    num={state.drive}
                    onChange={(v) => onUpdateChannel(ch.id, { drive: v })}
                  />
                  <ParamRow
                    label="Pan"
                    value={
                      Math.abs(state.pan) < 0.03
                        ? 'C'
                        : `${state.pan < 0 ? 'L' : 'R'}${Math.round(Math.abs(state.pan) * 100)}`
                    }
                    min={-1}
                    max={1}
                    step={0.02}
                    num={state.pan}
                    onChange={(v) => onUpdateChannel(ch.id, { pan: v })}
                  />
                  <ParamRow
                    label="Reverb"
                    value={`${Math.round((state.reverb ?? 0) * 100)}%`}
                    min={0}
                    max={1}
                    step={0.01}
                    num={state.reverb ?? 0}
                    onChange={(v) => onUpdateChannel(ch.id, { reverb: v })}
                  />
                  <ParamRow
                    label="Delay"
                    value={`${Math.round((state.delay ?? 0) * 100)}%`}
                    min={0}
                    max={1}
                    step={0.01}
                    num={state.delay ?? 0}
                    onChange={(v) => onUpdateChannel(ch.id, { delay: v })}
                  />
                </div>

                {/* Mute / Solo */}
                <div className="mt-4 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateChannel(ch.id, { muted: !state.muted })}
                    className={`rounded border py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      state.muted
                        ? 'border-red-500/60 bg-red-500/20 text-red-300'
                        : 'border-line bg-well text-ink-muted hover:text-ink'
                    }`}
                  >
                    M
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateChannel(ch.id, { solo: !state.solo })}
                    className={`rounded border py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      state.solo
                        ? 'border-amber-accent bg-amber-accent/20 text-amber-bright'
                        : 'border-line bg-well text-ink-muted hover:text-ink'
                    }`}
                  >
                    S
                  </button>
                </div>

                {/* Fader + live peak meter */}
                <div className="mt-4 flex h-[160px] items-center justify-center gap-3 rounded-md border border-line bg-well px-2">
                  <div className="relative flex h-[136px] w-8 items-center justify-center">
                    <input
                      type="range"
                      min={0}
                      max={1.1}
                      step={0.01}
                      value={state.volume}
                      aria-label={`${ch.name} volume`}
                      onChange={(e) =>
                        onUpdateChannel(ch.id, { volume: parseFloat(e.target.value) })
                      }
                      className="mixer-fader"
                    />
                  </div>
                  <div className="flex h-[136px] w-2 flex-col justify-end overflow-hidden rounded-full bg-rack">
                    <div
                      className="w-full rounded-full transition-[height] duration-75"
                      style={{
                        height: `${Math.round(Math.min(1, peak) * 100)}%`,
                        backgroundColor:
                          peak > 0.9 ? '#EF4444' : peak > 0.7 ? '#F59E0B' : '#22C55E',
                      }}
                    />
                  </div>
                </div>

                <div className="mt-2 text-center font-mono text-xs text-ink-muted tabular-nums">
                  {Math.round(state.volume * 100)}%
                </div>
              </div>
            );
          })}

          {/* Master Bus Strip */}
          <div className="flex flex-col rounded-lg border border-amber-accent/40 bg-panel p-3">
            <div className="mb-2 rounded-md border border-line bg-rack px-2.5 py-2">
              <div className="text-xs font-semibold text-amber-bright">Master Bus</div>
              <div className="mt-0.5 font-mono text-[11px] text-ink-subtle">Stereo Out</div>
            </div>

            <div className="space-y-3 border-t border-line pt-3">
              <ParamRow
                label="Saturation"
                value={`${Math.round(masterParams.drive * 100)}%`}
                min={0}
                max={1}
                step={0.01}
                num={masterParams.drive}
                onChange={(v) => onUpdateMaster({ drive: v })}
              />
              <ParamRow
                label="High Tilt"
                value={`${masterParams.tone > 0 ? '+' : ''}${Math.round(masterParams.tone * 8)} dB`}
                min={-1}
                max={1}
                step={0.05}
                num={masterParams.tone}
                onChange={(v) => onUpdateMaster({ tone: v })}
              />
              <ParamRow
                label="Glue Comp"
                value={`${Math.round(masterParams.compression * 100)}%`}
                min={0}
                max={1}
                step={0.01}
                num={masterParams.compression}
                onChange={(v) => onUpdateMaster({ compression: v })}
              />
            </div>

            <div className="mt-auto pt-6">
              <div className="flex h-[160px] items-center justify-center rounded-md border border-line bg-well px-2">
                <input
                  type="range"
                  min={0}
                  max={1.2}
                  step={0.01}
                  value={masterParams.volume}
                  aria-label="Master volume"
                  onChange={(e) =>
                    onUpdateMaster({ volume: parseFloat(e.target.value) })
                  }
                  className="mixer-fader"
                />
              </div>
              <div className="mt-2 text-center font-mono text-xs text-amber-bright tabular-nums">
                {Math.round(masterParams.volume * 100)}%
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Send Effects Rack: Stereo Reverb & Tempo-Synced Delay */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-line bg-rack p-4">
          <div className="mb-3 flex items-baseline justify-between gap-3 border-b border-line pb-2.5">
            <div>
              <h2 className="font-display text-sm font-semibold text-ink">
                Send Reverb
              </h2>
              <p className="mt-0.5 text-[11px] text-ink-muted">
                High-passed stereo space — turn up Reverb on any channel above.
              </p>
            </div>
            <span className="font-mono text-[11px] text-amber-bright tabular-nums shrink-0">
              {getReverbSeconds(masterParams.reverbDecay ?? 0.45).toFixed(2)}s tail
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ParamRow
              label="Return"
              value={`${Math.round((masterParams.reverbLevel ?? 0.45) * 100)}%`}
              min={0}
              max={1}
              step={0.01}
              num={masterParams.reverbLevel ?? 0.45}
              onChange={(v) => onUpdateMaster({ reverbLevel: v })}
            />
            <ParamRow
              label="Decay"
              value={`${getReverbSeconds(masterParams.reverbDecay ?? 0.45).toFixed(2)}s`}
              min={0.15}
              max={1}
              step={0.01}
              num={masterParams.reverbDecay ?? 0.45}
              onChange={(v) => onUpdateMaster({ reverbDecay: v })}
            />
          </div>
        </div>

        <div className="rounded-lg border border-line bg-rack p-4">
          <div className="mb-3 flex items-baseline justify-between gap-3 border-b border-line pb-2.5">
            <div>
              <h2 className="font-display text-sm font-semibold text-ink">
                Send Delay
              </h2>
              <p className="mt-0.5 text-[11px] text-ink-muted">
                Tempo-synced filtered echo — turn up Delay on any channel above.
              </p>
            </div>
            <span className="font-mono text-[11px] text-amber-bright tabular-nums shrink-0">
              {Math.round(
                getDelayTimeSeconds(bpm, masterParams.delaySync ?? '1/8d') * 1000
              )}{' '}
              ms
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <ParamRow
              label="Return"
              value={`${Math.round((masterParams.delayLevel ?? 0.42) * 100)}%`}
              min={0}
              max={1}
              step={0.01}
              num={masterParams.delayLevel ?? 0.42}
              onChange={(v) => onUpdateMaster({ delayLevel: v })}
            />
            <ParamRow
              label="Feedback"
              value={`${Math.round((masterParams.delayFeedback ?? 0.38) * 100)}%`}
              min={0}
              max={0.82}
              step={0.01}
              num={masterParams.delayFeedback ?? 0.38}
              onChange={(v) => onUpdateMaster({ delayFeedback: v })}
            />
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px]">
                <span className="text-ink-muted">Sync</span>
                <span className="font-mono text-ink tabular-nums">
                  {bpm} BPM
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {DELAY_SYNC_OPTIONS.map((opt) => {
                  const active = (masterParams.delaySync ?? '1/8d') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdateMaster({ delaySync: opt.id })}
                      className={`rounded border py-1 font-mono text-[10px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-amber-accent bg-amber-accent/20 text-amber-bright'
                          : 'border-line bg-well text-ink-muted hover:text-ink'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ParamRow({ label, value, min, max, step, num, onChange }) {
  return (
    <label className="block">
      <div className="mb-1 flex items-center justify-between text-[11px]">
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
