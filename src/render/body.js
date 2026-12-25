// Your own body. You do not see it, but everything you do see hangs from it: the arm from its shoulder, the view from its head.
//
// One rule covers serves and rallies, forehand and backhand, right and left hand:
//   where the racket is (or is about to be) and which way the arm points decide where you stand,
//   where you stand decides which way you face and what you see.
import { SERVE_AT, REST } from '../player.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), D = 57.2958, sm = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
const C = { x: 0, y: 0, z: 0 }, LEANS = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } };
// How a rally stroke goes through the whole body, from the legs up, so that the arm need not do it alone. Measured on players: knees from 40 degrees bent to 27, the trunk from 27 degrees forward to 16 at the hit
// (PMC6231340, PMC9102447); a trunk turns 45 degrees each way on the hips and tips 25 sideways (MyoHub). down: how far you sink into it, in metres, lowest at low seconds before the hit, up: how far you rise through it. coil, open: how far the
// shoulders turn away and then through, in radians. drop: how much lower the racket shoulder is in the back swing, and how much higher after it, shift: weight over the racket-side foot and then over the other, in metres
const WHOLE = { fh: { down: 0.085, up: 0.03, low: 0.15, coil: 1.2, open: -1.05, drop: [0.07, 0.05], shift: [0.07, -0.06] }, bh: { down: 0.065, up: 0.025, low: 0.13, coil: -0.9, open: 0.72, drop: [0.03, 0.03], shift: [-0.04, 0.04] }, k: 14, KIND: { top: 1, flat: 0.75, back: 0.6 } };
const LEAD = 0.06;                 // seconds before the hit at which the shoulders have been told to come round. They are heavy, so they need that long
const REACH = [0.36, 0.46], LEAN = 0.26;    // from shoulder to wrist, in metres: further than this and the trunk goes with the arm, at most this far. Up to the hit, and in the follow-through, when the arm swings on by itself
const AHEAD = 0.05;               // seconds the trunk is ahead of the hand: it leads the swing and does not run after it
const STEP = 0.2;                  // metres the body travels on one foot before the other has to come down

/** Which way the arm wants to point, in degrees: 0 straight ahead, 90 out to the forehand side, -90 to the backhand side. */
export function armTurn(p) {
  const side = p.fh ? 1 : -1, u = ((p.x - p.bx) * p.hand - 0.22) / 0.34; let turn = Math.asin(clamp(u, -0.94, 0.94)) * D;
  if (turn * side < -8) turn = side * 40;                                        // you asked for the other side (R): the arm turns there without moving
  const go = (p.strike.valid && p.decided) || p.tossX !== null ? 1 : p.waiting ? 0.55 : 0;
  return go ? side * Math.max(side * turn, (p.fh ? 58 : 78) * go) : turn;
}
/** From where you stand to what you see. x: the middle of the view beside your body. turn: how far you look round, in radians, to the right if above 0:
 *  almost straight in front of the table, in across it from past a corner. */
export function outlook(x) { const k = sm((Math.abs(x) - 0.25) / 1.15); return { x: x * (0.74 + 0.38 * k), turn: -k * 0.62 * Math.atan(x / 3.1) }; }

export class OwnBody {
  constructor() { this.give = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }; this.x = 0; this.v = 0; this.a = 0; this.twist = 0; this.tv = 0; this.press = 0; this.pv = 0; this.foot = 0; this.st = 1; this.big = 0; this.dip = 0; this.t = 0; this.alive = 1; this.sink = 0; this.sv = 0; this.up = 0; this.stoop = 0; this.stv = 0; this.side = 0; this.leanX = 0; this.look = 0; this.toLook = 0; this.out = 0; this.outV = 0; this.roll = 0; this.back = 0; this.off = 0; this.knee = 0; this.kv = 0; this.coil = 0; this.cv = 0; this.tilt = 0; this.tiltV = 0; this.fresh = true; }
  snap(p) { this.x = this.goal(p); this.e = 0; this.ev = 0; this.v = 0; this.foot = this.x; this.fresh = false; }
  /** Where to stand. */
  goal(p) {
    if (!p.waiting) return p.bx;
    return (p.held != null ? p.held : p.x) - p.hand * SERVE_AT[p.fh ? 0 : 1];      // your own serve. The ball is in the air: you stand, and only the arm moves
  }
  /** The swing as it is drawn, and where the hand is: the trunk goes with them, whenever and however hard you swing, and not by the clock. */
  follow(pose, wrist) { this.swing = pose; this.hand = wrist; pose.body = this; }
  /** Where your racket shoulder would be if the trunk did not lean after the arm. */
  still(o, p) { const c = this.other(o, p), a = (this.yaw || 0) - (this.withChest || 0), h = p.hand, x = h * Math.cos(this.twist), z = Math.sin(this.twist); c.x += 0.4 * (x * Math.cos(a) - z * Math.sin(a)); c.z += 0.4 * (x * Math.sin(a) + z * Math.cos(a)); return c; }
  update(dt, p) {
    if (this.fresh) this.snap(p);
    dt = Math.min(dt, 0.05); this.t += dt; const h = p.hand, s = p.strike, tc = s.valid ? s.t - p.now : 9, at = p.anim.t;
    // speeds up, slows down and arrives together with the ball
    const G = this.goal(p), T = s.valid && p.decided ? clamp(tc - 0.1, 0.12, 0.6) : 0.36;
    const n = Math.ceil(dt / 0.008), hh = dt / n;
    // on your serve you settle into your place. In a rally your view is where your body is, exactly: the racket only moves in it when your hand does
    if (p.waiting) { if (p.walkV) this.x += p.walkV * dt; const most = 18; for (let i = 0; i < n; i++) { this.a = clamp(6 * (G - this.x) / (T * T) - 4 * this.v / T, -most, most); this.v = clamp(this.v + this.a * hh, -3.6, 3.6); this.x += this.v * hh; } this.e = this.x - p.bx; this.ev = this.v - p.bv; }
    else { this.a = clamp((p.bv - this.v) / dt, -45, 45) * 0.4; this.v = p.bv; for (let i = 0; i < n; i++) { this.ev += (-100 * this.e - 20 * this.ev) * hh; this.e += this.ev * hh; } this.x = p.bx + this.e; }
    // steps: the head drops a little as each foot takes the weight, and rises over it
    if (this.st >= 1 && Math.abs(this.x + this.v * 0.08 - this.foot) > STEP) { this.st = 0; this.foot = this.x + this.v * 0.2; this.big = clamp(Math.abs(this.v) / 2.2, 0.25, 1); }
    if (this.st < 1) this.st = Math.min(1, this.st + dt / 0.19);
    const step = this.st < 1 ? Math.sin(this.st * Math.PI) ** 2 * this.big : 0;
    // the shoulders turn away with the back swing and come round through the ball
    const on = (s.valid && p.decided && tc < 0.5) || p.tossX !== null, hard = clamp(Math.hypot(p.anim.vx, p.anim.vy, p.anim.vz) / 11, 0.35, 1);
    const face = Math.sin(armTurn(p) / D), rest = face > 0 ? 0.75 * face : 0.4 * face;        // chest toward the racket: side-on for a forehand, square for a backhand
    const rally = !p.waiting && !(p.last?.serve && at < 0.6), W = WHOLE[(at < 0.24 ? p.anim.fh : p.fh) ? 'fh' : 'bh'], high = s.valid && s.y > 1.14 ? 1 : 0, much = (p.kind ? WHOLE.KIND[p.kind()] : 1) * (0.75 + 0.25 * clamp((p.usual || 2) / 3.5, 0, 1));
    const P = this.swing, drawn = P ? clamp(P.prep, 0, 1) * Math.min(sm((P.go - 0.3) / 0.6), sm((P.left - LEAD) / 0.09)) : tc < 0.1 ? 0 : 1, thru = P ? sm(P.gone * 1.15) : 1;      // drawn: 1 at the end of the back swing. Hips and shoulders lead: they are nearly round when the arm is half-way to the ball. thru: how much of the follow-through is done
    const want = rally ? (at < 0.4 ? W.open * hard * (0.3 + 0.7 * thru) : on ? W.coil * (0.7 + 0.3 * much) * drawn + (P && P.prep > 0.5 ? W.open * 0.3 : rest) * (1 - drawn) : rest) : at < 0.24 ? -0.5 * (p.anim.fh ? 1 : -0.7) * hard : on ? (tc < 0.09 || (p.armT && p.meet.in < 0.09) ? 0 : 0.95 * rest / 0.75) : rest;
    { const n = Math.ceil(dt / 0.008), q = dt / n, w = WHOLE.k, k = !rally ? 0 : at < 0.22 ? W.up * hard : on ? (tc < W.low ? W.up : -W.down * much * (1 - 0.7 * high)) : 0, c = !rally ? 0 : at < 0.3 ? -hard * (0.4 + 0.6 * thru) : on ? much * drawn - 0.4 * (P && P.prep > 0.5 ? 1 - drawn : 0) : 0;
      for (let i = 0; i < n; i++) { this.kv += (w * w * (k - this.knee) - 1.7 * w * this.kv) * q; this.knee += this.kv * q; this.cv += (w * w * (c - this.coil) - 1.8 * w * this.cv) * q; this.coil += this.cv * q; } this.W = W; }
    { const w = rally ? 21 : 13.8, z = rally ? 0.92 : 0.98, n = Math.ceil(dt / 0.004), h = dt / n; for (let i = 0; i < n; i++) { this.tv += (w * w * (want - this.twist) - 2 * z * w * this.tv) * h; this.twist += this.tv * h; } }
    // weight: down into the legs before the hit, forward and up through it
    const load = at < 0.13 ? hard : on && tc < 0.4 ? -0.6 : 0; this.pv += (150 * (load - this.press) - 24 * this.pv) * dt; this.press += this.pv * dt;
    // your serve is played with the whole body: you rise a little with the ball you throw, then sink into your knees and lean into the hit
    this.up = p.tossX !== null ? this.up + dt : 0; const sink = p.last?.serve && at < 0.2 ? 1 : p.tossX === null ? 0 : p.armT || this.up > 0.3 ? 1 : -0.45, m = Math.ceil(dt / 0.008);
    for (let i = 0; i < m; i++) { this.sv += (110 * (sink - this.sink) - 19 * this.sv) * dt / m; this.sink += this.sv * dt / m; }
    // before it you are bent down over the ball, your eyes just above it. The throw brings you up
    const st = p.waiting && p.tossX === null && !p.lifting ? 1 : 0; for (let i = 0; i < m; i++) { this.stv += ((st ? 55 : 120) * (st - this.stoop) - (st ? 15 : 22) * this.stv) * dt / m; this.stoop += this.stv * dt / m; }
    this.side += ((p.fh && (p.waiting || (p.last?.serve && at < 0.25)) ? 1 : 0) - this.side) * (1 - Math.exp(-dt * 6));
    // side-on your head is side-on too: you look along the end line at the ball, come round with the throw, and face the table again after the hit
    { const o = p.held != null ? Math.max(0, p.crossing * h) * (p.drawing * h > 0 ? 1 : 0.15) : p.waiting ? 0 : this.out; for (let i = 0; i < m; i++) { this.outV += (196 * (o - this.out) - 28 * this.outV) * dt / m; this.out += this.outV * dt / m; } }      // a serve swept out from the body is played facing the table
    const lk = (!p.fh ? 0 : p.waiting && p.tossX === null && !p.lifting ? 1 : p.waiting ? 0.55 : p.last?.serve && at < 0.06 ? 0.55 : 0) * (1 - this.out); this.toLook += (lk - this.toLook) * (1 - Math.exp(-dt * 14)); this.look += (this.toLook - this.look) * (1 - Math.exp(-dt * (lk === 1 ? 5 : 4.5)));
    // waiting on the balls of the feet
    this.alive += ((at > 0.5 && !(s.valid && tc < 0.35) && !p.armT ? 1 : 0) - this.alive) * (1 - Math.exp(-dt * 7));
    this.dip = -0.017 * step + 0.014 * this.press + 0.004 * this.alive * Math.sin(this.t * 9.2);
    // the arm never does it alone: where the hand goes further from the shoulder than an arm likes to be stretched, the trunk leans after it
    { const G = this.give; let gx = 0, gy = 0, gz = 0; const to = this.wrist || this.hand; if (to) { const was = this.was ||= { x: to.x, y: to.y, z: to.z, vx: 0, vy: 0, vz: 0 }, k = 1 - Math.exp(-dt * 60); for (const i of ['x', 'y', 'z']) { was['v' + i] += (clamp((to[i] - was[i]) / Math.max(dt, 1e-3), -12, 12) - was['v' + i]) * k; was[i] = to[i]; } }
      if (to && rally && ((s.valid && p.decided) || at < 0.5)) { const x = G.x, y = G.y, z = G.z; G.x = G.y = G.z = 0; this.shoulder(LEANS, p, true); G.x = x; G.y = y; G.z = z; const V = this.was, dx = to.x + clamp(V.vx * AHEAD, -0.2, 0.2) - LEANS.x, dy = to.y + clamp(V.vy * AHEAD, -0.2, 0.2) - LEANS.y, dz = to.z + clamp(V.vz * AHEAD, -0.2, 0.2) - LEANS.z, l = Math.hypot(dx, dy, dz) || 1, e = clamp(l - REACH[0] - (REACH[1] - REACH[0]) * sm(at / 0.16), 0, LEAN) / l; gx = dx * e; gy = clamp(dy * e, -0.12, 0.03); gz = dz * e; }
      const n = Math.ceil(dt / 0.004), h = dt / n, w = 24; for (let i = 0; i < n; i++) for (const [k, t] of [['x', gx], ['y', gy], ['z', gz]]) { G['v' + k] += (w * w * (t - G[k]) - 2 * w * G['v' + k]) * h; G[k] += G['v' + k] * h; } }
    this.roll += (clamp(-this.a * 0.00016 - this.v * 0.0022, -0.014, 0.014) - this.roll) * (1 - Math.exp(-dt * 10));
  }
  /** The racket shoulder, and with it the arm. */
  shoulder(o, p, still = false) {
    // a ball nearer or further out than the arm likes: your trunk leans away from it or toward it
    const gap = (p.x - this.x) * p.hand - 0.2, on = (p.strike.valid && p.decided) || p.anim.t < 0.3, lean = !on || p.waiting ? 0 : p.fh ? 0.35 * Math.min(0, gap - 0.25) + Math.max(0, gap - 0.34) : Math.max(0, gap + 0.3) + Math.min(0, gap + 0.38); if (!still) this.leanX += (lean - this.leanX) * 0.09;
    const h = p.hand, c = Math.cos(this.twist), n = Math.sin(this.twist), W = this.W || WHOLE.fh, k = this.coil, part = (a) => (k > 0 ? a[0] * k : -a[1] * k); const G = this.give; this.about(p, o.set(this.x + h * (this.leanX + 0.2 * c + part(W.shift)), 1.24 + this.dip * 2 + this.knee * 1.2 - (k > 0 ? 1 : -1) * part(W.drop) - 0.08 * (p.short || 0), p.home + 0.36 + (p.fh ? 0.02 : 0.09) * (p.short || 0) + 0.2 * n - 0.1 * this.press)); o.x += G.x; o.y += G.y; o.z += G.z; return o; }
  /** The other shoulder, where your free arm hangs. */
  other(o, p) { const h = p.hand, k = this.coil, W = this.W || WHOLE.fh, sh = k > 0 ? W.shift[0] * k : -W.shift[1] * k; return this.about(p, o.set(this.x + h * (sh - 0.2 * Math.cos(this.twist)), 1.24 + this.dip * 2 + this.knee * 1.2 - 0.08 * (p.short || 0), p.home + 0.36 - 0.2 * Math.sin(this.twist) - 0.1 * this.press)); }
  /** Which way your racket shoulder is from the other one: across the chest. */
  across(o, p) { const a = (this.yaw || 0) - (this.withChest || 0), h = p.hand, x = h * Math.cos(this.twist), z = Math.sin(this.twist), c = Math.cos(a), s = Math.sin(a); return o.set(x * c - z * s, 0, x * s + z * c); }
  /** How far a point is out to your racket side from the middle of your body, as you see it. o: that direction. */
  beside(o, q, p) { const a = this.yaw || 0, h = p.hand; o.set(h * Math.cos(a), 0, h * Math.sin(a)); C.x = this.x; C.y = 0; C.z = p.home + 0.36; this.about(p, C); this.centre = C; return (q.x - C.x) * o.x + (q.z - C.z) * o.z; }
  /** A point of your body once you have turned: round the place where your racket rests, so turning does not move the racket in your view. */
  about(p, o) { const a = this.yaw || 0; if (!a) return o; const px = this.x + REST * p.hand, x = o.x - px, z = o.z - p.home, c = Math.cos(a), s = Math.sin(a); o.x = px + x * c - z * s - this.off * p.hand; o.z = p.home + x * s + z * c + this.back; return o; }
  /** Small life in a hand that is only holding the racket. */
  sway(o) { const k = this.alive * 0.0045; return o.set(Math.sin(this.t * 2.3) * k, Math.sin(this.t * 9.2 + 0.6) * k, Math.sin(this.t * 3.1 + 1) * k); }
}
