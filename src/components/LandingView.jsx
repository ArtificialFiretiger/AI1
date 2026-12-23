import { ArrowRight, Play, Square, Volume2 } from 'lucide-react';
import { GENRES } from '../data/genres.js';
import { SOUND_KITS } from '../data/channels.js';
import heroDrumMachine from '../assets/images/hero_drum_machine_1798021630815.jpg';
import studioMixingDesk from '../assets/images/studio_mixing_desk_1798021630807.jpg';
import drumPadSampler from '../assets/images/drum_pad_sampler_1798021630798.jpg';

const FEATURED_GENRE_IDS = [
  'trap',
  'uk-drill',
  'boom-bap',
  'house',
  'dnb',
  'reggaeton',
  'phonk',
  'amapiano',
];

const EXPORT_SPECS = [
  {
    format: 'Full Loop WAV',
    detail: '16-bit, 44.1 kHz stereo mixdown rendered offline through your Master Bus.',
  },
  {
    format: 'Isolated Stems',
    detail: 'Download any of the 8 drum channels individually as a phase-aligned WAV loop.',
  },
  {
    format: 'GM Drum MIDI',
    detail: 'Standard Type 0 .mid file on Channel 10 preserving swing, velocity, and hi-hat rolls.',
  },
  {
    format: 'Portable JSON',
    detail: 'Export single grooves or your entire Library with custom samples embedded as base64.',
  },
];

const SPECS = [
  { value: String(GENRES.length), label: 'Genre profiles' },
  { value: String(SOUND_KITS.length), label: 'Synthesized kits' },
  { value: '8', label: 'Mixer channels' },
  { value: '16-bit', label: 'WAV, stems & MIDI' },
];

export default function LandingView({
  activeGenreId,
  activeKitId,
  isPlaying,
  onLaunchSequencer,
  onOpenMixer,
  onOpenLibrary,
  onOpenExport,
  onSelectGenreAndOpen,
  onPreviewGenre,
  onStopPlayback,
  onAuditionKit,
}) {
  const featuredGenres = FEATURED_GENRE_IDS.map((id) =>
    GENRES.find((g) => g.id === id)
  ).filter(Boolean);

  return (
    <div className="bg-canvas text-ink">
      {/* Hero */}
      <section className="border-b border-line">
        <div className="mx-auto max-w-[1380px] px-4 py-12 sm:px-6 lg:py-20">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="font-mono text-xs font-medium uppercase tracking-[0.16em] text-amber-accent">
                Drumsmith Studio
              </p>
              <h1
                className="mt-4 font-display font-bold tracking-tight text-ink"
                style={{
                  fontSize: 'clamp(2.25rem, 4.1vw, 3.75rem)',
                  lineHeight: 1.06,
                  textWrap: 'balance',
                }}
              >
                Build punchy, genre-ready drum loops right in your browser.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-muted sm:text-[17px]">
                Generate rhythmic patterns across 30 musical styles, sculpt every voice through an
                8-channel console mixer with your own samples, and bounce clean WAV loops, stems,
                or MIDI without opening a DAW.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onLaunchSequencer}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-amber-accent px-6 py-3 text-sm font-semibold text-canvas transition-colors hover:bg-amber-bright whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Launch Sequencer
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onOpenMixer}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-line-strong px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-ink-subtle hover:bg-panel whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Mixer
                </button>
              </div>

              <p className="mt-6 text-xs text-ink-subtle">
                Runs locally via Web Audio API · Works on desktop &amp; iPadOS · No account needed
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[260px] overflow-hidden rounded-lg border border-line bg-well">
                <img
                  src={heroDrumMachine}
                  alt="Matte obsidian Drumsmith hardware drum machine with illuminated amber step pads on a dark studio desk"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-canvas/70 via-transparent to-canvas/15" />
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-4 border-t border-line/70 bg-rack/85 px-4 py-3 backdrop-blur-xs">
                  <span className="font-mono text-xs text-ink-muted">
                    16 &amp; 32-step grid · 2x–4x hi-hat rolls
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      isPlaying ? onStopPlayback() : onPreviewGenre(activeGenreId)
                    }
                    className="inline-flex min-h-[34px] items-center gap-2 rounded-md border border-line-strong bg-panel px-3 py-1.5 font-mono text-xs font-medium text-ink transition-colors hover:border-amber-accent hover:text-amber-bright whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isPlaying ? (
                      <>
                        <Square className="h-3 w-3 fill-current" />
                        Stop Preview
                      </>
                    ) : (
                      <>
                        <Play className="h-3 w-3 fill-current" />
                        Hear Live Loop
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Fact Strip */}
      <section className="border-b border-line bg-rack/50">
        <div className="mx-auto grid max-w-[1380px] grid-cols-2 divide-x divide-y divide-line px-4 sm:px-6 lg:grid-cols-4 lg:divide-y-0">
          {SPECS.map((item) => (
            <div key={item.label} className="px-4 py-6 sm:px-6">
              <div className="font-display text-2xl font-bold tracking-tight text-ink tabular-nums sm:text-3xl">
                {item.value}
              </div>
              <div className="mt-1 text-xs font-medium text-ink-muted">{item.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Asymmetric Capabilities Bento */}
      <section className="mx-auto max-w-[1380px] px-4 py-16 sm:px-6 lg:py-24">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Everything from first idea to finished stems
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
            Focused hardware-style tools designed so you can generate, audition, mix, and export
            without wading through menus.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* 01 — Interactive Genre Audition */}
          <article className="flex flex-col justify-between rounded-lg border border-line bg-rack p-6 sm:p-8 lg:col-span-2">
            <div>
              <div className="font-mono text-xs text-amber-accent">01.</div>
              <h3 className="mt-2 font-display text-xl font-semibold text-ink sm:text-2xl">
                One-click genre generation
              </h3>
              <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-ink-muted">
                Every genre uses hand-authored anchor steps, 16-step hit probabilities, swing
                defaults, BPM ranges, and hi-hat roll rules. Lock any lane you like and roll the
                rest until the pocket clicks.
              </p>
            </div>

            <div className="mt-6 border-t border-line pt-5">
              <div className="mb-3 flex items-center justify-between gap-4">
                <span className="text-xs font-medium text-ink-muted">
                  Quick audition — click play to hear a pattern generated live
                </span>
                {isPlaying && (
                  <button
                    type="button"
                    onClick={onStopPlayback}
                    className="inline-flex items-center gap-1.5 font-mono text-xs text-amber-bright hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    Stop
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 divide-y divide-line border border-line bg-well sm:grid-cols-2 sm:divide-y-0">
                {featuredGenres.map((genre, idx) => {
                  const playingThis = isPlaying && activeGenreId === genre.id;
                  return (
                    <div
                      key={genre.id}
                      className={`flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-panel/80 ${
                        idx >= 2 ? 'sm:border-t sm:border-line' : ''
                      } ${idx % 2 === 1 ? 'sm:border-l sm:border-line' : ''}`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectGenreAndOpen(genre.id)}
                        className="flex min-w-0 flex-1 items-baseline justify-between gap-3 text-left cursor-pointer"
                      >
                        <span
                          className={`truncate text-sm font-medium ${
                            playingThis ? 'text-amber-bright' : 'text-ink'
                          }`}
                        >
                          {genre.name}
                        </span>
                        <span className="font-mono text-xs text-ink-subtle tabular-nums shrink-0">
                          {genre.defaultBpm} BPM
                        </span>
                      </button>

                      <button
                        type="button"
                        aria-label={
                          playingThis ? `Stop ${genre.name} preview` : `Preview ${genre.name}`
                        }
                        onClick={() =>
                          playingThis ? onStopPlayback() : onPreviewGenre(genre.id)
                        }
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-md border transition-colors shrink-0 cursor-pointer ${
                          playingThis
                            ? 'border-amber-accent bg-amber-accent text-canvas'
                            : 'border-line text-ink-muted hover:border-line-strong hover:text-ink'
                        }`}
                      >
                        {playingThis ? (
                          <Square className="h-3 w-3 fill-current" />
                        ) : (
                          <Play className="h-3 w-3 fill-current" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </article>

          {/* 02 — Mixer & Sample Folders */}
          <article className="flex flex-col overflow-hidden rounded-lg border border-line bg-rack">
            <div className="aspect-[4/3] w-full overflow-hidden border-b border-line bg-well">
              <img
                src={studioMixingDesk}
                alt="Analog studio mixing console with vertical faders and warm amber level meters"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex flex-1 flex-col justify-between p-6">
              <div>
                <div className="font-mono text-xs text-amber-accent">02.</div>
                <h3 className="mt-2 font-display text-xl font-semibold text-ink">
                  Console mixer &amp; sample folders
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  Balance all 8 channels with pitch, decay, drive, pan, mute, solo, and a glued
                  Master Bus. Replace any voice from your device or browse built-in{' '}
                  <span className="font-mono text-xs text-ink">samples/</span> folders directly.
                </p>
              </div>
              <div className="mt-5 pt-4 border-t border-line">
                <button
                  type="button"
                  onClick={onOpenMixer}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-accent transition-colors hover:text-amber-bright whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Mixer
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </article>

          {/* 03 — Dynamics, Rolls & History */}
          <article className="flex flex-col overflow-hidden rounded-lg border border-line bg-rack">
            <div className="aspect-[4/3] w-full overflow-hidden border-b border-line bg-well">
              <img
                src={drumPadSampler}
                alt="Close-up of charcoal drum sampler pads, rotary knobs, and studio headphones"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex flex-1 flex-col justify-between p-6">
              <div>
                <div className="font-mono text-xs text-amber-accent">03.</div>
                <h3 className="mt-2 font-display text-xl font-semibold text-ink">
                  Dynamics, rolls &amp; take history
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  Dial per-step velocity (1–127), right-click for 2x–4x ratchet rolls, add
                  turnaround fills, and step back through up to 50 saved generations automatically.
                </p>
              </div>
              <div className="mt-5 pt-4 border-t border-line">
                <button
                  type="button"
                  onClick={onLaunchSequencer}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-accent transition-colors hover:text-amber-bright whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Sequencer
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </article>

          {/* 04 — Exports & Portable JSON */}
          <article className="flex flex-col justify-between rounded-lg border border-line bg-rack p-6 sm:p-8 lg:col-span-2">
            <div>
              <div className="font-mono text-xs text-amber-accent">04.</div>
              <h3 className="mt-2 font-display text-xl font-semibold text-ink sm:text-2xl">
                Portable WAV, stems, MIDI &amp; JSON
              </h3>
              <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-ink-muted">
                Every bounce runs cleanly in your browser using OfflineAudioContext—ready to drop
                straight into Ableton Live, FL Studio, Logic Pro, or share as a self-contained JSON
                library with custom samples intact.
              </p>

              <div className="mt-6 divide-y divide-line border-t border-b border-line">
                {EXPORT_SPECS.map((spec) => (
                  <div
                    key={spec.format}
                    className="grid grid-cols-1 gap-1 py-3.5 sm:grid-cols-12 sm:gap-4"
                  >
                    <div className="font-mono text-xs font-medium text-ink sm:col-span-4">
                      {spec.format}
                    </div>
                    <div className="text-sm text-ink-muted sm:col-span-8">{spec.detail}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={onOpenLibrary}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-accent transition-colors hover:text-amber-bright whitespace-nowrap shrink-0 cursor-pointer"
              >
                Browse Library
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onOpenExport}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted transition-colors hover:text-ink whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open Export Panel
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* 6 Synthesized Kits */}
      <section className="border-t border-line bg-rack/40">
        <div className="mx-auto max-w-[1380px] px-4 py-14 sm:px-6 lg:py-16">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
                Six built-in synthesized drum kits
              </h2>
              <p className="mt-1.5 text-sm text-ink-muted">
                Tap any kit to audition its kick directly through the Web Audio engine.
              </p>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 border-t border-l border-line sm:grid-cols-2 lg:grid-cols-3">
            {SOUND_KITS.map((kit) => {
              const selected = activeKitId === kit.id;
              return (
                <button
                  key={kit.id}
                  type="button"
                  onClick={() => onAuditionKit(kit.id)}
                  className="group flex items-center justify-between gap-4 border-r border-b border-line bg-canvas/60 px-5 py-4 text-left transition-colors hover:bg-panel cursor-pointer"
                >
                  <div>
                    <div
                      className={`font-display text-base font-semibold ${
                        selected ? 'text-amber-bright' : 'text-ink'
                      }`}
                    >
                      {kit.name}
                    </div>
                    <div className="mt-0.5 text-xs text-ink-muted">{kit.character}</div>
                  </div>
                  <Volume2 className="h-4 w-4 text-ink-subtle transition-colors group-hover:text-amber-accent shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 30 Genres Directory */}
      <section className="border-t border-line">
        <div className="mx-auto max-w-[1380px] px-4 py-16 sm:px-6 lg:py-20">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                30 rhythmic genre profiles
              </h2>
              <p className="mt-2 max-w-xl text-sm text-ink-muted">
                Select any style below to load its tempo, swing, drum kit, and probability map
                straight into the Sequencer.
              </p>
            </div>
            <button
              type="button"
              onClick={onLaunchSequencer}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-accent transition-colors hover:text-amber-bright whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Sequencer
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-8 grid grid-cols-2 border-t border-l border-line sm:grid-cols-3 md:grid-cols-5">
            {GENRES.map((genre) => (
              <button
                key={genre.id}
                type="button"
                onClick={() => onSelectGenreAndOpen(genre.id)}
                className="group flex flex-col items-start justify-between border-r border-b border-line bg-rack/50 px-4 py-3.5 text-left transition-colors hover:bg-panel cursor-pointer"
              >
                <span className="text-sm font-medium text-ink transition-colors group-hover:text-amber-bright">
                  {genre.name}
                </span>
                <span className="mt-1 font-mono text-[11px] text-ink-subtle tabular-nums">
                  {genre.defaultBpm} BPM · {genre.defaultSwing}% swing
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="border-t border-line bg-rack">
        <div className="mx-auto flex max-w-[1380px] flex-col items-start justify-between gap-6 px-4 py-14 sm:flex-row sm:items-center sm:px-6 lg:py-16">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Start your next loop in seconds.
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              Open the step sequencer, pick a genre, and press Play—no sign-up or installation.
            </p>
          </div>
          <button
            type="button"
            onClick={onLaunchSequencer}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-amber-accent px-6 py-3 text-sm font-semibold text-canvas transition-colors hover:bg-amber-bright whitespace-nowrap shrink-0 cursor-pointer"
          >
            Launch Sequencer
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-line bg-canvas">
        <div className="mx-auto flex max-w-[1380px] flex-col items-start justify-between gap-4 px-4 py-8 text-xs text-ink-subtle sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-6">
            <span className="font-display text-sm font-bold tracking-tight text-ink">
              Drumsmith
            </span>
            <span>Runs locally in your browser · Web Audio synthesis</span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={onLaunchSequencer}
              className="text-ink-muted transition-colors hover:text-ink whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sequencer
            </button>
            <button
              type="button"
              onClick={onOpenMixer}
              className="text-ink-muted transition-colors hover:text-ink whitespace-nowrap shrink-0 cursor-pointer"
            >
              Mixer
            </button>
            <button
              type="button"
              onClick={onOpenLibrary}
              className="text-ink-muted transition-colors hover:text-ink whitespace-nowrap shrink-0 cursor-pointer"
            >
              Library
            </button>
            <button
              type="button"
              onClick={onOpenExport}
              className="text-ink-muted transition-colors hover:text-ink whitespace-nowrap shrink-0 cursor-pointer"
            >
              Export
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
