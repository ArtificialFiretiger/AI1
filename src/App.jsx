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
import LandingView from './components/LandingView.jsx';
import ExportModal from './components/ExportModal.jsx';
import SampleBrowserModal from './components/SampleBrowserModal.jsx';
import SampleTrimModal from './components/SampleTrimModal.jsx';
import LaneRhythmModal from './components/LaneRhythmModal.jsx';
import HistoryDrawer from './components/HistoryDrawer.jsx';
import {
  DEFAULT_MASTER_PARAMS,
  countEmbeddedSamples,
  exportFullLibraryJson,
  exportLibraryItemJson,
  normalizeMasterParams,
  normalizeMixer,
  parseLibraryImportJson,
} from './audio/libraryJson.js';

const STORAGE_KEY = 'drumsmith_saved_grooves_v1';
const HISTORY_STORAGE_KEY = 'drumsmith_history_v1';
const UPLOADED_SAMPLES_KEY = 'drumsmith_uploaded_samples_v1';
const MAX_HISTORY_ITEMS = 50;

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

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY_ITEMS) : [];
  } catch {
    return [];
  }
}

function loadUploadedSamples() {
  try {
    const raw = localStorage.getItem(UPLOADED_SAMPLES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((s) => s && s.id && s.fileName && s.dataBase64)
      : [];
  } catch {
    return [];
  }
}

function clonePattern(pattern) {
  const out = {};
  for (const ch of DRUM_CHANNELS) {
    const src = pattern[ch.id] || [];
    out[ch.id] = Array.from({ length: 32 }, (_, i) => {
      if (!src[i]) {
        return { active: false, velocity: 100, roll: 1, pitch: 0, pan: 0 };
      }
      const rawPan = Number(src[i].pan);
      return {
        ...src[i],
        pitch: Math.max(-12, Math.min(12, Math.round(Number(src[i].pitch) || 0))),
        pan: Number.isFinite(rawPan) ? Math.max(-1, Math.min(1, rawPan)) : 0,
      };
    });
  }
  return out;
}

export default function App() {
  const initialPreset = STARTER_PRESETS[0];

  const [view, setView] = useState('landing');
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [sampleBrowserChannelId, setSampleBrowserChannelId] = useState(null);
  const [trimModalChannelId, setTrimModalChannelId] = useState(null);
  const [rhythmModalChannelId, setRhythmModalChannelId] = useState(null);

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
  const [masterParams, setMasterParams] = useState(() => ({
    ...DEFAULT_MASTER_PARAMS,
  }));
  const [customSamples, setCustomSamples] = useState({});
  const [uploadedSamples, setUploadedSamples] = useState(() => loadUploadedSamples());
  const [savedGrooves, setSavedGrooves] = useState(() => loadSavedGrooves());
  const [activePresetId, setActivePresetId] = useState(initialPreset.id);
  const [history, setHistory] = useState(() => loadHistory());
  const [activeHistoryId, setActiveHistoryId] = useState(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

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

  const masterParamsRef = useRef(masterParams);
  useEffect(() => {
    masterParamsRef.current = masterParams;
    drumEngine.updateMaster(masterParams, bpm);
  }, [masterParams, bpm]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedGrooves));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedGrooves]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage quota errors
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(UPLOADED_SAMPLES_KEY, JSON.stringify(uploadedSamples));
    } catch {
      showNotice(
        'Uploaded sample is ready for this session, but browser storage is full so it may not persist after refresh.',
        'info'
      );
    }
  }, [uploadedSamples, showNotice]);

  const recordHistory = useCallback((snapshot) => {
    const entry = {
      id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      source: snapshot.source || 'Generated',
      genreId: snapshot.genreId,
      kitId: snapshot.kitId,
      bpm: snapshot.bpm,
      swing: snapshot.swing,
      bars: snapshot.bars,
      density: snapshot.density,
      pattern: clonePattern(snapshot.pattern),
      mixer: normalizeMixer(snapshot.mixer ?? stateRef.current.mixer),
      masterParams: normalizeMasterParams(
        snapshot.masterParams ?? masterParamsRef.current
      ),
    };
    setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY_ITEMS));
    setActiveHistoryId(entry.id);
  }, []);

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

        const stepPitch = Math.max(-12, Math.min(12, Math.round(cell.pitch || 0)));
        const stepPan = Math.max(-1, Math.min(1, Number(cell.pan) || 0));
        const stepParams =
          stepPitch !== 0 || stepPan !== 0
            ? {
                ...chMix,
                pitch: Math.max(-24, Math.min(24, (chMix?.pitch ?? 0) + stepPitch)),
                pan: Math.max(-1, Math.min(1, (chMix?.pan ?? 0) + stepPan)),
              }
            : chMix;

        drumEngine.trigger({
          channelId: ch.id,
          time: finalTime,
          velocity: finalVel,
          kitId: curKit,
          channelParams: stepParams,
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
    recordHistory({
      source: 'Generated',
      genreId,
      kitId,
      bpm,
      swing,
      bars,
      density,
      pattern: next,
    });
    drumEngine.unlock();
  }, [genreId, kitId, bpm, swing, bars, density, lockedChannels, pattern, recordHistory]);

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
      recordHistory({
        source: `${g.name} preset`,
        genreId: g.id,
        kitId: g.defaultKit,
        bpm: g.defaultBpm,
        swing: g.defaultSwing,
        bars,
        density,
        pattern: next,
      });
      return { genre: g, nextPattern: next };
    },
    [density, bars, lockedChannels, pattern, recordHistory]
  );

  const handlePreviewGenre = useCallback(
    (targetGenreId) => {
      const { genre: g, nextPattern } = handleGenreChange(targetGenreId);
      stateRef.current = {
        ...stateRef.current,
        pattern: nextPattern,
        bpm: g.defaultBpm,
        swing: g.defaultSwing,
        kitId: g.defaultKit,
      };
      if (isPlaying) stopPlayback();
      startPlayback();
    },
    [handleGenreChange, isPlaying, stopPlayback, startPlayback]
  );

  const handleAuditionKit = useCallback(
    (nextKit) => {
      setKitId(nextKit);
      drumEngine.unlock();
      drumEngine.trigger({
        channelId: 'kick',
        velocity: 108,
        kitId: nextKit,
        channelParams: mixer.kick,
      });
    },
    [mixer]
  );

  const handleRegenerateChannel = useCallback(
    (channelId) => {
      const ch = DRUM_CHANNELS.find((c) => c.id === channelId);
      const nextPattern = {
        ...pattern,
        [channelId]: generateChannelSteps(channelId, genreId, density, 32),
      };
      setPattern(nextPattern);
      setActivePresetId(null);
      recordHistory({
        source: `${ch ? ch.name : channelId} regen`,
        genreId,
        kitId,
        bpm,
        swing,
        bars,
        density,
        pattern: nextPattern,
      });
      handleAudition(channelId);
    },
    [pattern, genreId, kitId, bpm, swing, bars, density, handleAudition, recordHistory]
  );

  const handleApplyLaneRhythm = useCallback(
    (channelId, rhythm, { mode = 'replace', scope = 'all', includePitch = true } = {}) => {
      const ch = DRUM_CHANNELS.find((c) => c.id === channelId);
      const startIdx = scope === 'page' && bars === 2 ? activePage * 16 : 0;
      const endIdx = scope === 'page' && bars === 2 ? startIdx + 16 : 32;

      const currentRow = pattern[channelId] || [];
      const nextRow = Array.from({ length: 32 }, (_, i) => {
        const existing = currentRow[i] || {
          active: false,
          velocity: 100,
          roll: 1,
          pitch: 0,
          pan: 0,
        };
        if (i < startIdx || i >= endIdx) {
          return { ...existing };
        }
        const presetHit = rhythm.steps[i];
        if (presetHit) {
          return {
            active: true,
            velocity: Math.max(16, Math.min(127, Math.round(presetHit.velocity ?? 108))),
            roll: Math.max(1, Math.min(4, Math.round(presetHit.roll ?? 1))),
            pitch: includePitch
              ? Math.max(-12, Math.min(12, Math.round(presetHit.pitch ?? 0)))
              : 0,
            pan: existing.pan ?? 0,
          };
        }
        if (mode === 'merge') {
          return { ...existing };
        }
        return { active: false, velocity: 100, roll: 1, pitch: 0, pan: 0 };
      });

      const nextPattern = { ...pattern, [channelId]: nextRow };
      setPattern(nextPattern);
      setActivePresetId(null);
      setSelectedChannelId(channelId);
      recordHistory({
        source: `${ch ? ch.name : channelId}: ${rhythm.name}`,
        genreId,
        kitId,
        bpm,
        swing,
        bars,
        density,
        pattern: nextPattern,
      });
      showNotice(
        `${mode === 'merge' ? 'Layered' : 'Applied'} ${rhythm.name} on ${ch ? ch.name : channelId}.`,
        'ok'
      );
      handleAudition(channelId);
    },
    [
      pattern,
      bars,
      activePage,
      genreId,
      kitId,
      bpm,
      swing,
      density,
      recordHistory,
      showNotice,
      handleAudition,
    ]
  );

  const handleToggleStep = useCallback(
    (channelId, stepIndex) => {
      setPattern((prev) => {
        const nextRow = prev[channelId].map((s, i) =>
          i === stepIndex ? { ...s, active: !s.active } : s
        );
        if (nextRow[stepIndex].active && !isPlaying) {
          const stepPitch = Math.max(
            -12,
            Math.min(12, Math.round(nextRow[stepIndex].pitch || 0))
          );
          const stepPan = Math.max(-1, Math.min(1, Number(nextRow[stepIndex].pan) || 0));
          const chMix = mixer[channelId];
          const stepParams =
            stepPitch !== 0 || stepPan !== 0
              ? {
                  ...chMix,
                  pitch: Math.max(-24, Math.min(24, (chMix?.pitch ?? 0) + stepPitch)),
                  pan: Math.max(-1, Math.min(1, (chMix?.pan ?? 0) + stepPan)),
                }
              : chMix;
          drumEngine.trigger({
            channelId,
            velocity: nextRow[stepIndex].velocity,
            kitId,
            channelParams: stepParams,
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

  const handleSetStepPitch = useCallback((channelId, stepIndex, pitch) => {
    const clamped = Math.max(-12, Math.min(12, Math.round(Number(pitch) || 0)));
    setPattern((prev) => {
      const nextRow = prev[channelId].map((s, i) =>
        i === stepIndex ? { ...s, active: true, pitch: clamped } : s
      );
      return { ...prev, [channelId]: nextRow };
    });
    setActivePresetId(null);
  }, []);

  const handleResetChannelPitch = useCallback((channelId) => {
    setPattern((prev) => {
      const nextRow = prev[channelId].map((s) => ({ ...s, pitch: 0 }));
      return { ...prev, [channelId]: nextRow };
    });
    setActivePresetId(null);
  }, []);

  const handleSetStepPan = useCallback((channelId, stepIndex, pan) => {
    const num = Number(pan);
    const clamped = Number.isFinite(num)
      ? Math.max(-1, Math.min(1, Math.round(num * 50) / 50))
      : 0;
    setPattern((prev) => {
      const nextRow = prev[channelId].map((s, i) =>
        i === stepIndex ? { ...s, active: true, pan: clamped } : s
      );
      return { ...prev, [channelId]: nextRow };
    });
    setActivePresetId(null);
  }, []);

  const handleResetChannelPan = useCallback((channelId) => {
    setPattern((prev) => {
      const nextRow = prev[channelId].map((s) => ({ ...s, pan: 0 }));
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
    const nextPattern = addTurnaroundFill(pattern, bars * 16);
    setPattern(nextPattern);
    setActivePresetId(null);
    recordHistory({
      source: 'Fill added',
      genreId,
      kitId,
      bpm,
      swing,
      bars,
      density,
      pattern: nextPattern,
    });
  }, [pattern, genreId, kitId, bpm, swing, bars, density, recordHistory]);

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

  const resetSampleTrim = useCallback((channelId) => {
    const patch = { sampleStart: 0, sampleEnd: 1, sampleHold: true, sampleGain: 1 };
    setMixer((prev) => ({
      ...prev,
      [channelId]: { ...prev[channelId], ...patch },
    }));
    stateRef.current = {
      ...stateRef.current,
      mixer: {
        ...stateRef.current.mixer,
        [channelId]: { ...stateRef.current.mixer[channelId], ...patch },
      },
    };
    return patch;
  }, []);

  const auditionFullSample = useCallback(
    (channelId, trimPatch) => {
      drumEngine.trigger({
        channelId,
        velocity: 108,
        kitId,
        channelParams: { ...mixer[channelId], ...trimPatch },
      });
    },
    [kitId, mixer]
  );

  const handleLoadSample = useCallback(
    async (channelId, file) => {
      const ch = DRUM_CHANNELS.find((c) => c.id === channelId);
      const label = ch ? ch.name : channelId;
      try {
        const info = await drumEngine.loadCustomSample(channelId, file);
        const sampleId = `upload-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const uploadedEntry = {
          id: sampleId,
          fileName: info.name,
          name: info.name.replace(/\.[^.]+$/, ''),
          folder: 'uploaded',
          folderLabel: 'Uploaded',
          mimeType: info.mimeType || 'audio/wav',
          dataBase64: info.dataBase64,
          uploadedAt: new Date().toISOString(),
          isUploaded: true,
        };
        setUploadedSamples((prev) => [
          uploadedEntry,
          ...prev.filter(
            (item) => item.fileName.toLowerCase() !== info.name.toLowerCase()
          ),
        ]);
        const trimPatch = resetSampleTrim(channelId);
        setCustomSamples((prev) => ({ ...prev, [channelId]: info.name }));
        showNotice(`Loaded "${info.name}" on ${label} and added to Choose Sample.`, 'ok');
        auditionFullSample(channelId, trimPatch);
      } catch (err) {
        const reason = err?.message || 'Unsupported audio format.';
        showNotice(`Could not load "${file.name}" on ${label}: ${reason}`, 'error');
        throw err;
      }
    },
    [auditionFullSample, resetSampleTrim, showNotice]
  );

  const handleLoadUploadedSample = useCallback(
    async (channelId, sample) => {
      const ch = DRUM_CHANNELS.find((c) => c.id === channelId);
      const label = ch ? ch.name : channelId;
      try {
        const info = await drumEngine.loadCustomSampleFromData(channelId, sample);
        const trimPatch = resetSampleTrim(channelId);
        setCustomSamples((prev) => ({ ...prev, [channelId]: info.name }));
        showNotice(`Loaded "${info.name}" from Uploaded on ${label}.`, 'ok');
        auditionFullSample(channelId, trimPatch);
      } catch (err) {
        const reason = err?.message || 'Unsupported audio format.';
        showNotice(`Could not load "${sample.fileName}" on ${label}: ${reason}`, 'error');
        throw err;
      }
    },
    [auditionFullSample, resetSampleTrim, showNotice]
  );

  const handleDeleteUploadedSample = useCallback(
    (sampleId) => {
      drumEngine.removeCachedSample(sampleId);
      setUploadedSamples((prev) => prev.filter((item) => item.id !== sampleId));
    },
    []
  );

  const handleSlurpSampleFromUrl = useCallback(
    async (channelId, rawUrl, customName) => {
      const ch = DRUM_CHANNELS.find((c) => c.id === channelId);
      const label = ch ? ch.name : channelId;
      try {
        const info = await drumEngine.slurpSampleFromUrl(channelId, rawUrl, customName);
        const sampleId = `upload-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const uploadedEntry = {
          id: sampleId,
          fileName: info.name,
          name: info.name.replace(/\.[^.]+$/, ''),
          folder: 'uploaded',
          folderLabel: 'Uploaded',
          mimeType: info.mimeType || 'audio/wav',
          dataBase64: info.dataBase64,
          sourceUrl: info.sourceUrl,
          uploadedAt: new Date().toISOString(),
          isUploaded: true,
        };
        setUploadedSamples((prev) => [
          uploadedEntry,
          ...prev.filter(
            (item) => item.fileName.toLowerCase() !== info.name.toLowerCase()
          ),
        ]);
        const trimPatch = resetSampleTrim(channelId);
        setCustomSamples((prev) => ({ ...prev, [channelId]: info.name }));
        showNotice(`Grabbed "${info.name}" on ${label} and added to Choose Sample.`, 'ok');
        auditionFullSample(channelId, trimPatch);
      } catch (err) {
        const reason = err?.message || 'Could not download sample from URL.';
        showNotice(`Could not load sample URL on ${label}: ${reason}`, 'error');
        throw err;
      }
    },
    [auditionFullSample, resetSampleTrim, showNotice]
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
        const trimPatch = resetSampleTrim(channelId);
        setCustomSamples((prev) => ({ ...prev, [channelId]: info.name }));
        showNotice(`Loaded "${info.name}" from samples/${sample.folder} on ${label}.`, 'ok');
        auditionFullSample(channelId, trimPatch);
      } catch (err) {
        const reason = err?.message || 'Unsupported audio format.';
        showNotice(`Could not load "${sample.fileName}" on ${label}: ${reason}`, 'error');
        throw err;
      }
    },
    [auditionFullSample, resetSampleTrim, showNotice]
  );

  const handleClearSample = useCallback(
    (channelId) => {
      drumEngine.clearCustomSample(channelId);
      resetSampleTrim(channelId);
      setCustomSamples((prev) => {
        const next = { ...prev };
        delete next[channelId];
        return next;
      });
    },
    [resetSampleTrim]
  );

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
      const samples = drumEngine.serializeCustomSamples();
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
        mixer: normalizeMixer(mixer),
        masterParams: normalizeMasterParams(masterParams),
        samples,
      };
      setSavedGrooves((prev) => [entry, ...prev]);
      setActivePresetId(entry.id);
      const count = Object.keys(samples).length;
      showNotice(
        count > 0
          ? `Saved "${name}" with mixer settings and ${count} embedded ${count === 1 ? 'sample' : 'samples'}.`
          : `Saved "${name}" with mixer settings to Library.`,
        'ok'
      );
    },
    [genreId, kitId, bpm, swing, bars, pattern, mixer, masterParams, showNotice]
  );

  const handleLoadPreset = useCallback(
    async (preset) => {
      const nextPattern = clonePattern(preset.pattern);
      const nextMixer = preset.mixer ? normalizeMixer(preset.mixer) : createInitialMixer();
      const nextMaster = preset.masterParams
        ? normalizeMasterParams(preset.masterParams)
        : { ...DEFAULT_MASTER_PARAMS };

      setGenreId(preset.genreId);
      setKitId(preset.kitId);
      setBpm(preset.bpm);
      setSwing(preset.swing);
      setBars(preset.bars);
      setActivePage(0);
      setPattern(nextPattern);
      setMixer(nextMixer);
      setMasterParams(nextMaster);
      drumEngine.updateMaster(nextMaster);
      stateRef.current = {
        ...stateRef.current,
        pattern: nextPattern,
        bpm: preset.bpm,
        swing: preset.swing,
        bars: preset.bars,
        kitId: preset.kitId,
        mixer: nextMixer,
      };
      setActivePresetId(preset.id);
      setView('sequencer');
      try {
        const restoredNames = await drumEngine.restoreCustomSamples(preset.samples || {});
        setCustomSamples(restoredNames);
        const count = Object.keys(restoredNames).length;
        if (count > 0) {
          showNotice(
            `Loaded "${preset.name}" with ${count} ${count === 1 ? 'sample' : 'samples'}.`,
            'ok'
          );
        }
      } catch (err) {
        showNotice(
          `Loaded "${preset.name}", but could not decode an embedded sample: ${err?.message || 'Unknown error'}`,
          'error'
        );
      }
      if (!isPlaying) {
        startPlayback();
      }
    },
    [isPlaying, startPlayback, showNotice]
  );

  const handleDuplicatePreset = useCallback((preset) => {
    const copy = {
      ...preset,
      id: `user-${Date.now()}`,
      name: `${preset.name} Copy`,
      createdAt: new Date().toISOString().slice(0, 10),
      pattern: clonePattern(preset.pattern),
      mixer: normalizeMixer(preset.mixer),
      masterParams: normalizeMasterParams(preset.masterParams),
      samples: preset.samples ? { ...preset.samples } : {},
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

  const handleExportItemJson = useCallback(
    (preset) => {
      try {
        exportLibraryItemJson(preset);
        const sampleCount = countEmbeddedSamples(preset);
        showNotice(
          `Exported "${preset.name}" (${sampleCount} ${sampleCount === 1 ? 'sample' : 'samples'}).`,
          'ok'
        );
      } catch (err) {
        showNotice(`Could not export "${preset.name}": ${err?.message || 'Export error'}`, 'error');
      }
    },
    [showNotice]
  );

  const handleExportLibraryJson = useCallback(() => {
    try {
      exportFullLibraryJson(savedGrooves);
      const totalSamples = savedGrooves.reduce(
        (sum, item) => sum + countEmbeddedSamples(item),
        0
      );
      showNotice(
        `Exported ${savedGrooves.length} library ${savedGrooves.length === 1 ? 'item' : 'items'} with ${totalSamples} embedded ${totalSamples === 1 ? 'sample' : 'samples'}.`,
        'ok'
      );
    } catch (err) {
      showNotice(`Could not export library: ${err?.message || 'Export error'}`, 'error');
    }
  }, [savedGrooves, showNotice]);

  const handleImportJson = useCallback(
    async (file, expectedMode) => {
      try {
        const text = await file.text();
        const result = parseLibraryImportJson(text, expectedMode);
        setSavedGrooves((prev) => [...result.items, ...prev]);
        const totalSamples = result.items.reduce(
          (sum, item) => sum + countEmbeddedSamples(item),
          0
        );
        if (result.items.length === 1) {
          showNotice(
            `Imported "${result.items[0].name}" (${totalSamples} ${totalSamples === 1 ? 'sample' : 'samples'}).`,
            'ok'
          );
        } else {
          showNotice(
            `Imported ${result.items.length} grooves (${totalSamples} embedded ${totalSamples === 1 ? 'sample' : 'samples'}) into Library.`,
            'ok'
          );
        }
      } catch (err) {
        showNotice(err?.message || 'Could not import JSON file.', 'error');
      }
    },
    [showNotice]
  );

  const handleLoadHistoryEntry = useCallback((entry) => {
    const nextPattern = clonePattern(entry.pattern);
    setGenreId(entry.genreId);
    setKitId(entry.kitId);
    setBpm(entry.bpm);
    setSwing(entry.swing);
    setBars(entry.bars);
    if (typeof entry.density === 'number') setDensity(entry.density);
    setActivePage(0);
    setPattern(nextPattern);
    if (entry.mixer) {
      const nextMixer = normalizeMixer(entry.mixer);
      setMixer(nextMixer);
      stateRef.current = { ...stateRef.current, mixer: nextMixer };
    }
    if (entry.masterParams) {
      const nextMaster = normalizeMasterParams(entry.masterParams);
      setMasterParams(nextMaster);
      drumEngine.updateMaster(nextMaster);
    }
    setActivePresetId(null);
    setActiveHistoryId(entry.id);
    setView('sequencer');
  }, []);

  const handleBookmarkHistoryEntry = useCallback(
    (entry) => {
      const genre = getGenreById(entry.genreId);
      const saved = {
        id: `user-${Date.now()}`,
        name: `${genre.name} ${entry.bpm} BPM`,
        genreId: entry.genreId,
        kitId: entry.kitId,
        bpm: entry.bpm,
        swing: entry.swing,
        bars: entry.bars,
        createdAt: new Date().toISOString().slice(0, 10),
        pattern: clonePattern(entry.pattern),
        mixer: normalizeMixer(entry.mixer ?? stateRef.current.mixer),
        masterParams: normalizeMasterParams(
          entry.masterParams ?? masterParamsRef.current
        ),
      };
      setSavedGrooves((prev) => [saved, ...prev]);
      setActivePresetId(saved.id);
      showNotice(`Saved "${saved.name}" with mixer settings to Library.`, 'ok');
    },
    [showNotice]
  );

  const handleDeleteHistoryEntry = useCallback(
    (id) => {
      setHistory((prev) => prev.filter((item) => item.id !== id));
      if (activeHistoryId === id) setActiveHistoryId(null);
    },
    [activeHistoryId]
  );

  const handleClearHistory = useCallback(() => {
    setHistory([]);
    setActiveHistoryId(null);
  }, []);

  const handleSnapshotCurrent = useCallback(() => {
    recordHistory({
      source: 'Manual snapshot',
      genreId,
      kitId,
      bpm,
      swing,
      bars,
      density,
      pattern,
    });
    showNotice('Current beat saved to History.', 'ok');
  }, [recordHistory, genreId, kitId, bpm, swing, bars, density, pattern, showNotice]);

  // History array is newest-first: stepping back moves toward higher index (older)
  const activeHistoryIdx = activeHistoryId
    ? history.findIndex((item) => item.id === activeHistoryId)
    : -1;
  const canStepBack =
    history.length > 0 &&
    (activeHistoryIdx === -1 ? true : activeHistoryIdx < history.length - 1);
  const canStepForward = activeHistoryIdx > 0;

  const handleStepHistoryBack = useCallback(() => {
    if (history.length === 0) return;
    const targetIdx =
      activeHistoryIdx === -1 ? 0 : Math.min(history.length - 1, activeHistoryIdx + 1);
    handleLoadHistoryEntry(history[targetIdx]);
  }, [history, activeHistoryIdx, handleLoadHistoryEntry]);

  const handleStepHistoryForward = useCallback(() => {
    if (activeHistoryIdx <= 0) return;
    handleLoadHistoryEntry(history[activeHistoryIdx - 1]);
  }, [history, activeHistoryIdx, handleLoadHistoryEntry]);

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
            onClick={() => setView('landing')}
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

          {view === 'landing' ? (
            <button
              type="button"
              onClick={() => setView('sequencer')}
              className="inline-flex items-center gap-2 rounded-md bg-amber-accent px-4 py-2 text-xs font-semibold text-canvas transition-colors hover:bg-amber-bright whitespace-nowrap shrink-0 cursor-pointer"
            >
              Launch Studio
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsExportOpen(true)}
              className="inline-flex items-center gap-2 rounded-md bg-amber-accent px-4 py-2 text-xs font-semibold text-canvas transition-colors hover:bg-amber-bright whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export
            </button>
          )}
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
        {view === 'landing' && (
          <LandingView
            activeGenreId={genreId}
            activeKitId={kitId}
            isPlaying={isPlaying}
            onLaunchSequencer={() => setView('sequencer')}
            onOpenMixer={() => setView('mixer')}
            onOpenLibrary={() => setView('library')}
            onOpenExport={() => setIsExportOpen(true)}
            onSelectGenreAndOpen={(gId) => {
              handleGenreChange(gId);
              setView('sequencer');
            }}
            onPreviewGenre={handlePreviewGenre}
            onStopPlayback={stopPlayback}
            onAuditionKit={handleAuditionKit}
          />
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
            onSetStepPitch={handleSetStepPitch}
            onResetChannelPitch={handleResetChannelPitch}
            onSetStepPan={handleSetStepPan}
            onResetChannelPan={handleResetChannelPan}
            onCycleStepRoll={handleCycleStepRoll}
            onAddFill={handleAddFill}
            onClearPattern={handleClearPattern}
            onUpdateChannel={handleUpdateChannel}
            onAudition={handleAudition}
            onLoadSample={handleLoadSample}
            onClearSample={handleClearSample}
            onOpenSampleBrowser={(chId) => setSampleBrowserChannelId(chId)}
            onOpenSampleTrim={(chId) => setTrimModalChannelId(chId)}
            onOpenLaneRhythm={(chId) => setRhythmModalChannelId(chId)}
            onSaveGroove={handleSaveGroove}
            historyCount={history.length}
            canStepBack={canStepBack}
            canStepForward={canStepForward}
            onStepHistoryBack={handleStepHistoryBack}
            onStepHistoryForward={handleStepHistoryForward}
            onOpenHistory={() => setIsHistoryOpen(true)}
          />
        )}

        {view === 'mixer' && (
          <MixerView
            mixer={mixer}
            onUpdateChannel={handleUpdateChannel}
            onResetMixer={() => {
              setMixer(createInitialMixer());
              setMasterParams({ ...DEFAULT_MASTER_PARAMS });
            }}
            masterParams={masterParams}
            onUpdateMaster={handleUpdateMaster}
            onAudition={handleAudition}
            customSamples={customSamples}
            onOpenSampleBrowser={(chId) => setSampleBrowserChannelId(chId)}
            onOpenSampleTrim={(chId) => setTrimModalChannelId(chId)}
            onClearSample={handleClearSample}
            isPlaying={isPlaying}
            bpm={bpm}
          />
        )}

        {view === 'library' && (
          <LibraryView
            presets={allPresets}
            savedCount={savedGrooves.length}
            activePresetId={activePresetId}
            onLoadPreset={handleLoadPreset}
            onDuplicatePreset={handleDuplicatePreset}
            onDeletePreset={handleDeletePreset}
            onSaveCurrent={handleSaveGroove}
            onExportItem={handleExportItemJson}
            onExportLibrary={handleExportLibraryJson}
            onImportItem={(file) => handleImportJson(file, 'item')}
            onImportLibrary={(file) => handleImportJson(file, 'library')}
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
        uploadedSamples={uploadedSamples}
        onClose={() => setSampleBrowserChannelId(null)}
        onSelectFolderSample={handleLoadSampleFromUrl}
        onSelectUploadedSample={handleLoadUploadedSample}
        onDeleteUploadedSample={handleDeleteUploadedSample}
        onUploadFile={handleLoadSample}
        onSlurpUrl={handleSlurpSampleFromUrl}
        onClearSample={handleClearSample}
      />

      <SampleTrimModal
        isOpen={trimModalChannelId !== null}
        channel={DRUM_CHANNELS.find((c) => c.id === trimModalChannelId) || null}
        sampleName={trimModalChannelId ? customSamples[trimModalChannelId] || '' : ''}
        channelMixer={trimModalChannelId ? mixer[trimModalChannelId] : null}
        onClose={() => setTrimModalChannelId(null)}
        onUpdateChannel={handleUpdateChannel}
        onOpenSampleBrowser={(chId) => setSampleBrowserChannelId(chId)}
      />

      <LaneRhythmModal
        isOpen={rhythmModalChannelId !== null}
        channel={DRUM_CHANNELS.find((c) => c.id === rhythmModalChannelId) || null}
        bars={bars}
        activePage={activePage}
        onClose={() => setRhythmModalChannelId(null)}
        onApplyRhythm={handleApplyLaneRhythm}
      />

      <HistoryDrawer
        isOpen={isHistoryOpen}
        history={history}
        activeHistoryId={activeHistoryId}
        onClose={() => setIsHistoryOpen(false)}
        onLoadEntry={(entry) => {
          handleLoadHistoryEntry(entry);
          setIsHistoryOpen(false);
        }}
        onBookmarkEntry={handleBookmarkHistoryEntry}
        onDeleteEntry={handleDeleteHistoryEntry}
        onClearHistory={handleClearHistory}
        onSnapshotCurrent={handleSnapshotCurrent}
      />
    </div>
  );
}
