import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import {
  DRUM_CHANNELS,
  createEmptyPattern,
  createInitialMixer,
} from './data/channels.js';
import { getGenreById } from './data/genres.js';
import {
  STARTER_PRESETS,
  addTurnaroundFill,
  generateChannelSteps,
  generatePattern,
} from './audio/patternGenerator.js';
import { drumEngine } from './audio/synthEngine.js';
import SequencerView from './components/SequencerView.jsx';
import MixerView from './components/MixerView.jsx';
import LibraryView from './components/LibraryView.jsx';
import ExportModal from './components/ExportModal.jsx';
import SampleBrowserModal from './components/SampleBrowserModal.jsx';

const STORAGE_KEY = 'drumsmith_saved_grooves_v1';

function loadSavedGrooves() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function clonePattern(pattern) {
  const out = {};
  for (const ch of DRUM_CHANNELS) {
    const src = pattern[ch.id] || [];
    out[ch.id] = Array.from({ length: 32 }, (_, i) =>
      src[i] ? { ...src[i] } : { active: false, velocity: 100, roll: 1 }
    );
  }
  return out;
}

export default function App() {
  const initialPreset = STARTER_PRESETS[0];

  const [view, setView] = useState('sequencer');
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [sampleBrowserChannelId, setSampleBrowserChannelId] = useState(null);

  const [genreId, setGenreId] = useState(initialPreset.genreId);
  const [kitId, setKitId] = useState(initialPreset.kitId);
  const [bpm, setBpm] = useState(initialPreset.bpm);
  const [swing, setSwing] = useState(initialPreset.swing);
  const [density, setDensity] = useState(0.55);
  const [humanize, setHumanize] = useState(0.2);
  const [bars, setBars] = useState(initialPreset.bars);
  const [activePage, setActivePage] = useState(0);

  const [pattern, setPattern] = useState(() => clonePattern(initialPreset.pattern));
  const [lockedChannels, setLockedChannels] = useState({});
  const [selectedChannelId, setSelectedChannelId] = useState('chh');
  const [mixer, setMixer] = useState(() => createInitialMixer());
  const [masterParams, setMasterParams] = useState({
    drive: 0.22,
    tone: 0.05,
    compression: 0.35,
    volume: 0.85,
  });
  const [customSamples, setCustomSamples] = useState({});
  const [savedGrooves, setSavedGrooves] = useState(() => loadSavedGrooves());
  const [activePresetId, setActivePresetId] = useState(initialPreset.id);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentStep, setCurrentStep] = useState(-1);
  const [notice, setNotice] = useState(null);
  const noticeTimerRef = useRef(null);

  const showNotice = useCallback((text, type = 'info') => {
    setNotice({ text, type });
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setNotice(null), 4500);
  }, []);

  const tapTimesRef = useRef([]);
  const timerRef = useRef(null);
  const nextNoteTimeRef = useRef(0);
  const schedulerStepRef = useRef(0);
  const uiTimersRef = useRef([]);

  // Keep latest state in refs for jitter-free Web Audio lookahead scheduling
  const stateRef = useRef({
    pattern,
    bpm,
    swing,
    humanize,
    bars,
    kitId,
    mixer,
  });
  useEffect(() => {
    stateRef.current = { pattern, bpm, swing, humanize, bars, kitId, mixer };
  }, [pattern, bpm, swing, humanize, bars, kitId, mixer]);

  useEffect(() => {
    drumEngine.updateMaster(masterParams);
  }, [masterParams]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedGrooves));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedGrooves]);

  // Global iOS/iPadOS audio unlock on first direct user interaction
  useEffect(() => {
    const unlockOnce = () => {
      drumEngine.unlock();
    };
    window.addEventListener('touchstart', unlockOnce, { passive: true });
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('mousedown', unlockOnce, { passive: true });
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && drumEngine.getState() === 'interrupted') {
        drumEngine.unlock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('touchstart', unlockOnce);
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('mousedown', unlockOnce);
      document.removeEventListener('visibilitychange', onVisibility);
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const allPresets = useMemo(
    () => [
      ...savedGrooves.map((g) => ({ ...g, isStarter: false })),
      ...STARTER_PRESETS.map((g) => ({ ...g, isStarter: true })),
    ],
    [savedGrooves]
  );

  const clearUiTimers = useCallback(() => {
    while (uiTimersRef.current.length) {
      clearTimeout(uiTimersRef.current.pop());
    }
  }, []);

  const scheduleStep = useCallback((stepIndex, baseTime) => {
    const {
      pattern: pat,
      bpm: curBpm,
      swing: curSwing,
      humanize: curHumanize,
      kitId: curKit,
      mixer: curMixer,
    } = stateRef.current;

    const ctx = drumEngine.ensureContext();
    const stepSec = 60 / curBpm / 4;
    const swingOffset =
      stepIndex % 2 === 1 ? (curSwing / 100) * (stepSec * 0.66) : 0;
    const anySolo = DRUM_CHANNELS.some((ch) => curMixer[ch.id]?.solo);

    for (const ch of DRUM_CHANNELS) {
      const chMix = curMixer[ch.id];
      if (chMix?.muted || (anySolo && !chMix?.solo)) continue;
      const cell = pat[ch.id]?.[stepIndex];
      if (!cell || !cell.active) continue;

      const rollCount = Math.max(1, Math.min(4, cell.roll || 1));
      const subStep = stepSec / rollCount;

      for (let r = 0; r < rollCount; r++) {
        const timingJitter =
          curHumanize > 0 ? (Math.random() - 0.5) * curHumanize * 0.018 : 0;
        const velJitter =
          curHumanize > 0 ? (Math.random() - 0.5) * curHumanize * 22 : 0;
        const rollScale = rollCount > 1 ? 0.72 + (r / rollCount) * 0.34 : 1;
        const finalTime = Math.max(
          ctx.currentTime,
          baseTime + swingOffset + r * subStep + timingJitter
        );
        const finalVel = Math.max(
          16,
          Math.min(127, Math.round(cell.velocity * rollScale + velJitter))
        );

        drumEngine.trigger({
          channelId: ch.id,
          time: finalTime,
          velocity: finalVel,
          kitId: curKit,
          channelParams: chMix,
        });
      }
    }

    const delayMs = Math.max(0, (baseTime + swingOffset - ctx.currentTime) * 1000);
    const id = setTimeout(() => {
      setCurrentStep(stepIndex);
    }, delayMs);
    uiTimersRef.current.push(id);
    if (uiTimersRef.current.length > 64) {
      uiTimersRef.current.shift();
    }
  }, []);

  const stopPlayback = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    clearUiTimers();
    schedulerStepRef.current = 0;
    setIsPlaying(false);
    setCurrentStep(-1);
  }, [clearUiTimers]);

  const startPlayback = useCallback(() => {
    const ctx = drumEngine.unlock();
    drumEngine.updateMaster(masterParams);
    schedulerStepRef.current = 0;
    nextNoteTimeRef.current = ctx.currentTime + 0.05;
    setIsPlaying(true);

    const lookaheadSec = 0.1;
    const intervalMs = 25;

    timerRef.current = setInterval(() => {
      const liveCtx = drumEngine.ensureContext();
      if (liveCtx.state !== 'running') {
        return;
      }
      const { bpm: curBpm, bars: curBars } = stateRef.current;
      const totalSteps = curBars * 16;
      const stepSec = 60 / curBpm / 4;

      // Prevent burst catch-up if Safari paused/throttled timers
      if (nextNoteTimeRef.current < liveCtx.currentTime - 0.15) {
        nextNoteTimeRef.current = liveCtx.currentTime + 0.03;
      }

      while (nextNoteTimeRef.current < liveCtx.currentTime + lookaheadSec) {
        const s = schedulerStepRef.current % totalSteps;
        scheduleStep(s, nextNoteTimeRef.current);
        nextNoteTimeRef.current += stepSec;
        schedulerStepRef.current = (s + 1) % totalSteps;
      }
    }, intervalMs);
  }, [masterParams, scheduleStep]);

  const handleTogglePlay = useCallback(() => {
    if (isPlaying) stopPlayback();
    else startPlayback();
  }, [isPlaying, startPlayback, stopPlayback]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      clearUiTimers();
    };
  }, [clearUiTimers]);

  const handleAudition = useCallback(
    (channelId) => {
      drumEngine.trigger({
        channelId,
        velocity: 108,
        kitId,
        channelParams: mixer[channelId],
      });
    },
    [kitId, mixer]
  );

  const handleGenerate = useCallback(() => {
    const next = generatePattern({
      genreId,
      density,
      totalSteps: 32,
      lockedChannels,
      currentPattern: pattern,
    });
    setPattern(next);
    setActivePresetId(null);
    drumEngine.unlock();
  }, [genreId, density, lockedChannels, pattern]);

  const handleGenreChange = useCallback(
    (newGenreId) => {
      const g = getGenreById(newGenreId);
      setGenreId(g.id);
      setBpm(g.defaultBpm);
      setSwing(g.defaultSwing);
      setKitId(g.defaultKit);
      const next = generatePattern({
        genreId: g.id,
        density,
        totalSteps: 32,
        lockedChannels,
        currentPattern: pattern,
      });
      setPattern(next);
      setActivePresetId(null);
    },
    [density, lockedChannels, pattern]
  );

  const handleRegenerateChannel = useCallback(
    (channelId) => {
      setPattern((prev) => ({
        ...prev,
        [channelId]: generateChannelSteps(channelId, genreId, density, 32),
      }));
      setActivePresetId(null);
      handleAudition(channelId);
    },
    [genreId, density, handleAudition]
  );

  const handleToggleStep = useCallback(
    (channelId, stepIndex) => {
      setPattern((prev) => {
        const nextRow = prev[channelId].map((s, i) =>
          i === stepIndex ? { ...s, active: !s.active } : s
        );
        if (nextRow[stepIndex].active && !isPlaying) {
          drumEngine.trigger({
            channelId,
            velocity: nextRow[stepIndex].velocity,
            kitId,
            channelParams: mixer[channelId],
          });
        }
        return { ...prev, [channelId]: nextRow };
      });
      setActivePresetId(null);
    },
    [isPlaying, kitId, mixer]
  );

  const handleSetStepVelocity = useCallback((channelId, stepIndex, velocity) => {
    setPattern((prev) => {
      const nextRow = prev[channelId].map((s, i) =>
        i === stepIndex ? { ...s, active: true, velocity } : s
      );
      return { ...prev, [channelId]: nextRow };
    });
    setActivePresetId(null);
  }, []);

  const handleCycleStepRoll = useCallback((channelId, stepIndex) => {
    setPattern((prev) => {
      const nextRow = prev[channelId].map((s, i) => {
        if (i !== stepIndex) return s;
        if (!s.active) return { ...s, active: true, roll: 2 };
        const nextRoll = s.roll >= 4 ? 1 : s.roll + 1;
        return { ...s, roll: nextRoll };
      });
      return { ...prev, [channelId]: nextRow };
    });
    setActivePresetId(null);
  }, []);

  const handleAddFill = useCallback(() => {
    setPattern((prev) => addTurnaroundFill(prev, bars * 16));
    setActivePresetId(null);
  }, [bars]);

  const handleClearPattern = useCallback(() => {
    setPattern(createEmptyPattern(32));
    setActivePresetId(null);
  }, []);

  const handleUpdateChannel = useCallback((channelId, patch) => {
    setMixer((prev) => ({
      ...prev,
      [channelId]: { ...prev[channelId], ...patch },
    }));
  }, []);

  const handleUpdateMaster = useCallback((patch) => {
    setMasterParams((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleLoadSample = useCallback(
    async (channelId, file) => {
      const ch = DRUM_CHANNELS.find((c) => c.id === channelId);
      const label = ch ? ch.name : channelId;
      try {
        const info = await drumEngine.loadCustomSample(channelId, file);
        setCustomSamples((prev) => ({ ...prev, [channelId]: info.name }));
        showNotice(`Loaded "${info.name}" on ${label}.`, 'ok');
        handleAudition(channelId);
      } catch (err) {
        const reason = err?.message || 'Unsupported audio format.';
        showNotice(`Could not load "${file.name}" on ${label}: ${reason}`, 'error');
        throw err;
      }
    },
    [handleAudition, showNotice]
  );

  const handleLoadSampleFromUrl = useCallback(
    async (channelId, sample) => {
      const ch = DRUM_CHANNELS.find((c) => c.id === channelId);
      const label = ch ? ch.name : channelId;
      try {
        const info = await drumEngine.loadCustomSampleFromUrl(
          channelId,
          sample.url,
          sample.fileName
        );
        setCustomSamples((prev) => ({ ...prev, [channelId]: info.name }));
        showNotice(`Loaded "${info.name}" from samples/${sample.folder} on ${label}.`, 'ok');
        handleAudition(channelId);
      } catch (err) {
        const reason = err?.message || 'Unsupported audio format.';
        showNotice(`Could not load "${sample.fileName}" on ${label}: ${reason}`, 'error');
        throw err;
      }
    },
    [handleAudition, showNotice]
  );

  const handleClearSample = useCallback((channelId) => {
    drumEngine.clearCustomSample(channelId);
    setCustomSamples((prev) => {
      const next = { ...prev };
      delete next[channelId];
      return next;
    });
  }, []);

  const handleTapTempo = useCallback(() => {
    const now = performance.now();
    const recent = tapTimesRef.current.filter((t) => now - t < 2000);
    recent.push(now);
    tapTimesRef.current = recent.slice(-5);
    if (recent.length >= 2) {
      let total = 0;
      for (let i = 1; i < recent.length; i++) total += recent[i] - recent[i - 1];
      const avgMs = total / (recent.length - 1);
      const estimated = Math.round(60000 / avgMs);
      setBpm(Math.max(60, Math.min(200, estimated)));
    }
  }, []);

  const handleBarsChange = useCallback(
    (count) => {
      setBars(count);
      if (count === 1) setActivePage(0);
    },
    []
  );

  const handleSaveGroove = useCallback(
    (name) => {
      const entry = {
        id: `user-${Date.now()}`,
        name,
        genreId,
        kitId,
        bpm,
        swing,
        bars,
        createdAt: new Date().toISOString().slice(0, 10),
        pattern: clonePattern(pattern),
      };
      setSavedGrooves((prev) => [entry, ...prev]);
      setActivePresetId(entry.id);
    },
    [genreId, kitId, bpm, swing, bars, pattern]
  );

  const handleLoadPreset = useCallback(
    (preset) => {
      setGenreId(preset.genreId);
      setKitId(preset.kitId);
      setBpm(preset.bpm);
      setSwing(preset.swing);
      setBars(preset.bars);
      setActivePage(0);
      setPattern(clonePattern(preset.pattern));
      setActivePresetId(preset.id);
      setView('sequencer');
      if (!isPlaying) {
        startPlayback();
      }
    },
    [isPlaying, startPlayback]
  );

  const handleDuplicatePreset = useCallback((preset) => {
    const copy = {
      ...preset,
      id: `user-${Date.now()}`,
      name: `${preset.name} Copy`,
      createdAt: new Date().toISOString().slice(0, 10),
      pattern: clonePattern(preset.pattern),
    };
    setSavedGrooves((prev) => [copy, ...prev]);
  }, []);

  const handleDeletePreset = useCallback(
    (id) => {
      setSavedGrooves((prev) => prev.filter((g) => g.id !== id));
      if (activePresetId === id) setActivePresetId(null);
    },
    [activePresetId]
  );

  // Global keyboard shortcuts (Space: Play/Pause, G: Generate, 1-8: Audition pads)
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        handleGenerate();
      } else if (e.key >= '1' && e.key <= '8') {
        const idx = parseInt(e.key, 10) - 1;
        const ch = DRUM_CHANNELS[idx];
        if (ch) {
          setSelectedChannelId(ch.id);
          handleAudition(ch.id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleGenerate, handleAudition]);

  const currentGenre = getGenreById(genreId);

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-line bg-rack/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-[1380px] items-center justify-between gap-8 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setView('sequencer')}
            className="font-display text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0 cursor-pointer"
          >
            Drumsmith
          </button>

          <nav aria-label="Workspace views" className="flex items-center gap-6">
            {[
              { id: 'sequencer', label: 'Sequencer' },
              { id: 'mixer', label: 'Mixer' },
              { id: 'library', label: 'Library' },
            ].map((tab) => {
              const active = view === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setView(tab.id)}
                  className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-ink' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-amber-accent" />
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setIsExportOpen(true)}
            className="inline-flex items-center gap-2 rounded-md bg-amber-accent px-4 py-2 text-xs font-semibold text-canvas transition-colors hover:bg-amber-bright whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>
        </div>
      </header>

      <main className="flex-1">
        {notice && (
          <div className="mx-auto max-w-[1380px] px-4 pt-3 sm:px-6">
            <div
              role="status"
              className={`rounded-md border px-3.5 py-2 text-xs ${
                notice.type === 'error'
                  ? 'border-red-500/50 bg-red-500/15 text-red-200'
                  : 'border-amber-accent/50 bg-amber-accent/15 text-amber-bright'
              }`}
            >
              {notice.text}
            </div>
          </div>
        )}
        {view === 'sequencer' && (
          <SequencerView
            isPlaying={isPlaying}
            currentStep={currentStep}
            bpm={bpm}
            onBpmChange={setBpm}
            onTapTempo={handleTapTempo}
            bars={bars}
            onBarsChange={handleBarsChange}
            activePage={activePage}
            onPageChange={setActivePage}
            genreId={genreId}
            onGenreChange={handleGenreChange}
            kitId={kitId}
            onKitChange={(nextKit) => {
              setKitId(nextKit);
              drumEngine.trigger({
                channelId: 'kick',
                velocity: 108,
                kitId: nextKit,
                channelParams: mixer.kick,
              });
            }}
            density={density}
            onDensityChange={setDensity}
            swing={swing}
            onSwingChange={setSwing}
            humanize={humanize}
            onHumanizeChange={setHumanize}
            pattern={pattern}
            lockedChannels={lockedChannels}
            selectedChannelId={selectedChannelId}
            onSelectChannel={setSelectedChannelId}
            mixer={mixer}
            masterParams={masterParams}
            onUpdateMaster={handleUpdateMaster}
            customSamples={customSamples}
            onTogglePlay={handleTogglePlay}
            onStop={stopPlayback}
            onGenerate={handleGenerate}
            onRegenerateChannel={handleRegenerateChannel}
            onToggleLock={(chId) =>
              setLockedChannels((prev) => ({ ...prev, [chId]: !prev[chId] }))
            }
            onToggleStep={handleToggleStep}
            onSetStepVelocity={handleSetStepVelocity}
            onCycleStepRoll={handleCycleStepRoll}
            onAddFill={handleAddFill}
            onClearPattern={handleClearPattern}
            onUpdateChannel={handleUpdateChannel}
            onAudition={handleAudition}
            onLoadSample={handleLoadSample}
            onClearSample={handleClearSample}
            onSaveGroove={handleSaveGroove}
          />
        )}

        {view === 'mixer' && (
          <MixerView
            mixer={mixer}
            onUpdateChannel={handleUpdateChannel}
            onResetMixer={() => setMixer(createInitialMixer())}
            masterParams={masterParams}
            onUpdateMaster={handleUpdateMaster}
            onAudition={handleAudition}
            customSamples={customSamples}
            onOpenSampleBrowser={(chId) => setSampleBrowserChannelId(chId)}
            onClearSample={handleClearSample}
            isPlaying={isPlaying}
          />
        )}

        {view === 'library' && (
          <LibraryView
            presets={allPresets}
            activePresetId={activePresetId}
            onLoadPreset={handleLoadPreset}
            onDuplicatePreset={handleDuplicatePreset}
            onDeletePreset={handleDeletePreset}
            onSaveCurrent={handleSaveGroove}
          />
        )}
      </main>

      <ExportModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        pattern={pattern}
        bpm={bpm}
        swing={swing}
        bars={bars}
        kitId={kitId}
        genreName={currentGenre.name}
        mixer={mixer}
        masterParams={masterParams}
      />

      <SampleBrowserModal
        isOpen={sampleBrowserChannelId !== null}
        channel={DRUM_CHANNELS.find((c) => c.id === sampleBrowserChannelId) || null}
        currentSampleName={
          sampleBrowserChannelId ? customSamples[sampleBrowserChannelId] || '' : ''
        }
        onClose={() => setSampleBrowserChannelId(null)}
        onSelectFolderSample={handleLoadSampleFromUrl}
        onUploadFile={handleLoadSample}
        onClearSample={handleClearSample}
      />
    </div>
  );
}
