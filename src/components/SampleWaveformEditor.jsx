import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FolderOpen, Maximize2, Play, RotateCcw, Square, Upload, Volume2 } from 'lucide-react';
import { drumEngine } from '../audio/synthEngine.js';

const MIN_SLICE_GAP = 0.005; // 0.5% minimum slice width
const MIN_SAMPLE_GAIN = 0.1; // ~ -20 dB
const MAX_SAMPLE_GAIN = 6.0; // ~ +15.6 dB
const NORMALIZE_TARGET_PEAK = 0.966; // -0.3 dBFS

function formatSeconds(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0.000s';
  if (sec >= 10) return `${sec.toFixed(2)}s`;
  return `${sec.toFixed(3)}s`;
}

function formatDb(linearGain) {
  const safe = Math.max(0.0001, Number(linearGain) || 1);
  const db = 20 * Math.log10(safe);
  if (Math.abs(db) < 0.05) return '0.0 dB';
  return `${db > 0 ? '+' : ''}${db.toFixed(1)} dB`;
}

function computeSlicePeak(buffer, startNorm, endNorm) {
  if (!buffer) return 0;
  const numCh = buffer.numberOfChannels;
  const totalFrames = buffer.length;
  const startFrame = Math.max(0, Math.min(totalFrames - 1, Math.floor(startNorm * totalFrames)));
  const endFrame = Math.max(startFrame + 1, Math.min(totalFrames, Math.ceil(endNorm * totalFrames)));
  let peak = 0;
  for (let c = 0; c < numCh; c++) {
    const data = buffer.getChannelData(c);
    for (let f = startFrame; f < endFrame; f++) {
      const abs = Math.abs(data[f]);
      if (abs > peak) peak = abs;
    }
  }
  return peak;
}

function computePeaks(buffer, buckets) {
  if (!buffer || buckets <= 0) return [];
  const numCh = buffer.numberOfChannels;
  const totalFrames = buffer.length;
  const chData = [];
  for (let c = 0; c < numCh; c++) {
    chData.push(buffer.getChannelData(c));
  }
  const framesPerBucket = Math.max(1, totalFrames / buckets);
  const peaks = new Array(buckets);

  for (let i = 0; i < buckets; i++) {
    const start = Math.floor(i * framesPerBucket);
    const end = Math.min(totalFrames, Math.max(start + 1, Math.floor((i + 1) * framesPerBucket)));
    const step = Math.max(1, Math.floor((end - start) / 64));
    let min = 1;
    let max = -1;
    for (let f = start; f < end; f += step) {
      let sum = 0;
      for (let c = 0; c < numCh; c++) {
        sum += chData[c][f];
      }
      const v = sum / numCh;
      if (v < min) min = v;
      if (v > max) max = v;
    }
    if (min > max) {
      min = 0;
      max = 0;
    }
    peaks[i] = [min, max];
  }
  return peaks;
}

export default function SampleWaveformEditor({
  channel,
  buffer,
  sampleName,
  sampleStart = 0,
  sampleEnd = 1,
  sampleHold = true,
  sampleGain = 1,
  pitch = 0,
  volume = 0.9,
  decay = 0.5,
  onChangeTrim,
  onUploadSample,
  onOpenSampleBrowser,
  compact = false,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const dragModeRef = useRef(null); // 'start' | 'end' | null
  const previewStopRef = useRef(null);
  const previewRafRef = useRef(null);

  const [widthPx, setWidthPx] = useState(640);
  const [clickTarget, setClickTarget] = useState('auto'); // 'auto' | 'start' | 'end'
  const [playheadNorm, setPlayheadNorm] = useState(null);
  const [isPreviewing, setIsPreviewing] = useState(false);

  const safeStart = Math.max(0, Math.min(1 - MIN_SLICE_GAP, Number(sampleStart) || 0));
  const safeEnd = Math.max(
    safeStart + MIN_SLICE_GAP,
    Math.min(1, Number.isFinite(Number(sampleEnd)) ? Number(sampleEnd) : 1)
  );
  const rawGain = Number(sampleGain);
  const safeGain = Number.isFinite(rawGain)
    ? Math.max(MIN_SAMPLE_GAIN, Math.min(MAX_SAMPLE_GAIN, rawGain))
    : 1;
  const totalDur = buffer ? buffer.duration : 0;
  const startSec = safeStart * totalDur;
  const endSec = safeEnd * totalDur;
  const lengthSec = Math.max(0, endSec - startSec);
  const isTrimmed = safeStart > 0.001 || safeEnd < 0.999;
  const isGainChanged = Math.abs(safeGain - 1) > 0.01;
  const isModified = isTrimmed || isGainChanged;

  const stopPreview = useCallback(() => {
    if (previewRafRef.current) {
      cancelAnimationFrame(previewRafRef.current);
      previewRafRef.current = null;
    }
    if (previewStopRef.current) {
      previewStopRef.current();
      previewStopRef.current = null;
    }
    setIsPreviewing(false);
    setPlayheadNorm(null);
  }, []);

  useEffect(() => {
    stopPreview();
  }, [channel?.id, buffer, stopPreview]);

  useEffect(() => {
    return () => {
      stopPreview();
    };
  }, [stopPreview]);

  // Measure canvas container for crisp DPR rendering & peak density
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const w = Math.floor(el.getBoundingClientRect().width);
      if (w > 40) setWidthPx(w);
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const heightPx = compact ? 112 : 168;

  const peaks = useMemo(() => {
    if (!buffer) return [];
    const buckets = Math.max(120, Math.min(900, Math.floor(widthPx / 2)));
    return computePeaks(buffer, buckets);
  }, [buffer, widthPx]);

  // Draw waveform (scaled live by sampleGain), dimmed trim masks, markers, and live playhead
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !buffer) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(widthPx * dpr));
    canvas.height = Math.max(1, Math.floor(heightPx * dpr));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, widthPx, heightPx);

    // Base dark well
    ctx.fillStyle = '#11141A';
    ctx.fillRect(0, 0, widthPx, heightPx);

    // Subtle vertical time grid lines
    ctx.strokeStyle = 'rgba(39, 45, 56, 0.7)';
    ctx.lineWidth = 1;
    const gridCount = widthPx >= 500 ? 8 : 4;
    for (let g = 1; g < gridCount; g++) {
      const gx = Math.round((widthPx * g) / gridCount) + 0.5;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, heightPx);
      ctx.stroke();
    }

    // Center zero line
    const midY = heightPx / 2;
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.45)';
    ctx.beginPath();
    ctx.moveTo(0, Math.round(midY) + 0.5);
    ctx.lineTo(widthPx, Math.round(midY) + 0.5);
    ctx.stroke();

    const startX = safeStart * widthPx;
    const endX = safeEnd * widthPx;

    // Highlight active region subtly
    ctx.fillStyle = 'rgba(245, 158, 11, 0.08)';
    ctx.fillRect(startX, 0, Math.max(0, endX - startX), heightPx);

    // Draw waveform bars scaled by sampleGain
    const barCount = peaks.length;
    const stepX = widthPx / Math.max(1, barCount);
    const barW = Math.max(1, stepX * 0.72);
    const amp = midY - 12;

    for (let i = 0; i < barCount; i++) {
      const x = i * stepX;
      const cx = x + barW / 2;
      const inRegion = cx >= startX && cx <= endX;
      const [rawMin, rawMax] = peaks[i];
      const scaledMin = rawMin * safeGain;
      const scaledMax = rawMax * safeGain;
      const isClipping = inRegion && (scaledMax > 1.01 || scaledMin < -1.01);
      const clampedMin = Math.max(-1, Math.min(1, scaledMin));
      const clampedMax = Math.max(-1, Math.min(1, scaledMax));
      const yTop = midY - clampedMax * amp;
      const yBot = midY - clampedMin * amp;
      const barH = Math.max(1.5, yBot - yTop);

      ctx.fillStyle = inRegion ? (isClipping ? '#EF4444' : '#F59E0B') : '#333B4A';
      ctx.fillRect(x, yTop, barW, barH);
    }

    // Dim trimmed-out edges
    ctx.fillStyle = 'rgba(11, 13, 17, 0.52)';
    if (startX > 0) ctx.fillRect(0, 0, startX, heightPx);
    if (endX < widthPx) ctx.fillRect(endX, 0, widthPx - endX, heightPx);

    // Subtle time ruler labels along the bottom
    ctx.font = '10px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
    ctx.textBaseline = 'bottom';
    for (let g = 0; g < gridCount; g++) {
      const ratio = g / gridCount;
      const label = `${(ratio * totalDur).toFixed(totalDur >= 10 ? 1 : 2)}s`;
      const lx = Math.round(ratio * widthPx) + 4;
      if (lx < widthPx - 36) {
        ctx.fillText(label, lx, heightPx - 3);
      }
    }

    // Start & End vertical marker lines
    const drawMarker = (x, label, alignLeft) => {
      const crispX = Math.max(1, Math.min(widthPx - 1, x));
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(crispX, 0);
      ctx.lineTo(crispX, heightPx);
      ctx.stroke();

      // Top flag tab
      const tabW = 18;
      const tabH = 16;
      const tabX = alignLeft
        ? Math.min(widthPx - tabW, crispX)
        : Math.max(0, crispX - tabW);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(tabX, 0, tabW, tabH);
      ctx.fillStyle = '#0E1014';
      ctx.font = '700 10px "JetBrains Mono", ui-monospace, monospace';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      ctx.fillText(label, tabX + tabW / 2, tabH / 2 + 0.5);
      ctx.textAlign = 'left';
    };

    drawMarker(startX, 'S', true);
    drawMarker(endX, 'E', false);

    // Live playhead
    if (playheadNorm !== null && playheadNorm >= 0 && playheadNorm <= 1) {
      const px = playheadNorm * widthPx;
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, heightPx);
      ctx.stroke();
    }
  }, [buffer, peaks, widthPx, heightPx, safeStart, safeEnd, safeGain, totalDur, playheadNorm]);

  const ratioFromClientX = useCallback((clientX) => {
    const el = canvasRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  }, []);

  const applyMarker = useCallback(
    (which, ratio) => {
      if (!onChangeTrim) return;
      if (which === 'start') {
        const nextStart = Math.max(0, Math.min(safeEnd - MIN_SLICE_GAP, ratio));
        onChangeTrim({ sampleStart: Math.round(nextStart * 10000) / 10000 });
      } else if (which === 'end') {
        const nextEnd = Math.max(safeStart + MIN_SLICE_GAP, Math.min(1, ratio));
        onChangeTrim({ sampleEnd: Math.round(nextEnd * 10000) / 10000 });
      }
    },
    [onChangeTrim, safeStart, safeEnd]
  );

  const handlePointerDown = (e) => {
    if (!buffer) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const ratio = ratioFromClientX(e.clientX);
    let target = clickTarget;

    if (e.shiftKey) {
      target = 'end';
    } else if (e.altKey) {
      target = 'start';
    } else if (target === 'auto') {
      const distStartPx = Math.abs(ratio - safeStart) * widthPx;
      const distEndPx = Math.abs(ratio - safeEnd) * widthPx;
      if (distStartPx <= 14 && distStartPx <= distEndPx) {
        target = 'start';
      } else if (distEndPx <= 14) {
        target = 'end';
      } else {
        target = distStartPx <= distEndPx ? 'start' : 'end';
      }
    }

    dragModeRef.current = target;
    applyMarker(target, ratio);
  };

  const handlePointerMove = (e) => {
    if (!dragModeRef.current) return;
    const ratio = ratioFromClientX(e.clientX);
    applyMarker(dragModeRef.current, ratio);
  };

  const handlePointerUp = () => {
    dragModeRef.current = null;
  };

  const handleNormalize = () => {
    if (!buffer || !onChangeTrim) return;
    const peak = computeSlicePeak(buffer, safeStart, safeEnd);
    if (peak <= 0.0001) return;
    const target = Math.max(
      MIN_SAMPLE_GAIN,
      Math.min(MAX_SAMPLE_GAIN, NORMALIZE_TARGET_PEAK / peak)
    );
    onChangeTrim({ sampleGain: Math.round(target * 100) / 100 });
  };

  const handleTogglePreview = () => {
    if (isPreviewing) {
      stopPreview();
      return;
    }
    if (!channel || !buffer) return;
    const handle = drumEngine.previewCustomSampleSlice({
      channelId: channel.id,
      startNorm: safeStart,
      endNorm: safeEnd,
      pitch,
      volume,
      sampleGain: safeGain,
      decay,
      sampleHold,
    });
    if (!handle) return;
    previewStopRef.current = handle.stop;
    setIsPreviewing(true);
    const startedAt = performance.now();
    const tick = () => {
      const elapsed = performance.now() - startedAt;
      const progress = Math.min(1, elapsed / Math.max(1, handle.durationMs));
      setPlayheadNorm(handle.startNorm + (handle.endNorm - handle.startNorm) * progress);
      if (progress < 1) {
        previewRafRef.current = requestAnimationFrame(tick);
      } else {
        previewStopRef.current = null;
        previewRafRef.current = null;
        setIsPreviewing(false);
        setPlayheadNorm(null);
      }
    };
    previewRafRef.current = requestAnimationFrame(tick);
  };

  const handleReset = () => {
    stopPreview();
    onChangeTrim?.({ sampleStart: 0, sampleEnd: 1, sampleGain: 1 });
  };

  if (!buffer) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-line bg-well px-4 py-8 text-center">
        <div>
          <p className="text-xs font-medium text-ink">
            No custom sample loaded on {channel?.name || 'this channel'}
          </p>
          <p className="mt-1 text-[11px] text-ink-subtle">
            Load an audio file to inspect its waveform and set exact start and end points.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {onUploadSample && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-amber-accent px-3 py-1.5 text-xs font-semibold text-canvas transition-colors hover:bg-amber-bright">
              <Upload className="h-3.5 w-3.5" />
              Upload Sample
              <input
                type="file"
                accept="audio/*"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadSample(file);
                  e.target.value = '';
                }}
              />
            </label>
          )}
          {onOpenSampleBrowser && (
            <button
              type="button"
              onClick={onOpenSampleBrowser}
              className="inline-flex items-center gap-1.5 rounded-md border border-line bg-panel px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-line-strong cursor-pointer"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              Choose Sample
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {sampleName && (
            <span className="truncate max-w-[220px] rounded border border-amber-accent/35 bg-amber-accent/10 px-2 py-0.5 font-mono text-[10px] text-amber-bright">
              {sampleName}
            </span>
          )}
          <div
            className="flex items-center rounded-md border border-line bg-well p-0.5"
            role="group"
            aria-label="Waveform click mode"
          >
            {[
              { id: 'auto', label: 'Auto' },
              { id: 'start', label: 'Set Start' },
              { id: 'end', label: 'Set End' },
            ].map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setClickTarget(mode.id)}
                className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  clickTarget === mode.id
                    ? 'bg-panel text-amber-bright shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onChangeTrim?.({ sampleHold: !sampleHold })}
            title={
              sampleHold
                ? 'Playing full selected range (no decay cutoff). Click to shape tail with Mixer Decay.'
                : 'Shortening tail with Mixer Decay. Click to play full selected range.'
            }
            className={`rounded border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              sampleHold
                ? 'border-amber-accent/50 bg-amber-accent/15 text-amber-bright'
                : 'border-line bg-well text-ink-muted hover:text-ink'
            }`}
          >
            {sampleHold ? 'Full Range' : 'Decay Gate'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleNormalize}
            title="Normalize sample gain to -0.3 dBFS based on the selected region"
            className="inline-flex items-center gap-1 rounded-md border border-line bg-panel px-2.5 py-1 text-[11px] font-medium text-ink transition-colors hover:border-amber-accent hover:text-amber-bright whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Maximize2 className="h-3 w-3" />
            Normalize
          </button>
          <button
            type="button"
            onClick={handleTogglePreview}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isPreviewing
                ? 'border-amber-bright bg-amber-bright text-canvas'
                : 'border-line bg-panel text-ink hover:border-amber-accent'
            }`}
          >
            {isPreviewing ? (
              <>
                <Square className="h-3 w-3 fill-current" />
                Stop
              </>
            ) : (
              <>
                <Play className="h-3 w-3 fill-current" />
                Preview
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={!isModified}
            title="Reset start, end, and sample gain"
            className="inline-flex items-center gap-1 rounded-md border border-line bg-panel px-2.5 py-1 text-[11px] font-medium text-ink-muted transition-colors hover:border-line-strong hover:text-ink disabled:opacity-35 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>
      </div>

      {/* Interactive Waveform Canvas */}
      <div
        ref={containerRef}
        className="w-full overflow-hidden rounded-lg border border-line bg-well"
      >
        <canvas
          ref={canvasRef}
          style={{ width: '100%', height: `${heightPx}px`, display: 'block' }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          aria-label={`${channel?.name || 'Sample'} waveform trim editor`}
          className="cursor-crosshair touch-none select-none"
        />
      </div>

      {/* Readouts & Sample Gain Control */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-[11px]">
        <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
          <span className="text-ink-muted">
            Start <span className="text-amber-bright">{formatSeconds(startSec)}</span>
          </span>
          <span className="text-ink-muted">
            End <span className="text-amber-bright">{formatSeconds(endSec)}</span>
          </span>
          <span className="text-ink-muted">
            Length <span className="text-ink">{formatSeconds(lengthSec)}</span>
          </span>
          <span className="text-ink-subtle">
            Total {formatSeconds(totalDur)}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <Volume2 className="h-3.5 w-3.5 text-ink-subtle shrink-0" />
          <label className="flex items-center gap-2">
            <span className="text-ink-muted whitespace-nowrap">Gain</span>
            <input
              type="range"
              min={MIN_SAMPLE_GAIN}
              max={MAX_SAMPLE_GAIN}
              step={0.05}
              value={safeGain}
              aria-label={`${channel?.name || 'Sample'} gain`}
              onChange={(e) =>
                onChangeTrim?.({ sampleGain: parseFloat(e.target.value) })
              }
              className="studio-slider w-28"
            />
          </label>
          <button
            type="button"
            onClick={() => onChangeTrim?.({ sampleGain: 1 })}
            title="Click to reset sample gain to 0.0 dB"
            className={`min-w-[54px] rounded border px-1.5 py-0.5 text-center font-mono text-[10px] tabular-nums transition-colors cursor-pointer ${
              isGainChanged
                ? 'border-amber-accent/50 bg-amber-accent/15 text-amber-bright'
                : 'border-line bg-well text-ink-muted hover:text-ink'
            }`}
          >
            {formatDb(safeGain)}
          </button>
        </div>
      </div>
    </div>
  );
}
