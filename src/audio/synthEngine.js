import { SOUND_KITS } from '../data/channels.js';
import {
  arrayBufferToBase64,
  base64ToArrayBuffer,
} from './libraryJson.js';

const noiseBufferCache = new WeakMap();
const activeOpenHats = new WeakMap();

export function getKitById(kitId) {
  return SOUND_KITS.find((k) => k.id === kitId) || SOUND_KITS[0];
}

function getNoiseBuffer(ctx) {
  let cached = noiseBufferCache.get(ctx);
  if (cached) return cached;
  const length = Math.floor(ctx.sampleRate * 1.5);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBufferCache.set(ctx, buffer);
  return buffer;
}

export function makeSaturationCurve(amount = 0.25) {
  const k = Math.max(0, amount) * 28;
  const samples = 512;
  const curve = new Float32Array(samples);
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] =
      k < 0.01 ? x : ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

export const DELAY_SYNC_OPTIONS = [
  { id: '1/16', label: '1/16', beats: 0.25 },
  { id: '1/8', label: '1/8', beats: 0.5 },
  { id: '1/8d', label: '1/8D', beats: 0.75 },
  { id: '1/4', label: '1/4', beats: 1 },
];

export function getDelayTimeSeconds(bpm = 120, delaySync = '1/8d') {
  const safeBpm = Math.max(40, Math.min(260, Number(bpm) || 120));
  const opt =
    DELAY_SYNC_OPTIONS.find((item) => item.id === delaySync) || DELAY_SYNC_OPTIONS[2];
  return Math.max(0.04, Math.min(1.8, (60 / safeBpm) * opt.beats));
}

export function getReverbSeconds(reverbDecay = 0.45) {
  const clamped = Math.max(0.15, Math.min(1, Number(reverbDecay) || 0.45));
  return 0.45 + clamped * 2.85;
}

const impulseCache = new WeakMap();

function getReverbImpulse(ctx, decayAmount = 0.45) {
  const bucket = Math.round(Math.max(0.15, Math.min(1, decayAmount)) * 20);
  let perCtx = impulseCache.get(ctx);
  if (!perCtx) {
    perCtx = new Map();
    impulseCache.set(ctx, perCtx);
  }
  if (perCtx.has(bucket)) return perCtx.get(bucket);

  const seconds = getReverbSeconds(bucket / 20);
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      // Exponential tail with slight pre-fade and high-frequency air damping
      const env = Math.min(1, i / (ctx.sampleRate * 0.008)) * Math.pow(1 - t, 2.8);
      const white = Math.random() * 2 - 1;
      const damp = 0.25 + (1 - t) * 0.45;
      lp += damp * (white - lp);
      data[i] = lp * env * 0.85;
    }
  }

  perCtx.set(bucket, impulse);
  return impulse;
}

export function createMasterBus(ctx, masterParams = {}, bpm = 120) {
  const input = ctx.createGain();
  const lowCut = ctx.createBiquadFilter();
  lowCut.type = 'highpass';
  lowCut.frequency.value = 26;

  const tone = ctx.createBiquadFilter();
  tone.type = 'highshelf';
  tone.frequency.value = 4200;
  tone.gain.value = (masterParams.tone ?? 0) * 8; // -8..+8 dB

  const shaper = ctx.createWaveShaper();
  shaper.curve = makeSaturationCurve(masterParams.drive ?? 0.2);
  shaper.oversample = 'none';

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -10 - (masterParams.compression ?? 0.35) * 16;
  comp.knee.value = 14;
  comp.ratio.value = 2 + (masterParams.compression ?? 0.35) * 6;
  comp.attack.value = 0.006;
  comp.release.value = 0.14;

  const output = ctx.createGain();
  output.gain.value = masterParams.volume ?? 0.85;

  input.connect(lowCut);
  lowCut.connect(shaper);
  shaper.connect(tone);
  tone.connect(comp);
  comp.connect(output);

  // Send Reverb Bus (high-passed algorithmic stereo convolution)
  const reverbSend = ctx.createGain();
  const reverbHp = ctx.createBiquadFilter();
  reverbHp.type = 'highpass';
  reverbHp.frequency.value = 180;
  const reverbNode = ctx.createConvolver();
  reverbNode.buffer = getReverbImpulse(ctx, masterParams.reverbDecay ?? 0.45);
  const reverbReturn = ctx.createGain();
  reverbReturn.gain.value = masterParams.reverbLevel ?? 0.45;
  reverbSend.connect(reverbHp);
  reverbHp.connect(reverbNode);
  reverbNode.connect(reverbReturn);
  reverbReturn.connect(input);

  // Send Delay Bus (tempo-synced filtered analog-style feedback delay)
  const delaySend = ctx.createGain();
  const delayHp = ctx.createBiquadFilter();
  delayHp.type = 'highpass';
  delayHp.frequency.value = 200;
  const delayLp = ctx.createBiquadFilter();
  delayLp.type = 'lowpass';
  delayLp.frequency.value = 3600;
  const delayNode = ctx.createDelay(2.0);
  delayNode.delayTime.value = getDelayTimeSeconds(bpm, masterParams.delaySync ?? '1/8d');
  const delayFeedback = ctx.createGain();
  delayFeedback.gain.value = Math.max(
    0,
    Math.min(0.82, masterParams.delayFeedback ?? 0.38)
  );
  const delayReturn = ctx.createGain();
  delayReturn.gain.value = masterParams.delayLevel ?? 0.42;

  delaySend.connect(delayHp);
  delayHp.connect(delayLp);
  delayLp.connect(delayNode);
  delayNode.connect(delayFeedback);
  delayFeedback.connect(delayLp);
  delayNode.connect(delayReturn);
  delayReturn.connect(input);

  return {
    input,
    output,
    shaper,
    tone,
    comp,
    reverbSend,
    reverbNode,
    reverbReturn,
    reverbDecayBucket: Math.round(Math.max(0.15, Math.min(1, masterParams.reverbDecay ?? 0.45)) * 20),
    delaySend,
    delayNode,
    delayFeedback,
    delayReturn,
  };
}

function registerOpenHat(ctx, gainNode, time) {
  let list = activeOpenHats.get(ctx);
  if (!list) {
    list = [];
    activeOpenHats.set(ctx, list);
  }
  // Keep only recent entries
  while (list.length > 6) list.shift();
  list.push({ gainNode, start: time });
}

function chokeOpenHats(ctx, time) {
  const list = activeOpenHats.get(ctx);
  if (!list) return;
  while (list.length > 0) {
    const item = list.pop();
    try {
      item.gainNode.gain.cancelScheduledValues(time);
      item.gainNode.gain.setValueAtTime(
        Math.max(0.0001, item.gainNode.gain.value),
        time
      );
      item.gainNode.gain.exponentialRampToValueAtTime(0.0001, time + 0.025);
    } catch {
      // Ignore already finished nodes
    }
  }
}

export function triggerDrumVoice({
  ctx,
  destination,
  channelId,
  time: rawTime,
  velocity = 100,
  kitId = '808-trap',
  channelParams = {},
  customBuffer = null,
  reverbSend = null,
  delaySend = null,
}) {
  const time =
    typeof ctx.startRendering === 'function'
      ? Math.max(0, rawTime)
      : Math.max(ctx.currentTime, rawTime);
  const velGain = Math.max(0.05, Math.min(1.25, velocity / 105));
  const vol = (channelParams.volume ?? 0.85) * velGain;
  if (vol <= 0.001) return;

  const pitchRatio = Math.pow(2, (channelParams.pitch ?? 0) / 12);
  const decayScale = 0.45 + (channelParams.decay ?? 0.5) * 1.15;
  const driveAmt = channelParams.drive ?? 0.1;

  // Channel output chain: optional saturation -> channel gain -> panner -> dry + FX sends
  const outGain = ctx.createGain();
  outGain.gain.setValueAtTime(vol, time);

  let sendTap = outGain;
  const panner =
    typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
  if (panner) {
    panner.pan.setValueAtTime(
      Math.max(-1, Math.min(1, channelParams.pan ?? 0)),
      time
    );
    outGain.connect(panner);
    panner.connect(destination);
    sendTap = panner;
  } else {
    outGain.connect(destination);
  }

  const revAmt = Math.max(0, Math.min(1, channelParams.reverb ?? 0));
  if (reverbSend && revAmt > 0.005) {
    const rGain = ctx.createGain();
    rGain.gain.setValueAtTime(revAmt, time);
    sendTap.connect(rGain);
    rGain.connect(reverbSend);
  }

  const dlyAmt = Math.max(0, Math.min(1, channelParams.delay ?? 0));
  if (delaySend && dlyAmt > 0.005) {
    const dGain = ctx.createGain();
    dGain.gain.setValueAtTime(dlyAmt, time);
    sendTap.connect(dGain);
    dGain.connect(delaySend);
  }

  let entryNode = outGain;
  if (driveAmt > 0.05) {
    const sat = ctx.createWaveShaper();
    sat.curve = makeSaturationCurve(driveAmt * 0.75);
    sat.connect(outGain);
    entryNode = sat;
  }

  // If user uploaded a custom sample for this channel, play it instead of synth
  if (customBuffer) {
    if (channelId === 'chh') chokeOpenHats(ctx, time);
    const src = ctx.createBufferSource();
    src.buffer = customBuffer;
    src.playbackRate.setValueAtTime(pitchRatio, time);

    const totalBufDur = Math.max(0.005, customBuffer.duration);
    const startNorm = Math.max(0, Math.min(0.999, Number(channelParams.sampleStart) || 0));
    const rawEnd = channelParams.sampleEnd;
    const endNorm =
      rawEnd == null || !Number.isFinite(Number(rawEnd))
        ? 1
        : Math.max(startNorm + 0.001, Math.min(1, Number(rawEnd)));

    const startOffset = startNorm * totalBufDur;
    const sliceBufferDur = Math.max(0.005, (endNorm - startNorm) * totalBufDur);
    const fullPlayDur = sliceBufferDur / pitchRatio;

    // By default (sampleHold !== false), play the entire selected region with
    // gentle click-free fades instead of truncating long samples.
    const useFullSlice = channelParams.sampleHold !== false;
    const decayPct = Math.max(0.08, Math.min(1, channelParams.decay ?? 0.5));
    const playDur = useFullSlice
      ? fullPlayDur
      : Math.max(0.04, fullPlayDur * decayPct);

    const rawGain = Number(channelParams.sampleGain);
    const sampleGain = Number.isFinite(rawGain) ? Math.max(0.1, Math.min(6, rawGain)) : 1;

    const env = ctx.createGain();
    const fadeIn = Math.min(0.004, playDur * 0.15);
    if (fadeIn > 0.0005) {
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(sampleGain, time + fadeIn);
    } else {
      env.gain.setValueAtTime(sampleGain, time);
    }

    if (useFullSlice) {
      const fadeOut = Math.min(0.015, playDur * 0.2);
      const holdUntil = Math.max(time + fadeIn, time + playDur - fadeOut);
      env.gain.setValueAtTime(sampleGain, holdUntil);
      env.gain.exponentialRampToValueAtTime(0.0001, time + playDur);
    } else {
      const holdUntil = Math.max(time + fadeIn, time + playDur * 0.65);
      env.gain.setValueAtTime(sampleGain, holdUntil);
      env.gain.exponentialRampToValueAtTime(0.0001, time + playDur);
    }

    src.connect(env);
    env.connect(entryNode);
    src.start(time, startOffset, sliceBufferDur);
    src.stop(time + playDur + 0.03);
    if (channelId === 'ohh') registerOpenHat(ctx, env, time);
    return;
  }

  const kit = getKitById(kitId);
  const p = kit.profiles[channelId];
  const noise = getNoiseBuffer(ctx);

  if (channelId === 'kick') {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    const dur = p.decay * decayScale;
    const baseFreq = p.freq * pitchRatio;
    const startFreq = (p.freq + p.pitchDrop) * pitchRatio;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, time);
    osc.frequency.exponentialRampToValueAtTime(baseFreq, time + 0.055);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(24, baseFreq * 0.68),
      time + dur
    );

    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(1.15, time + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(env);
    env.connect(entryNode);
    osc.start(time);
    osc.stop(time + dur + 0.04);

    // Attack click transient
    if (p.click > 0.1) {
      const clickOsc = ctx.createOscillator();
      const clickEnv = ctx.createGain();
      clickOsc.type = 'triangle';
      clickOsc.frequency.setValueAtTime(1800 * pitchRatio, time);
      clickOsc.frequency.exponentialRampToValueAtTime(140 * pitchRatio, time + 0.018);
      clickEnv.gain.setValueAtTime(p.click * 0.45, time);
      clickEnv.gain.exponentialRampToValueAtTime(0.0001, time + 0.02);
      clickOsc.connect(clickEnv);
      clickEnv.connect(entryNode);
      clickOsc.start(time);
      clickOsc.stop(time + 0.025);
    }
    return;
  }

  if (channelId === 'snare') {
    const dur = p.decay * decayScale;

    // Noise wire burst
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(p.noiseFreq * pitchRatio, time);
    filter.Q.value = 0.85;
    const nEnv = ctx.createGain();
    nEnv.gain.setValueAtTime(p.snap * 0.95, time);
    nEnv.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    nSrc.connect(filter);
    filter.connect(nEnv);
    nEnv.connect(entryNode);
    nSrc.start(time);
    nSrc.stop(time + dur + 0.03);

    // Drum shell body
    const osc = ctx.createOscillator();
    const oEnv = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(p.freq * 1.45 * pitchRatio, time);
    osc.frequency.exponentialRampToValueAtTime(p.freq * pitchRatio, time + 0.04);
    oEnv.gain.setValueAtTime(0.62, time);
    oEnv.gain.exponentialRampToValueAtTime(0.0001, time + dur * 0.6);
    osc.connect(oEnv);
    oEnv.connect(entryNode);
    osc.start(time);
    osc.stop(time + dur * 0.65 + 0.02);
    return;
  }

  if (channelId === 'clap') {
    const dur = p.decay * decayScale;
    const taps = 4;
    for (let i = 0; i < taps; i++) {
      const tapTime = time + i * p.spread;
      const isLast = i === taps - 1;
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = noise;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(p.noiseFreq * pitchRatio, tapTime);
      filter.Q.value = 1.6;
      const env = ctx.createGain();
      const tapDur = isLast ? dur : 0.028;
      env.gain.setValueAtTime(isLast ? 0.8 : 0.52, tapTime);
      env.gain.exponentialRampToValueAtTime(0.0001, tapTime + tapDur);
      nSrc.connect(filter);
      filter.connect(env);
      env.connect(entryNode);
      nSrc.start(tapTime);
      nSrc.stop(tapTime + tapDur + 0.02);
    }
    return;
  }

  if (channelId === 'chh' || channelId === 'ohh') {
    if (channelId === 'chh') {
      chokeOpenHats(ctx, time);
    }
    const dur = p.decay * decayScale;
    const ratios = [1, 1.342, 1.2312, 1.6532, 1.9523, 2.1523];
    const metallic = ctx.createGain();
    metallic.gain.value = 0.14;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(p.freq * 0.68 * pitchRatio, time);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(p.freq * pitchRatio, time);
    bp.Q.value = 0.9;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(channelId === 'chh' ? 0.8 : 0.65, time + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    // Metallic square cluster + noise shimmer
    ratios.forEach((r) => {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(320 * r * pitchRatio, time);
      osc.connect(metallic);
      osc.start(time);
      osc.stop(time + dur + 0.02);
    });

    const nSrc = ctx.createBufferSource();
    nSrc.buffer = noise;
    const nGain = ctx.createGain();
    nGain.gain.value = 0.72;
    nSrc.connect(nGain);
    nGain.connect(hp);
    nSrc.start(time);
    nSrc.stop(time + dur + 0.02);

    metallic.connect(hp);
    hp.connect(bp);
    bp.connect(env);
    env.connect(entryNode);

    if (channelId === 'ohh') {
      registerOpenHat(ctx, env, time);
    }
    return;
  }

  if (channelId === 'rim') {
    const dur = p.decay * decayScale;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const env = ctx.createGain();

    osc.type = 'triangle';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(p.freq * pitchRatio, time);
    osc.frequency.exponentialRampToValueAtTime(p.freq * 0.78 * pitchRatio, time + dur);
    osc2.frequency.setValueAtTime(p.freq * 2.18 * pitchRatio, time);

    env.gain.setValueAtTime(0.85, time);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(env);
    osc2.connect(env);
    env.connect(entryNode);

    osc.start(time);
    osc2.start(time);
    osc.stop(time + dur + 0.02);
    osc2.stop(time + dur + 0.02);
    return;
  }

  if (channelId === 'tom') {
    const dur = p.decay * decayScale;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(p.freq * 2.1 * pitchRatio, time);
    osc.frequency.exponentialRampToValueAtTime(p.freq * pitchRatio, time + 0.08);
    osc.frequency.exponentialRampToValueAtTime(p.freq * 0.76 * pitchRatio, time + dur);
    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(0.95, time + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(env);
    env.connect(entryNode);
    osc.start(time);
    osc.stop(time + dur + 0.03);
    return;
  }

  if (channelId === 'crash') {
    const dur = p.decay * decayScale;
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(p.freq * 0.72 * pitchRatio, time);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(p.freq * pitchRatio, time);
    bp.Q.value = 0.45;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(0.65, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    nSrc.connect(hp);
    hp.connect(bp);
    bp.connect(env);
    env.connect(entryNode);
    nSrc.start(time);
    nSrc.stop(time + dur + 0.04);
  }
}

function enableIosPlaybackSession() {
  try {
    if (typeof navigator !== 'undefined' && navigator.audioSession) {
      navigator.audioSession.type = 'playback';
    }
  } catch {
    // Unsupported browser / non-configurable audioSession
  }
}

function readFileAsArrayBuffer(file) {
  if (typeof file.arrayBuffer === 'function') {
    return file.arrayBuffer().catch(() => readWithFileReader(file));
  }
  return readWithFileReader(file);
}

function readWithFileReader(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error('Could not read file'));
    reader.readAsArrayBuffer(file);
  });
}

function decodeAudioBufferSafe(ctx, arrayBuffer) {
  // Slice creates a detached-safe copy for iOS Safari's decodeAudioData
  const copy = arrayBuffer.slice(0);
  return new Promise((resolve, reject) => {
    let settled = false;
    const onOk = (decoded) => {
      if (!settled) {
        settled = true;
        resolve(decoded);
      }
    };
    const onErr = (err) => {
      if (!settled) {
        settled = true;
        reject(err || new Error('Unsupported audio format'));
      }
    };

    try {
      const maybePromise = ctx.decodeAudioData(copy, onOk, onErr);
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise.then(onOk, onErr);
      }
    } catch (err) {
      onErr(err);
    }
  });
}

const MAX_SLURP_BYTES = 15 * 1024 * 1024; // 15 MB

function isPrivateOrLocalHostname(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host === '0.0.0.0' ||
    host === '::1'
  ) {
    return true;
  }
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}

export function validateExternalSampleUrl(rawUrl) {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    throw new Error('Enter an audio file URL.');
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Enter a valid URL starting with https:// or http://.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http:// and https:// URLs are supported.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs with embedded credentials are not supported.');
  }
  if (isPrivateOrLocalHostname(parsed.hostname)) {
    throw new Error('Local or private network addresses cannot be fetched.');
  }
  return parsed;
}

function mimeToExtension(mimeType = '') {
  const lower = mimeType.toLowerCase().split(';')[0].trim();
  if (lower.includes('mpeg') || lower.includes('mp3')) return '.mp3';
  if (lower.includes('ogg')) return '.ogg';
  if (lower.includes('mp4') || lower.includes('m4a') || lower.includes('aac')) return '.m4a';
  if (lower.includes('flac')) return '.flac';
  if (lower.includes('aiff') || lower.includes('aif')) return '.aiff';
  return '.wav';
}

function sanitizeFileName(raw) {
  return raw
    .replace(/[/\\:*?"<>|\x00-\x1f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

function deriveSampleFileName(parsedUrl, mimeType, overrideName) {
  const cleanOverride = sanitizeFileName(overrideName || '');
  if (cleanOverride) {
    return /\.[a-z0-9]{2,5}$/i.test(cleanOverride)
      ? cleanOverride
      : `${cleanOverride}${mimeToExtension(mimeType)}`;
  }
  let lastSegment = '';
  try {
    const parts = parsedUrl.pathname.split('/').filter(Boolean);
    lastSegment = decodeURIComponent(parts[parts.length - 1] || '');
  } catch {
    lastSegment = '';
  }
  const safe = sanitizeFileName(lastSegment);
  if (safe && /\.[a-z0-9]{2,5}$/i.test(safe)) {
    return safe;
  }
  const base = safe || sanitizeFileName(parsedUrl.hostname) || 'sample';
  return `${base}${mimeToExtension(mimeType)}`;
}

class LiveDrumEngine {
  constructor() {
    this.ctx = null;
    this.bus = null;
    this.analyser = null;
    this.unlocked = false;
    this.customBuffers = new Map();
    this.urlBufferCache = new Map();
    this.uploadedBufferCache = new Map();
    this.channelPeaks = {};
    this.masterParams = {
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
    this.bpm = 120;
  }

  ensureContext() {
    enableIosPlaybackSession();
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.bus = createMasterBus(this.ctx, this.masterParams, this.bpm);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.78;
      this.bus.output.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  unlock() {
    enableIosPlaybackSession();
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      ctx.resume().catch(() => {});
    }
    // Play a 1-sample silent buffer synchronously to wake iOS/iPadOS hardware audio
    if (!this.unlocked || ctx.state !== 'running') {
      try {
        const silentBuffer = ctx.createBuffer(1, 1, 22050);
        const source = ctx.createBufferSource();
        source.buffer = silentBuffer;
        source.connect(ctx.destination);
        source.start(0);
        this.unlocked = true;
      } catch {
        // Ignore if context cannot start yet
      }
    }
    return ctx;
  }

  getState() {
    return this.ctx ? this.ctx.state : 'uninitialized';
  }

  updateMaster(params, bpm) {
    if (params) {
      this.masterParams = { ...this.masterParams, ...params };
    }
    if (Number.isFinite(bpm)) {
      this.bpm = bpm;
    }
    if (!this.bus || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.bus.shaper.curve = makeSaturationCurve(this.masterParams.drive ?? 0.2);
    this.bus.tone.gain.setTargetAtTime((this.masterParams.tone ?? 0) * 8, now, 0.03);
    this.bus.comp.threshold.setTargetAtTime(
      -10 - (this.masterParams.compression ?? 0.35) * 16,
      now,
      0.03
    );
    this.bus.comp.ratio.setTargetAtTime(
      2 + (this.masterParams.compression ?? 0.35) * 6,
      now,
      0.03
    );
    this.bus.output.gain.setTargetAtTime(this.masterParams.volume ?? 0.85, now, 0.03);

    // Reverb send return & impulse response
    this.bus.reverbReturn.gain.setTargetAtTime(
      this.masterParams.reverbLevel ?? 0.45,
      now,
      0.03
    );
    const nextBucket = Math.round(
      Math.max(0.15, Math.min(1, this.masterParams.reverbDecay ?? 0.45)) * 20
    );
    if (nextBucket !== this.bus.reverbDecayBucket) {
      this.bus.reverbNode.buffer = getReverbImpulse(
        this.ctx,
        this.masterParams.reverbDecay ?? 0.45
      );
      this.bus.reverbDecayBucket = nextBucket;
    }

    // Delay send return, feedback & tempo-synced time
    this.bus.delayReturn.gain.setTargetAtTime(
      this.masterParams.delayLevel ?? 0.42,
      now,
      0.03
    );
    this.bus.delayFeedback.gain.setTargetAtTime(
      Math.max(0, Math.min(0.82, this.masterParams.delayFeedback ?? 0.38)),
      now,
      0.03
    );
    this.bus.delayNode.delayTime.setTargetAtTime(
      getDelayTimeSeconds(this.bpm, this.masterParams.delaySync ?? '1/8d'),
      now,
      0.04
    );
  }

  async fetchAndDecodeUrl(url) {
    const ctx = this.unlock();
    const cached = this.urlBufferCache.get(url);
    if (cached) return { ctx, ...cached };

    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Could not fetch sample (${res.status}).`);
    }
    const arrayBuffer = await res.arrayBuffer();
    if (!arrayBuffer || arrayBuffer.byteLength === 0) {
      throw new Error('The selected audio file appears to be empty.');
    }
    const rawBytes = arrayBuffer.slice(0);
    const mimeType = res.headers.get('content-type') || 'audio/wav';
    const decoded = await decodeAudioBufferSafe(ctx, arrayBuffer);
    const entry = { buffer: decoded, rawBytes, mimeType };
    this.urlBufferCache.set(url, entry);
    return { ctx, ...entry };
  }

  async previewSampleUrl(url) {
    const { ctx, buffer } = await this.fetchAndDecodeUrl(url);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.85, ctx.currentTime);
    src.connect(gain);
    gain.connect(this.bus ? this.bus.input : ctx.destination);
    src.start(ctx.currentTime);
  }

  async loadCustomSampleFromUrl(channelId, url, name) {
    const { buffer, rawBytes, mimeType } = await this.fetchAndDecodeUrl(url);
    this.customBuffers.set(channelId, {
      buffer,
      name,
      mimeType,
      rawBytes,
    });
    return { name, duration: buffer.duration };
  }

  async loadCustomSample(channelId, file) {
    const ctx = this.unlock();
    const arrayBuffer = await readFileAsArrayBuffer(file);
    if (!arrayBuffer || arrayBuffer.byteLength === 0) {
      throw new Error('The selected file appears to be empty.');
    }
    const rawBytes = arrayBuffer.slice(0);
    const mimeType = file.type || 'audio/wav';
    const decoded = await decodeAudioBufferSafe(ctx, arrayBuffer);
    this.customBuffers.set(channelId, {
      buffer: decoded,
      name: file.name,
      mimeType,
      rawBytes,
    });
    return {
      name: file.name,
      duration: decoded.duration,
      mimeType,
      dataBase64: arrayBufferToBase64(rawBytes),
    };
  }

  async decodeSampleData(sample) {
    const ctx = this.unlock();
    if (sample.id && this.uploadedBufferCache.has(sample.id)) {
      return { ctx, ...this.uploadedBufferCache.get(sample.id) };
    }
    if (!sample.dataBase64) {
      throw new Error('Sample audio data is unavailable.');
    }
    const rawBytes = base64ToArrayBuffer(sample.dataBase64);
    if (!rawBytes || rawBytes.byteLength === 0) {
      throw new Error('The selected audio sample appears to be empty.');
    }
    const mimeType = sample.mimeType || 'audio/wav';
    const decoded = await decodeAudioBufferSafe(ctx, rawBytes);
    const entry = { buffer: decoded, rawBytes, mimeType };
    if (sample.id) {
      this.uploadedBufferCache.set(sample.id, entry);
    }
    return { ctx, ...entry };
  }

  async previewSampleData(sample) {
    const { ctx, buffer } = await this.decodeSampleData(sample);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.85, ctx.currentTime);
    src.connect(gain);
    gain.connect(this.bus ? this.bus.input : ctx.destination);
    src.start(ctx.currentTime);
  }

  async loadCustomSampleFromData(channelId, sample) {
    const { buffer, rawBytes, mimeType } = await this.decodeSampleData(sample);
    const name = sample.fileName || sample.name || `${channelId}.wav`;
    this.customBuffers.set(channelId, {
      buffer,
      name,
      mimeType,
      rawBytes,
    });
    return { name, duration: buffer.duration };
  }

  removeCachedSample(sampleId) {
    if (sampleId) this.uploadedBufferCache.delete(sampleId);
  }

  async slurpSampleFromUrl(channelId, rawUrl, overrideName = '') {
    const parsedUrl = validateExternalSampleUrl(rawUrl);
    const ctx = this.unlock();

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);
    let res;
    try {
      res = await fetch(parsedUrl.href, {
        method: 'GET',
        credentials: 'omit',
        redirect: 'follow',
        signal: controller.signal,
      });
    } catch (err) {
      if (err?.name === 'AbortError') {
        throw new Error('Request timed out while downloading the sample.');
      }
      throw new Error(
        'Could not fetch this URL from the browser (the remote site may block cross-origin downloads). Try downloading the file and using Upload Sample.'
      );
    } finally {
      clearTimeout(timeoutId);
    }

    if (res.url) {
      validateExternalSampleUrl(res.url);
    }
    if (!res.ok) {
      throw new Error(`Remote server returned HTTP ${res.status}.`);
    }

    const mimeType = (res.headers.get('content-type') || 'audio/wav').split(';')[0].trim();
    if (
      mimeType.startsWith('text/') ||
      mimeType.includes('json') ||
      mimeType.includes('xml')
    ) {
      throw new Error('That URL returned a webpage or text file instead of audio.');
    }

    const contentLength = Number(res.headers.get('content-length') || '0');
    if (contentLength > MAX_SLURP_BYTES) {
      throw new Error('Sample file exceeds the 15 MB limit.');
    }

    const arrayBuffer = await res.arrayBuffer();
    if (!arrayBuffer || arrayBuffer.byteLength === 0) {
      throw new Error('The downloaded file is empty.');
    }
    if (arrayBuffer.byteLength > MAX_SLURP_BYTES) {
      throw new Error('Sample file exceeds the 15 MB limit.');
    }

    const rawBytes = arrayBuffer.slice(0);
    let decoded;
    try {
      decoded = await decodeAudioBufferSafe(ctx, arrayBuffer);
    } catch {
      throw new Error('The downloaded file could not be decoded as a supported audio sample.');
    }

    const fileName = deriveSampleFileName(parsedUrl, mimeType, overrideName);
    this.customBuffers.set(channelId, {
      buffer: decoded,
      name: fileName,
      mimeType: mimeType || 'audio/wav',
      rawBytes,
    });

    return {
      name: fileName,
      duration: decoded.duration,
      mimeType: mimeType || 'audio/wav',
      dataBase64: arrayBufferToBase64(rawBytes),
      sourceUrl: parsedUrl.href,
    };
  }

  serializeCustomSamples() {
    const out = {};
    for (const [channelId, entry] of this.customBuffers.entries()) {
      if (entry.rawBytes && entry.rawBytes.byteLength > 0) {
        out[channelId] = {
          name: entry.name,
          mimeType: entry.mimeType || 'audio/wav',
          dataBase64: arrayBufferToBase64(entry.rawBytes),
        };
      }
    }
    return out;
  }

  async restoreCustomSamples(samplesMap = {}) {
    this.customBuffers.clear();
    const names = {};
    const entries = Object.entries(samplesMap || {});
    if (entries.length === 0) return names;

    const ctx = this.ensureContext();
    for (const [channelId, sample] of entries) {
      if (!sample || !sample.dataBase64) continue;
      const rawBytes = base64ToArrayBuffer(sample.dataBase64);
      const decoded = await decodeAudioBufferSafe(ctx, rawBytes);
      this.customBuffers.set(channelId, {
        buffer: decoded,
        name: sample.name || `${channelId}.wav`,
        mimeType: sample.mimeType || 'audio/wav',
        rawBytes,
      });
      names[channelId] = sample.name || `${channelId}.wav`;
    }
    return names;
  }

  clearCustomSample(channelId) {
    this.customBuffers.delete(channelId);
  }

  getCustomSample(channelId) {
    return this.customBuffers.get(channelId) || null;
  }

  getCustomSampleBuffer(channelId) {
    return this.customBuffers.get(channelId)?.buffer || null;
  }

  previewCustomSampleSlice({
    channelId,
    startNorm = 0,
    endNorm = 1,
    pitch = 0,
    volume = 0.9,
    sampleGain = 1,
    decay = 0.5,
    sampleHold = true,
  }) {
    const entry = this.customBuffers.get(channelId);
    if (!entry?.buffer) return null;
    const ctx = this.unlock();
    const buf = entry.buffer;
    const totalDur = Math.max(0.005, buf.duration);
    const sNorm = Math.max(0, Math.min(0.999, Number(startNorm) || 0));
    const eNorm = Math.max(sNorm + 0.001, Math.min(1, Number(endNorm) || 1));
    const pitchRatio = Math.pow(2, Math.max(-24, Math.min(24, Number(pitch) || 0)) / 12);
    const startOffset = sNorm * totalDur;
    const sliceBufferDur = Math.max(0.005, (eNorm - sNorm) * totalDur);
    const fullPlayDur = sliceBufferDur / pitchRatio;
    const useFull = sampleHold !== false;
    const decayPct = Math.max(0.08, Math.min(1, Number(decay) || 0.5));
    const playDur = useFull ? fullPlayDur : Math.max(0.04, fullPlayDur * decayPct);

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(pitchRatio, now);

    const rawGain = Number(sampleGain);
    const clampedSampleGain = Number.isFinite(rawGain) ? Math.max(0.1, Math.min(6, rawGain)) : 1;
    const env = ctx.createGain();
    const gainLevel = Math.max(0.05, Math.min(6.6, (Number(volume) || 0.9) * clampedSampleGain));
    const fadeIn = Math.min(0.004, playDur * 0.15);
    const fadeOut = Math.min(0.015, playDur * 0.2);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gainLevel, now + fadeIn);
    if (useFull) {
      env.gain.setValueAtTime(gainLevel, Math.max(now + fadeIn, now + playDur - fadeOut));
      env.gain.exponentialRampToValueAtTime(0.0001, now + playDur);
    } else {
      env.gain.setValueAtTime(gainLevel, Math.max(now + fadeIn, now + playDur * 0.65));
      env.gain.exponentialRampToValueAtTime(0.0001, now + playDur);
    }

    src.connect(env);
    env.connect(this.bus ? this.bus.input : ctx.destination);
    src.start(now, startOffset, sliceBufferDur);
    src.stop(now + playDur + 0.03);

    return {
      startNorm: sNorm,
      endNorm: sNorm + (playDur * pitchRatio) / totalDur,
      durationMs: playDur * 1000,
      stop: () => {
        try {
          const stopAt = ctx.currentTime;
          env.gain.cancelScheduledValues(stopAt);
          env.gain.setValueAtTime(Math.max(0.0001, env.gain.value), stopAt);
          env.gain.exponentialRampToValueAtTime(0.0001, stopAt + 0.015);
          src.stop(stopAt + 0.02);
        } catch {
          // Already stopped
        }
      },
    };
  }

  getCustomBuffersMap() {
    const out = {};
    for (const [id, entry] of this.customBuffers.entries()) {
      out[id] = entry.buffer;
    }
    return out;
  }

  trigger({ channelId, time, velocity = 100, kitId, channelParams }) {
    const ctx = time == null ? this.unlock() : this.ensureContext();
    const when = time ?? ctx.currentTime;
    const entry = this.customBuffers.get(channelId);
    triggerDrumVoice({
      ctx,
      destination: this.bus.input,
      channelId,
      time: when,
      velocity,
      kitId,
      channelParams,
      customBuffer: entry ? entry.buffer : null,
      reverbSend: this.bus.reverbSend,
      delaySend: this.bus.delaySend,
    });
    const peak = Math.min(1, ((channelParams?.volume ?? 0.85) * velocity) / 115);
    this.channelPeaks[channelId] = Math.max(this.channelPeaks[channelId] || 0, peak);
  }

  decayPeaks() {
    for (const key of Object.keys(this.channelPeaks)) {
      this.channelPeaks[key] *= 0.86;
      if (this.channelPeaks[key] < 0.01) this.channelPeaks[key] = 0;
    }
    return this.channelPeaks;
  }

  getTimeDomainData(targetArray) {
    if (!this.analyser) return false;
    this.analyser.getByteTimeDomainData(targetArray);
    return true;
  }
}

export const drumEngine = new LiveDrumEngine();
