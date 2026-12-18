import { DRUM_CHANNELS } from '../data/channels.js';
import { getGenreById } from '../data/genres.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function generateChannelSteps(channelId, genreId, density = 0.5, totalSteps = 32) {
  const genre = getGenreById(genreId);
  const anchors = genre.anchors[channelId] || [];
  const weights = genre.weights[channelId] || Array(16).fill(0);
  // Scale extra non-anchor probability smoothly with density (0..1)
  const densityScale = 0.25 + density * 1.45;
  const steps = [];

  for (let i = 0; i < totalSteps; i++) {
    const pos = i % 16;
    const isBar2 = i >= 16;
    const isAnchor = anchors.includes(pos);
    const baseWeight = weights[pos] || 0;

    // Slight bar-2 crash restraint so loops feel musical
    if (channelId === 'crash' && isBar2 && pos === 0) {
      steps.push({ active: false, velocity: 90, roll: 1 });
      continue;
    }

    let prob = isAnchor
      ? Math.max(baseWeight, 0.85)
      : clamp(baseWeight * densityScale, 0, 0.92);

    // Add gentle turnaround interest at the end of bar 2
    if (isBar2 && pos >= 12 && (channelId === 'snare' || channelId === 'tom')) {
      prob = clamp(prob + density * 0.16, 0, 0.85);
    }

    const active = Math.random() < prob;
    let velocity = 98;
    if (active) {
      const isDownbeat = pos % 4 === 0;
      const isStrongHat = channelId === 'chh' && pos % 2 === 0;
      if (isAnchor && isDownbeat) {
        velocity = Math.round(108 + Math.random() * 16);
      } else if (channelId === 'chh') {
        velocity = isStrongHat
          ? Math.round(86 + Math.random() * 24)
          : Math.round(48 + Math.random() * 34);
      } else if (channelId === 'snare' && !isAnchor) {
        // Ghost notes
        velocity = Math.round(44 + Math.random() * 32);
      } else {
        velocity = Math.round(78 + Math.random() * 32);
      }
    }

    let roll = 1;
    if (active && channelId === 'chh' && Math.random() < genre.rollChance * (0.5 + density)) {
      const rollRoll = Math.random();
      if (pos % 4 === 3 || pos === 14 || pos === 15) {
        roll = rollRoll > 0.55 ? 4 : rollRoll > 0.25 ? 3 : 2;
      } else {
        roll = rollRoll > 0.65 ? 3 : 2;
      }
    }

    steps.push({
      active,
      velocity: clamp(velocity, 20, 127),
      roll,
    });
  }

  return steps;
}

export function generatePattern({
  genreId,
  density = 0.5,
  totalSteps = 32,
  lockedChannels = {},
  currentPattern = null,
}) {
  const next = {};
  for (const ch of DRUM_CHANNELS) {
    if (lockedChannels[ch.id] && currentPattern && currentPattern[ch.id]) {
      next[ch.id] = currentPattern[ch.id].map((s) => ({ ...s }));
    } else {
      next[ch.id] = generateChannelSteps(ch.id, genreId, density, totalSteps);
    }
  }
  return next;
}

export function addTurnaroundFill(pattern, totalSteps = 32) {
  const end = totalSteps;
  const start = Math.max(0, end - 4);
  const next = {};
  for (const ch of DRUM_CHANNELS) {
    next[ch.id] = pattern[ch.id].map((s) => ({ ...s }));
  }

  // Musical snare + tom fill across the last beat
  for (let i = start; i < end; i++) {
    const idx = i - start;
    if (idx === 0 || idx === 2) {
      next.snare[i] = {
        active: true,
        velocity: idx === 0 ? 84 : 112,
        roll: idx === 2 ? 2 : 1,
      };
    }
    if (idx === 1 || idx === 3) {
      next.tom[i] = {
        active: true,
        velocity: idx === 1 ? 92 : 118,
        roll: 1,
      };
    }
    if (idx === 3) {
      next.chh[i] = { active: true, velocity: 96, roll: 3 };
    }
  }
  return next;
}

function buildSteps(length, hitMap) {
  const steps = Array.from({ length }, () => ({ active: false, velocity: 98, roll: 1 }));
  for (const [idxStr, cfg] of Object.entries(hitMap)) {
    const idx = Number(idxStr);
    if (idx >= 0 && idx < length) {
      if (typeof cfg === 'number') {
        steps[idx] = { active: true, velocity: cfg, roll: 1 };
      } else {
        steps[idx] = {
          active: true,
          velocity: cfg.v ?? 100,
          roll: cfg.r ?? 1,
        };
      }
    }
  }
  return steps;
}

export const STARTER_PRESETS = [
  {
    id: 'preset-midnight-808',
    name: 'Midnight 808',
    genreId: 'trap',
    kitId: '808-trap',
    bpm: 140,
    swing: 6,
    bars: 2,
    createdAt: '2026-01-14',
    pattern: {
      kick: buildSteps(32, { 0: 122, 7: 98, 10: 116, 16: 122, 22: 92, 26: 116, 29: 102 }),
      snare: buildSteps(32, { 8: 114, 24: 116, 31: 72 }),
      clap: buildSteps(32, { 8: 104, 24: 106 }),
      chh: buildSteps(32, {
        0: 102, 2: 88, 3: { v: 74, r: 2 }, 4: 96, 6: 82, 8: 104, 10: 88, 11: { v: 86, r: 3 },
        12: 98, 14: 90, 15: { v: 94, r: 4 },
        16: 102, 18: 88, 20: 98, 22: 84, 23: { v: 76, r: 2 }, 24: 106, 26: 88, 28: 98,
        30: { v: 92, r: 3 }, 31: { v: 96, r: 4 },
      }),
      ohh: buildSteps(32, { 14: 82, 30: 88 }),
      rim: buildSteps(32, { 3: 72, 19: 74, 27: 82 }),
      tom: buildSteps(32, {}),
      crash: buildSteps(32, { 0: 84 }),
    },
  },
  {
    id: 'preset-warehouse-909',
    name: 'Warehouse 909',
    genreId: 'house',
    kitId: '909-club',
    bpm: 125,
    swing: 18,
    bars: 2,
    createdAt: '2026-01-19',
    pattern: {
      kick: buildSteps(32, { 0: 122, 4: 116, 8: 120, 12: 116, 16: 122, 20: 116, 24: 120, 28: 116, 30: 84 }),
      snare: buildSteps(32, { 15: 62, 31: 92 }),
      clap: buildSteps(32, { 4: 108, 12: 112, 20: 108, 28: 114 }),
      chh: buildSteps(32, { 0: 72, 3: 64, 4: 74, 7: 68, 8: 72, 11: 64, 12: 74, 15: 76, 16: 72, 19: 66, 20: 74, 23: 70, 24: 72, 27: 66, 28: 74, 31: 82 }),
      ohh: buildSteps(32, { 2: 96, 6: 92, 10: 98, 14: 94, 18: 96, 22: 92, 26: 98, 30: 96 }),
      rim: buildSteps(32, { 3: 74, 11: 78, 14: 66, 19: 74, 27: 82 }),
      tom: buildSteps(32, { 14: 68, 29: 74, 31: 88 }),
      crash: buildSteps(32, { 0: 78 }),
    },
  },
  {
    id: 'preset-rainy-boombap',
    name: 'Rainy Boom Bap',
    genreId: 'boom-bap',
    kitId: 'dusty-vinyl',
    bpm: 91,
    swing: 32,
    bars: 2,
    createdAt: '2026-01-22',
    pattern: {
      kick: buildSteps(32, { 0: 118, 7: 86, 10: 114, 15: 76, 16: 120, 24: 94, 26: 114 }),
      snare: buildSteps(32, { 4: 114, 7: 48, 12: 118, 15: 56, 20: 114, 25: 52, 28: 118 }),
      clap: buildSteps(32, { 12: 64, 28: 68 }),
      chh: buildSteps(32, {
        0: 92, 2: 64, 4: 88, 6: 62, 8: 90, 10: 66, 12: 88, 14: 68,
        16: 94, 18: 62, 20: 88, 22: 64, 24: 92, 26: 66, 28: 88, 30: 72,
      }),
      ohh: buildSteps(32, { 14: 74, 30: 78 }),
      rim: buildSteps(32, { 7: 58, 23: 62 }),
      tom: buildSteps(32, { 30: 72, 31: 86 }),
      crash: buildSteps(32, {}),
    },
  },
  {
    id: 'preset-london-drill',
    name: 'London Drill',
    genreId: 'uk-drill',
    kitId: '808-trap',
    bpm: 142,
    swing: 8,
    bars: 2,
    createdAt: '2026-02-02',
    pattern: {
      kick: buildSteps(32, { 0: 124, 6: 108, 13: 116, 16: 124, 22: 110, 27: 98, 29: 118 }),
      snare: buildSteps(32, { 8: 118, 14: 106, 24: 118, 30: 108 }),
      clap: buildSteps(32, { 8: 86, 24: 86 }),
      chh: buildSteps(32, {
        0: 102, 3: 88, 6: 92, 8: 100, 11: { v: 90, r: 2 }, 14: 94, 15: { v: 84, r: 3 },
        16: 102, 19: 88, 22: 92, 24: 100, 27: 90, 30: { v: 94, r: 3 },
      }),
      ohh: buildSteps(32, { 12: 78, 28: 82 }),
      rim: buildSteps(32, { 3: 82, 10: 70, 19: 80, 26: 76 }),
      tom: buildSteps(32, {}),
      crash: buildSteps(32, { 0: 76 }),
    },
  },
];
