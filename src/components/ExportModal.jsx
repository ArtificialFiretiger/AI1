import { useState } from 'react';
import { Download, FileAudio, FileMusic, X } from 'lucide-react';
import { DRUM_CHANNELS } from '../data/channels.js';
import { buildMidiBlob, downloadBlob, renderWavBlob } from '../audio/exporters.js';
import { drumEngine } from '../audio/synthEngine.js';

export default function ExportModal({
  isOpen,
  onClose,
  pattern,
  bpm,
  swing,
  bars,
  kitId,
  genreName,
  mixer,
  masterParams,
}) {
  const [busyKey, setBusyKey] = useState(null);
  const [message, setMessage] = useState('');

  if (!isOpen) return null;

  const baseName = `drumsmith-${genreName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${bpm}bpm-${bars}bar`;

  const handleWavLoop = async () => {
    setBusyKey('master');
    setMessage('');
    try {
      const blob = await renderWavBlob({
        pattern,
        bpm,
        swing,
        bars,
        kitId,
        mixer,
        masterParams,
        customBuffers: drumEngine.getCustomBuffersMap(),
      });
      downloadBlob(blob, `${baseName}.wav`);
      setMessage('Stereo 16-bit 44.1 kHz WAV loop downloaded.');
    } catch {
      setMessage('Could not render WAV loop. Try again.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleMidi = () => {
    setBusyKey('midi');
    setMessage('');
    try {
      const blob = buildMidiBlob({ pattern, bpm, swing, bars, mixer });
      downloadBlob(blob, `${baseName}.mid`);
      setMessage('Standard MIDI file (.mid) downloaded on drum channel 10.');
    } catch {
      setMessage('Could not generate MIDI file.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleStem = async (ch) => {
    setBusyKey(ch.id);
    setMessage('');
    try {
      const blob = await renderWavBlob({
        pattern,
        bpm,
        swing,
        bars,
        kitId,
        mixer,
        masterParams,
        customBuffers: drumEngine.getCustomBuffersMap(),
        soloChannelId: ch.id,
      });
      downloadBlob(blob, `${baseName}-${ch.id}.wav`);
      setMessage(`${ch.name} stem downloaded.`);
    } catch {
      setMessage(`Could not render ${ch.name} stem.`);
    } finally {
      setBusyKey(null);
    }
  };

  const totalSteps = bars * 16;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl border border-line bg-rack p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <div>
            <h2 id="export-modal-title" className="font-display text-xl font-bold text-ink">
              Export Loop & Stems
            </h2>
            <p className="mt-1 text-xs text-ink-muted tabular-nums">
              {genreName} · {bpm} BPM · {swing}% swing · {bars} {bars === 1 ? 'Bar' : 'Bars'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="rounded-md p-2 text-ink-muted hover:bg-panel hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={busyKey !== null}
            onClick={handleWavLoop}
            className="flex flex-col items-start rounded-lg border border-amber-accent/50 bg-panel p-4 text-left transition-colors hover:border-amber-accent hover:bg-amber-accent/10 disabled:opacity-50 cursor-pointer"
          >
            <FileAudio className="h-5 w-5 text-amber-bright" />
            <span className="mt-2.5 text-sm font-semibold text-ink">
              {busyKey === 'master' ? 'Rendering WAV...' : 'Full WAV Loop'}
            </span>
            <span className="mt-1 text-xs text-ink-muted">
              Stereo 16-bit 44.1 kHz with FX & swing
            </span>
          </button>

          <button
            type="button"
            disabled={busyKey !== null}
            onClick={handleMidi}
            className="flex flex-col items-start rounded-lg border border-line bg-panel p-4 text-left transition-colors hover:border-line-strong hover:bg-well disabled:opacity-50 cursor-pointer"
          >
            <FileMusic className="h-5 w-5 text-ink" />
            <span className="mt-2.5 text-sm font-semibold text-ink">
              {busyKey === 'midi' ? 'Building MIDI...' : 'MIDI Pattern (.mid)'}
            </span>
            <span className="mt-1 text-xs text-ink-muted">
              GM Drum Map, velocity, swing & rolls
            </span>
          </button>
        </div>

        <div className="mt-5 border-t border-line pt-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-semibold text-ink">Individual WAV Stems</h3>
            <span className="text-[11px] text-ink-subtle">Isolated channel bounce</span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {DRUM_CHANNELS.map((ch) => {
              const hitCount = (pattern[ch.id] || [])
                .slice(0, totalSteps)
                .filter((s) => s.active).length;
              return (
                <button
                  key={ch.id}
                  type="button"
                  disabled={hitCount === 0 || busyKey !== null}
                  onClick={() => handleStem(ch)}
                  className="flex items-center justify-between gap-1 rounded-md border border-line bg-well px-2.5 py-2 text-left text-xs transition-colors hover:border-line-strong hover:text-ink disabled:opacity-35 cursor-pointer"
                >
                  <span className="truncate font-medium text-ink">
                    {busyKey === ch.id ? 'Rendering...' : ch.short}
                  </span>
                  <Download className="h-3 w-3 shrink-0 text-ink-muted" />
                </button>
              );
            })}
          </div>
        </div>

        {message && (
          <p className="mt-4 text-xs text-amber-bright" role="status">
            {message}
          </p>
        )}
      </div>
    </div>
  );
}
