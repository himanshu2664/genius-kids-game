/**
 * All sounds and music are synthesised in the browser: no downloads, tiny game size.
 * Real recorded audio replaces these once an audio designer is on board.
 */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicGain: GainNode | null = null;
let musicTimer: number | null = null;
let muted = false;

export function initAudio(): void {
  if (ctx) {
    void ctx.resume();
    return;
  }
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.7;
  master.connect(ctx.destination);
  musicGain = ctx.createGain();
  musicGain.gain.value = 0.11;
  musicGain.connect(master);
}

export function setMuted(m: boolean): void {
  muted = m;
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.7, ctx.currentTime, 0.05);
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'triangle', vol = 0.3, dest?: AudioNode, slideTo?: number): void {
  if (!ctx || !master) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(dest ?? master);
  o.start(start);
  o.stop(start + dur + 0.05);
}

function noise(start: number, dur: number, vol: number, freq = 1200): void {
  if (!ctx || !master) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start(start);
}

const now = () => (ctx ? ctx.currentTime : 0);

export const sfx = {
  click: () => tone(880, now(), 0.06, 'square', 0.08),
  step: () => noise(now(), 0.05, 0.05, 900 + Math.random() * 300),
  jump: () => tone(300, now(), 0.18, 'square', 0.12, undefined, 700),
  land: () => noise(now(), 0.08, 0.12, 400),
  pop: () => tone(500, now(), 0.1, 'sine', 0.25, undefined, 1100),
  coin: () => { const t = now(); tone(988, t, 0.08, 'square', 0.12); tone(1319, t + 0.07, 0.25, 'square', 0.12); },
  star: () => { const t = now(); [784, 988, 1175, 1568].forEach((f, i) => tone(f, t + i * 0.07, 0.3, 'triangle', 0.22)); },
  correct: () => { const t = now(); [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.06, 0.25, 'triangle', 0.25)); },
  wrong: () => { const t = now(); tone(330, t, 0.18, 'sine', 0.2, undefined, 260); tone(260, t + 0.16, 0.25, 'sine', 0.2, undefined, 220); },
  fanfare: () => {
    const t = now();
    [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.4], [784, 0.55], [1047, 0.7]].forEach(([f, d]) => { tone(f, t + d, 0.35, 'square', 0.1); tone(f / 2, t + d, 0.35, 'triangle', 0.15); });
  },
  bell: () => {
    const t = now();
    for (let i = 0; i < 6; i++) { tone(1568, t + i * 0.16, 0.5, 'sine', 0.18); tone(2093, t + i * 0.16, 0.35, 'sine', 0.08); }
  },
  whistle: () => { const t = now(); tone(2200, t, 0.12, 'sine', 0.2, undefined, 2600); tone(2200, t + 0.16, 0.3, 'sine', 0.2, undefined, 2500); },
  rocket: () => { const t = now(); noise(t, 2.5, 0.25, 300); tone(80, t, 2.5, 'sawtooth', 0.08, undefined, 40); },
  splash: () => noise(now(), 0.4, 0.2, 1200),
  talk: () => { const t = now(); for (let i = 0; i < 3; i++) tone(400 + Math.random() * 250, t + i * 0.06, 0.05, 'square', 0.05); },
};

/** A gentle, cheerful background loop built from a pentatonic scale. */
export function startMusic(): void {
  if (!ctx || musicTimer !== null) return;
  const scale = [0, 2, 4, 7, 9, 12, 14, 16];
  const root = 392; // G4
  const melody = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 7, 6, 4, 2, 4];
  const chords = [0, 5, 3, 4];
  let step = 0;
  const stepDur = 0.22;
  let next = ctx.currentTime + 0.1;
  musicTimer = window.setInterval(() => {
    if (!ctx || !musicGain) return;
    while (next < ctx.currentTime + 0.5) {
      const bar = Math.floor(step / 8) % chords.length;
      const deg = melody[step % melody.length];
      if (step % 2 === 0 || Math.random() < 0.35) {
        const semis = scale[deg % scale.length];
        tone(root * Math.pow(2, semis / 12), next, stepDur * 1.6, 'triangle', 0.25, musicGain);
      }
      if (step % 4 === 0) {
        const bass = root / 4 * Math.pow(2, scale[chords[bar]] / 12);
        tone(bass, next, stepDur * 3.5, 'sine', 0.5, musicGain);
      }
      if (step % 4 === 2) noise(next, 0.04, 0.03, 6000);
      next += stepDur;
      step++;
    }
  }, 100);
}
