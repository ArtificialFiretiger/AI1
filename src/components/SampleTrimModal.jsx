import { useEffect } from 'react';
import { Scissors, X } from 'lucide-react';
import SampleWaveformEditor from './SampleWaveformEditor.jsx';
import { drumEngine } from '../audio/synthEngine.js';

export default function SampleTrimModal({
  isOpen,
  channel,
  sampleName,
  channelMixer,
  onClose,
  onUpdateChannel,
  onOpenSampleBrowser,
}) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !channel) return null;

  const buffer = drumEngine.getCustomSampleBuffer(channel.id);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/80 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Trim sample for ${channel.name}`}
    >
      <div
        className="w-full max-w-3xl rounded-xl border border-line bg-rack shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-amber-accent/40 bg-amber-accent/15 text-amber-bright shrink-0">
              <Scissors className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-ink truncate">
                Sample Trim — {channel.name}
              </h2>
              <p className="text-xs text-ink-muted">
                Click or drag on the waveform to set start and end playback markers.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sample trim editor"
            className="rounded-md p-1.5 text-ink-muted transition-colors hover:bg-panel hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          <SampleWaveformEditor
            channel={channel}
            buffer={buffer}
            sampleName={sampleName}
            sampleStart={channelMixer?.sampleStart ?? 0}
            sampleEnd={channelMixer?.sampleEnd ?? 1}
            sampleHold={channelMixer?.sampleHold !== false}
            sampleGain={channelMixer?.sampleGain ?? 1}
            pitch={channelMixer?.pitch ?? 0}
            volume={channelMixer?.volume ?? 0.9}
            decay={channelMixer?.decay ?? 0.5}
            onChangeTrim={(patch) => onUpdateChannel(channel.id, patch)}
            onOpenSampleBrowser={
              onOpenSampleBrowser
                ? () => {
                    onClose();
                    onOpenSampleBrowser(channel.id);
                  }
                : undefined
            }
          />
        </div>

        <div className="flex items-center justify-end border-t border-line px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-amber-accent px-4 py-1.5 text-xs font-semibold text-canvas transition-colors hover:bg-amber-bright cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
