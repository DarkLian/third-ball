import * as THREE from 'three';
import { armTurn } from './body.js';
import { OwnServe } from './ownserve.js';

/** Blade in the local XY plane, tip +Y, red rubber facing +Z, black facing -Z. Origin = blade centre. */
export function makeRacket(own = false) {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.absellipse(0, 0, 0.0755, 0.0785, 0, Math.PI * 2, false, 0);
  const mk = (depth, mat, z) => {
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 40 }), mat);
    m.position.z = z; m.castShadow = true; g.add(m); return m;
  };
  const wood = new THREE.MeshStandardMaterial({ color: 0xc9995c, roughness: 0.55 });
  // your own is matt, so black stays black and red stays red under the lamps, whichever way it is turned
  const rubber = (c, rough) => (own ? new THREE.MeshLambertMaterial({ color: c }) : new THREE.MeshStandardMaterial({ color: c, roughness: rough }));
  const red = rubber(0xc4161c, 0.42), black = rubber(0x16181b, 0.45);
  if (own) { wood.color.setHex(0xa8783f); red.emissive.setHex(0x2a0406); black.color.setHex(0x26292e); black.emissive.setHex(0x08090b); }
  mk(0.006, wood, -0.003).scale.set(own ? 1.012 : 1, own ? 1.012 : 1, 1); g.userData.sides = [mk(0.0035, red, 0.003), mk(0.0035, black, -0.0065)];
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.05, 0.012), wood);
  neck.position.y = -0.088; g.add(neck);
  const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.0145, 0.075, 6, 14), new THREE.MeshStandardMaterial({ color: own ? 0x23262b : 0x7a4a24, roughness: 0.6 }));
  handle.position.y = -0.137; handle.scale.z = 0.8; handle.castShadow = true; g.add(handle);
  if (own) {
    const stripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.0149, 0.066, 4, 12), new THREE.MeshLambertMaterial({ color: 0xb3282d })); stripe.scale.set(0.34, 1, 0.83); stripe.position.y = -0.137; g.add(stripe);
    // which colour is on the forehand: many players use black there and red on the backhand
    g.userData.forehand = on => { if (g.userData.bf === on) return; g.userData.bf = on; const [f, b] = g.userData.sides; f.material = on ? black : red; b.material = on ? red : black; };
  }
  g.userData.mats = [wood, red, black, handle.material];
  return g;
}

const r2 = new THREE.Vector3(), r = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3(), x = new THREE.Vector3(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
const easeOut = v => 1 - (1 - v) * (1 - v);
const sm = v => { v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };

const LEVEL = 0.75;                // the same for up and down: drawn back near your eyes the paddle would look far below the ball. Not all of the way, or it hides the ball
const DRAWN = { fh: 0.88, bh: 0.5 };      // see seen(). A forehand is drawn back out to the side, where the picture is widest: more of that has to go, or the paddle you line up with the ring is not where it counts. Not over the table, where the arm has no room
const COCKED = 0.85;               // how far back the racket waits under a high ball, 1 a full back swing
const CARRIED = 0.2;               // for so long after the hit the swing is drawn just as it goes, then the paddle comes back to where your hand aims
const REACHES = 0.7, GIVES = 0.22;  // from the shoulder to the middle of the blade, in metres, for an arm that is nearly straight, and how much of anything beyond that the trunk gives
const ROUND = { from: 0.27, by: 0.12, fh: 1, bh: 0.6, edge: 0.93, low: 0.9, let: 0.07, turn: 1.1 };      // a swing is an arc round your body. from, by: seconds before the hit at which the paddle leaves the line to the ring and goes out to the side and back, and by when it is there. fh, bh: how much of it. edge, low: never nearer the side and the lower edge of the picture than this. let: by so many seconds before the hit nothing holds it in the picture any more, so it comes up through the ball where the stroke really goes. turn: how soon after the hit the arm comes round, smaller is sooner
const EDGE_AT = 0.82, NEAR = 0.34;      // see seen(): how near the edge of the picture, 1 is the edge itself, and how near your eyes, in metres
const clampTo = (v, a, b) => (v < a ? a : v > b ? b : v);
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const D2R = Math.PI / 180;
// Your own strokes, as a right arm makes them, after photo sequences of real ones. Each has three moments: end of the back swing,
// hit, end of the follow-through.
// move: racket from the ball, in metres [out to the racket hand's side, up, forward].
// turn: where the blade's tip points, seen from above: 0 straight ahead, 90 out to the forehand side, -90 to the backhand side.
// This is the forearm swinging round the elbow, so one stroke ends where the other one starts.
// lift: how far the tip points up. roll: turn of the forearm along the handle: how far the forehand rubber looks up.
const s3 = (move, turn, lift, roll) => ({ move, turn, lift, roll });
const STROKE = {
  top: [s3([[.24, -.2, -.42], [-1, .26, .02]], [104, 66, -44], [-28, 24, 46], [-36, -44, -62]),      // low and behind, up over the ball, and right across: it finishes in front of the forehead on the other side, as a head camera on a player shows it
    s3([[-.02, -.18, -.14], [.3, .32, .16]], [-114, -84, -14], [-26, 4, 44], [32, 38, 48])],             // from beside the belly, forearm unrolls up and forward
  back: [s3([[.15, .2, -.28], [-.07, -.13, .3]], [80, 60, 34], [48, 26, 0], [46, 48, 70]),         // from chest height, down and forward under it, blade laid open
    s3([[.03, .185, -.12], [.03, -.13, .31]], [-98, -80, -50], [40, 12, -4], [-44, -46, -66])],
  flat: [s3([[.22, -.07, -.4], [-1, .3, -.2]], [100, 66, -34], [6, 28, 42], [-4, -5, -18]),         // straight through
    s3([[-.02, -.05, -.16], [.2, .09, .23]], [-106, -85, -30], [6, 8, 24], [4, 5, 14])],
};
// A ball at shoulder height or above: you stand up close to the table, forearm and blade lie flat, along the end line at the height of the ball, and
// sweep round and down through it. After slow motion of Qian Tianyi smashing lobs: the racket goes up behind the head first, the arm is level and nearly
// straight at the hit, and then comes down across the body.
const HIGH = [s3([[.24, .1, -.4], [-.6, -.42, .1]], [112, 90, 2], [64, 4, -22], [2, -14, -40]), s3([[-.03, .05, -.17], [.2, -.1, .27]], [-104, -88, -32], [9, 4, 4], [2, 16, 28])];
// Sidespin: the elbow stays up, the forearm hangs from it and swings like a pendulum, so the blade is lowest at the ball and passes across it.
// in: toward your own body. out: away from it. The heights come from the button that is held.
const SIDE = {
  in: [s3([[.23, 0, -.12], [-.25, 0, .1]], [108, 72, 6], [26, -20, -6], [0, 0, 0]), s3([[.2, 0, -.06], [-.2, 0, .1]], [-38, -76, -106], [0, -16, 2], [0, 0, 0])],
  out: [s3([[-.2, 0, -.06], [.24, 0, .1]], [22, 68, 108], [-4, -20, 6], [0, 0, 0]), s3([[-.17, 0, -.1], [.26, 0, .12]], [-112, -78, -10], [8, -16, 10], [0, 0, 0])],
};
// The banana flick, Zhang Jike's way: a backhand over the table brushed up and outward. The elbow comes up in front of you and stays there, the wrist is curled in until the tip points back at your belly
// and down, and then forearm and wrist unroll round the elbow, up and out over the ball. It ends with the tip up ahead of you
const BANANA = s3([[-.13, -.1, -.28], [.2, .3, .2]], [-152, -96, -10], [-32, -14, 46], [16, 36, 42]);
const SIDE_UP = { top: [-.04, .22], flat: [.07, .1], back: [.17, .0] };
const mix = (a, b, k) => a + (b - a) * k, blank = () => ({ from: [0, 0, 0], to: [0, 0, 0], turn: [0, 0, 0], lift: [0, 0, 0], roll: [0, 0, 0] });
/** The stroke for this button, this much sidespin (above 0: away from the body) and a ball this high (0 normal, 1 a smash). banana: how much of it is a banana flick. */
function strokeFor(o, kind, fh, side, high, banana = 0) {
  const f = fh ? 0 : 1, B = STROKE[kind][f], k = Math.min(1, Math.abs(side)), Z = SIDE[side > 0 ? 'out' : 'in'][f], U = SIDE_UP[kind], H = HIGH[f], h = high * (1 - k) * (kind === 'back' ? 0.3 : 1);
  for (let i = 0; i < 3; i++) {
    o.from[i] = mix(mix(B.move[0][i], i === 1 ? U[0] : Z.move[0][i], k), H.move[0][i], h); o.to[i] = mix(mix(B.move[1][i], i === 1 ? U[1] : Z.move[1][i], k), H.move[1][i], h);
    o.turn[i] = mix(mix(B.turn[i], Z.turn[i], k), H.turn[i], h); o.lift[i] = mix(mix(B.lift[i], Z.lift[i], k), H.lift[i], h); o.roll[i] = mix(B.roll[i] * (1 - 0.3 * k), H.roll[i], h);
    if (banana > 0) { const N = BANANA; o.from[i] = mix(o.from[i], N.move[0][i], banana); o.to[i] = mix(o.to[i], N.move[1][i], banana); o.turn[i] = mix(o.turn[i], N.turn[i], banana); o.lift[i] = mix(o.lift[i], N.lift[i], banana); o.roll[i] = mix(o.roll[i], N.roll[i], banana); }
  }
  return o;
}
const highness = y => sm((y - 1.1) / 0.28);
// Where the arm is comfortable with nothing to do: tip ahead and up, like shaking hands, the palm turned a little down.
const REST = { lift: 26, roll: -24 }, READY = { turn: 78, lift: 12, roll: -8 };
// What holding a button looks like before anything is hit, so you can see which spin you are about to play. shut: how far the blade is
// tipped over the ball (minus: laid open under it), lift: tip up or down, up: held higher or lower.
// Close to what the blade really does at the hit: about 25 to 35 degrees over the ball for topspin, 45 and more under it for backspin
const HOLD = { top: { shut: 27, lift: -7, up: -0.05 }, back: { shut: -40, lift: 7, up: 0.045 }, flat: { shut: 0, lift: 0, up: 0 } }, LEAD = 0.14;      // LEAD: how much of the way to the back swing Q and E bring it
const SPAN = 0.44;                 // elbow to the middle of the blade, seen from above
/** Smooth through three values at f = -1, 0 and 1. */
const through = (v, f) => v[1] + (v[2] - v[0]) / 2 * f + ((v[0] + v[2]) / 2 - v[1]) * f * f;
/** Over the table there is no room for a low swing: the blade stays above it. ball: height of a ball about to be hit. */
export function aboveTable(p, ball) {
  const in_ = Math.min(clamp01((1.47 - Math.abs(p.z)) / 0.1), clamp01((0.86 - Math.abs(p.x)) / 0.1)); if (!in_) return;
  const low = Math.min(0.85, ball) - p.y; if (low > 0) p.y += low * in_;
}
// The wrist is loose, and the paddle has weight: it trails the forearm into the ball, is square to it at the hit, whips on ahead of the forearm while the arm already slows down, and comes back.
// In radians, for a soft and a hard stroke, and the seconds from the hit at which it is furthest
const WHIP = { before: [0.12, 0.26], tb: 0.045, after: [0.39, 0.92], ta: 0.085, bh: 0.58, serve: 1 }, whip = (t, at) => (t / at) * Math.exp(1 - t / at);
const SWING = 0.17;                // seconds from the end of the wind-up to contact

/** Move a pose toward a contact point, leaving up to 3 cm so an off-centre hit still looks off-centre. */
function reach(o, x, y, z, f) {
  const l = Math.hypot(x, y) || 1, k = f * Math.max(0, l - 0.03) / l;
  o.sx = x * k; o.sy = y * k; o.sz = z * f;
}

/**
 * Pose shared by human and robots. dir: facing direction in z. The blade is exactly on the ball at contact:
 * the preparation offset vanishes as time-to-contact reaches zero, then the follow-through starts from the hit.
 */
export class RacketPose {
  constructor(dir, own) {
    this.dir = dir; this.own = own; this.wide = DRAWN.fh;
    this.pos = new THREE.Vector3(0, 1, -dir * 1.8); this.q = new THREE.Quaternion(); this.met = new THREE.Quaternion();
    this.follow = { w: 26, y: 1, z: 1.75, vy: 0, vz: 0, ty: 1, tz: 1.75 }; this.pushT = 0; this.pushIn = 0.05; this.pushGo = 1; this.shown = new THREE.Vector3(); this.free = 1; this.moved = new THREE.Vector3(); this.over = new THREE.Vector3(); this.goes = new THREE.Vector3(); this.lastHit = 9; this.cam = null; this.ahead = 0.35; this.seeW = 0; this.line = 0; this.round = 0; this.held = new THREE.Vector3(); this.arc = new THREE.Vector3(); this.outward = new THREE.Vector3(); this.tight = 0; this.gone = 0; this.rise = 0; this.deep = 0.7; this.liveK = 0; this.aimY = 0; this.lift = 0; this.fore = 0; this.fh = true; this.prep = 0; this.s = 1; this.sx = this.sy = this.sz = 0; this.stroke = 0; this.t = 0; this.pv = 0; this.from = 0; this.B = { x: 0, y: 0, z: 0, turn: [90, 84, 20], lift: [0, 5, 30], roll: [0, 0, 0] }; this.hold = 0; this.floor = 0.85; this.holdY = 0; this.tossT = 0; this.lastY = 0; this.high = 0; this.banana = this.curl = 0; this.W = blank(); this.K = blank(); this.raw = new THREE.Vector3(); this.err = new THREE.Vector3(); this.turn = 0; this.arm = { turn: { a: 20, v: 0 }, lift: { a: 26, v: 0 }, roll: { a: -20, v: 0 }, up: { a: 0, v: 0 }, out: { a: 0, v: 0 } }; this.load = 0; this.go = 0; this.turnT = -1; this.turn0 = 0; this.w0 = 0.55; this.path = new THREE.Vector3(0, 0, 1); this.pw = 0; this.S = 6; this.face = new THREE.Vector3(0, 0, -1); this.fw = 0; this.wind = 0; this.serve = own ? new OwnServe() : null; this.elbow = new THREE.Vector3(); this.elbowW = 0; this.lx = this.ly = this.lz = 0; this.ax = this.az = 0; this.flick = 0; this.wv = new THREE.Vector3();
  }
  /** One angle of the arm, moved like something with weight: it starts gently, never jumps and settles without swinging past. */
  ease(k, to, w, dt) { const o = this.arm[k], e = to - o.a, n = Math.ceil(dt / 0.004), h = dt / n; for (let i = 0; i < n; i++) { o.v += (w * w * (to - o.a) - 2 * w * o.v) * h; o.a += o.v * h; } return e; }
  /**
   * Your own racket, held by an arm. There is no forehand picture and backhand picture: the elbow stays beside the body and the
   * forearm swings round it, so the tip goes from left, over straight ahead, to right as your hand goes there. A stroke starts from
   * wherever that is, goes through the exact point of the hit, and ends back near the middle, ready for either side.
   */
  update(dt, ctl, hand, fh, kind, tc) {
    const a = ctl.anim, d = this.dir, M = ctl.meet, side = fh ? 1 : -1, A = this.arm, after = a.t < 0.75 && !ctl.last.serve;      // after: a rally stroke has just been played
    this.fh = fh; this.t += dt; this.tossT = ctl.tossX === null ? 0 : this.tossT + dt;
    const due = tc > -0.3, coming = due && ctl.decided, held = ctl.hi && !ctl.due, left = held ? Math.max(tc, 0.3) : M.on ? M.in : due ? Math.max(0.02, tc) : 1;     // held: a high ball is hit when you push. Until then the racket is cocked and waits, however near the ball is
    // due: also a ball met a little later than the best moment
    // --- the arm between strokes
    let turn = armTurn(ctl); const way = coming ? ctl.turnK : 1;
    // changing side: the forearm swings round the elbow as the hand travels, instead of the arm turning round a racket that stands still
    if (coming) { if (this.turnT !== ctl.turnT) { this.turnT = ctl.turnT; this.turn0 = A.turn.a; this.w0 = 0; } turn = mix(this.turn0, turn, way); } else this.turnT = -1;
    // a push under a high ball: from where the arm is, faster and faster into the ball, and there exactly when it is hit
    if (ctl.hi && ctl.due) { if (this.pushT !== ctl.due) { this.pushT = ctl.due; this.pushIn = Math.max(0.02, left); this.pushGo = this.go; } } else this.pushT = 0;
    this.left = coming ? left : 9;
    const w = coming ? Math.max(18, Math.min(36, 5.2 / Math.max(0.05, left - 0.05))) : 11;
    // the stroke that is coming, as it is worked out for the hit itself: its path, its speed and the angle of the blade
    const P = ctl.pre, known = P && P.on && coming && left < 0.3;
    if (known) { const S = Math.hypot(P.vx, P.vy, P.vz) || 1, f = 1 - Math.exp(-dt * (this.pw < 0.05 ? 1e3 : 26)); this.S += (S - this.S) * f; r.set(P.vx * hand / S, P.vy / S, P.vz * d / S); this.path.lerp(r, f).normalize(); }
    this.pw += ((known ? 1 : 0) - this.pw) * (1 - Math.exp(-dt * (ctl.hi && ctl.due ? 75 : 22)));      // a smash is known only once you push
    const sh = ctl.short || 0, len = Math.min(0.64, 0.13 + this.S * 0.044) * (fh ? 1 : 0.78) * (1 - 0.45 * sh) * (1 + 0.2 * (ctl.load || 0)), T0 = Math.max(0.07 + 0.06 * this.banana, Math.min(0.2, 2 * len / this.S)), Tsw = mix(0.17, T0, this.pw);      // a forehand is the longer swing
    const k = Math.abs(A.turn.a) / 78, near1 = k > 1 ? 1 : k;
    const hq = (ctl.brushing || 0) * hand, H = HOLD[kind], sq2 = Math.abs(hq);
    const hb = coming ? highness(ctl.strike.y) : a.t < 0.7 ? this.high : 0; this.high += (hb - this.high) * (1 - Math.exp(-dt * 14));
    // over the table, on the backhand, with the brush going outward: a banana flick. It stays one until the arm is done with it
    { const to = coming ? (!fh && kind === 'top' && hq > 0 ? sh : 0) : a.t < 0.55 ? this.banana : 0; this.banana += (to - this.banana) * (1 - Math.exp(-dt * 13)); } const nb = this.banana; this.curl = nb * (coming ? 1 : 1 - sm((a.t - 0.02) / 0.13));      // curl: how far the wrist is still curled in, which is over soon after the hit
    const W0 = strokeFor(this.W, kind, fh, hq, this.high, nb), pv = sq2 * mix(LEAD, 0.45, coming ? ctl.turnK : 0);      // Q and E draw the racket back to opposite sides, where that brush starts
    turn = mix(turn, W0.turn[0], pv * (coming ? 0 : 1));
    this.ease('turn', turn, w, dt); this.ease('lift', mix(REST.lift + (READY.lift - REST.lift) * near1 + H.lift, W0.lift[0], pv), 16, dt);
    this.ease('roll', REST.roll + (READY.roll * side - REST.roll) * near1 - H.shut * side * (kind === 'top' ? 1 : 0.35 + 0.65 * near1), 16, dt); this.ease('up', mix(H.up, W0.from[1], pv) + 0.1 * this.high, 16, dt); this.ease('out', W0.from[0] * pv, 16, dt);
    // --- back swing: f goes from -1, drawn back, to 0 at the hit.
    // the back swing takes all the time there is and turns into the swing without stopping
    if (coming && !this.w0 && tc < 0.55 && way > 0.02) this.w0 = Math.max(tc, Tsw + 0.09);
    const ready = coming && this.w0 ? sm((this.w0 - (held ? Math.max(0.02, tc) : left)) / Math.max(0.08, this.w0 - Tsw)) * way : 0; if (a.t < 0.03) { this.prep = this.pv = 0; this.go = 0; }
    { const n = Math.ceil(dt / 0.004), h = dt / n, W = coming ? 34 : 12; for (let i = 0; i < n; i++) { this.pv += (W * W * (ready - this.prep) - 2 * W * this.pv) * h; this.prep += this.pv * h; } }
    let g;
    { const q0 = clamp01(left / Tsw), want = coming ? q0 * (2 - q0) : this.prep < 0.05 ? 1 : this.go, most = dt * Math.max(2.6 / Tsw, M.on ? this.go * 1.15 / Math.max(M.in, dt * 0.5) : 0);      // you pushed early: the swing hurries, but it is through the ball when the ball is hit
      if (this.pushT && a.t > 0.05) { const u = clamp01(1 - left / this.pushIn); g = this.go = this.pushGo * (1 - u * u); }
      else if (held) { this.go += (COCKED - this.go) * (1 - Math.exp(-dt * 9)); g = this.go; }
      else { this.go += Math.max(-most, Math.min(most, want - this.go)); g = Math.min(this.go, want + 0.2 * q0); } }
    const wind = clamp01(this.prep);
    this.blend(W0, 1 - Math.exp(-dt * (coming || this.prep < 0.05 ? 15 : 3)), this.prep < 0.05 ? 1e9 : dt * 1100); const C = this.B;
    const idle = (1 - wind) * (after && a.t < 0.7 ? sm((a.t - 0.21) / 0.49) : 1);
    // straight through the ball along the real path; further back it bends toward where the arm likes to start
    const pw = this.pw, bow = g * g * (0.4 + 0.45 * this.high), along = v => -v * len * g, bent = (c, v) => mix(c * g, along(v) + (c - along(v)) * bow, pw);
    // short: the paddle starts just behind the ball and a little under it, no back swing to speak of
    const cut = 1 - (0.6 - 0.45 * nb) * sh;
    let ox = bent(C.x, this.path.x) * wind * cut + A.out.a * idle, oy = bent(C.y, this.path.y) * wind + A.up.a * idle, oz = bent(C.z, this.path.z) * wind * cut;
    let tn = A.turn.a, lf = A.lift.a, rl = A.roll.a;
    tn += (through(C.turn, -g) - tn) * wind; lf += (through(C.lift, -g) - lf) * wind; rl += (through(C.roll, -g) - rl) * wind;
    this.stroke = g < 1 && wind > 0.3 ? 1 - g : 0; this.drawn = coming ? wind * sm(g * 1.25) : 0;
    // --- follow-through: leaves the ball the way the blade was really moving, curves into the finish, and lets go
    let sq = 0;
    if (after && a.t < 0.7) {
      const S = Math.hypot(a.vx, a.vy, a.vz) || 1, big = (0.5 + 0.5 * Math.min(1, S / 9)) * (1 - 0.45 * sh), hs = Math.abs(ctl.last.side) > 0.4 ? Math.sign(ctl.last.side) * hand : 0, F = 0.21;
      const v = clamp01(a.t / F), f = v * (2 - v), rest = 1 - sm((a.t - F) / (0.7 - F)), K = strokeFor(this.K, ctl.last.kind, a.fh, hs, highness(a.hy), nb), T = K.to;
      const vf = a.vz * d, L = Math.hypot(a.vx, a.vy, vf) || 1;                // the arm always carries on forward too, even when the blade only brushes
      // the paddle leaves the ball at the speed of the swing and only ever slows down from there, first the way it was going, then round and over into the finish: one arc, with the turn of the trunk behind it.
      // an arm at full stretch (outward: away from the shoulder, tight: how nearly) does not stop there: it goes on round the shoulder
      if (a.t < this.lastHit) { this.arc.set(0, 0, 0); this.gone = 0; this.tight = 0; }
      const far = Math.min(0.76, 0.24 + S * 0.047) * (a.fh ? 1.2 : 0.82) * (1 - (a.fh ? 0.5 : 0.2) * sh), v0 = Math.min(9.5, Math.max(2.2, S * 0.85)), tau = far / v0, step = Math.min(dt, a.t), n = Math.max(1, Math.ceil(step / 0.002)), TL = Math.hypot(T[0], T[1], T[2]) || 1;
      for (let i = 0; i < n; i++) { const t0 = a.t - step + (i + 0.5) * step / n, c = sm(t0 / (tau * (a.fh ? ROUND.turn : 1.9))), qx = a.vx / L * hand * (1 - c) + T[0] / TL * c, qy = a.vy / L * (1 - c) + T[1] / TL * c, qz = vf / L * (1 - c) + T[2] / TL * c, O = this.outward, u = Math.max(0, qx * O.x + qy * O.y + qz * O.z) * this.tight, wx = qx - O.x * u, wy = qy - O.y * u, wz = qz - O.z * u, ql = Math.hypot(wx, wy, wz) || 1, ds = v0 * Math.exp(-t0 / tau) * step / n; this.arc.x += wx / ql * ds; this.arc.y += wy / ql * ds; this.arc.z += wz / ql * ds; this.gone += ds / far; }
      ox += this.arc.x * rest; oy += this.arc.y * rest; oz += this.arc.z * rest;
      const end = mix(f * (0.45 + 0.55 * big), 1, !a.fh && nb > 0.5 ? nb : 0), W = rest * (1 - wind * (1 - sm((left - 0.1) / 0.2)));
      tn += (through(K.turn, end) - tn) * W; lf += (through(K.lift, end) - lf) * W; rl += (through(K.roll, end) - rl) * W;
      if (a.t < 0.25) { A.turn.a = tn; A.turn.v = 0; }                              // the arm really is there now: it carries on from the finish, not from before the stroke
      this.stroke = Math.max(this.stroke, rest * (1 - sm((a.t - 0.12) / 0.12)));
      sq = 1 - sm((a.t - 0.04) / 0.2);
    }
    // --- the last stretch to the ball. An off-centre hit still shows as one, but the ball is always on the rubber
    const near = M.on ? 1 - sm(M.in / 0.32) : 0;
    // your hand springs back after a push. The swing does not: the arm finishes first and comes back with it afterwards
    { const c = sm((a.t - 0.1) / 0.3), z = (ctl.z - this.lz) * d; this.hold = a.t < 0.6 ? (this.hold + (z < 0 && a.t > 0.0005 ? -z * (1 - c) : 0)) * Math.exp(-dt * 9 * c) : this.hold * Math.exp(-dt * 9); if (Math.abs(z) > 0.3) this.hold = 0; this.lz = ctl.z;
      // nor does it drop from a high ball, or jump up from a low one: it swings on from the height of the hit
      const y = ctl.y - this.lastY; this.holdY = a.t < 0.6 ? (this.holdY - (a.t > 0.0005 && a.t < 0.4 ? y * (1 - c) : 0)) * Math.exp(-dt * 9 * c) : this.holdY * Math.exp(-dt * 9); if (Math.abs(y) > 0.3) this.holdY = 0; this.lastY = ctl.y; }
    let px = ctl.x, py = ctl.y + this.holdY, pz = ctl.z + d * this.hold;
    // up, down and forward your arm finds by itself, and it has weight: it speeds up and slows down, and is exactly there by the hit. Sideways it is your hand, one to one
    { const F = this.follow, w = F.w = a.t < 0.12 ? 160 : F.w + (Math.max(26, Math.min(160, 7 / Math.max(0.01, left))) - F.w) * (1 - Math.exp(-dt * 45)), n = Math.ceil(dt / 0.002), h = dt / n; if (ctl.waiting || Math.abs(py - F.y) + Math.abs(pz - F.z) > 0.8 || this.t < 0.05) { F.y = py; F.z = pz; F.ty = py; F.tz = pz; F.vy = F.vz = 0; }
      const ty = (py - F.ty) / Math.max(dt, 1e-4), tz = (pz - F.tz) / Math.max(dt, 1e-4), sy = F.ty, sz = F.tz; for (let i = 1; i <= n; i++) { const gy = sy + (py - sy) * i / n, gz = sz + (pz - sz) * i / n; F.vy += (w * w * (gy - F.y) + 2 * w * (ty - F.vy)) * h; F.vz += (w * w * (gz - F.z) + 2 * w * (tz - F.vz)) * h; F.y += F.vy * h; F.z += F.vz * h; } F.ty = py; F.tz = pz; py = F.y; pz = F.z; }
    if (ctl.after) this.lean(ctl.after.x + ctl.after.vx * dt - px, ctl.after.y - py, ctl.after.z + ctl.after.vz * dt - pz, 1, 1 - Math.exp(-dt / 0.018), dt * 8);
    else if (near > 0 && a.t > 0.1) this.lean(M.x - px, M.y - py, M.z - pz, near, 1 - Math.exp(-dt / Math.max(0.009, Math.min(0.035, M.in * 0.35))), dt * 9);
    else if (after && a.t < 0.012) this.lean(a.hx - px, a.hy - py, a.hz - pz, 1, 1 - Math.exp(-dt / 0.009), dt * 4);
    else { const f = Math.exp(-dt * 9 * (after ? sm((a.t - 0.1) / 0.3) : 1)); this.sx *= f; this.sy *= f; this.sz *= f; }      // a late swing has gone after the ball: the arm finishes from there, and comes back only afterwards
    px += this.sx; py += this.sy; pz += this.sz;
    // --- angles to blade. t: tip, n: forehand rubber
    this.turn = tn; tn *= D2R; lf *= D2R; rl *= D2R; const st = Math.sin(tn), ct = Math.cos(tn), sl = Math.sin(lf), cl = Math.cos(lf), sr = Math.sin(rl), cr = Math.cos(rl);
    t.set(hand * st * cl, sl, d * ct * cl);
    n.set(-hand * ct * cr - hand * st * sl * sr, cl * sr, d * st * cr - d * ct * sl * sr);
    const unroll = after && a.t < 0.5 && !a.fh && nb > 0.5;      // a banana flick: from the blade as it was at the hit straight round into the finish, all in one turn
    // the blade comes to the real angle of the hit before it touches the ball, and keeps it just after
    { const struck = after && a.t < 0.24 && !(known && left < 0.12), o = (struck ? a.fh : fh) ? 1 : -1, want = struck ? sq : known ? 1 - sm((left - 0.015) / 0.13) : 0;
      if (struck) r.set(a.nx * o, a.ny * o, a.nz * o); else if (known) r.set(P.nx * o, P.ny * o, P.nz * o); else r.copy(this.face);
      this.face.lerp(r, this.fw < 0.02 ? 1 : 1 - Math.exp(-dt * 60)).normalize(); this.fw += (want - this.fw) * (1 - Math.exp(-dt * 55)); if (this.fw > 0.002 && !unroll) n.lerp(this.face, this.fw).normalize(); }
    t.addScaledVector(n, -t.dot(n)).normalize(); x.crossVectors(t, n); q.setFromRotationMatrix(m4.makeBasis(x, t, n));
    if (unroll) { if (a.t < this.lastHit) this.met.copy(this.q); const u = clamp01(a.t / 0.2); q.slerp(this.met, 1 - u * (2 - u)); }
    const face = 0.026 * Math.max(-1, Math.min(1, st * 1.3)), reach = SPAN * 0.25 * (1 - Math.abs(st)) * (1 - near);   // the ball touches the rubber, not the middle of the wood. In the middle the arm points ahead
    this.pos.set(px + hand * ox - n.x * face, py + oy - n.y * face, pz + d * (oz + reach) - n.z * face);
    if (this.cam) this.seen(dt, ctl, px, py, pz);
    // --- your own serve is a movement of its own, from the moment you hold the ball until you are ready for the return
    if (this.serve) { const Z = this.serve; Z.update(dt, ctl, hand, d, kind, (ctl.crossing || 0) * hand, this.tossT, -d * (ctl.serveZ || 1.62)); this.elbowW = Z.w; if (this.cam) this.inView(dt, Z, ctl); if (Z.w > 0) { this.pos.lerp(Z.pos, Z.w); if (Z.w > 0.999) q.copy(Z.q); else Z.join(q, hand, d); this.elbow.copy(Z.elbow); this.stroke = Math.max(this.stroke, Z.stroke * Z.w); } }
    { const an = this.q.angleTo(q), lim = 42 * Math.max(dt, 0.001); if (an > lim && this.t > 0.1) this.q.slerp(q, lim / an); else this.q.copy(q); }      // no wrist turns faster than this
    { const hs = clamp01(Math.hypot(a.vx, a.vy, a.vz) / 9), W = WHIP, bh = mix(W.bh, 1, nb), g = a.fh ? 1 : bh; let f = 0;
      if (a.t < 0.7) { f = mix(W.after[0], W.after[1], hs) * g * (ctl.last.serve ? W.serve : ctl.last.kind === 'top' ? 1 : 1.3) * whip(a.t, W.ta) * (1 - sm((a.t - 0.35) / 0.35)); this.wv.set(a.vx, a.vy, a.vz); }
      if (known && a.t > 0.25) { f -= mix(W.before[0], W.before[1], clamp01(this.S / 9)) * (fh ? 1 : bh) * this.pw * whip(left, W.tb); this.wv.set(P.vx, P.vy, P.vz); }
      if (nb > 0.01) this.wv.lerp(r.set(hand * 0.62, 0.42, d * 0.66).multiplyScalar(this.wv.length()), nb * 0.8);      // a banana flick unrolls outward and ahead, however steeply it goes up the ball
      this.flick = f; }
    const low = Math.max(0.8, Math.min(0.85, M.on || a.t < 0.05 ? (a.t < 0.05 ? a.hy : M.y) : 9)); this.floor += Math.max(-dt * 2.5, Math.min(dt * 1.2, low - this.floor)); aboveTable(this.pos, this.floor);
    // the follow-through goes as far as the arm does. The rest of the way is the turn of the body, and not an arm pulled out of its shoulder
    if (this.body && !ctl.waiting && !ctl.last.serve) { this.body.still(r2, ctl); r.subVectors(this.pos, r2); const l = r.length(); this.outward.set(r.x * hand, r.y, r.z * d).divideScalar(l || 1); this.tight = sm((l - REACHES) / 0.14); const k = sm((a.t - 0.015) / 0.09) * (1 - sm((a.t - 0.45) / 0.25)); if (l > REACHES && k > 0) this.pos.addScaledVector(r, (REACHES + (l - REACHES) * GIVES - l) / l * k); aboveTable(this.pos, this.floor); }
    // whatever the reason (a new point, the edge of the table), it never skips: a step no arm could make is spread over the next moments
    const st2 = r.subVectors(this.pos, this.raw), l = st2.length(), max = 23 * Math.max(dt, 0.002); this.raw.copy(this.pos);
    this.err.multiplyScalar(Math.exp(-dt * 16)); if (a.t < this.lastHit && this.lastHit < 0.25) { this.err.copy(this.shown).sub(this.pos).addScaledVector(this.goes, dt); const e = this.err.length(); if (e > 0.3) this.err.multiplyScalar(0.3 / e); } else if (l > max && this.t > 0.1) this.err.addScaledVector(st2, -(1 - max / l)); this.pos.add(this.err); aboveTable(this.pos, this.floor);
    if (dt > 0) this.goes.subVectors(this.pos, this.shown).divideScalar(dt).clampLength(0, 12); this.shown.copy(this.pos); this.lastHit = a.t;      // a late swing carries the ball on: the arm goes on from where it is
  }
  /** Your eyes: the camera, for seen(). */
  look(cam) { this.cam = cam; }
  /**
   * What you see is what hits. The paddle is always in front of you and in the picture, and on the way to the ball it stays on the line from your eyes to the place where it will meet the ball:
   * nearer to you than that place, it would otherwise stand further to the side in the picture than where it counts. px, pz: where your hand is, without the stroke.
   */
  /** Your serve: wherever your hand draws the paddle back to, it stays in front of your eyes and in the picture. */
  inView(dt, Z, ctl) {
    const cam = this.cam, K = this.held; r.copy(Z.pos).applyMatrix4(cam.matrixWorldInverse); const on = Z.w > 0.02 && (ctl.tossX !== null || ctl.last.serve && ctl.anim.t < 0.2), d = Math.max(0.36, -r.z), my = Math.tan(cam.fov * Math.PI / 360) * d, mx = my * cam.aspect;
    x.set(clampTo(r.x, -mx * 0.88, mx * 0.88) - r.x, clampTo(r.y, -my * 0.84, my * 0.84) - r.y, -d - r.z); if (!on) x.set(0, 0, 0); K.lerp(x, 1 - Math.exp(-dt * 30)); if (K.lengthSq() > 1e-8) Z.pos.add(x.copy(K).applyQuaternion(cam.quaternion));
  }
  seen(dt, ctl, px, py, pz) {
    const cam = this.cam, s = ctl.strike, a = ctl.anim.t, M = ctl.meet, live = !ctl.waiting && (ctl.planT >= 0 || a < 0.3), aimed = s.valid && ctl.decided, tn_ = Math.tan(cam.fov * Math.PI / 360);
    this.seeW += ((ctl.waiting ? 0 : 1) - this.seeW) * (1 - Math.exp(-dt * 10)); if (this.seeW < 0.002) return;
    const to = aimed ? clampTo(pz - s.z, -0.1, 0.9) : a < 0.35 ? this.ahead : 0.35; this.ahead += (to - this.ahead) * (1 - Math.exp(-dt * 14));
    r.copy(this.pos).applyMatrix4(cam.matrixWorldInverse); x.set(px, this.pos.y, pz - this.ahead).applyMatrix4(cam.matrixWorldInverse);
    const near = M.on ? Math.min(NEAR, 0.18 + M.in * 1.6) : a < 0.05 ? 0.18 : NEAR, want = Math.max(live ? near : 0.12, -r.z); this.fore += ((-want - r.z) - this.fore) * (1 - Math.exp(-dt * 24)); const d = Math.max(0.1, -r.z - this.fore), my = tn_ * d, mx = my * cam.aspect;      // d: how far in front of you it is drawn
   
    this.line = x.x / Math.max(0.35, -x.z); { const k = 1 - Math.exp(-dt * 14); this.liveK += ((live && a > 0.3 || a < 0.1 ? 1 : 0) - this.liveK) * k; this.aimY += ((aimed ? (s.y - py) * 0.7 : 0) - this.aimY) * k; r2.set(px, py + this.aimY, pz - this.ahead).applyMatrix4(cam.matrixWorldInverse); this.deep = Math.max(0.35, -r2.z); this.rise = r2.y / this.deep; }      // the line itself. For a place beside or behind your eyes, straight out to that side
    x.set(px, this.pos.y, pz).applyMatrix4(cam.matrixWorldInverse); this.wide += ((this.fh && aimed ? mix(DRAWN.bh, DRAWN.fh, clamp01((s.z - 1.15) / 0.2)) : DRAWN.bh) - this.wide) * (1 - Math.exp(-dt * 14)); const wide = this.wide + (1 - this.wide) * this.high, off = (r.x - x.x) * (1 - wide), after = a < CARRIED + 0.25 ? (this.free = sm((a - CARRIED) / 0.25)) : (this.free += (sm((this.left - 0.02) / 0.09) - this.free) * (1 - Math.exp(-dt * 75)));      // on the last stretch the paddle is where it really is: nothing is left to let go of at the hit
    { const to = aimed ? sm((ROUND.from + 0.33 * this.high - (ctl.hi && !ctl.due ? s.t - ctl.now : this.left)) / ROUND.by) * (this.fh ? ROUND.fh : ROUND.bh) * (1 - (ctl.short || 0)) : a < CARRIED ? this.round : 0; this.round += (to - this.round) * (1 - Math.exp(-dt * 30)); } const go = this.round;      // out of the line and into the arc
    const lets = aimed && a > 0.1 ? sm(this.left / (ROUND.let * (1 - 0.45 * this.high))) : a < CARRIED ? 0 : 1; if (lets < 0.05) this.lift = 0;      // gone at the hit, and not there again after it
    const on = clampTo(this.line * d + off, -mx * 0.94, mx * 0.94), X1 = r.x + (on + (r.x - on) * go - r.x) * after, X = X1 + (clampTo(X1, -mx * ROUND.edge, mx * ROUND.edge) - X1) * go * lets, level = this.rise * d + (this.pos.y - py) * Math.min(1, d / this.deep), Y0 = r.y + (level - r.y) * LEVEL * (1 - this.high) * (1 - 0.7 * go) * after * this.liveK, low = mix(EDGE_AT, ROUND.low, go), Y = live ? clampTo(Y0, -my * low + 0.02 * (1 - go), my * EDGE_AT - 0.05) : Y0;
    this.lift += ((Y - Y0) - this.lift) * (1 - Math.exp(-dt * (24 + 36 * go)));
    x.set((X - r.x) * this.seeW, (Y0 - r.y + this.lift * lets) * this.seeW, this.fore * this.seeW);
    // a hit can still come sooner than expected. What was left then goes bit by bit, and never from one picture to the next
    if (a < this.lastHit) this.over.copy(this.moved).sub(x); else this.over.multiplyScalar(Math.exp(-dt * 20)); this.over.z = 0; x.add(this.over); this.moved.copy(x); x.applyQuaternion(cam.quaternion); this.pos.add(x);
  }
  /** Changing button, side or Q and E in the middle of a back swing: the arm glides over to the new stroke. */
  blend(B, f, most) {
    const C = this.B, g = (o, k, v) => { o[k] += Math.max(-most, Math.min(most, (v - o[k]) * f)); };
    g(C, 'x', B.from[0]); g(C, 'y', B.from[1]); g(C, 'z', B.from[2]);
    for (let i = 0; i < 3; i++) { g(C.turn, i, B.turn[i]); g(C.lift, i, B.lift[i]); g(C.roll, i, B.roll[i]); }
  }
  /** Lean toward a contact point, stopping 5 cm short sideways and in height: that much of a miss still looks like one. */
  lean(x, y, z, f, w, max) { const l = Math.hypot(x, y) || 1, k = f * Math.max(0, l - 0.05) / l; let dx = (x * k - this.sx) * w, dy = (y * k - this.sy) * w, dz = (z * f - this.sz) * w; const m = Math.hypot(dx, dy, dz), c = m > max ? max / m : 1; this.sx += dx * c; this.sy += dy * c; this.sz += dz * c; }
  /**
   * Robots know their shot before the ball arrives, so the whole stroke is one motion: draw back, swing through the
   * contact point at the speed of the real swing, follow through and recover.
   */
  updateBot(dt, ctl, hand, fh, plan, tc, soft) {
    const a = ctl.anim, d = this.dir, M = ctl.meet, kind = a.t < 0.45 ? ctl.last.kind : plan ? plan.kind : 'top';
    this.fh = fh; const side = fh ? 1 : -1;
    this.s += (side - this.s) * (1 - Math.exp(-dt * 13));
    let ox = 0, oy = 0, oz = 0, p = 0;
    // wind-up and forward swing, as an offset from the contact point
    this.load = 0; this.go = 0;
    this.wind += ((plan && tc > 0 && tc < 0.62 ? 1 : 0) - this.wind) * (1 - Math.exp(-dt * 11));   // a late read still starts gently
    if (plan && tc > 0 && tc < 0.62) {
      const S = plan.S, sb = Math.sin(plan.beta), cb = Math.cos(plan.beta), in_ = -side * hand * 0.42 + plan.side * 0.5, L = Math.min(0.46, 0.13 + S * 0.024) * soft;
      const bx = -in_ * L, by = -sb * L * 0.9 + (kind === 'top' ? -0.05 : kind === 'back' ? 0.03 * Math.min(6, S) * (plan.way === 'short' || Math.abs(ctl.strike.z) < 1.3 ? 0.3 : 1) : 0) * soft, bz = -d * cb * L;
      p = 1;
      if (tc > SWING) { const f = sm((0.62 - tc) / (0.62 - SWING)); ox = bx * f; oy = by * f; oz = bz * f; this.load = f; }
      else { const f = 1 - tc / SWING, h = sm(f), g = (f * f * f - f * f) * SWING, v = Math.min(5.5, S * 0.42) * soft; ox = bx * (1 - h) + in_ * v * g; oy = by * (1 - h) + sb * v * g; oz = bz * (1 - h) + d * cb * v * g; this.load = 1 - h; this.go = f; }
      const w = this.wind; ox *= w; oy *= w; oz *= w; this.load *= w; this.go *= w;
    } else if (a.t > 0.62) { const f = Math.exp(-dt * 10); this.lx *= f; this.ly *= f; this.lz *= f; ox = this.lx; oy = this.ly; oz = this.lz; }   // the ball never came: relax
    this.lx = ox; this.ly = oy; this.lz = oz;
    if (a.t < 0.62) {
      const S = Math.hypot(a.vx, a.vy, a.vz) || 1, L = Math.min(0.44, 0.09 + S * 0.021) * soft, T = 0.17, across = (a.t < 0.62 ? -side * hand * 0.3 : 0) * L, q = 1 - sm((0.4 - tc) / 0.2) * (tc > 0 ? 1 : 0);
      let f; if (a.t < T) { const u = a.t / T; f = u * (2 - u); } else f = 1 - sm((a.t - T) / (0.62 - T));
      ox = ox * (1 - q) + ((a.vx / S) * L * f + across * f * f) * q; oy = oy * (1 - q) + (a.vy / S) * L * f * q; oz = oz * (1 - q) + (a.vz / S) * L * f * q;
      this.go = Math.max(this.go, f);
    }
    // body and arm bring the blade onto the ball by the moment of contact
    let px = ctl.x + this.ax, py = ctl.y, pz = ctl.z + this.az; const near = M.on ? 1 - sm(M.in / 0.15) : 0;
    if (near > 0 && a.t > 0.1) reach(this, M.x - px, M.y - py, M.z - pz, near);
    else if (a.t < 0.3) reach(this, a.hx - px, a.hy - py, a.hz - pz, 1 - sm((a.t - 0.01) / 0.27));
    else { const f = Math.exp(-dt * 9); this.sx *= f; this.sy *= f; this.sz *= f; }
    px += this.sx; py += this.sy; pz += this.sz;
    const pitch = kind === 'top' ? -0.45 : kind === 'back' ? 0.5 : -0.06, P = ctl.pre, live = plan && tc > 0 && tc < 0.62;
    n.set(-ctl.x * 0.06, Math.sin(pitch), d * Math.cos(pitch));
    if (P && P.on && live) r.set(P.nx, P.ny, P.nz); else r.copy(n); this.face.lerp(r, 1 - Math.exp(-dt * 40)); if (live) n.copy(this.face);      // the angle it will really hit at, worked out just before    if (a.t < 0.3) { const h = 1 - sm((a.t - 0.03) / 0.27); n.x += (a.nx - n.x) * h; n.y += (a.ny - n.y) * h; n.z += (a.nz - n.z) * h; }
    n.normalize();
    { const to = live ? (plan.shot === 'banana' ? 1 : 0) : a.t < 0.24 && ctl.last.shot === 'banana' ? 1 : 0; this.banana += (to - this.banana) * (1 - Math.exp(-dt * (to ? 16 : 11))); }
    const nb = this.banana; let bf = 0;
    if (nb > 0.01) {      // the banana flick, the same as yours: curled in with the elbow up, then unrolled through the ball
      const u = clamp01(live ? tc / 0.13 : a.t / 0.2), N = BANANA; bf = (live ? -1 : 1) * u * (2 - u); const M = N.move[bf < 0 ? 0 : 1], k = Math.abs(bf) * (live ? this.wind * 0.8 : 1.7 * (1 - sm((a.t - 0.25) / 0.3)));
      ox += (hand * M[0] * k - ox) * nb; oy += (M[1] * k * (live ? 1 : 0.5) - oy) * nb; oz += (d * M[2] * k - oz) * nb;
    }
    this.pos.set(px + ox - n.x * 0.026, py + oy - n.y * 0.026, pz + oz - n.z * 0.026);
    // the wrist lags behind the swing on the way in and rolls over after it
    const lag = side * hand * (this.go * 0.5 - this.load * 0.35);
    const ph = this.s * 1.5708, c = Math.cos(ph), s = Math.sin(ph), el = 0.52 - 0.1 * this.s, w = sm((Math.abs(this.s) - 0.3) / 0.65);
    t.set(s * hand * Math.cos(el) - lag, Math.sin(el), d * c * Math.cos(el));
    r.set(-hand * c, 0, d * s).lerp(n.multiplyScalar(this.s < 0 ? -1 : 1), w).normalize(); n.copy(r);
    t.addScaledVector(n, -t.dot(n)).normalize();
    if (nb > 0.01) {
      const N = BANANA, tn = through(N.turn, bf) * D2R, lf = through(N.lift, bf) * D2R, rl = through(N.roll, bf) * D2R, st = Math.sin(tn), ct = Math.cos(tn), sl = Math.sin(lf), cl = Math.cos(lf), sr = Math.sin(rl), cr = Math.cos(rl);
      t.lerp(r.set(hand * st * cl, sl, d * ct * cl), nb).normalize(); r.set(-hand * ct * cr - hand * st * sl * sr, cl * sr, d * st * cr - d * ct * sl * sr);
      n.lerp(r, nb * sm((Math.abs(bf) - 0.15) / 0.6)).normalize(); t.addScaledVector(n, -t.dot(n)).normalize();
    }
    x.crossVectors(t, n); q.setFromRotationMatrix(m4.makeBasis(x, t, n));
    this.q.slerp(q, 1 - Math.exp(-dt * (a.t < 0.04 || near > 0.3 || nb > 0.5 ? 60 : 16)));
  }
  apply(mesh) { mesh.userData.flick = this.flick; mesh.userData.banana = this.banana; mesh.userData.curl = this.curl; mesh.userData.since = this.lastHit; mesh.userData.way = this.wv; mesh.position.copy(this.pos); mesh.quaternion.copy(this.q); mesh.userData.elbow = this.elbow; mesh.userData.elbowW = this.elbowW; mesh.userData.high = this.high; mesh.userData.drawn = this.drawn || 0; mesh.userData.free = 1 - (this.fw || 0); mesh.userData.shoulder = this.serve && this.elbowW > 0 ? this.serve.S : null; mesh.userData.elbowAt = this.serve ? this.serve.E : null; const G = this.serve; mesh.userData.serveGrip = !!G && G.w > 0.5 && G.fh; mesh.userData.grip = G ? G.grip * sm((G.w - 0.5) * 2.4) : 0; }      // turned back by the time the hand takes the handle again, or the forearm would end beside it
}
