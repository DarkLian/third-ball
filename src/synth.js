// The sounds of table tennis, worked out from what really vibrates. No recordings. Pure functions, so a test can listen to them too.
//
// Checked against published measurements of real hits: every bounce has energy around 11 kHz, ball and rubber touch for 1.3 to 1.8 ms, nearly
// all of the sound is over within 15 ms, two tones of the blade carry the knock, and hits with spin have more high sound, not less.
// (Gossard et al., arXiv 2409.11760; Russell, J. Sports Sci. 2018)
//
// So a hit is a crisp tick of the thin plastic ball, which snaps in and out again, on top of a short dry knock from the wood.
const TAU = 6.283185307;

function level(d, peak) { let m = 1e-9; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] *= peak / m; return d; }
const add = (d, s, g, at = 0) => { for (let i = 0; i < s.length && i + at < d.length; i++) d[i + at] += s[i] * g; return d; };
/** Ringing tones. modes: [Hz, strength, how fast it dies per second]. up: seconds until the push is at full strength. */
function ring(sr, len, modes, up, rnd, spread) {
  const n = Math.round(sr * len), d = new Float32Array(n), a0 = Math.max(1, up * sr);
  for (const [f0, a0_, k] of modes) { const f = f0 * (1 + (rnd() - 0.5) * 2 * spread), a = a0_ * (0.85 + rnd() * 0.3), p = rnd() * 0.5, w = TAU * f / sr; for (let i = 0; i < n; i++) { const g = i < a0 ? Math.sin(Math.PI / 2 * i / a0) : 1; d[i] += a * g * Math.sin(w * i + p) * Math.exp(-k * i / sr); } }
  return d;
}
/** A puff of noise around one frequency. */
function puff(sr, len, f, q, up, k, rnd) {
  const n = Math.round(sr * len), d = new Float32Array(n), w = TAU * f / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al, b = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < n; i++) { const t = i / sr, x = (rnd() * 2 - 1) * Math.min(1, t / up) * Math.exp(-t * k), y = b * x - b * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] = y; } return level(d, 1);
}
/** The ball itself: a thin shell, tones from about 6 kHz up, gone in two or three thousandths of a second. */
function shell(sr, rnd, hard) { const d = ring(sr, 0.02, [[5950, 0.6, 900], [7400, 0.5, 1000], [9100, 0.75, 950], [10900, 1, 850], [12600, 0.4, 1200]], 0.00006, rnd, 0.03); add(d, puff(sr, 0.02, 9500, 0.9, 0.00005, 1700, rnd), 0.5 + 0.4 * hard); return level(d, 1); }

// The balance of these tones is set to two real recordings, ball on bat and ball on table ("Ping pong sounds" by Aj_, OpenGameArt, CC0). Neither
// has one clear note: a blade gripped by a hand and loaded with rubber and sponge rings in many short, blurred tones at once.
// [Hz, strength, how fast it dies per second]
const WOOD = [[560, .06, 230], [690, .72, 235], [880, 1, 225], [1070, .92, 240], [1240, 1, 255], [1480, .98, 290], [1635, .92, 310], [1840, .7, 360], [2300, .55, 430], [2680, .28, 490], [3260, .18, 580]];
const BOARD = [[330, .55, 170], [500, .6, 190], [775, .75, 250], [990, .85, 290], [1195, .8, 320], [1400, .75, 340], [1535, .9, 350], [1670, .9, 360], [1800, 1, 370], [1950, .95, 390], [2140, .75, 420], [2390, .5, 460], [2910, .2, 560]];
/** tilt above 0: brighter, for a harder hit. */
const tilted = (list, tilt, drop = 1, slow = 1) => list.map(([f, a, k]) => [f * drop, a * Math.pow(f / 1300, tilt), k * slow]);

/** Racket. hard: 0 a touch, 1 a smash. brush: 0 straight through the ball, 1 all brush. edge: 0 the middle of the blade, 1 its rim. */
export function racket(sr, rnd, hard, brush = 0, edge = 0) {
  const d = new Float32Array(Math.round(sr * 0.07));
  add(d, level(ring(sr, 0.07, tilted(WOOD, 1.1 * (hard - 0.5), 1 - 0.16 * edge, 1 - 0.3 * edge), 0.0004 - 0.0002 * hard, rnd, 0.03), 1), 1 - 0.35 * brush);
  add(d, puff(sr, 0.03, 1250 + 500 * hard, 1.1, 0.0003, 420, rnd), 0.26);                  // rubber and sponge being squashed
  add(d, shell(sr, rnd, hard), (0.27 + 0.24 * hard + 0.06 * brush) * (1 - 0.6 * edge));
  if (brush > 0) add(d, puff(sr, 0.03, 4600, 0.7, 0.0011, 330, rnd), 0.3 * brush);         // rubber dragging over plastic
  if (edge > 0) add(d, puff(sr, 0.03, 2300, 1.2, 0.0004, 300, rnd), 0.2 * edge);
  return level(d, 0.9);
}
/** Table: hard and heavy. Higher than the racket and shorter, with the board's own low knock under it. */
export function table(sr, rnd, hard) {
  const d = new Float32Array(Math.round(sr * 0.06)); add(d, level(ring(sr, 0.06, tilted(BOARD, 0.8 * (hard - 0.5)), 0.0002, rnd, 0.03), 1), 1);
  add(d, puff(sr, 0.025, 1900, 0.7, 0.0002, 560, rnd), 0.3); add(d, shell(sr, rnd, hard), 0.33 + 0.22 * hard); return level(d, 0.85);
}
export function floor(sr, rnd) { const d = new Float32Array(Math.round(sr * 0.06)); add(d, level(ring(sr, 0.06, [[920, 1, 260], [1850, 0.4, 380], [430, 0.25, 220]], 0.0003, rnd, 0.03), 1), 1); add(d, shell(sr, rnd, 0.3), 0.45); return level(d, 0.8); }
export function net(sr, rnd) { const d = new Float32Array(Math.round(sr * 0.14)); add(d, puff(sr, 0.14, 1500, 0.5, 0.003, 48, rnd), 0.7); add(d, puff(sr, 0.14, 420, 0.8, 0.002, 60, rnd), 0.4); return level(d, 0.7); }
/** A sports hall, heard from the table: a faint, dark tail that starts well after the hit, so that the hit itself stays dry. */
export function hall(sr, rnd) {
  const n = Math.round(sr * 0.5), d = new Float32Array(n); let lp = 0, e = 0; for (let i = Math.round(sr * 0.022); i < n; i++) { const t = i / sr; lp += ((rnd() * 2 - 1) - lp) * 0.3 * (1 - t); d[i] = lp * Math.min(1, (t - 0.022) / 0.012) * Math.exp(-t * 13); e += d[i] * d[i]; }
  const g = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= g; return d;               // as loud as the hit; audio.js sets how much of it you hear
}
