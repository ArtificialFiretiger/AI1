import { DRUM_CHANNELS } from '../data/channels.js';

export const GROOVE_FORMAT = 'drumsmith-groove';
export const LIBRARY_FORMAT = 'drumsmith-library';

export const DEFAULT_MASTER_PARAMS = {
  drive: 0.22,
  tone: 0.05,
  compression: 0.35,
  volume: 0.85,
  reverbLevel: 0.45,
  reverbDecay: 0.45,
  delayLevel: 0.42,
  delayFeedback: 0.38,
  delaySync: '1/8d',
};

const VALID_DELAY_SYNCS = ['1/16', '1/8', '1/8d', '1/4'];

function clampNumber(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

export function normalizeMixer(rawMixer) {
  const out = {};
  for (const ch of DRUM_CHANNELS) {
    const src = rawMixer && typeof rawMixer === 'object' ? rawMixer[ch.id] : null;
    const sampleStart = clampNumber(src?.sampleStart, 0, 0.995, 0);
    const sampleEnd = clampNumber(src?.sampleEnd, sampleStart + 0.005, 1, 1);
    out[ch.id] = {
      volume: clampNumber(src?.volume, 0, 1.1, ch.defaultVolume),
      pan: clampNumber(src?.pan, -1, 1, ch.defaultPan),
      pitch: Math.round(clampNumber(src?.pitch, -12, 12, ch.defaultPitch)),
      decay: clampNumber(src?.decay, 0.08, 1, ch.defaultDecay),
      drive: clampNumber(src?.drive, 0, 1, ch.defaultDrive),
      reverb: clampNumber(src?.reverb, 0, 1, ch.defaultReverb ?? 0),
      delay: clampNumber(src?.delay, 0, 1, ch.defaultDelay ?? 0),
      sampleStart,
      sampleEnd,
      sampleHold: src?.sampleHold !== false,
      sampleGain: clampNumber(src?.sampleGain, 0.1, 6, 1),
      muted: Boolean(src?.muted),
      solo: Boolean(src?.solo),
    };
  }
  return out;
}

export function normalizeMasterParams(rawMaster) {
  const src = rawMaster && typeof rawMaster === 'object' ? rawMaster : null;
  const sync =
    typeof src?.delaySync === 'string' && VALID_DELAY_SYNCS.includes(src.delaySync)
      ? src.delaySync
      : DEFAULT_MASTER_PARAMS.delaySync;
  return {
    drive: clampNumber(src?.drive, 0, 1, DEFAULT_MASTER_PARAMS.drive),
    tone: clampNumber(src?.tone, -1, 1, DEFAULT_MASTER_PARAMS.tone),
    compression: clampNumber(
      src?.compression,
      0,
      1,
      DEFAULT_MASTER_PARAMS.compression
    ),
    volume: clampNumber(src?.volume, 0, 1.2, DEFAULT_MASTER_PARAMS.volume),
    reverbLevel: clampNumber(
      src?.reverbLevel,
      0,
      1,
      DEFAULT_MASTER_PARAMS.reverbLevel
    ),
    reverbDecay: clampNumber(
      src?.reverbDecay,
      0.15,
      1,
      DEFAULT_MASTER_PARAMS.reverbDecay
    ),
    delayLevel: clampNumber(
      src?.delayLevel,
      0,
      1,
      DEFAULT_MASTER_PARAMS.delayLevel
    ),
    delayFeedback: clampNumber(
      src?.delayFeedback,
      0,
      0.82,
      DEFAULT_MASTER_PARAMS.delayFeedback
    ),
    delaySync: sync,
  };
}

function downloadJsonBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function arrayBufferToBase64(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, slice);
  }
  return btoa(binary);
}

export function base64ToArrayBuffer(base64) {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function slugify(name) {
  return (
    String(name || 'groove')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'groove'
  );
}

function normalizePattern(rawPattern) {
  const out = {};
  for (const ch of DRUM_CHANNELS) {
    const src = Array.isArray(rawPattern?.[ch.id]) ? rawPattern[ch.id] : [];
    out[ch.id] = Array.from({ length: 32 }, (_, i) => {
      const cell = src[i];
      if (!cell || typeof cell !== 'object') {
        return { active: false, velocity: 100, roll: 1, pitch: 0, pan: 0 };
      }
      return {
        active: Boolean(cell.active),
        velocity: Math.max(1, Math.min(127, Math.round(Number(cell.velocity) || 100))),
        roll: Math.max(1, Math.min(4, Math.round(Number(cell.roll) || 1))),
        pitch: Math.max(-12, Math.min(12, Math.round(Number(cell.pitch) || 0))),
        pan: clampNumber(cell.pan, -1, 1, 0),
      };
    });
  }
  return out;
}

function normalizeSamples(rawSamples) {
  if (!rawSamples || typeof rawSamples !== 'object') return {};
  const out = {};
  for (const ch of DRUM_CHANNELS) {
    const entry = rawSamples[ch.id];
    if (
      entry &&
      typeof entry === 'object' &&
      typeof entry.name === 'string' &&
      typeof entry.dataBase64 === 'string' &&
      entry.dataBase64.length > 0
    ) {
      out[ch.id] = {
        name: entry.name,
        mimeType: typeof entry.mimeType === 'string' ? entry.mimeType : 'audio/wav',
        dataBase64: entry.dataBase64,
      };
    }
  }
  return out;
}

function normalizeItem(rawItem, index = 0) {
  if (!rawItem || typeof rawItem !== 'object') {
    throw new Error('Invalid groove entry in JSON file.');
  }
  return {
    id: `user-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    name: typeof rawItem.name === 'string' && rawItem.name.trim() ? rawItem.name.trim() : 'Imported Groove',
    genreId: typeof rawItem.genreId === 'string' ? rawItem.genreId : 'trap',
    kitId: typeof rawItem.kitId === 'string' ? rawItem.kitId : '808-trap',
    bpm: Math.max(60, Math.min(200, Math.round(Number(rawItem.bpm) || 120))),
    swing: Math.max(0, Math.min(60, Math.round(Number(rawItem.swing) || 0))),
    bars: Number(rawItem.bars) === 1 ? 1 : 2,
    createdAt:
      typeof rawItem.createdAt === 'string' && rawItem.createdAt
        ? rawItem.createdAt
        : new Date().toISOString().slice(0, 10),
    pattern: normalizePattern(rawItem.pattern),
    mixer: normalizeMixer(rawItem.mixer),
    masterParams: normalizeMasterParams(rawItem.masterParams),
    samples: normalizeSamples(rawItem.samples),
  };
}

function stripRuntimeFields(preset) {
  return {
    name: preset.name,
    genreId: preset.genreId,
    kitId: preset.kitId,
    bpm: preset.bpm,
    swing: preset.swing,
    bars: preset.bars,
    createdAt: preset.createdAt,
    pattern: normalizePattern(preset.pattern),
    mixer: normalizeMixer(preset.mixer),
    masterParams: normalizeMasterParams(preset.masterParams),
    samples: normalizeSamples(preset.samples),
  };
}

export function exportLibraryItemJson(preset) {
  const payload = {
    format: GROOVE_FORMAT,
    version: 1,
    exportedAt: new Date().toISOString(),
    item: stripRuntimeFields(preset),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  downloadJsonBlob(blob, `drumsmith-item-${slugify(preset.name)}.json`);
}

export function exportFullLibraryJson(presets) {
  const payload = {
    format: LIBRARY_FORMAT,
    version: 1,
    exportedAt: new Date().toISOString(),
    items: presets.map(stripRuntimeFields),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const dateStamp = new Date().toISOString().slice(0, 10);
  downloadJsonBlob(blob, `drumsmith-library-${dateStamp}.json`);
}

export function parseLibraryImportJson(text, expectedMode = 'any') {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid JSON structure.');
  }

  // Full library format
  if (parsed.format === LIBRARY_FORMAT && Array.isArray(parsed.items)) {
    if (expectedMode === 'item') {
      throw new Error('This file is a full library backup. Use "Import Library" instead.');
    }
    const items = parsed.items.map((item, i) => normalizeItem(item, i));
    return { mode: 'library', items };
  }

  // Single groove item format
  if (parsed.format === GROOVE_FORMAT && parsed.item) {
    if (expectedMode === 'library') {
      throw new Error('This file is a single groove item. Use "Import Item" instead.');
    }
    return { mode: 'item', items: [normalizeItem(parsed.item, 0)] };
  }

  // Lenient fallback for raw { items: [...] } or single groove object with pattern
  if (Array.isArray(parsed.items) && parsed.items.length > 0) {
    return { mode: 'library', items: parsed.items.map((item, i) => normalizeItem(item, i)) };
  }
  if (parsed.pattern && typeof parsed.pattern === 'object') {
    return { mode: 'item', items: [normalizeItem(parsed, 0)] };
  }

  throw new Error('Unrecognized Drumsmith JSON file.');
}

export function countEmbeddedSamples(item) {
  if (!item?.samples || typeof item.samples !== 'object') return 0;
  return Object.keys(item.samples).length;
}
