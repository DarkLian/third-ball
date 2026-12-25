// Paddle and table can be real hits from a recorded rally (hits.js). The rest, and everything if the recording cannot be decoded, is worked out
// once into buffers (synth.js). Either way playing one costs almost nothing mid-rally.
import * as synth from './synth.js';
import { DATA, TAKES, TAKE, TOUCH } from './hits.js';
import { CLAPS } from './claps.js';

/** Which recorded take fits this strength: near its place from soft to hard, never the one just played. */
export function pickTake(list, hard, last, rnd = Math.random) {
  const at = Math.max(0, Math.min(1, hard)) * (list.length - 1); let i = Math.round(at + (rnd() - 0.5) * 4); i = Math.max(0, Math.min(list.length - 1, i));
  if (list[i] === last) i = i + 1 < list.length ? i + 1 : i - 1; return list[i];
}

/** Some takes have a second knock in them, the hall or the other paddle, 20 to 40 ms after the hit and nearly as loud: you would hear two beats. Each one keeps its hit and its
 *  own sound, and whatever comes up again after it is turned down to where a single hit would have faded to. Changes d in place. */
export function oneBeat(d, sr, starts = Object.values(TAKES).flat()) {
  const w = Math.max(1, Math.round(sr * 0.0015)), fall = [[0.008, 0], [0.02, -17], [0.045, -25], [0.09, -34], [0.17, -48]];
  for (const at of starts) {
    const i0 = Math.round((at + TOUCH - 0.0015) * sr), n = Math.min(d.length - i0, Math.round((TAKE - TOUCH) * sr)); if (n < w * 4) continue;
    const env = new Float32Array(Math.ceil(n / w)); let top = 0, k = 0; for (let j = 0; j < env.length; j++) { let s = 0; for (let i = j * w; i < Math.min(n, (j + 1) * w); i++) s += d[i0 + i] ** 2; env[j] = Math.sqrt(s / w); if (j * w < sr * 0.008 && env[j] > top) { top = env[j]; k = j; } }
    let g = 1; for (let i = k * w; i < n; i++) { const t = (i - k * w) / sr, j = Math.min(env.length - 1, Math.floor(i / w) + 1), e = Math.max(env[j], env[j - 1]); let q = 0; while (q < fall.length - 2 && t > fall[q + 1][0]) q++; const [a, A] = fall[q], [b, B] = fall[q + 1], most = t < a ? 0 : A + (B - A) * Math.min(1, (t - a) / (b - a));
      const want = Math.min(1, top * 10 ** (most / 20) / (e + 1e-9)); g += (want - g) * (want < g ? 0.02 : 0.004) * 48000 / sr; d[i0 + i] *= g; }
  }
}

/** How loud the hall is next to the hit itself: about 14 dB below it. */
export const ECHO = 0.09;
const CLAP = 2, LONG = 0.67;      // how loud applause is, and from which k on it is for a long rally: ten shots

export class Audio {
  constructor() { this.ctx = null; this.vol = 0.8; this.crowdVol = 0.5; }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC({ latencyHint: 'interactive' });
    this.master = c.createGain(); this.master.gain.value = this.vol;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -8; comp.ratio.value = 3; comp.attack.value = 0.004; comp.knee.value = 6; this.master.connect(comp); comp.connect(c.destination);
    const sr = c.sampleRate;
    const make = (len, fn) => { const b = c.createBuffer(1, Math.floor(sr * len), sr), d = b.getChannelData(0); fn(d, sr); return b; };
    const put = d => { const b = c.createBuffer(1, d.length, sr); b.getChannelData(0).set(d); return b; }, some = (n, f) => Array.from({ length: n }, (_, i) => put(f(i)));
    // several takes of each, soft to hard, so no two hits in a row are the same recording
    const R = Math.random, T = this.takes = { racket: [], brush: [], edge: [], table: [], floor: some(3, () => synth.floor(sr, R)), net: some(2, () => synth.net(sr, R)) };
    for (const h of [0.08, 0.4, 0.72, 1]) { T.racket.push(some(3, () => synth.racket(sr, R, h))); T.brush.push(some(3, () => synth.racket(sr, R, h, 0.85))); T.edge.push(some(2, () => synth.racket(sr, R, h, 0, 1))); T.table.push(some(3, () => synth.table(sr, R, h))); }
    this.real = null; const raw = Uint8Array.from(atob(DATA), ch => ch.charCodeAt(0)).buffer;
    if (DATA) c.decodeAudioData(raw).then(b => { for (let i = 0; i < b.numberOfChannels; i++) oneBeat(b.getChannelData(i), b.sampleRate); this.real = b; }).catch(() => { /* keeps the worked-out sounds */ });
    const room = c.createConvolver(), wet = c.createGain(), pre = [synth.hall(sr, R), synth.hall(sr, R)], ir = c.createBuffer(2, pre[0].length, sr); ir.getChannelData(0).set(pre[0]); ir.getChannelData(1).set(pre[1]);
    room.normalize = false; room.buffer = ir; wet.gain.value = ECHO; this.hits = c.createGain(); this.hits.gain.value = 1.3; this.hits.connect(this.master); this.hits.connect(room); room.connect(wet); wet.connect(this.master);
    this.claps = {}; for (const k in CLAPS) { this.claps[k] = []; for (const m of CLAPS[k]) c.decodeAudioData(Uint8Array.from(atob(m), ch => ch.charCodeAt(0)).buffer).then(b => this.claps[k].push(b)).catch(() => { /* no applause then */ }); }
    const hum = make(4, (d) => { let a = 0, b = 0; for (let i = 0; i < d.length; i++) { a += ((Math.random() * 2 - 1) - a) * 0.045; b += (a - b) * 0.25; d[i] = b * 1.2; } const m = Math.floor(sr * 0.4); for (let i = 0; i < m; i++) { const f = i / m; d[i] = d[i] * f + d[d.length - m + i] * (1 - f); } });
    const s = c.createBufferSource(); s.buffer = hum; s.loop = true; s.loopEnd = 3.6; this.humG = c.createGain(); this.humG.gain.value = 0.10 * this.crowdVol; s.connect(this.humG); this.humG.connect(this.master); s.start();
  }
  setVolumes(v, crowd) { this.vol = v; this.crowdVol = crowd; if (this.ctx) { this.master.gain.value = v; this.humG.gain.value = 0.10 * crowd; } }
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  /** One take of a hit. hard: 0 to 1, picks how it was struck; loud follows separately. */
  knock(list, hard, gain, rate, x, far) {
    const c = this.ctx; if (!c || c.state !== 'running' || gain <= 0.004) return;
    const layer = Array.isArray(list[0]) ? list[Math.round(Math.max(0, Math.min(1, hard)) * (list.length - 1))] : list; let i = Math.floor(Math.random() * layer.length); if (layer[i] === this.lastTake) i = (i + 1) % layer.length; this.lastTake = layer[i];
    const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), f = c.createBiquadFilter(); s.buffer = layer[i]; s.playbackRate.value = rate * (0.985 + Math.random() * 0.03); g.gain.value = gain;
    f.type = 'lowpass'; f.frequency.value = far ? 9500 : 20000; f.Q.value = 0.4; p.pan.value = Math.max(-0.8, Math.min(0.8, x * (far ? 0.3 : 0.6))); s.connect(f); f.connect(g); g.connect(p); p.connect(this.hits); s.start();
  }
  /** A recorded take. bright: how open it sounds, 0 to 1. The room is already in the recording, so it does not go through ours. */
  take(name, hard, gain, rate, bright, x, far) {
    const c = this.ctx; if (!c || c.state !== 'running' || gain <= 0.004) return;
    const at = this.lastAt = pickTake(TAKES[name], hard, this.lastAt), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner();
    s.buffer = this.real; s.playbackRate.value = rate * (0.985 + Math.random() * 0.03); f.type = 'highshelf'; f.frequency.value = 4200; f.gain.value = -11 + 14 * bright; g.gain.value = gain; p.pan.value = Math.max(-0.8, Math.min(0.8, x * (far ? 0.3 : 0.6)));
    s.connect(f); f.connect(g); g.connect(p); p.connect(this.master); s.start(0, at + TOUCH - 0.0015, TAKE - TOUCH);
  }
  event(e) {
    if (e.type === 'racket' && e.shots === 1) this.hush(0.8);      // the next serve: the hall goes quiet
    if (e.again) return;      // a late swing carries on a ball that has already been touched, and heard
    if (this.real && (e.type === 'racket' || e.type === 'table')) {
      const far = e.z < 0;
      if (e.type === 'table') { const h = Math.min(1, e.speed / 6); this.take(far ? 'tableFar' : 'tableNear', h, (0.14 + 0.62 * Math.pow(h, 0.8)) * (far ? 0.62 : 1), 0.985 + 0.03 * h, 0.35 + 0.55 * h, e.x, far); return; }
      // harder is louder and sharper; brushing the ball is softer but keeps its hiss; off the middle of the blade it is lower and dull
      const h = Math.min(1, Math.max(0, (e.speed * 0.6 + e.S * 0.5 - 3) / 15)), brush = Math.min(1, Math.max(0, (e.spin / Math.max(3, e.speed) - 2) / 5)), edge = Math.min(1, Math.max(0, (Math.abs(e.off || 0) - 0.035) / 0.06));
      this.take(e.side === 1 ? 'foe' : 'you', h, (0.24 + 0.76 * Math.pow(h, 0.85)) * (1 - 0.28 * brush) * (1 - 0.25 * edge) * (e.side === 1 ? 0.62 : 1), (0.97 + 0.06 * h) * (1 - 0.1 * edge), Math.max(0, 0.3 + 0.6 * h + 0.15 * brush - 0.6 * edge), e.x, far); return;
    }
    const T = this.takes; if (!T) return; const far = e.z < 0, k = far ? 0.6 : 1;
    if (e.type === 'table') { const h = Math.min(1, e.speed / 6); this.knock(T.table, h, Math.min(0.85, 0.12 + 0.75 * Math.pow(h, 0.8)) * k, 1, e.x, far); }
    else if (e.type === 'racket') {
      // how hard it is struck, how much of it is brush, and how far from the middle of the blade
      const h = Math.min(1, Math.max(0, (e.speed * 0.6 + e.S * 0.5 - 3) / 15)), brush = Math.min(1, Math.max(0, (e.spin / Math.max(3, e.speed) - 2) / 5)), edge = Math.min(1, Math.max(0, (Math.abs(e.off || 0) - 0.035) / 0.06)), g = Math.min(1, 0.26 + 0.74 * Math.pow(h, 0.85)) * k;
      this.knock(T.racket, h, g * Math.sqrt(1 - brush) * (1 - 0.7 * edge), 1, e.x, far); this.knock(T.brush, h, g * 0.85 * Math.sqrt(brush) * (1 - 0.5 * edge), 1, e.x, far); this.knock(T.edge, h, g * 0.75 * edge, 1, e.x, far);
    } else if (e.type === 'net') this.knock(T.net, 0, Math.min(0.8, 0.15 + e.speed * 0.05), 1, e.x, false);
    else if (e.type === 'floor' || e.type === 'side') this.knock(T.floor, 0, Math.min(0.6, 0.06 + e.speed * 0.08) * k, 1, e.x, far);
  }
  /** k: how much there is to clap for, 0 to 1. From LONG on it is the fuller applause, at 1 the one for the match. */
  applause(k) {
    const c = this.ctx, gain = CLAP * this.crowdVol * k; if (!c || c.state !== 'running' || gain <= 0.004) return;
    const list = this.claps[k >= 1 ? 'match' : k >= LONG ? 'game' : 'point'].filter((b, i, l) => l.length < 2 || b !== this.lastClap); if (!list.length) return;
    this.hush(0.3); const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.lastClap = list[Math.floor(Math.random() * list.length)]; s.playbackRate.value = 0.97 + Math.random() * 0.06; g.gain.value = gain; s.connect(g); g.connect(this.master); s.start(); this.clapping = { s, g };
  }
  /** Lets applause that is still going die away. */
  hush(secs) { const a = this.clapping, c = this.ctx; if (!a || !c) return; this.clapping = null; a.g.gain.setTargetAtTime(0, c.currentTime, secs / 3); a.s.stop(c.currentTime + secs * 2); }
}
