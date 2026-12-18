"use client";
let ctx: AudioContext | null = null;
function ac() {
  if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, dur: number, vol: number, type: OscillatorType = "sine") {
  const c = ac();
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, c.currentTime + start);
  g.gain.linearRampToValueAtTime(vol, c.currentTime + start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + dur);
  o.connect(g).connect(c.destination);
  o.start(c.currentTime + start);
  o.stop(c.currentTime + start + dur + 0.05);
}

export function playSound(kind: string, volume: number) {
  if (kind === "none" || volume <= 0) return;
  const v = (volume / 100) * 0.5;
  try {
    if (kind === "bell") [0, 0.9, 1.8].forEach((t) => { tone(880, t, 1.2, v); tone(1320, t, 0.8, v * 0.4); });
    else if (kind === "digital") [0, 0.25, 0.5, 1, 1.25, 1.5].forEach((t) => tone(1000, t, 0.15, v, "square"));
    else if (kind === "soft") [523, 659, 784].forEach((f, i) => tone(f, i * 0.3, 1, v * 0.8));
  } catch {}
}

// ---------- Ambient noise (generated in the browser, no audio files) ----------
export type NoiseKind = "rain" | "brown" | "white";

const bufferCache = new Map<NoiseKind, AudioBuffer>();

/** Scales samples so every kind plays at a similar, clearly audible loudness. */
function normalize(d: Float32Array, targetRms = 0.25) {
  let sum = 0;
  for (let i = 0; i < d.length; i++) sum += d[i] * d[i];
  const k = targetRms / Math.sqrt(sum / d.length || 1);
  for (let i = 0; i < d.length; i++) d[i] = Math.max(-1, Math.min(1, d[i] * k));
}

function makeBuffer(c: AudioContext, kind: NoiseKind) {
  const hit = bufferCache.get(kind);
  if (hit && hit.sampleRate === c.sampleRate) return hit;
  const seconds = 8;
  const len = c.sampleRate * seconds;
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    // pink-noise filter state (Paul Kellet) — used by brown + rain
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, brown = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === "white") { d[i] = w; continue; }
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926;
      if (kind === "brown") {
        // deep "brownish" rumble, blended with pink so it's audible on laptop speakers
        brown = (brown + 0.02 * w) / 1.02;
        d[i] = brown * 3.5 + pink * 0.08;
      } else {
        // rain: steady hiss + slow swells + random droplets
        const swell = 0.75 + 0.25 * Math.sin((2 * Math.PI * i) / (c.sampleRate * 4) + ch);
        d[i] = pink * 0.12 * swell;
      }
    }
    if (kind === "rain") {
      // droplets: short decaying bursts of noise at random times
      const drops = seconds * 70;
      for (let n = 0; n < drops; n++) {
        const at = Math.floor(Math.random() * (len - 2000));
        const amp = 0.15 + Math.random() * 0.45;
        const dur = 200 + Math.floor(Math.random() * 900);
        for (let j = 0; j < dur; j++) d[at + j] += (Math.random() * 2 - 1) * amp * Math.exp(-j / (dur / 5));
      }
    }
    // fade the loop edges so it repeats without a click
    const fade = Math.floor(c.sampleRate * 0.05);
    for (let j = 0; j < fade; j++) { const g = j / fade; d[j] *= g; d[len - 1 - j] *= g; }
    normalize(d, kind === "brown" ? 0.3 : kind === "rain" ? 0.32 : 0.26);
  }
  bufferCache.set(kind, buf);
  return buf;
}

let noise: { src: AudioBufferSourceNode; gain: GainNode; analyser: AnalyserNode } | null = null;

// Ambient output goes through a real <audio> element (not straight to the speakers) so the browser
// treats the page as "playing media" — required for automatic picture-in-picture on tab switch.
let mediaOut: { dest: MediaStreamAudioDestinationNode; el: HTMLAudioElement } | null = null;
function ambientOutput(c: AudioContext): AudioNode {
  if (!mediaOut) {
    try {
      const dest = c.createMediaStreamDestination();
      const el = new Audio();
      el.srcObject = dest.stream;
      el.setAttribute("playsinline", "");
      mediaOut = { dest, el };
    } catch {
      return c.destination;
    }
  }
  mediaOut.el.play().catch(() => {});
  return mediaOut.dest;
}
const toGain = (volume: number) => Math.pow(volume / 100, 1.3) * 1.6;

export async function startNoise(kind: NoiseKind, volume: number) {
  stopNoise();
  const c = ac();
  if (c.state !== "running") await c.resume().catch(() => {});
  const src = c.createBufferSource();
  src.buffer = makeBuffer(c, kind);
  src.loop = true;

  let node: AudioNode = src;
  if (kind === "rain") {
    // shape rain into the 500 Hz – 9 kHz band where it sounds like rain
    const hp = c.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 500;
    const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 9000;
    src.connect(hp).connect(lp);
    node = lp;
  } else if (kind === "white") {
    // soften harsh highs
    const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 10000;
    src.connect(lp);
    node = lp;
  }
  const gain = c.createGain();
  gain.gain.setValueAtTime(0, c.currentTime);
  gain.gain.linearRampToValueAtTime(toGain(volume), c.currentTime + 0.6); // fade in
  const analyser = c.createAnalyser();
  node.connect(gain).connect(analyser).connect(ambientOutput(c));
  src.start();
  noise = { src, gain, analyser };
}

export function setNoiseVolume(volume: number) {
  if (noise) noise.gain.gain.setTargetAtTime(toGain(volume), noise.gain.context.currentTime, 0.05);
}

export function stopNoise() {
  if (!noise) return;
  const { src, gain } = noise;
  const t = gain.context.currentTime;
  gain.gain.cancelScheduledValues(t);
  gain.gain.setValueAtTime(gain.gain.value, t);
  gain.gain.linearRampToValueAtTime(0, t + 0.3); // fade out
  src.stop(t + 0.35);
  noise = null;
  const out = mediaOut;
  setTimeout(() => { if (!noise) out?.el.pause(); }, 400);
}

/** Current output level (RMS 0–1) — used for the level meter and for testing. */
export function noiseLevel() {
  if (!noise) return 0;
  const a = new Float32Array(noise.analyser.fftSize);
  noise.analyser.getFloatTimeDomainData(a);
  let s = 0;
  for (const v of a) s += v * v;
  return Math.sqrt(s / a.length);
}
