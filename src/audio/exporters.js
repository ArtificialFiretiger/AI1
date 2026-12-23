import { DRUM_CHANNELS } from '../data/channels.js';
import { createMasterBus, triggerDrumVoice } from './synthEngine.js';

function getStepTimeOffset(stepIndex, stepSec, swingPercent) {
  // Classic MPC-style swing delaying every odd 16th note
  if (stepIndex % 2 === 1) {
    return stepIndex * stepSec + (swingPercent / 100) * (stepSec * 0.66);
  }
  return stepIndex * stepSec;
}

function encodeWavFromAudioBuffer(buffer) {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  function writeString(offset, str) {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  }

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // 16-bit
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export async function renderWavBlob({
  pattern,
  bpm,
  swing,
  bars,
  kitId,
  mixer,
  masterParams,
  customBuffers = {},
  soloChannelId = null,
}) {
  const sampleRate = 44100;
  const totalSteps = bars * 16;
  const stepSec = 60 / bpm / 4;
  const loopDuration = totalSteps * stepSec;
  const hasFx = DRUM_CHANNELS.some((ch) => {
    if (soloChannelId && ch.id !== soloChannelId) return false;
    const chM = mixer[ch.id];
    return (chM?.reverb ?? 0) > 0.005 || (chM?.delay ?? 0) > 0.005;
  });
  const anySolo = DRUM_CHANNELS.some((ch) => mixer[ch.id]?.solo);
  let maxSampleTail = 0;
  for (const ch of DRUM_CHANNELS) {
    if (soloChannelId && ch.id !== soloChannelId) continue;
    const buf = customBuffers[ch.id];
    if (!buf) continue;
    const chM = mixer[ch.id];
    if (!soloChannelId && (chM?.muted || (anySolo && !chM?.solo))) continue;
    const startNorm = Math.max(0, Math.min(0.999, Number(chM?.sampleStart) || 0));
    const rawEnd = chM?.sampleEnd;
    const endNorm =
      rawEnd == null || !Number.isFinite(Number(rawEnd))
        ? 1
        : Math.max(startNorm + 0.001, Math.min(1, Number(rawEnd)));
    const sliceDur = Math.max(0.005, (endNorm - startNorm) * buf.duration);
    const useFullSlice = chM?.sampleHold !== false;
    const decayPct = Math.max(0.08, Math.min(1, chM?.decay ?? 0.5));
    const steps = pattern[ch.id] || [];
    for (let s = 0; s < totalSteps; s++) {
      const cell = steps[s];
      if (!cell || !cell.active) continue;
      const stepPitch = Math.max(-12, Math.min(12, Math.round(cell.pitch || 0)));
      const pitchRatio = Math.pow(
        2,
        Math.max(-24, Math.min(24, (chM?.pitch ?? 0) + stepPitch)) / 12
      );
      const fullPlayDur = sliceDur / pitchRatio;
      const playDur = useFullSlice ? fullPlayDur : Math.max(0.04, fullPlayDur * decayPct);
      const baseTime = getStepTimeOffset(s, stepSec, swing);
      const overshoot = baseTime + playDur - loopDuration;
      if (overshoot > maxSampleTail) maxSampleTail = overshoot;
    }
  }
  const tailSec = Math.max(hasFx ? 2.6 : 1.4, Math.min(24, maxSampleTail + 0.2));
  const totalSamples = Math.ceil((loopDuration + tailSec) * sampleRate);

  const offline = new OfflineAudioContext(2, totalSamples, sampleRate);
  const bus = createMasterBus(offline, masterParams, bpm);
  bus.output.connect(offline.destination);

  for (const ch of DRUM_CHANNELS) {
    if (soloChannelId && ch.id !== soloChannelId) continue;
    const chMixer = mixer[ch.id];
    if (!soloChannelId && (chMixer?.muted || (anySolo && !chMixer?.solo))) continue;

    const steps = pattern[ch.id] || [];
    for (let s = 0; s < totalSteps; s++) {
      const cell = steps[s];
      if (!cell || !cell.active) continue;
      const baseTime = getStepTimeOffset(s, stepSec, swing);
      const rollCount = Math.max(1, Math.min(4, cell.roll || 1));
      const subStep = stepSec / rollCount;

      for (let r = 0; r < rollCount; r++) {
        const velFactor = rollCount > 1 ? 0.72 + (r / rollCount) * 0.34 : 1;
        const stepPitch = Math.max(-12, Math.min(12, Math.round(cell.pitch || 0)));
        const stepPan = Math.max(-1, Math.min(1, Number(cell.pan) || 0));
        const stepParams =
          stepPitch !== 0 || stepPan !== 0
            ? {
                ...chMixer,
                pitch: Math.max(-24, Math.min(24, (chMixer?.pitch ?? 0) + stepPitch)),
                pan: Math.max(-1, Math.min(1, (chMixer?.pan ?? 0) + stepPan)),
              }
            : chMixer;
        triggerDrumVoice({
          ctx: offline,
          destination: bus.input,
          channelId: ch.id,
          time: baseTime + r * subStep,
          velocity: Math.round(cell.velocity * velFactor),
          kitId,
          channelParams: stepParams,
          customBuffer: customBuffers[ch.id] || null,
          reverbSend: bus.reverbSend,
          delaySend: bus.delaySend,
        });
      }
    }
  }

  const rendered = await offline.startRendering();
  return encodeWavFromAudioBuffer(rendered);
}

// Variable-length quantity encoding for Standard MIDI Files
function writeVLQ(value) {
  let v = Math.max(0, Math.floor(value));
  const bytes = [v & 0x7f];
  v >>= 7;
  while (v > 0) {
    bytes.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return bytes;
}

export function buildMidiBlob({ pattern, bpm, swing, bars, mixer }) {
  const ppq = 480;
  const ticksPer16th = ppq / 4; // 120 ticks
  const totalSteps = bars * 16;
  const events = [];

  const anySolo = DRUM_CHANNELS.some((ch) => mixer[ch.id]?.solo);

  for (const ch of DRUM_CHANNELS) {
    const chMixer = mixer[ch.id];
    if (chMixer?.muted || (anySolo && !chMixer?.solo)) continue;
    const steps = pattern[ch.id] || [];

    for (let s = 0; s < totalSteps; s++) {
      const cell = steps[s];
      if (!cell || !cell.active) continue;
      const swingTicks =
        s % 2 === 1 ? Math.round((swing / 100) * (ticksPer16th * 0.66)) : 0;
      const baseTick = s * ticksPer16th + swingTicks;
      const rollCount = Math.max(1, Math.min(4, cell.roll || 1));
      const subTicks = Math.max(10, Math.floor(ticksPer16th / rollCount));

      for (let r = 0; r < rollCount; r++) {
        const velFactor = rollCount > 1 ? 0.72 + (r / rollCount) * 0.34 : 1;
        const vel = Math.max(1, Math.min(127, Math.round(cell.velocity * velFactor)));
        const startTick = baseTick + r * subTicks;
        const durTicks = Math.max(12, Math.floor(subTicks * 0.7));
        events.push({ tick: startTick, type: 'on', note: ch.midiNote, vel });
        events.push({ tick: startTick + durTicks, type: 'off', note: ch.midiNote, vel: 0 });
      }
    }
  }

  events.sort((a, b) => a.tick - b.tick || (a.type === 'off' ? -1 : 1));

  const track = [];
  // Meta: Set Tempo
  const microPerQuarter = Math.round(60000000 / Math.max(40, Math.min(260, bpm)));
  track.push(0x00, 0xff, 0x51, 0x03);
  track.push((microPerQuarter >> 16) & 0xff, (microPerQuarter >> 8) & 0xff, microPerQuarter & 0xff);

  // Meta: Time Signature 4/4
  track.push(0x00, 0xff, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08);

  // Channel 10 (index 9) drum events
  let lastTick = 0;
  for (const ev of events) {
    const delta = Math.max(0, ev.tick - lastTick);
    lastTick = ev.tick;
    track.push(...writeVLQ(delta));
    if (ev.type === 'on') {
      track.push(0x99, ev.note & 0x7f, ev.vel & 0x7f);
    } else {
      track.push(0x89, ev.note & 0x7f, 0x00);
    }
  }

  // End of track
  track.push(0x00, 0xff, 0x2f, 0x00);

  const header = [
    0x4d, 0x54, 0x68, 0x64, // MThd
    0x00, 0x00, 0x00, 0x06, // header length
    0x00, 0x00, // SMF Type 0
    0x00, 0x01, // 1 track
    (ppq >> 8) & 0xff, ppq & 0xff,
  ];

  const len = track.length;
  const trackHeader = [
    0x4d, 0x54, 0x72, 0x6b, // MTrk
    (len >> 24) & 0xff,
    (len >> 16) & 0xff,
    (len >> 8) & 0xff,
    len & 0xff,
  ];

  const bytes = new Uint8Array([...header, ...trackHeader, ...track]);
  return new Blob([bytes], { type: 'audio/midi' });
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
