// "Wrist" solver: given how the racket is swung, find the blade angle that would land the ball on target.
// It never touches the ball. The real contact is always resolved by racketHit with the real spin.
import { airStep, copyBall, makeBall, racketHit, impact, tableE,
  TABLE_Y, R, NET_TOP, HALF_L, HALF_W } from './physics.js';

const tb = makeBall();
const PLANE = TABLE_Y + R;

/** Flight result, net ignored so that it stays monotonic. p = progress toward the opponent (0 at net). */
const fl = { p: 0, x: 0, margin: 0, up: false, t: 0, xn: 0 };

let coarse = false;               // quick estimates while searching for a feasible swing

function flight(dir) {
  const elev = Math.atan2(tb.vy, Math.max(1e-6, tb.vz * dir));
  fl.up = tb.vz * dir <= 0 ? tb.vy > 0 : elev > 0.95;
  fl.margin = -9; fl.p = -HALF_L; fl.x = tb.x; fl.t = 0;
  if (tb.vz * dir <= 0.05) return;
  const dt = coarse ? 0.014 : 0.006, max = coarse ? 180 : 420;
  let t = 0;
  for (let i = 0; i < max; i++) {
    const y0 = tb.y, z0 = tb.z, x0 = tb.x;
    airStep(tb, dt); t += dt;
    if (tb.y < PLANE && z0 * dir < -HALF_L && tb.z * dir >= -HALF_L && y0 + tb.y < 2 * PLANE) return;   // into the end of the table
    if (z0 * dir < 0 && tb.z * dir >= 0) {
      const f = z0 / (z0 - tb.z);
      fl.margin = y0 + (tb.y - y0) * f - (NET_TOP + R); fl.xn = x0 + (tb.x - x0) * f;
    }
    if (tb.vy < 0 && tb.y < PLANE) {
      const f = y0 > PLANE ? (y0 - PLANE) / (y0 - tb.y) : 0;
      fl.p = (z0 + (tb.z - z0) * f) * dir; fl.x = x0 + (tb.x - x0) * f; fl.t = t;
      return;
    }
  }
}

let offBlade = 0;                 // how far from the centre of the blade the ball is met

function tryAngle(ball, w, dir, th, ph, vx, vy, vz) {
  copyBall(tb, ball);
  tb.wx = w.x; tb.wy = w.y; tb.wz = w.z;
  const c = Math.cos(th);
  racketHit(tb, c * Math.sin(ph), Math.sin(th), dir * c * Math.cos(ph), vx, vy, vz, offBlade);
  flight(dir);
}

export function makeShot() {
  return { th: 0, ph: 0, vx: 0, vy: 0, vz: 0, status: 'ok', lx: 0, lp: 0, margin: 0, peak: 0, S: 0, beta: 0 };
}

const TH_LO = -1.35, TH_HI = 1.2;

/**
 * ball: state at contact. w: spin the player believes the ball has. dir: -1 toward the robot, +1 toward the human.
 * S: racket speed. beta: upward angle of the swing path. side: sideways brush. tx/tp: target.
 */
export function solveStroke(ball, w, dir, S, beta, side, tx, tp, minMargin, out) {
  const dist = tp - ball.z * dir;
  const alpha = Math.atan2(tx - ball.x, dist);
  const cb = Math.cos(beta);
  const vx = S * (cb * Math.sin(alpha) + side * 0.55);
  const vy = S * Math.sin(beta);
  const vz = dir * S * cb * Math.cos(alpha);
  out.vx = vx; out.vy = vy; out.vz = vz; out.S = S;
  let ph = alpha, ph0 = 0, e0 = 0, th = 0;
  const yawPasses = coarse ? 2 : 5, bisect = coarse ? 4 : 7;
  for (let it = 0; it < yawPasses; it++) {
    // Open the face from closed until the ball both clears the net and reaches the target depth. Reach is not
    // monotonic in the angle (an over-open face loses forward speed), so take the first bracket, then refine.
    let lo, hi, found = false, bestTh = 0, best = -1e9;
    const lim = Math.max(TH_LO, beta - 1.35);   // the face must still meet the ball along the swing path
    const from = it === 0 ? lim : Math.max(lim, th - 0.16), stepTh = it === 0 ? 0.17 : 0.08, to = it === 0 ? TH_HI : th + 0.17;
    lo = from;
    let below = false;
    for (let a = from; a <= to; a += stepTh) {
      tryAngle(ball, w, dir, a, ph, vx, vy, vz);
      if (fl.up || (fl.p >= tp && fl.margin >= minMargin)) {
        if (below) { hi = a; found = true; break; }
        if (!found) { hi = a; found = true; }
        continue;          // grazing pop-up from an over-closed face: keep looking for the real solution
      }
      below = true; found = false;
      const sc = Math.min(fl.margin, 0.05) * 4 + fl.p;
      if (sc > best) { best = sc; bestTh = a; }
      lo = a;
    }
    if (found && hi > lo) {
      for (let k = 0; k < bisect; k++) {
        const mid = (lo + hi) * 0.5;
        tryAngle(ball, w, dir, mid, ph, vx, vy, vz);
        if (fl.up || (fl.p >= tp && fl.margin >= minMargin)) hi = mid; else lo = mid;
      }
      th = hi;
    } else th = found ? hi : bestTh;
    tryAngle(ball, w, dir, th, ph, vx, vy, vz);
    if (fl.up || !found) {
      // not reachable at this swing speed: keep the angle that gets closest
      let c = found && best > -1e8 ? bestTh : th, h = stepTh * 0.5, cs = -1e9;
      for (let k = 0; k < 4; k++, h *= 0.5) {
        const c0 = c;
        for (let j = -1; j <= 1; j++) {
          tryAngle(ball, w, dir, c0 + j * h, ph, vx, vy, vz);
          const sc = fl.up ? -1e8 : Math.min(fl.margin, 0.05) * 4 + fl.p;
          if (sc > cs) { cs = sc; c = c0 + j * h; }
        }
      }
      th = c;
      tryAngle(ball, w, dir, th, ph, vx, vy, vz);
    }
    const e = tx - fl.x;
    if (Math.abs(e) < 0.012 || it === yawPasses - 1) break;
    let step;
    const travel = Math.max(0.8, fl.p - ball.z * dir);
    if (it === 0) step = (e / travel) * 0.6;
    else {
      const g = (e - e0) / (ph - ph0);
      step = Math.abs(g) > 0.2 ? -e / g : (e / travel) * 0.5;
      if (step > 0.35) step = 0.35; else if (step < -0.35) step = -0.35;
    }
    ph0 = ph; e0 = e; ph += step;
  }
  out.th = th; out.ph = ph; out.lx = fl.x; out.lp = fl.p; out.margin = fl.margin;
  out.status = fl.margin < 0 || fl.p < 0.02 ? 'short' : fl.p > HALF_L - 0.03 ? 'long' : 'ok';
  return out;
}

function tooDeep(o, tp) { return o.status === 'long' || (o.status === 'ok' && o.lp > tp + 0.2); }

const probe = makeShot();
/** Quick check of one swing. 0 = lands, -1 = short, 1 = too deep. */
function quick(ball, w, dir, s, beta, side, tx, tp, minMargin) {
  coarse = true; solveStroke(ball, w, dir, s, beta, side, tx, tp, minMargin, probe); coarse = false;
  return probe.status === 'short' ? -1 : tooDeep(probe, tp) ? 1 : 0;
}

/**
 * Racket speed and arm path adjusted until the shot is possible, staying as close to S as the ball allows.
 * The search uses quick estimates and ends with one precise solve, so a contact never costs a frame.
 */
export function feasibleStroke(ball, w, dir, S, beta, side, tx, tp, minMargin, sMin, sMax, out, steady = false) {
  solveStroke(ball, w, dir, S, beta, side, tx, tp, minMargin, out); out.beta = beta;
  if (out.status !== 'short' && !tooDeep(out, tp)) return out;
  const loop = beta > 0.3, b0 = beta;
  let s = S, bestB = b0;
  // Arm paths to try. A loop can go up more (extra brush) or, against heavy topspin, more forward over the ball.
  const lands = v => {
    if (quick(ball, w, dir, v, b0, side, tx, tp, minMargin) === 0) { bestB = b0; return true; }
    if (!loop || steady) return false;                // steady: never jump to another arm path, so a little more push is always a little more ball
    for (const b of [b0 * 0.5, b0 + 0.22, b0 * 0.25]) if (quick(ball, w, dir, v, b, side, tx, tp, minMargin) === 0) { bestB = b; return true; }
    return false;
  };
  let found = loop && lands(S);
  if (!found && out.status === 'short') {
    for (let i = 0; i < 14 && !found; i++) {
      // flatten a downward chop first (going "under" a heavy ball), then swing harder
      if (beta < 0.35) beta += 0.16;
      else if (s >= sMax) break;
      if (beta > -0.3) s = Math.min(sMax, s * 1.14 + 0.12);
      found = quick(ball, w, dir, s, beta, side, tx, tp, minMargin) >= 0;
      bestB = beta;
    }
  } else if (!found) {
    // too much pace: find the fastest swing that still lands
    let lo = sMin, hi = S, okS = -1, okB = b0;
    for (let i = 0; i < 6; i++) { const m = i === 0 ? S * 0.8 + sMin * 0.2 : (lo + hi) / 2; if (lands(m)) { okS = lo = m; okB = bestB; } else hi = m; }
    if (okS < 0) { s = sMin; bestB = b0; } else { s = okS; bestB = okB; }
  }
  solveStroke(ball, w, dir, s, bestB, side, tx, tp, minMargin, out);
  for (let i = 0; i < 2 && tooDeep(out, tp) && s > sMin; i++) { s = Math.max(sMin, s * 0.93); solveStroke(ball, w, dir, s, bestB, side, tx, tp, minMargin, out); }
  out.beta = bestB;
  return out;
}

/**
 * The swing nearest to this one, S or a little less, that still puts the ball on the table. A swing that is too hard as it is may also go a little
 * more forward through the ball, as a real arm does. False if nothing near it lands.
 */
export function hardestStroke(ball, w, dir, S, beta, side, tx, tp, minMargin, out) {
  for (const [slower, less] of beta > 0.3 ? NEAREST : SLOWER) {
    solveStroke(ball, w, dir, S * slower, beta - less, side, tx, tp, minMargin, out); out.beta = beta - less;
    if (out.status === 'ok' && !tooDeep(out, tp)) return true;
  }
  return false;
}
// each step slower is 4 percent, each step more forward 4 degrees and counts a little more than that. The nearest to what was asked for come first
const SLOWER = Array.from({ length: 13 }, (_, i) => [0.96 ** i, 0]);
const NEAREST = SLOWER.flatMap((s, i) => [0, 1, 2].map(j => [s[0], j * 0.07, i + j * 1.2])).sort((a, b) => a[2] - b[2]);

/** Set a racket swing in world axes on a shot, then see where it sends the ball. */
function swing(ball, w, dir, o, S, beta, side, th, ph, alpha) {
  const cb = Math.cos(beta); o.S = S; o.beta = beta; o.th = th; o.ph = ph;
  o.vx = S * (cb * Math.sin(alpha) + side * 0.55); o.vy = S * Math.sin(beta); o.vz = dir * S * cb * Math.cos(alpha);
  tryAngle(ball, w, dir, th, ph, o.vx, o.vy, o.vz);
}
const trial = makeShot();
/**
 * Generic search: try a grid of swings with quick flights, then polish the best with precise ones.
 * grid(visit) calls visit(S, beta, side, th, ph, alpha); cost() scores the flight just made (Infinity = useless). most: how many of the quick ones,
 * each at another speed, are polished. The quick flights cannot always tell which of them is really the best.
 */
function hunt(ball, w, dir, grid, cost, limit, out, tx, most = 1) {
  const found = new Map(); coarse = true;                     // the best quick one of each swing speed
  grid((S, beta, side, th, ph, alpha) => { swing(ball, w, dir, trial, S, beta, side, th, ph, alpha); const c = cost(), f = found.get(S); if (c < (f ? f.c : Infinity)) found.set(S, { c, g: [S, beta, side, th, ph, alpha] }); });
  coarse = false; if (!found.size) return false;
  let best = Infinity, g = null;
  for (const f of [...found.values()].sort((a, b) => a.c - b.c).slice(0, most)) { const c = polish(ball, w, dir, f.g, cost, tx); if (c < best || !g) { best = c; g = f.g; } }
  if (best > limit) return false;
  swing(ball, w, dir, trial, ...g); const c = cost(); for (const k in trial) out[k] = trial[k];
  out.lx = fl.x; out.lp = fl.p; out.margin = fl.margin; out.status = 'ok'; return c <= limit;
}
/** Improves swing g in place with precise flights, and returns what it then costs. */
function polish(ball, w, dir, g, cost, tx) {
  let best = Infinity, hS = 0.45, hT = 0.05;
  for (let i = 0; i < 6; i++, hS *= 0.6, hT *= 0.6) {
    if (tx !== undefined) {                                  // turn the blade until it also goes where it was aimed
      swing(ball, w, dir, trial, ...g); const x0 = fl.x; swing(ball, w, dir, trial, g[0], g[1], g[2], g[3], g[4] + 0.03, g[5]); const k = (fl.x - x0) / 0.03;
      if (Math.abs(k) > 0.2) g[4] += Math.max(-0.4, Math.min(0.4, (tx - x0) / k)); best = Infinity;
    }
    const S0 = g[0], T0 = g[3];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (tx === undefined && i && !a && !b) continue; swing(ball, w, dir, trial, S0 + a * hS, g[1], g[2], T0 + b * hT, g[4], g[5]); const c = cost(); if (c < best) { best = c; g[0] = S0 + a * hS; g[3] = T0 + b * hT; } } }
  return best;
}

/** High defensive ball: up over everything and down near the end line. rise: clearance over the net in metres. */
export function solveLob(ball, w, dir, tx, rise, out) {
  const alpha = Math.atan2(tx - ball.x, 1.0 - ball.z * dir);
  return hunt(ball, w, dir, v => { for (const beta of [0.4, 0.95]) for (let S = 2; S <= 14; S += 1.2) for (let th = -1.2; th <= 1.1; th += 0.1) v(S, beta, 0, th, alpha, alpha); },
    () => (tb.vz * dir <= 0.05 || fl.p < 0.4 || fl.p > 1.22 ? Infinity : Math.abs(fl.margin - rise) + Math.abs(fl.p - 1.0) * 1.2), 0.6, out, tx);
}

/** A cut under the ball with the blade laid open, as thin as it can be: of all the ways to put it there, the one with the most backspin. False if this ball cannot be played like that. */
export function solveCut(ball, w, dir, S, beta, side, tx, tp, minMargin, out, off = 0) {
  const alpha = Math.atan2(tx - ball.x, tp - ball.z * dir), high = 0.15 + 0.12 * Math.max(0, -ball.z * dir - 1.8); offBlade = off;      // off: this far from the middle of the blade. high: over the net without counting against it, more from far back
  const ok = hunt(ball, w, dir, v => { for (const s of [S, ...RUNGS.filter(r => r < S * 0.97)]) for (const b of [0, -0.25, 0.25]) for (let th = 0; th <= 1.25; th += 0.07) v(s, beta + b, side, th, alpha - side * 0.18, alpha); },
    () => (tb.vz * dir <= 0.05 || fl.up || fl.p < 0.15 || fl.p > HALF_L - 0.06 || fl.margin < 0.012 ? Infinity : Math.abs(fl.p - tp) * 4 + Math.max(0, minMargin - fl.margin) * 30 + Math.max(0, fl.margin - high) * 7 + fl.t * 0.6 + dir * tb.wx / CUT + 4), 8, out, tx, 3);
  offBlade = 0; return ok;
}
const RUNGS = [2.6, 3.2, 4, 5, 6.2, 7.6];      // the slower swings tried as well, in m/s. Always the same ones: whatever a softer push finds, a harder one finds too
const CUT = 220;                  // how much backspin, in radians a second, is worth 25 cm of depth

/**
 * Pressed forward: low over the net, fast and deep. paths: the ways up the arm may go. spin: how much topspin, or below 0 backspin, counts beside getting there soon.
 * Of all the swings up to S the best one. False if there is none.
 */
export function solvePress(ball, w, dir, S, paths, side, tx, tp, spin, out, off = 0) {
  const alpha = Math.atan2(tx - ball.x, tp - ball.z * dir), swings = [S, ...PRESS.filter(r => r < S * 0.98).slice(-6)]; offBlade = off;
  const ok = hunt(ball, w, dir, v => { for (const s of swings) for (const b of paths) for (let th = -0.9; th <= 1.1; th += 0.045) v(s, b, side, th, alpha - side * 0.18, alpha); },
    () => (tb.vz * dir <= 0.05 || fl.up || fl.p < 0.3 || fl.p > HALF_L - 0.05 || fl.margin < 0.012 ? Infinity : Math.abs(fl.p - tp) * 1.5 + fl.t * 5 - dir * tb.wx * spin / CUT), 8, out, tx, 4);
  offBlade = 0; return ok;
}
const PRESS = Array.from({ length: 20 }, (_, i) => 1.8 * 1.13 ** i);      // always the same ones, as for a cut

/**
 * Taken short: a soft touch that drops just behind the net and dies there. paths as above. spin: how much topspin, or below 0 backspin, counts for it.
 * False if there is none.
 */
export function solveShort(ball, w, dir, S, paths, side, tx, tp, spin, out, off = 0) {
  const alpha = Math.atan2(tx - ball.x, tp - ball.z * dir); offBlade = off;
  const ok = hunt(ball, w, dir, v => { for (const s of [S, ...SOFT.filter(r => r < S * 0.95)]) for (const b of paths) for (let th = -0.9; th <= 1.25; th += 0.07) v(s, b, side, th, alpha - side * 0.18, alpha); },
    () => (tb.vz * dir <= 0.05 || fl.up || fl.p < 0.1 || fl.p > 0.95 || fl.margin < 0.012 ? Infinity : Math.abs(fl.p - tp) * 6 + (spin > 0 ? 0 : tb.vz * dir * 0.35) + Math.max(0, fl.margin - 0.12) * 5 - dir * tb.wx * spin / CUT + 3), 9, out, tx, 3);
  offBlade = 0; return ok;
}
const SOFT = [0.4, 0.9, 1.5, 2.2, 3.2, 4.6, 6.6];

/** From far out wide: past the outside of the net post and curling back onto the table. */
export function solveAround(ball, w, dir, out) {
  const s = Math.sign(ball.x), alpha = Math.atan2(s * 0.9 - ball.x, 1 - ball.z * dir);
  return hunt(ball, w, dir, v => { for (const S of [6, 9, 12]) for (const side of [0.5, 1.1]) for (let i = 0; i < 8; i++) for (let th = -0.8; th <= 0.4; th += 0.15) v(S, 0.35, s * side, th, alpha + s * (i - 5) * 0.06, alpha); },
    () => { const gap = Math.abs(fl.xn) - 0.96, land = Math.min(0.72 - fl.x * s, fl.x * s + 0.7, fl.p - 0.1, 1.3 - fl.p); return fl.xn * s < 0 || gap < 0 || land < 0 ? Infinity : 0.4 - Math.min(gap, 0.15) - Math.min(land, 0.25); }, 0.34, out);
}

/** Where the planned swing would send the ball if the blade were d radians more open. 0 lands, -1 net or short, 1 long. */
export function slip(ball, w, dir, o, d) {
  tryAngle(ball, w, dir, o.th + d, o.ph, o.vx, o.vy, o.vz);
  return fl.up || fl.p > HALF_L - 0.01 ? 1 : fl.margin < 0.004 || fl.p < 0.02 ? -1 : 0;
}

/** What this swing really does to the ball, with all its spin. 0 lands, -1 net or short, 1 long, 2 wide. */
export function lands(ball, dir, o, ph, off) {
  offBlade = off; tryAngle(ball, trueSpin(ball), dir, o.th, ph, o.vx, o.vy, o.vz); offBlade = 0;
  return fl.up || fl.p > HALF_L - 0.02 ? 1 : fl.margin < 0.004 || fl.p < 0.02 ? -1 : Math.abs(fl.x) > HALF_W - 0.02 ? 2 : 0;
}
const ts = { x: 0, y: 0, z: 0 };
function trueSpin(b) { ts.x = b.wx; ts.y = b.wy; ts.z = b.wz; return ts; }

const sr = { ok: false, p1: 0, x1: 0, p2: 0, x2: 0, margin: 0, peak: 0, cost: 0 };
let wantLow = 0, wantPace = 0, wantClear = 0.03, wantSpin = 0, mostSpin = 0;

/** Serve flight on an infinitely wide table with the net only measured, so partial solutions still give a gradient. */
function serveFlight(dir, tp) {
  sr.ok = false; sr.margin = -1; sr.p1 = -9; sr.p2 = -9; sr.peak = 9;
  const dt = 0.006;
  let n = 0, t = 0, margin = -1;
  for (let i = 0; i < 260; i++) {
    const x0 = tb.x, y0 = tb.y, z0 = tb.z;
    airStep(tb, dt); t += dt;
    if (z0 * dir < 0 && tb.z * dir >= 0) {
      const f = z0 / (z0 - tb.z);
      margin = y0 + (tb.y - y0) * f - (NET_TOP + R);
      if (n === 0) { sr.cost = 40; return; }
    }
    if (tb.y < PLANE && tb.vy < 0) {
      const f = y0 > PLANE ? (y0 - PLANE) / (y0 - tb.y) : 0;
      const x = x0 + (tb.x - x0) * f, p = (z0 + (tb.z - z0) * f) * dir;
      if (n === 0) {
        if (p < -HALF_L + 0.02) { sr.cost = 45 - p; return; }
        sr.p1 = p; sr.x1 = x; n = 1;
        tb.x = x; tb.y = PLANE; tb.z = p * dir;
        tb.vy += 9.81 * dt * (1 - f);
        impact(tb, 0, 1, 0, tableE(Math.abs(tb.vy)), 0.25, 0, 0, 0, 0);
        tb.wy *= 0.96;
        if (tb.vz * dir < 0.2) { sr.cost = 38; return; }
      } else {
        sr.p2 = p; sr.x2 = x; sr.margin = margin;
        if (p <= 0) { sr.cost = 25 - p; return; }
        const low = margin < 0.015 ? 6 + (0.015 - margin) * 40 : 0;
        const long = p > HALF_L - 0.04 ? 6 + (p - HALF_L + 0.04) * 10 : 0;
        sr.ok = low === 0 && long === 0;
        // how high it will sit up for the receiver after this bounce
        const up = tb.vy * tableE(-tb.vy); sr.peak = (up * up) / 19.62;
        sr.cost = Math.abs(p - tp) * (tp < 0.7 ? 2.2 : 1) + low + long + Math.max(0, wantClear - margin) * 6 + Math.max(0, sr.peak - 0.14) * wantLow + t * wantPace;
        return;
      }
    }
  }
  sr.cost = 48;
}

// attempts in order of preference: [racket speed factor, brush factor]
const TRIES = [[1, 1], [0.87, 1], [1.15, 1], [0.75, 1], [1.3, 1], [1, 0.6], [1.2, 0.6], [0.82, 0.6], [1, 0.25], [1.3, 0.3], [0.7, 0.3],
  [1.5, 0.5], [1.8, 0.4], [0.55, 0.3], [2.2, 0.3], [2.8, 0.2]];
const SCAN = 42, scan = new Float64Array(SCAN);
const sv = { ax: 0, ay: 0, az: 0 };

function serveTry(ball, dir, tp, th, ph) {
  copyBall(tb, ball); tb.wx = tb.wy = tb.wz = 0;
  const c = Math.cos(th);
  racketHit(tb, c * Math.sin(ph), Math.sin(th), dir * c * Math.cos(ph), sv.ax, sv.ay, sv.az, 0);
  if (tb.vz * dir <= 0.3) { sr.ok = false; sr.cost = 60; return; }
  const spin = Math.sqrt(tb.wx * tb.wx + tb.wy * tb.wy + tb.wz * tb.wz); serveFlight(dir, tp); sr.cost -= wantSpin * Math.min(spin, mostSpin) / 125;
}

/**
 * Two-bounce serve search: finds the blade angle, and the racket speed nearest to S, that make a legal serve.
 * keep: how much giving up some of the asked-for spin counts against a serve. clear: how far over the net to aim. low: how much a high bounce on the other side counts against a serve. pace: how much a slow one does.
 * heavy: how much the most spin it can have counts, for each 20 turns a second.
 * next() tries one racket speed, so a robot can plan during its toss without costing any frame more than a moment.
 */
export class ServeSearch {
  constructor() { this.ball = makeBall(); this.done = true; }
  start(ball, dir, S, beta, side, tx, tp, low, pace, out, clear = 0.03, keep = 0.25, heavy = 0) {
    copyBall(this.ball, ball);
    this.dir = dir; this.S = S; this.beta = beta; this.side = side; this.tx = tx; this.tp = tp; this.low = low; this.pace = pace; this.clear = clear; this.keep = keep; this.heavy = heavy; this.out = out;
    this.si = 0; this.best = 1e9; this.done = false; out.status = 'fault';
    return this;
  }
  next() {
    if (this.done) return true;
    const { ball, dir, tx, tp, out, si } = this;
    wantLow = this.low; wantPace = this.pace; wantClear = this.clear; wantSpin = this.heavy; mostSpin = this.S * 36;
    const alpha = Math.atan2(tx - ball.x, tp - ball.z * dir);
    const s = this.S * TRIES[si][0], beta = this.beta * TRIES[si][1], side = this.side * TRIES[si][1];
    const cb = Math.cos(beta), sb = Math.sin(beta);
    sv.ax = s * (cb * Math.sin(alpha) + side * 0.55); sv.ay = s * sb; sv.az = dir * s * cb * Math.cos(alpha);
    const a0 = Math.max(-1.25, beta - 1.35), ph0 = alpha - side * (this.heavy ? 0.6 : 0.18);      // a hard brush across the ball drags it along: the blade is turned the other way to make up for it
    for (let i = 0; i < SCAN; i++) { serveTry(ball, dir, tp, a0 + i * 0.055, ph0); scan[i] = sr.cost; }
    // several launch families can be legal (early/late first bounce): refine the three most promising
    for (let m = 0; m < 3 && !this.done; m++) {
      let bi = -1;
      for (let i = 0; i < SCAN; i++) {
        if (scan[i] < 30 && (i === 0 || scan[i] <= scan[i - 1]) && (i === SCAN - 1 || scan[i] <= scan[i + 1]) && (bi < 0 || scan[i] < scan[bi])) bi = i;
      }
      if (bi < 0) break;
      let th = a0 + bi * 0.055, lb = scan[bi], ph = ph0, h = 0.03;
      scan[bi] = 99;
      for (let pass = 0; pass < 4; pass++) {
        for (let k = 0; k < 4; k++, h *= 0.55) {
          const c0 = th;
          serveTry(ball, dir, tp, c0 - h, ph); if (sr.cost < lb) { lb = sr.cost; th = c0 - h; }
          serveTry(ball, dir, tp, c0 + h, ph); if (sr.cost < lb) { lb = sr.cost; th = c0 + h; }
        }
        serveTry(ball, dir, tp, th, ph);
        if (Math.abs(sr.x2 - tx) < 0.02 || sr.p2 < -5) break;
        const x0 = sr.x2;
        serveTry(ball, dir, tp, th, ph + 0.02);
        const g = (sr.x2 - x0) / 0.02;
        if (Math.abs(g) > 0.3) ph += Math.max(-0.4, Math.min(0.4, (tx - x0) / g));
        serveTry(ball, dir, tp, th, ph); lb = sr.cost; h = 0.025;
      }
      serveTry(ball, dir, tp, th, ph); lb = sr.cost;
      const wide = Math.abs(sr.x2) > HALF_W - 0.02 || Math.abs(sr.x1) > HALF_W - 0.01;
      const ok = sr.ok && !wide;
      const total = lb + (ok ? 0 : 10) + si * 0.03 + (1 - TRIES[si][1]) * this.keep;
      if (total < this.best) {
        this.best = total;
        out.status = ok ? 'ok' : 'fault'; out.lx = sr.x2; out.lp = sr.p2; out.margin = sr.margin; out.peak = sr.peak;
        out.th = th; out.ph = ph; out.S = s; out.vx = sv.ax; out.vy = sv.ay; out.vz = sv.az;
      }
      if (ok && (!this.heavy || si > 3) && (this.keep < 0.5 || TRIES[si][1] === 1) && Math.abs(sr.p2 - tp) < (tp < 0.7 ? 0.1 : 0.25) && (!this.low || sr.peak < 0.17)) this.done = true;
    }
    if (++this.si >= TRIES.length) this.done = true;
    return this.done;
  }
}
const search = new ServeSearch();
export function solveServe(ball, dir, S, beta, side, tx, tp, low, pace, out, keep, heavy = 0) {
  search.start(ball, dir, S, beta, side, tx, tp, low, pace, out, 0.03, keep, heavy);
  while (!search.next());
  return out;
}
