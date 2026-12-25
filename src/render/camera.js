// Match camera, kept separate so tests can check that the ball stays on screen.
// It is what you see: your own eyes, in a player's crouch, carried by your body and not by the racket. It steps with you, drops a little on
// each foot, leans into the move and pushes forward into the hit. Your gaze turns and tips part of the way after a ball that is coming to
// you, and past a corner you look in across the table. It is where your eyes really are, as in a headset, and the picture is
// wide because your eyes see that much. What a head does for you there it does here: when a ball comes you look down to where you will hit it. The hand goes first and
// the view comes after it, so moving the mouse always moves the racket across the picture.
import { OwnBody, outlook } from './body.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const EYES = 0.26;                 // from the racket's resting depth back to your eyes
const OFF = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } };
const LAG = 17;                    // how closely the view follows your body sideways
const SIGHT = { down: 0.33, side: 0.68, calm: 0.76, up: 0.52 };      // how far from the middle of the picture the point where you will hit the ball can be, in radians
const SERVE_BACK = 0.5, OVER_END = 1.46, DOWN = 0.17;      // before your serve you stand up from the racket, holding it out. DOWN: how much further you look down, in radians, while a ball is on its way to you
const SERVE_IN = 0.38, SERVE_TIP = 0.12;      // on your own serve: metres nearer the ball, and how much further down you look
const SINK = 0.06, LEAN = 0.05, TILT = 0.035;      // your serve, as your body plays it: how far your head goes down and forward into the hit, in metres, and tips over the ball, in radians
const STOOP = 0.23, ASIDE = 0.68, ROUND = [0.08, 0.2];      // bent over the ball before the throw: metres lower. Side-on: how far you look round to the ball, in radians, and with it your head goes round behind it, in metres
const CLOSE = 0.2, OVER = [0.13, 0.07];      // and your eyes are where that body has them, close to the table: metres nearer, and how much further round and down you look to see your hands
const CROUCH = 0.07;               // how far you sink into your legs while the ball is in play. For a high ball you come up again
const STEP_IN = [0.62, 1.3], STAND = 0.17;      // a high ball: you step in to the table, your eyes this far behind the racket and never nearer than that, and stand up to it, in metres
// move: how closely the view follows your steps. sway: how much bobbing, leaning and tilting. look: how much it looks after the ball. k, c: how quickly it turns
const LIVELY = { move: 1, sway: 1, look: 1, k: 110, c: 21 }, CALM = { move: 0.6, sway: 0, look: 0.35, k: 20, c: 9 };
const LOOK_ASIDE = 0.12;           // how much of the way your gaze turns sideways after the ball. Little: a view that turns takes the racket away from where you expect it
// your forehand serve: you stand side-on, your head beside the ball, and look along the edge of the table at it. yaw: how far round, in radians, side: how far
// your eyes are beside the ball, behind: how much nearer you than the ball, y: how high. Two numbers: while you wait, and nearer, to see the hit, with the ball up. A reverse pendulum (out) is played facing the table,
// so there you come round with the throw. track: how much of the way your gaze follows the ball, sideways and up and down. in, away: how quickly you turn there and back
// thrown: with the ball up you come round to the table, as the body unwinds into the hit. By the swing right on the screen is right on the table, and the paddle goes the way your hand goes
const EDGE = { thrown: { yaw: 0.36, side: 0.36, behind: 0.32, y: 1.38, w: 10 }, yaw: 1.24, side: [0.8, 0.66], behind: 0.08, y: [1.2, 1.33], out: { yaw: 0.72, side: 0.56, behind: 0.42 }, track: [0.5, 0.95], in: 7, away: 8, hold: 0.07 };
// in a rally your view turns with your body, in radians: chest: part of the turn of your chest, go: toward where you are running, at full speed, line: how squarely you turn to the line of the ball once you get there, high: side-on under a
// high ball. The racket stays where it is in the picture, because you turn round it
const WITH = { chest: 0.2, go: 0.27, high: 0.2, most: 0.42, line: 1.45 };
// a high ball on the forehand: you turn side-on under it, nearly as far as for your serve, and hit it across in front of you. yaw: how far round while it comes down, in radians, hit: how far at the hit. The turn back is what drives the stroke, so it starts by seconds before it, and you meet the ball in front of you and not beside you: back: that much further behind it, in metres. off: and that much further away to the side, so that the arm is nearly straight: a step of your body, your hand has no further to go. keep: until it is near
// you look back over your shoulder: the ball is never further from the middle of the picture than this. in, away: how quickly you turn there, and back after the hit. steady: how much of the turn is left in the steady view, calm: under a high ball, where less would leave the paddle out of the picture
const HIGH = { yaw: 1.45, hit: 0.85, by: 0.32, back: 0.36, off: 0.19, keep: 0.93, in: 11, away: 13, hold: 0.05, steady: 0.4, calm: 0.8 };
// and an ordinary forehand: you stand to the left of the ball, turn to where it will be at the top of its bounce, and hit it with the turn. yaw: how far round, line: more or less for the way it comes across. near: you hit it with the arm out to the side and not in front, so you stand this much closer to it, in metres.
// On the backhand that point is in front of you, so you only look at it: part, most
const FORE = { near: 0.08, yaw: 0.76, line: 0.5, least: 0.45, most: 0.9 }, BACK = { part: 0.6, most: 0.22 };
// the setting "Watch the opponent". part: how much of the way your gaze goes to them while they wind up, side, up: never more than this, in radians, rate: how gently
// a short ball: you bend forward over the end of the table and reach for it, facing it. in, down: how far your head comes, in metres, square: how much less you turn side-on
const SHORT = { in: 0.24, down: 0.1, square: 0.7 };
const WATCH = { part: 0.4, side: 0.11, up: 0.08, rate: 7 };
// a swing takes the whole of you along, and so your view: your head goes with your trunk as it leans to the ball and into the stroke (lean: how much of the way, sideways and forward, and up and down), and turns a little with your chest, away
// before the hit and through after it (back, on: how much of the way). First as it is, then in the steady view
const TAKES = { lean: [[0.75, 0.4], [0.6, 0.3]], back: [0, 0.05], on: [0.22, 0.18] };
const JOLT = { t: 0.04, tip: 0.008, back: 0.012, from: 5, full: 16 };      // a hard hit goes through you: seconds until it is at its most, how far your view tips up, in radians, and goes back, in metres, and the racket speeds between which it grows. Not in the steady view
const FOLLOW = 0.45;               // how much of the way your gaze goes after the ball. The rest is what the eye does by itself

export class CameraRig {
  constructor() { this.rnd = 0; this.rndv = 0; this.cx = 0; this.ce = 0; this.cw = 0; this.ow = 0; this.oz = 0; this.xv = 0; this.cz = 2.3; this.cv = 0; this.turn = 0; this.tv = 0; this.tip = CameraRig.pitch; this.pv = 0; this.body = new OwnBody(); this.sv = 0; this.low = 1; this.near = 0; this.nv = 0; this.hi = 0; this.hv = 0; this.eyeing = 0; this.eyeV = 0; this.sw = 0; this.swv = 0; this.sy = 0; this.syv = 0; this.sp = 0.4; this.spv = 0; this.sup = 0; this.supv = 0; this.gaze = 0; this.run = 0; this.aside = 0; this.asideV = 0; this.bkv = 0; this.offv = 0; this.side1 = 0; this.lowK = 0; this.wideK = 0; this.goK = 0; }
  depth(p) { const f = CameraRig.far; return Math.max(p.home + EYES + CameraRig.back + (SERVE_BACK * (1 - f) - SERVE_IN - 0.3 * f) * this.sv, OVER_END - SHORT.in * (p.short || 0) * (1 - this.beside) * (1 - f) + (1.95 - OVER_END) * f - 0.9 * this.beside * (1 - f)); }       // a short ball: you lean in, your head goes as far as the end line
  get beside() { const k = clamp((Math.abs(this.body.x - Math.sin(this.body.yaw || 0) * 0.36) - 0.85) / 0.15, 0, 1); return k * k * (3 - 2 * k); }      // past the corner there is no table in front of you, and you can come up along its side
  snap(p) { this.sv = p.waiting ? 1 : 0; this.near = p.waiting && p.fh ? 1 : 0; this.nv = 0; this.body.snap(p); this.cx = this.body.x; this.ce = 0; this.cw = 0; this.ow = p.waiting ? 0 : 1; this.oz = 0; this.xv = 0; this.cz = this.depth(p); this.cv = 0; this.turn = outlook(this.body.x).turn; this.tv = 0; this.tip = CameraRig.pitch; this.pv = 0; this.sw = this.side1 = p.waiting && p.fh ? 1 : 0; this.swv = 0; this.sy = EDGE.yaw * p.hand; this.syv = 0; this.sp = 0.4; this.spv = 0; this.gaze = this.turn; }
  /** foe: your opponent as { x, z } while they get ready to hit, otherwise nothing. */
  update(dt, p, cam, ball, foe = null) {
    const B = this.body; B.update(dt, p); const n = Math.ceil(dt / 0.008), h = dt / n, calm = CameraRig.steady ? CALM : LIVELY, W = CameraRig.rz * calm.move, lag = LAG * calm.move, live = calm.sway;      // steady: your body still does all of it, your view does not
    // your own serve: you bend low over the ball, close to it, so there is floor behind it when you hit it and not the table
    const up = p.waiting || (p.last.serve && p.anim.t < 0.22); this.sv += ((up ? 1 : 0) - this.sv) * (1 - Math.exp(-dt * (up ? 7 : 4))); const s = p.strike, deep = this.depth(p);
    // on until the follow-through is over
    const hiB = s.valid && p.decided && s.t - p.now < 0.9 ? clamp((s.y - 1.12) / 0.2, 0, 1) : 0, hg = p.anim.t < 0.3 && !p.last.serve && p.anim.hy > 1.12 ? this.hi : Math.max(hiB, p.hi && s.valid && s.t - p.now < 0.9 ? 1 : 0); for (let i = 0; i < n; i++) { this.hv += (81 * (hg - this.hi) - 18 * this.hv) * h; this.hi += this.hv * h; }
    const hik = this.hi * (1 - CameraRig.far), goal = deep + (Math.min(deep, Math.max(p.home + STEP_IN[0], STEP_IN[1])) - deep) * hik;
    this.low += (1 - (s.valid ? clamp((s.y - 1.05) / 0.25, 0, 1) : 0) - this.low) * (1 - Math.exp(-dt * 6));
    if (p.waiting) { if (p.stride) this.cx += p.stride * dt; this.ce = this.cx - B.x; this.cw = this.xv - B.v; } else { for (let i = 0; i < n; i++) { this.cw += (-144 * this.ce - 24 * this.cw) * h; this.ce += this.cw * h; } this.cx = B.x + this.ce; this.xv = B.v; }      // in a rally the view is where you are, with nothing in between: that is what keeps the racket still in it
    { const g = p.fh && (p.waiting || (p.last.serve && p.anim.t < 0.2)) ? 1 - B.out : 0; for (let i = 0; i < n; i++) { this.nv += (64 * (g - this.near) - 16 * this.nv) * h; this.near += this.nv * h; } }
    const free = p.waiting ? 0 : (1 - CameraRig.far) * clamp((goal - OVER_END) / 0.15, 0, 1) * (1 - clamp(hik, 0, 1)); this.goK += (free - this.goK) * (1 - Math.exp(-dt * 18)); const goV = p.homeV * this.goK;      // your head goes back and forth with your feet, not after them
    for (let i = 0; i < n; i++) { if (p.waiting) { this.xv += (lag * lag * (B.x - this.cx) - 2 * lag * this.xv) * h; this.cx += this.xv * h; } this.cv += (W * W * (goal - this.cz) + 2 * W * (goV - this.cv)) * h; this.cz += this.cv * h; }
    const far = CameraRig.far, e = CameraRig.y - CROUCH * (1 - far) * this.low, sy = Math.max(1.42, CameraRig.y - 0.05 + 0.17 * far);
    const y = e + (sy - e) * this.sv - SHORT.down * (p.short || 0) * live * (1 - far) + (B.dip + B.knee) * live + STAND * hik * (CameraRig.steady ? 0.7 : 1) - SINK * B.sink * live - STOOP * (1 - far) * B.stoop, z = this.cz - (0.035 * B.press - 0.03 * B.coil) * live - LEAN * B.sink * live - ROUND[1] * B.look - CLOSE * (1 - far) * this.near, base = (p.waiting ? outlook(B.x).turn : (p.facing || 0) * (CameraRig.steady ? 0.25 : 1) * CameraRig.near) + (ASIDE * (1 - 0.6 * far) * B.look + (OVER[0] - 0.3 * clamp(this.cx * p.hand, 0, 0.5)) * (1 - far) * this.near) * p.hand;
    // where the ball is, seen from here. Only a ball coming to you, or one you have thrown up, draws your eyes
    let yaw = base, pit = CameraRig.pitch; const mine = ball && (p.planT >= 0 || p.tossX !== null);
    pit += (SERVE_TIP + 0.1 * CameraRig.far) * this.sv - 0.17 * (1 - CameraRig.far) * B.stoop + OVER[1] * (1 - far) * this.near;
    pit += (p.waiting || p.last.serve && p.anim.t < 0.3 ? -0.05 : CameraRig.steady && !p.waiting ? DOWN : ball && p.planT >= 0 && p.decided ? DOWN : 0) * (1 - far);      // steady: always, so there is nothing to follow
    if (mine) {
      const dx = ball.x - this.cx + ROUND[0] * B.look * p.hand, dz = Math.max(0.5, z - ball.z), f = FOLLOW * CameraRig.near * calm.look;
      yaw = clamp(base + (Math.atan2(dx, dz) - base) * (p.waiting ? f : LOOK_ASIDE * CameraRig.near * calm.look), base - 0.42, base + 0.42);
      const down = Math.atan2(y - ball.y, Math.hypot(dx, dz)), d = down - CameraRig.pitch; pit += clamp(d * (d < 0 ? 0.62 * (0.4 + 0.6 * calm.look) : f), -0.7, 0.16) * (d < 0 ? 1 : 1 - 0.3 * this.sv);
    }
    if (!p.waiting) { const goes = clamp(p.bv / 2.4, -1, 1) * (s.valid && p.decided ? clamp((s.t - p.now - 0.05) / 0.25, 0, 1) : 1), w = WITH, line = p.facing || 0, chest = B.twist * p.hand * w.chest, off = chest * line < 0 ? 1 - Math.min(1, Math.abs(line) / 0.16) : 1; this.run += (goes - this.run) * (1 - Math.exp(-dt * 11)); B.withChest = chest * off * CameraRig.near * (CameraRig.steady ? 0.3 : 1) * this.ow; yaw += clamp(chest * off + line * (w.line * (1 - 0.7 * Math.abs(this.run)) - 1) + this.run * w.go - (p.fh ? 0 : this.hi * 0.4 * p.hand * w.high), -w.most, w.most) * CameraRig.near * (CameraRig.steady ? 0.3 : 1) * this.ow; } else this.run = B.withChest = 0;
    { const on = !p.waiting && !p.last.serve && p.anim.t < 0.3 && p.planT < 0 ? (p.anim.fh && p.anim.t < HIGH.hold ? this.wasHi : 0) : p.fh && !p.waiting && s.valid && p.decided && s.t - p.now < 0.9 ? 1 : 0, w = on ? HIGH.in : HIGH.away; this.wasHi = on; for (let i = 0; i < n; i++) { this.asideV += (w * w * (on - this.aside) - 2 * w * this.asideV) * h; this.aside += this.asideV * h; }
      const k = clamp(this.aside, 0, 1) * (1 - SHORT.square * (p.short || 0)) * CameraRig.near * (CameraRig.steady ? HIGH.steady + (HIGH.calm - HIGH.steady) * clamp(this.hi, 0, 1) : 1) * this.ow, H = p.hand; if (k > 0.001) { const E = B.eye || cam.position, at = ball ? Math.atan2((ball.x - E.x) * H, Math.max(0.05, E.z - ball.z)) : 0; const f = clamp(FORE.yaw + FORE.line * (p.facing || 0) * H, FORE.least, FORE.most), u = s.valid && p.planT >= 0 ? clamp(1 - (s.t - p.now) / HIGH.by, 0, 1) : 1; this.un = (this.un || 0) + (u * u * (3 - 2 * u) - (this.un || 0)) * (1 - Math.exp(-dt * 40)); const to = f + (HIGH.yaw + (HIGH.hit - HIGH.yaw) * this.un - f) * clamp(this.hi, 0, 1); yaw += (H * Math.max(Math.min(yaw * H, to), Math.min(to, at + HIGH.keep)) - yaw) * k; }
      this.eyes = (this.eyes || 0) + ((!p.fh && !p.waiting && s.valid && p.decided ? clamp(Math.atan2(s.x - this.cx, Math.max(0.3, z - s.z)) * BACK.part - yaw * 0.5, -BACK.most, BACK.most) : 0) - (this.eyes || 0)) * (1 - Math.exp(-dt * 8)); yaw += this.eyes * CameraRig.near * (CameraRig.steady ? HIGH.steady : 1) * this.ow; }
    // the place where you will meet the ball never leaves your sight, however low or wide it is
    if (!p.waiting && far < 1) { const go = s.valid && p.decided && p.planT >= 0 && s.t - p.now < 0.75, E = B.eye || cam.position; if (go) { const dx = s.x - E.x, dz = E.z - s.z; this.lowTo = clamp(Math.atan2(E.y - s.y, Math.hypot(dx, dz)) - SIGHT.down - pit, 0, 0.4); const a = Math.atan2(dx, Math.max(0.22, dz)) - yaw; this.wideTo = clamp(Math.sign(a) * Math.max(0, Math.abs(a) - (CameraRig.steady ? SIGHT.calm : SIGHT.side)), -0.7, 0.7); } else if (p.anim.t > 0.08) this.lowTo = this.wideTo = 0;
      const f = 1 - Math.exp(-dt * 12); this.lowK += ((this.lowTo || 0) - this.lowK) * f; this.wideK += ((this.wideTo || 0) - this.wideK) * f; pit += this.lowK * (1 - far); if (go && ball && ball.z < s.z) pit = Math.min(pit, Math.atan2(E.y - ball.y, Math.hypot(ball.x - E.x, Math.max(0.1, E.z - ball.z))) + SIGHT.up); yaw += this.wideK * (1 - far) * this.ow; } else this.lowK = this.wideK = this.lowTo = this.wideTo = 0;
    // you glance up at whoever is about to hit, a little and slowly, and back to your own side once they have
    { const on = CameraRig.watch && foe && !p.waiting ? 1 : 0, w = WATCH.rate; for (let i = 0; i < n; i++) { this.eyeV += (w * w * (on - this.eyeing) - 2 * w * this.eyeV) * h; this.eyeing += this.eyeV * h; }
      if (on) { const dz = Math.max(1, z - foe.z); this.glance = { side: clamp((Math.atan2(foe.x - this.cx, dz) - base) * WATCH.part, -WATCH.side, WATCH.side), up: clamp((CameraRig.pitch - Math.atan2(y - 1.15, dz)) * WATCH.part, 0, WATCH.up) }; }
      if (this.glance && this.eyeing > 1e-4) { const k = this.eyeing * (CameraRig.steady ? 0.6 : 1); yaw += this.glance.side * k; pit -= this.glance.up * k; } }
    for (let i = 0; i < n; i++) { this.tv += (calm.k * (yaw - this.turn) - calm.c * this.tv) * h; this.turn += this.tv * h; this.pv += (calm.k * (pit - this.tip) - calm.c * this.pv) * h; this.tip += this.pv * h; }
    const O = OFF.set(this.cx - ROUND[0] * B.look * p.hand, y, z); for (let i = 0; i < n; i++) { this.oz += (64 * ((p.waiting ? 0 : 1) - this.ow) - 16 * this.oz) * h; this.ow += this.oz * h; } B.yaw = this.turn * this.ow; { const a = Math.abs(B.yaw); const to = clamp(1.46 - (p.home - 0.09 * Math.sin(a) + 0.36 * Math.cos(a)), -FORE.near * clamp(1 - this.hi, 0, 1), 0.45) * clamp(this.aside, 0, 1) * (1 - far) + HIGH.back * clamp(this.hi, 0, 1) * clamp(this.aside, 0, 1) * (1 - far) * (1 - this.beside); for (let i = 0; i < n; i++) { this.bkv += (144 * (to - B.back) - 24 * this.bkv) * h; B.back += this.bkv * h; } const off = HIGH.off * clamp(this.hi, 0, 1) * clamp(this.aside, 0, 1) * (1 - far); for (let i = 0; i < n; i++) { this.offv += (144 * (off - B.off) - 24 * this.offv) * h; B.off += this.offv * h; } } B.about(p, O);      // turned side-on you stay behind the table, not over it
    const G = B.give, still = CameraRig.steady ? 1 : 0, L = TAKES.lean[still]; this.thru = (this.thru || 0) + ((p.anim.t < 0.4 && !p.last.serve ? 1 : 0) - (this.thru || 0)) * (1 - Math.exp(-dt * 16)); const own = p.waiting ? 0 : (1 - far) * clamp(this.ow, 0, 1);
    let X = O.x + G.x * L[0] * own, Y = y + G.y * L[1] * own, Z = O.z + G.z * L[0] * own, T = this.turn + B.twist * p.hand * (TAKES.back[still] + (TAKES.on[still] - TAKES.back[still]) * this.thru) * own * CameraRig.near, P = this.tip;
    // --- your forehand serve, side-on. It goes over into the view of the rally as you follow the ball to the other side
    { const on = p.fh && far < 1 && (p.waiting || (p.last.serve && p.anim.t < EDGE.hold)) ? 1 : 0, w = (on ? EDGE.in : EDGE.away) * (CameraRig.steady ? 0.6 : 1); this.side1 = on ? this.side1 + (1 - this.side1) * (1 - Math.exp(-dt * 14)) : 0; for (let i = 0; i < n; i++) { this.swv += (w * w * (this.side1 - this.sw) - 2 * w * this.swv) * h; this.sw += this.swv * h; }
      const k = clamp(this.sw, 0, 1) * (1 - far); if (k > 0.001) {
        const o = B.out, H = p.hand, R = EDGE.thrown, up_ = p.tossX !== null || p.lifting || !p.waiting ? 1 : 0; for (let i = 0; i < n; i++) { this.rndv += (R.w * R.w * (up_ - this.rnd) - 2 * R.w * this.rndv) * h; this.rnd += this.rndv * h; } const g = (a, b, c) => { const v = a + (b - a) * o; return v + (c - v) * this.rnd; }, thrown = p.tossX !== null || !p.waiting ? 1 : 0, at = p.held ?? this.cx + H * 0.42; for (let i = 0; i < n; i++) { this.supv += (100 * (thrown - this.sup) - 20 * this.supv) * h; this.sup += this.supv * h; }
        const ex = this.cx + H * (0.42 - g(EDGE.side[0] + (EDGE.side[1] - EDGE.side[0]) * this.sup, EDGE.out.side, R.side)), ey = EDGE.y[0] + (EDGE.y[1] + (R.y - EDGE.y[1]) * this.rnd - EDGE.y[0]) * this.sup + CameraRig.y - 1.48 - 1.4 * SINK * B.sink * live, ez = p.serveZ + g(EDGE.behind, EDGE.out.behind, R.behind);
        let a = g(EDGE.yaw, EDGE.out.yaw, R.yaw) * H * (CameraRig.steady ? 0.6 : 1), d = 0.42; if (ball && (p.waiting || p.anim.t < 0.5)) { const dx = ball.x - ex, dz = ez - ball.z, l = Math.hypot(dx, dz) || 1; a += clamp(Math.atan2(dx, dz) - a, -0.6, 0.6) * EDGE.track[0] * (CameraRig.steady ? 0.3 : 1); d = 0.12 + (Math.atan2(ey - ball.y, l) - 0.12) * EDGE.track[1]; }
        for (let i = 0; i < n; i++) { this.syv += (calm.k * (a - this.sy) - calm.c * this.syv) * h; this.sy += this.syv * h; this.spv += (calm.k * 2.2 * (d - this.sp) - calm.c * 1.48 * this.spv) * h; this.sp += this.spv * h; }
        X += (ex - X) * k; Y += (ey - Y) * k; Z += (ez - Z) * k; T += (this.sy - T) * k; P += (this.sp - P) * k;
      } else { this.sy = EDGE.yaw * p.hand; this.syv = 0; this.sup = this.supv = this.rnd = this.rndv = 0; } }
    B.edge = clamp(this.sw, 0, 1) * (1 - far);
    this.gaze = T; cam.position.set(X, Y, Z); (B.eye ||= cam.position.clone()).copy(cam.position);
    if (!CameraRig.steady && !p.waiting && far < 1) { const u = p.anim.t / JOLT.t, j = u < 9 ? u * u * Math.exp(2 - 2 * u) * clamp((p.last.S - JOLT.from) / (JOLT.full - JOLT.from), 0, 1) * (1 - far) : 0; P -= JOLT.tip * j; Z += JOLT.back * j; cam.position.z = Z; }
    const cq = Math.cos(P); B.cam = CameraRig.far < 0.05 ? cam : null; B.afar = !B.cam;
    cam.lookAt(X + Math.sin(T) * cq, Y - Math.sin(P), Z - Math.cos(T) * cq); cam.rotateZ((B.roll - TILT * B.sink * p.hand * (p.fh ? 1 : -0.6)) * live);
  }
}
CameraRig.rz = 24; CameraRig.steady = false; CameraRig.watch = false;
/** How high your eyes are, in metres. Up to 1.5 is a player in a crouch, seen from your own eyes. Higher moves back behind you and looks
 *  through a longer lens, up to a view over your own shoulder that shows the whole table. */
CameraRig.eyes = h => { const k = clamp((h - 1.5) / 0.4, 0, 1); CameraRig.y = h; CameraRig.far = k; CameraRig.back = 1.55 * k; CameraRig.fov = 82 - 36 * k; CameraRig.pitch = 0.5 - 0.23 * k; CameraRig.near = 1 - 0.8 * k; };
CameraRig.eyes(1.48);
