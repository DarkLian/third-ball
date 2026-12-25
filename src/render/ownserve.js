// Your own serve, drawn from its own key poses. It has nothing to do with a return: you stand side-on, bent low over the ball, and both
// forearms and the paddle lie along the end line of the table, the paddle flat, handle under your chin. You come up as the ball goes up,
// draw the paddle back, and swing down through the ball. On the backhand you face the table, and the arms lie along the end line as well.
//
// Each serve has four poses, joined into one movement: held behind the ball, drawn back while the ball is up, on the ball, finish.
// At the hit the blade is exactly where the physics has it: on the ball, at the angle it was worked out with.
import * as THREE from 'three';
import { wristAt } from './skin.js';

// at: middle of the blade from the ball, in metres. tip: where the blade points. face: where the hitting rubber looks.
// elbow: from the hand to the elbow, and on the forehand, where the whole body turns under the arm: from the shoulder to the elbow, as seen from the chest
// [out to the racket side, up the trunk, forward]. Other axes: [out to the racket hand's side, up, toward the opponent].
const k = (at, tip, face, elbow) => ({ at, tip, face, elbow });
// in: brushed toward your own body, a pendulum. out: away from it, a reverse pendulum. on: straight
// Every forehand serve starts the same, whatever is coming, as real ones do: both arms side by side along the end line, the paddle flat like the table, its tip a little down and next to the ball, the
// forehand rubber looking up and a little toward the table: that is as far as a forearm turns. The elbow is out on the side away from the table, and forearm and paddle point at the ball. Only the throw shows what it will be.
const HOLD = k([-.15, -.01, -.2], [.96, -.2, 0], [.13, .63, .7], [.3, -.42, .86]);
// the same with the blade laid flat, tip out toward the ball: the more backspin you hold, the more of this you see
const HOLD_FLAT = k([-.15, .0, -.2], [.97, -.17, 0], [.18, .92, .28], [.3, -.45, .84]);
// before a reverse pendulum you already look more at the table, the elbow a little further out
const MID = [0, 0, 0, -.05, -.97, -.1, -1, .05, 0, 0, 0, 0], QM = new THREE.Quaternion(), QA = new THREE.Quaternion(), QB = new THREE.Quaternion();      // half-way into it
const HOLD_O = k(HOLD.at, HOLD.tip, HOLD.face, [.35, -.55, .76]);
// The body that makes the forehand serve, checked by putting a robot's body into it: bent over the ball, up with the throw, down into the hit.
// [seconds from the hit, chest turned from the table toward the ball, knees bent in metres, bent forward, hips behind the ball, hips behind the
// ball's line away from the table]. Your arms hang from these shoulders and your eyes sit in this head.
export const BODY = [[-9, 1.3, .08, .8, 1.05, .16], [-.52, 1.3, .08, .8, 1.05, .16], [-.36, 1.28, .05, .58, .86, .13], [-.22, 1.08, .05, .4, .73, .05], [-.02, 1.02, .06, .82, .76, .16], [.14, .74, .07, .78, .71, .22], [.5, .4, .1, .4, .5, .3]];      // at the hit you are bent right down into the ball, as Ma Long is, and not on your way up
// the same for a reverse pendulum, and a blend of the two
export const BODY_O = [[-9, .95, .09, .78, .98, .26], [-.52, .95, .09, .78, .98, .26], [-.36, .85, .06, .5, .55, .42], [-.22, .72, .05, .42, .3, .48], [-.02, .02, .09, .66, -.18, .5], [.14, .12, .1, .62, .02, .4], [.5, .1, .1, .4, .15, .5]], BODY_F = BODY.map(r => [...r]);
// and the backhand serve: facing the table, the ball in front of you
// how that body stands for a straight serve, one swept out to the racket side and one swept in: chest turned, hips to the side of the ball, hips behind it. Rows: drawn back, hit, just after, finish
export const STAND_B = [[[.15, -.4, .55], [-.16, .02, -.02], [.6, .58, .72]], [[.17, -.22, .1], [-.22, -.01, .05], [.6, .59, .6]], [[.17, .12, -.08], [-.11, -.03, .27], [.51, .59, .58]], [[.2, .18, -.14], [-.07, -.02, .32], [.58, .61, .6]]];
const BODY_B = [[-9, 0, .2, .72, -.02, .66], [-.52, 0, .2, .72, -.02, .66], [-.2, -.42, .06, .4, .04, .52], [-.02, -.1, .17, .7, -.02, .59], [.14, .22, .19, .66, -.04, .6], [.5, .2, .12, .4, -.02, .6]];
/** A point of that body, s seconds from the hit. x: toward your racket side of the chest, y: up the trunk. o: [out, up, toward the opponent] from the ball, up from the floor. */
export function bodyAt(s, x, y, o, T = BODY) {
  let i = 0; while (i < T.length - 2 && s > T[i + 1][0]) i++; const A = T[i], B = T[i + 1], f = clamp((s - A[0]) / (B[0] - A[0]), 0, 1), e = f * f * (3 - 2 * f), m = j => A[j] + (B[j] - A[j]) * e;
  const turn = m(1), lean = m(3), up = y * Math.cos(lean), over = y * Math.sin(lean), c = Math.cos(turn), n = Math.sin(turn);
  return o.set(-m(4) + over * n + x * c, 0.9 - m(2) + up, -m(5) + over * c - x * n);
}
const POSES = {
  // after a 3D mannequin of Ma Long's serve: side-on, the paddle goes out to the side away from the table with the throw, then swings down and in from an
  // elbow held out at the height of the chest, and finishes in front of the belly. Every pose is one a real arm can make: see `swivel`
  fore: {
    on: [HOLD, k([.04, .13, -.3], [.4, -.4, -.82], [.75, -.1, .6], [.9, .0, .42]), k([0, 0, 0], [.5, -.86, .02], [0, 0, 1], [.84, .12, .52]), k([-.04, .06, .26], [.2, -.4, .9], [-.8, .35, .3], [.6, .0, .8])],
    in: [HOLD, k([.18, .16, -.26], [.8, -.2, -.5], [.4, .1, .9], [.72, .0, .7]), k([0, 0, 0], [.6, -.8, .02], [0, 0, 1], [.78, .1, .62]), k([-.24, .0, .12], [.35, -.55, .6], [-.6, .1, .75], [.85, -.05, .5])],
    // the reverse pendulum, after a coach filmed from the front: you turn to face the table with the throw, the elbow out on your racket side at about the height of the
    // hand. The forearm goes in across the belly, the paddle pointing on to your other side, and swings out and up from there, the tip last
    out: [HOLD_O, k([-.22, .06, -.25], [-.9, -.42, .08], [-.1, .7, .7], [.62, -.38, .68]), k([0, 0, 0], [-.8, -.6, .0], [0, 0, 1], [.8, -.08, .6]), k([.36, .14, .12], [.35, -.88, .2], [-.25, .1, .95], [.78, .05, .62])],
  },
  // after slow motion of Ovtcharov and of a coach showing this very serve: bent over the ball you come up with the throw, turn a little away and draw the
  // paddle up beside your other shoulder, the elbow raised in front of you. Then you drop into the ball, the elbow still above the hand, and
  // the forearm unfolds low and out to your racket side. The other way round (in) the paddle is drawn out to your racket side and hooks in under the elbow
  back: {
    on: [k([.1, -.06, -.13], [-.97, -.06, .16], [.08, .88, .45], [.9, -.14, -.4]), k([-.16, .16, -.24], [-.9, .3, -.32], [-.1, .45, .89], [.9, .12, .1]), k([0, 0, 0], [-.88, -.44, .1], [0, 0, 1], [.8, .48, -.36]), k([.2, .1, .3], [-.1, .3, .95], [.8, .55, -.1], [.1, -.05, -.99])],
    in: [k([.1, -.05, -.12], [-.93, -.03, .34], [.2, .86, .45], [.86, -.14, -.48]), k([.27, .13, -.13], [-.42, .12, .9], [.88, .3, .3], [.45, -.05, -.89]), k([0, 0, 0], [-.88, -.42, .1], [0, 0, 1], [.82, .42, -.4]), k([-.28, .02, .08], [-.98, -.12, -.1], [-.1, .1, .99], [.9, .25, -.36])],
    out: [k([.1, -.07, -.13], [-.97, -.06, .14], [.06, .88, .45], [.9, -.14, -.4]), k([-.28, .24, -.18], [-.86, .4, -.32], [-.3, .15, .94], [.86, .22, .36]), k([0, 0, 0], [-.86, -.48, .1], [0, 0, 1], [.76, .56, -.33]), k([.4, .08, .22], [.5, .06, .86], [.6, .72, -.35], [-.2, -.02, -.98])],
  },
};
// The button you hold. open: how far the waiting blade is laid open on the backhand, by looking up. rise: height of the racket when drawn back and at the finish.
// tip: how much further up or down the blade points at the hit. fore, back: how far the blade is laid open, held and drawn back, in radians (held on the
// forehand: how much of HOLD_FLAT). At the hit
// itself it is up to 58 degrees open for backspin and 25 shut for topspin, and you see most of that while you still wait
const SPIN = { top: { fore: [.05, -.45], back: [-.5, -.4], rise: [-.06, .13], tip: .12 }, flat: { fore: [.3, 0], back: [-.1, -.05], rise: [0, .02], tip: 0 }, back: { fore: [.9, .75], back: [.5, .5], rise: [.12, -.15], tip: .06 } };
const SHOW = 0.4, SHOW_Q = 0.23, SHOW_E = 0.12;      // before the throw, Q or E already turn the blade this much of the way to how that sweep starts. On the forehand less, or the arm turns over. Where the racket is, your hand decides
const BACK = 0.34, SWING = 0.15;      // seconds: drawing back, and the swing into the ball
const FALL = 0.521;                 // seconds from the toss until the ball is back at the height where it is struck
const TURN_BACK = 0.085;            // caught on the wrong side of the ball, the arm first goes round to the other. This long before the hit it has to come
const CARRY = 0.065, FINISH = 0.3;  // how long the racket keeps its speed after the hit, and when it has reached the finish

// how far, in radians, the blade can turn between thumb and first finger, and how far the wrist bends on top of that: the hand goes on in line with the forearm, and the blade hangs from it a little.
// Two numbers: every serve, and the reverse pendulum, whose blade does point back across the belly
// HAND_DOWN: while you wait the hand hangs a little from the wrist, down toward the ball, in radians
const HAND_DOWN = 0.2;
const TURN_MOST = [0.95, 1.4], BEND_MOST = [0.4, 0.75];
const SIDEWAYS = 0.4, ROUND = 40;      // how far, in radians, a wrist goes sideways before the paddle has to turn with it, and how quickly it does
const BEND_BACK = 0.85;            // the same on the backhand
const HINGE = 34, NEAREST = 0.262;      // how quickly the elbow swings round, and the hand is never nearer to the shoulder than a bent arm lets it
const GIVE = 24;                    // how quickly the body makes room for the hand
const UPPER_ARM = 0.29, FOREARM = 0.27;

const sm = v => { v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); }, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, f) => a + (b - a) * f;
const FIX = new THREE.Quaternion(), HQ = new THREE.Quaternion(), TW = new THREE.Quaternion(), AX = new THREE.Vector3(0, 0, 1);
const V = () => new THREE.Vector3(), a = V(), b = V(), n = V(), t = V(), x = V(), m4 = new THREE.Matrix4(), Q = [0, 1, 2, 3].map(() => new THREE.Quaternion()), q = new THREE.Quaternion();

const p1 = V(), p2 = V(), r1 = V(), u1 = V(), f1 = V(), uu = V(), ff = V(), tt = V(), nn = V(), mm = V(), J = { bend: 0, twist: 0, flex: 0, side: 0 }, over = (v, lo, hi) => { const e = Math.max(0, lo - v, v - hi); return e * e; };
/** The joints of an arm, in degrees. u: shoulder to elbow, f: elbow to hand, q: the racket. twist: forearm turned from the thumb-up position, above 0 palm
 *  down; a person has about 80 each way. flex and side: the wrist, toward the palm or back, and sideways. */
export function joints(u, f, q, h, o) {
  uu.copy(u).normalize(); ff.copy(f).normalize(); tt.set(0, 1, 0).applyQuaternion(q); nn.set(0, 0, 1).applyQuaternion(q); for (const v of [uu, ff, tt, nn]) v.x *= h;
  o.bend = Math.acos(clamp(uu.dot(ff), -1, 1)) * DEG; mm.crossVectors(ff, uu).normalize(); const fn = ff.dot(nn); o.flex = Math.asin(clamp(fn, -1, 1)) * DEG; const X = r2.crossVectors(tt, nn); o.side = Math.atan2(ff.dot(X), ff.dot(tt)) * DEG;
  nn.addScaledVector(ff, -fn).normalize(); o.twist = Math.atan2(-X.crossVectors(mm, nn).dot(ff), mm.dot(nn)) * DEG; return o;
}
const hS = V(), hL = V(), hH = V(), hE = V(), hP = V(), hN = V(), hW = V(), hU = V(), hF = V(), hQ = new THREE.Quaternion();
const DEG = 180 / Math.PI, r2 = V();
const cR = V(), cU = V(), cF = V();
/** The chest an arm hangs on: S racket shoulder, L the other, hip. Its axes: out to the racket side, up the trunk, forward. h: 1 right hand, -1 left. */
export function chestOf(S, L, hip, h) { cR.subVectors(S, L).normalize(); cU.copy(S).add(L).multiplyScalar(0.5).sub(hip); cU.addScaledVector(cR, -cU.dot(cR)).normalize(); return cF.crossVectors(cU, cR).multiplyScalar(h); }
/** What a shoulder cannot do: the elbow behind the back, up over the shoulder or up in front of the face, or across the chest without going in front of it. u: shoulder to elbow. */
function shoulderCost(u) { const l = u.length() || 1, r = u.dot(cR) / l, f = u.dot(cF) / l, up = u.dot(cU) / l; return 14000 * (Math.max(0, -0.35 - f) ** 2 + 2 * Math.max(0, up - 0.25) ** 2 + Math.max(0, -r - 0.15 - 0.5 * Math.max(0, f)) ** 2 + Math.max(0, Math.min(f - 0.4, up + 0.25)) ** 2); }
/** With shoulder and hand where they are, the elbow can still go round the line between them. It goes where a real arm would have it: forearm and wrist
 *  turned and bent no further than they can be, near the elbow of the pose, and no jumping about. o: which way it sticks out from that line.
 *  axis: shoulder S to the hand, one long. al, ht: the elbow along that line and out from it. like: from the hand to where the elbow likes to be, or with roll from the shoulder to it. was: o a moment ago. hang: the elbow above the hand. low: no higher than the shoulder. flat: the forearm level. chest: see chestOf. roll: how far the racket can turn in
 *  loose fingers, in degrees. */
export function swivel(o, S, hand, axis, al, ht, q, h, like, was, hang, low = 0, flat = 0, chest = false, roll = 0) {
  p1.set(0, 1, 0).addScaledVector(axis, -axis.y); if (p1.lengthSq() < 1e-4) p1.set(1, 0, 0); p1.normalize(); p2.crossVectors(axis, p1); let best = 1e9, bw = 0; const old = was.lengthSq() > 0.5;
  const cost = w => { r1.copy(p1).multiplyScalar(Math.cos(w)).addScaledVector(p2, Math.sin(w)); u1.copy(axis).multiplyScalar(al).addScaledVector(r1, ht); f1.copy(hand).sub(S).sub(u1); joints(u1, f1, q, h, J);
    return over(J.bend, 0, 135) + over(J.twist, -80 - roll, 75 + roll) + over(J.flex, -50 - 0.4 * roll, 50 + 0.4 * roll) + over(J.side, -28 - 0.2 * roll, 28 + 0.2 * roll) + 0.02 * (0.3 * J.twist * J.twist + J.flex * J.flex + J.side * J.side) + (roll ? 4000 * (1 - u1.dot(like) / u1.length()) : 260 * (1 + f1.dot(like) / f1.length())) + (hang ? 2e4 * Math.max(0, f1.y + 0.06) ** 2 : 0) + low * Math.max(0, u1.y - 0.01) ** 2 + flat * f1.y * f1.y / f1.lengthSq() + (old ? 160 * (1 - r1.dot(was)) : 0) + (chest ? shoulderCost(u1) : 0); };
  for (let i = 0; i < 36; i++) { const w = i * Math.PI / 18, c = cost(w); if (c < best) { best = c; bw = w; } }
  for (let s = 0.09; s > 0.01; s /= 2) for (const w of [bw - s, bw + s]) { const c = cost(w); if (c < best) { best = c; bw = w; } }
  return o.copy(p1).multiplyScalar(Math.cos(bw)).addScaledVector(p2, Math.sin(bw));
}

/** Lays the blade of pose i open by e, round its own long axis: the hitting rubber turns up, or for e below 0 down. */
function lay(K, i, e) {
  t.set(K[i + 3], K[i + 4], K[i + 5]).normalize(); n.set(K[i + 6], K[i + 7], K[i + 8]); n.addScaledVector(t, -t.dot(n)).normalize(); x.set(0, 1, 0).addScaledVector(t, -t.y).addScaledVector(n, -n.y); const l = x.length(); if (l < 0.02) return;
  e = Math.min(e, Math.max(0, Math.atan2(l, n.y) - 0.05)); n.multiplyScalar(Math.cos(e)).addScaledVector(x, Math.sin(e) / l); K[i + 6] = n.x; K[i + 7] = n.y; K[i + 8] = n.z;
}

// On the backhand your body goes with your hand as well: ALONG how much of the way, sideways and back, AHEAD how far in front of the shoulder the hand stays, in metres. Else the hand is
// drawn into its own shoulder, and the arm rolls round it
const ALONG = [0.5, 1], AHEAD = 0.26, CENTRED = { x: 0, f: 0, off: 0, ok: true };
export class OwnServe {
  constructor() { this.offX = this.offF = this.again = 0; this.endP = V(); this.endQ = new THREE.Quaternion(); this.endE = V(); this.endB = [V(), V(), V(), V()]; this.hw = 0; this.speed = { byHand: 0, at0: 0, at1: 0 }; this.S0 = V(); this.give = V(); this.giveV = V(); this.w = 0; this.K = null; this.pos = V(); this.q = new THREE.Quaternion(); this.elbow = V(); this.stroke = 0; this.up = 0; this.vel = V(); this.nh = V(); this.fh = true; this.held = V(); this.lean = 0; this.drift = 0; this.s = -9; this.S = V(); this.L = V(); this.eye = V(); this.hip = V(); this.hinge = V(); this.my = 0; this.mz = 0;
    this.at = V(); this.av = V(); this.T0 = 0; this.a0 = V(); this.v0 = V(); this.q0 = new THREE.Quaternion(); this.e0 = V(); this.r0 = 0; this.go = 1; this.load = 0; this.boost = 1; this.byHand = 1; this.base = 0; this.at0 = 0; this.at1 = 0; this.auto = 0; this.mine = 0; this.grip = 0; this.fresh = 0; this.step = 0; this.stepZ = 0; this.fix = new THREE.Quaternion(); this.way = 0; this.el = V(); this.ql = new THREE.Quaternion(); this.round = 0; this.roundV = 0; this.arm = V(); this.E = V(); this.best = [0, 0, 2, 3].map(() => ({ on: false, want: 0, turn: 0, u: V(), f: V(), elbow: V() })); }
  /** One number of the pose, moved like something with weight: it starts gently and settles without swinging past. */
  ease(k, to, w, dt) { const V = this.speed, n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n; for (let i = 0; i < n; i++) { V[k] += (w * w * (to - this[k]) - 2 * w * V[k]) * h; this[k] += V[k] * h; } }
  /** Your hand's own movement, one to one. Once the swing is on its way it carries on from there, at the speed it had. */
  glide(k, to, free, dt) { if (free) return this.ease(k, to, 44, dt); if (dt > 0) this.speed[k] = clamp((to - this[k]) / dt, -4, 4); this[k] = to; }
  /** The poses for this side, button and Q or E, as plain numbers: 4 poses of 12. */
  poses(o, fh, kind, side) {
    const P = POSES[fh ? 'fore' : 'back'], A = P.on, B = side > 0 ? P.out : P.in, s = Math.min(1, Math.abs(side)), S = SPIN[kind];
    for (let i = 0; i < 4; i++) ['at', 'tip', 'face', 'elbow'].forEach((c, j) => { for (let e = 0; e < 3; e++) o[i * 12 + j * 3 + e] = mix(A[i][c][e], B[i][c][e], s); });
    if (fh) ['at', 'tip', 'face', 'elbow'].forEach((c, j) => { for (let e = 0; e < 3; e++) if (j < 3) o[j * 3 + e] += (HOLD_FLAT[c][e] - HOLD[c][e]) * S.fore[0]; }); else lay(o, 0, S.back[0]); lay(o, 12, S[fh ? 'fore' : 'back'][1]); o[13] += S.rise[0] * (1 - 0.35 * s); o[37] += S.rise[1] * (1 - 0.35 * s); o[28] += S.tip; return o;
  }
  turnOf(o, K, i, h, d, fh, face) {      // one pose as a rotation. The tip gives way, the hitting rubber looks where it has to
    if (face) n.copy(face); else n.set(K[i * 12 + 6] * h, K[i * 12 + 7], K[i * 12 + 8] * d).normalize(); t.set(K[i * 12 + 3] * h, K[i * 12 + 4], K[i * 12 + 5] * d).normalize();
    if (face) t.addScaledVector(n, -t.dot(n)).normalize(); else n.addScaledVector(t, -t.dot(n)).normalize();
    if (!fh) n.negate(); x.crossVectors(t, n); return o.setFromRotationMatrix(m4.makeBasis(x, t, n));
  }
  /** How far, in radians, the blade has to turn round its own face before a hand at the end of forearm f could hold it. */
  spare(q, f, h, fh) { const l = p2.copy(f).applyQuaternion(TW.copy(q).invert()), flat = Math.hypot(l.x, l.y), off = Math.atan2(-l.x * h, l.y), most = fh ? mix(TURN_MOST[0], TURN_MOST[1], clamp(this.way, 0, 1)) : 0; return (off - clamp(off, -(fh ? 0.2 : 0) - SIDEWAYS, most + SIDEWAYS)) * clamp((flat - 0.15) / 0.35, 0, 1); }
  /** Finds that for pose i: turns q, and leaves in this.best[i] how far, and where the elbow is (as the poses say it). */
  hold_(i, q, K, h, d, fh, y, dt) {
    const j = i * 12, B = this.best[i], T = i === 2 ? 0 : 0.2, body = fh ? BODY_F : BODY_B, face = 0.026 * (fh ? 1 : -1);
    bodyAt(T, 0.2, 0.44, hS, body); bodyAt(T, -0.2, 0.44, hL, body); bodyAt(T, 0, 0, hH, body); for (const v of [hS, hL, hH]) { v.x *= h; v.z *= d; } chestOf(hS, hL, hH, h);
    if (fh) hE.copy(cR).multiplyScalar(K[j + 9]).addScaledVector(cU, K[j + 10]).addScaledVector(cF, K[j + 11]).normalize();
    hP.set(K[j] * h, y + K[j + 1], K[j + 2] * d).addScaledVector(hN.set(0, 0, 1).applyQuaternion(q), -face); const most = fh ? mix(TURN_MOST[0], TURN_MOST[1], clamp(this.way, 0, 1)) : 0; let best = 1e9, bt = 0;
    const cost = turn => { hQ.copy(q).multiply(TW.setFromAxisAngle(AX, turn)); let low = 1e9; const grips = fh ? 4 : 1;
      for (let g = 0; g < grips; g++) { const G = fh ? -0.2 + (most + 0.2) * g / 3 : 0; wristAt(hW, hQ, hP, h, G); b.subVectors(hW, hS); const D0 = b.length(), D = clamp(D0, NEAREST + 0.02, 0.5); b.multiplyScalar(1 / D0); const al = (UPPER_ARM * UPPER_ARM - FOREARM * FOREARM + D * D) / (2 * D), ht = Math.sqrt(Math.max(0, UPPER_ARM * UPPER_ARM - al * al)), away = 9e4 * (Math.max(0, 0.31 - D0) ** 2 + Math.max(0, D0 - 0.45) ** 2);
        if (away > low) continue; HQ.copy(hQ).multiply(TW.setFromAxisAngle(AX, G * h)); p1.set(0, 1, 0).addScaledVector(b, -b.y); if (p1.lengthSq() < 1e-4) p1.set(1, 0, 0); p1.normalize(); p2.crossVectors(b, p1);
        for (let k = 0; k < 18; k++) { const w = k * Math.PI / 9; r1.copy(p1).multiplyScalar(Math.cos(w)).addScaledVector(p2, Math.sin(w)); u1.copy(b).multiplyScalar(al).addScaledVector(r1, ht); f1.copy(b).multiplyScalar(D).sub(u1); joints(u1, f1, HQ, h, J);
          const c = away + 14 * (over(J.flex, -45, 45) + over(J.side, -28, 28)) + 2 * over(J.twist, -100, 95) + 0.05 * (J.flex * J.flex + J.side * J.side) + 1.2 * shoulderCost(u1) + (i === 2 ? (fh ? 22000 : 9000) * Math.max(0, f1.y + 0.02) ** 2 : 0) + (fh ? 160 * (1 - u1.dot(hE) / UPPER_ARM) : 160 * (1 + (f1.x * h * K[j + 9] + f1.y * K[j + 10] + f1.z * d * K[j + 11]) / FOREARM));
          if (c < low) { low = c; hU.copy(u1); hF.copy(f1); } } }
      return low + 30 * (1 - Math.cos(turn)) + (B.on ? 900 * (1 - Math.cos(turn - B.want)) : 0); };
    const see = t => { const c = cost(t); if (c < best) { best = c; bt = t; B.u.copy(hU); B.f.copy(hF); } };
    if (!B.on) for (let k = -8; k < 9; k++) see(k * Math.PI / 8.5); else for (const e of [0, -0.12, 0.12, -0.04, 0.04]) see(B.want + e);
    if (!B.on) for (const e of [-0.18, 0.18, -0.09, 0.09]) see(bt + e); B.want = bt; B.turn = B.on ? B.turn + (bt - B.turn) * (1 - Math.exp(-dt * 40)) : bt; B.on = true;
    q.multiply(TW.setFromAxisAngle(AX, B.turn)); if (fh) B.elbow.set(B.u.dot(cR), B.u.dot(cU), B.u.dot(cF)).normalize(); else B.elbow.set(-B.f.x * h, -B.f.y, -B.f.z * d).normalize();
  }
  /** Into and out of the serve the hand passes through its natural position, tip ahead, as if shaking hands, instead of turning over the top.
   *  q: your racket in a rally, changed in place. */
  join(q, h, d) { t.set(0.05 * h, 0.22, 0.97 * d).normalize(); n.set(-h, 0.1, 0); n.addScaledVector(t, -t.dot(n)).normalize(); x.crossVectors(t, n); const m = Q[0].setFromRotationMatrix(m4.makeBasis(x, t, n)), w = this.w; Q[1].slerpQuaternions(q, m, w); Q[2].slerpQuaternions(m, this.q, w); return q.slerpQuaternions(Q[1], Q[2], w); }
  /** d: which way you face. side: which way it crosses the ball, above 0 away from your body. tossT: seconds since the toss. home: where the ball is held, in z. */
  update(dt, ctl, h, d, kind, side, tossT, home) {
    if (ctl.fh && side > 0 && !((ctl.drawing || 0) * h > 0)) side *= 0.3;      // a push to the right is not yet a reverse pendulum, with all of the body turned for it: that is E
    const miss = ctl.waiting && ctl.missed && ctl.missed.t < 0.5 ? ctl.missed : null, an = miss || ctl.anim, M = ctl.meet, up = ctl.tossX !== null, hit = !!miss || ctl.last.serve && an.t < 0.75 && !ctl.waiting, armed = up && ctl.armT > 0 && !ctl.maybe && !miss;      // miss: your swing went past the ball. It is the same swing
    // how much of what you see is the serve: you settle into it before the toss, and out of it into your ready position after the finish
    if (hit && !miss) this.w = Math.min(this.w, 1 - sm((an.t - 0.24) / 0.42)); else this.w += ((ctl.waiting ? 1 : 0) - this.w) * (1 - Math.exp(-dt * (ctl.waiting ? 9 : 12)));
    this.stroke = 0; if (hit) this.mine = 0; if (this.w < 0.002) { this.w = this.mine = 0; this.K = null; this.again = 0; ctl.laidBy = 0; this.given = false; this.T0 = this.up = this.fresh = this.step = this.stepZ = 0; this.fix.identity(); this.round = this.roundV = 0; this.arm.set(0, 0, 0); this.best[2].on = this.best[3].on = false; return; }
    // another button, side or Q and E while you wait: the arm glides over. From the hit on, nothing changes any more
    if (!hit) { const N = this.poses(this.N ||= new Float64Array(48), ctl.fh, kind, side); if (!this.K) { this.K = N.slice(); this.fh = ctl.fh; } const f = 1 - Math.exp(-dt * (armed ? 60 : 13)); for (let i = 0; i < 48; i++) this.K[i] += (N[i] - this.K[i]) * f; this.fh = ctl.fh; }
    const K = this.K; if (!K) { this.w = 0; return; } const fh = this.fh;
    // --- drawn back while the ball is up
    const wait = side > 0 ? (fh ? 0.1 : 0.13) : fh ? 0.03 : 0.08, show = (fh ? (side > 0 ? SHOW_E : SHOW_Q) : SHOW * mix(1, 0.4, clamp(side / 0.3, 0, 1))) * Math.min(1, Math.abs(ctl.drawing || 0) / 0.7), want = up ? show + (1 - show) * sm((tossT - wait) / BACK) : ctl.waiting ? show : 0; if (!hit) this.up += (want - this.up) * (1 - Math.exp(-dt * (up ? 45 : 12)));
    // which way and how fast the blade goes through the ball
    const P = ctl.pre; if (hit) this.vel.set(an.vx, an.vy, an.vz); else if (armed && P && P.on) this.vel.lerp(a.set(P.vx, P.vy, P.vz), this.vel.lengthSq() < 0.1 ? 1 : 1 - Math.exp(-dt * 40)); else if (!armed) this.vel.set(0, 0, 0);
    const S = this.vel.length(), sp = S ? clamp(S * 0.95, 3.3, 7.8) / S : 0, big = clamp(0.62 + S * 0.075, 0.85, 1.22);      // big: how far a hard or a soft push swings on
    if (hit) this.nh.set(an.nx, an.ny, an.nz); else if (armed && P && P.on) this.nh.lerp(a.set(P.nx, P.ny, P.nz), this.nh.lengthSq() < 0.1 ? 1 : 1 - Math.exp(-dt * 40)).normalize(); else this.nh.set(0, 0, d);
    for (let i = 0; i < 4; i++) this.turnOf(Q[i], K, i, h, d, fh, i === 2 ? this.nh : null);
    // the hit and the finish: of all the ways to turn the blade within its own face, which the ball does not notice, and of all places for the elbow, the ones a real arm can hold best
    if (!armed && !hit) this.best[2].on = this.best[3].on = false;
    if (armed || hit) for (const i of [2, 3]) if (hit && i === 2 && this.best[2].on) Q[2].multiply(TW.setFromAxisAngle(AX, this.best[2].turn)); else this.hold_(i, Q[i], K, h, d, fh, armed ? M.y : an.hy, dt);
    const get = (o, i, j) => o.set(K[i * 12 + j], K[i * 12 + j + 1], K[i * 12 + j + 2]);
    // the angle you push at is the angle the racket goes through the ball at: the draw back goes to the opposite side, the finish where you pushed
    if (!hit) this.lean += ((armed ? clamp(ctl.pushed * h, -1.2, 1.2) : 0) - this.lean) * (1 - Math.exp(-dt * (armed ? 60 : 12))); const L = this.lean, sl = Math.sin(L), cl = Math.cos(L);
    const v = b.set(this.vel.x * h, this.vel.y, this.vel.z * d).multiplyScalar(sp * this.boost), way = Math.max(0.2, Q[2].angleTo(Q[3]));
    { const g = 0.45 * L, c = Math.cos(g), n = Math.sin(g), X = v.x * c + v.z * n; v.z = v.z * c - v.x * n; v.x = X; }
    // the paddle passes the ball where your hand takes it: up to 5 cm off its middle if it hits, further if it does not
    { const o = ctl.serveAt || CENTRED, f = armed || hit ? o.ok ? Math.min(1, 0.05 / (o.off || 1)) : 1 : 0, g = hit ? 0 : 1 - Math.exp(-dt * 45); this.offX += (o.x * h * f - this.offX) * g; this.offF += (o.f * f - this.offF) * g; }
    let near = 1;
    if (hit) {      // on through the ball with the speed it had, slowing down bit by bit on the way round into the finish
      const c = 1 - Math.exp(-an.t / CARRY), e = sm(an.t / FINISH), g = 1 - Math.exp(-an.t / 0.075); this.T0 = 0;
      a.copy(v).multiplyScalar(CARRY * c * (1 - e)); a.x += (K[36] * (1 - 0.35 * Math.abs(sl)) + sl * 0.34) * e * big; a.y += K[37] * e * big; a.z += K[38] * (0.5 + 0.5 * cl) * e * big; a.x += this.offX; a.z += this.offF;
      q.slerpQuaternions(Q[2], Q[3], g); (this.best[2].on ? this.elbow.copy(this.best[2].elbow) : get(this.elbow, 2, 9)).lerp(this.best[3].on ? this.best[3].elbow : x.set(K[45], K[46], K[47]), g); this.stroke = 1 - sm((an.t - 0.12) / 0.14);
    } else if (armed && M.in <= SWING && (this.T0 || M.in < TURN_BACK || this.at.x * v.x <= 0.02)) {      // the swing: from wherever the arm is, at the speed it has, into the ball at the speed of the hit
      if (this.T0 && this.strokes !== ctl.strokes) this.T0 = 0;      // you changed your mind: a new swing from where the arm is now
      this.strokes = ctl.strokes; if (!this.T0) { this.T0 = M.in + dt; this.a0.copy(this.at); this.v0.copy(this.av); this.q0.copy(this.ql); this.e0.copy(this.el); this.r0 = this.drift; this.boost = clamp(1.5 * this.a0.length() / this.T0 / (S * sp || 9), 1, 1.6); v.multiplyScalar(this.boost); }
      const T = this.T0, u = clamp(1 - M.in / T, 0, 1), u2 = u * u, u3 = u2 * u, turn = Math.max(0.1, this.q0.angleTo(Q[2])), m = clamp(way / 0.075 * T / turn, 0.6, 2.6), r = clamp(3 * u2 - 2 * u3 + (u3 - u2) * m, 0, 1);
      a.copy(this.a0).multiplyScalar(2 * u3 - 3 * u2 + 1).addScaledVector(this.v0, (u3 - 2 * u2 + u) * T)
        .addScaledVector(v, (u3 - u2) * T); a.x += this.offX * (3 * u2 - 2 * u3); a.z += this.offF * (3 * u2 - 2 * u3);
      q.slerpQuaternions(this.q0, Q[2], r); this.elbow.copy(this.e0).lerp((this.best[2].on ? x.copy(this.best[2].elbow) : x.set(K[33], K[34], K[35])), r); this.stroke = u > 0.2 ? u : 0; near = this.r0 + (1 - this.r0) * u; this.go = 1 - u;
      if (dt > 0) this.av.lerp(t.copy(a).sub(this.at).divideScalar(dt).clampLength(0, 4), 0.5); this.at.copy(a); this.ql.copy(q); this.el.copy(this.elbow); this.drift = near;
    } else {
      // drawn back. You pushed early: it draws a little further, ready to go. Without a push it stays where your hand has it: nothing goes to the ball by itself
      if (Math.hypot(ctl.lay || 0, ctl.layF || 0) > 0.04) this.mine = 1; const mine = this.mine;      // you have put it somewhere: from then on nothing but your hand moves it sideways, until the hit
      this.drift = 0; this.load = armed ? this.load + (1 - this.load) * (1 - Math.exp(-dt * 14)) : 0;
      get(a, 0, 0).lerp(get(t, 1, 0), this.up); { const u = this.up, w = fh ? Math.min(1, 1.6 * Math.max(0, this.way)) : 0; this.turnOf(QM, MID, 0, h, d, fh, null); q.slerpQuaternions(Q[0], Q[1], u); if (w > 0.01) { QA.slerpQuaternions(Q[0], QM, u); QB.slerpQuaternions(QM, Q[1], u); q.slerp(QA.slerp(QB, u), w); } get(t, 1, 0); }      // to the other side the tip swings down and through, not over the top
      get(this.elbow, 0, 9).lerp(get(t, 1, 9), fh ? Math.min(1, this.up * (1 + 2 * Math.max(0, this.way))) : this.up);      // before a reverse pendulum the elbow comes out first
      { const g = mix(K[0], this.auto, clamp((this.up - show) / (1 - show), 0, 1)) - this.base; this.base += up ? mine ? 0 : g * (1 - Math.exp(-dt * 40)) : g;      // left alone it draws back to where the sweep starts
        const w = armed && (ctl.serveAt || CENTRED).ok && (this.at0 * h + this.base) * side > -0.07 * Math.abs(side) ? 0 : 1;      // you swing with the racket on the wrong side of the ball: only then the arm brings it round
         this.ease('byHand', w, 44, dt); this.auto += (-(fh && side < 0 ? 0.12 : 0.24) * (ctl.drawing || 0) * h - this.auto) * (1 - Math.exp(-dt * 9));      // the racket goes with your hand, one to one
        this.glide('at0', ctl.laid || 0, armed, dt); a.x = mix(a.x, clamp(this.at0 * h + this.base, fh ? -.6 : -.44, .44), this.byHand);
        this.glide('at1', ctl.laidF || 0, armed, dt); a.z += this.at1 * this.byHand; if (!armed) ctl.laidBy = mine ? this.base * h : 0; }      // laidBy: how far to the side the paddle is of where your hand alone would have it
      a.addScaledVector(t.copy(a).normalize(), 0.07 * this.load); a.x -= sl * 0.16 * this.load * (1 - mine * this.byHand); a.x *= 1 - this.drift * (1 - mine); a.y *= 1 - this.drift; a.z *= 1 - this.drift; q.slerp(Q[2], Math.min(1, this.drift * 1.15)); this.elbow.lerp((this.best[2].on ? x.copy(this.best[2].elbow) : x.set(K[33], K[34], K[35])), this.drift);
      if (dt > 0) this.av.lerp(t.copy(a).sub(this.at).divideScalar(dt).clampLength(0, 2.5), 0.5); this.at.copy(a); this.ql.copy(q); this.el.copy(this.elbow); this.T0 = 0; near = this.drift; this.go = 1; this.boost = 1;
    }
    // --- from the ball to the world. An off-centre hit leaves up to 5 cm, so that it still looks like one
    if (hit) this.held.set(an.hx, an.hy, an.hz); else { this.held.set(ctl.x, ctl.y, home); if (ctl.held != null) this.held.x = ctl.held; const g = 1 - Math.exp(-dt * 60); this.my += ((armed ? (M.y - ctl.y) * near : 0) - this.my) * g; this.mz += ((armed ? (M.z - this.held.z) * near : 0) - this.mz) * g; this.held.y += this.my; this.held.z += this.mz; }
    n.set(0, 0, 1).applyQuaternion(q); const face = 0.026 * (fh ? 1 : -1) * near;      // the ball touches the rubber, not the middle of the wood
    this.pos.set(this.held.x + h * a.x - n.x * face, this.held.y + a.y - n.y * face, this.held.z + d * a.z - n.z * face);
    // after a miss: back to where you hold it, from where the swing has ended
    if (miss) { this.again = 1; this.endP.copy(this.pos); this.endQ.copy(q); this.endE.copy(this.elbow); } else if (this.again > 0) { this.again = Math.max(0, this.again - dt / 0.5); const k = sm(this.again); this.pos.lerp(this.endP, k); q.slerp(this.endQ, k); this.elbow.lerp(this.endE, k); }
    this.q.copy(q);
    if (!fh) this.elbow.set(this.elbow.x * h, this.elbow.y, this.elbow.z * d).normalize();
    // --- the arm hangs from the shoulder of that body: upper arm and forearm as long as they are, the elbow as raised as the pose says, and as
    // much in line with the paddle as it can be
    {
      if (!hit) { this.way += (side - this.way) * (1 - Math.exp(-dt * 14)); const w = Math.max(0, this.way), v = Math.max(0, -this.way);      // you turn away from the ball to the side the paddle goes
        if (fh) for (let i = 0; i < BODY.length; i++) for (let j = 1; j < 6; j++) BODY_F[i][j] = mix(BODY[i][j], BODY_O[i][j], w);
        else { const B = BODY_B; const t = STAND_B; for (let i = 2; i < 6; i++) for (let j = 0; j < 3; j++) { const e = t[i - 2][j]; B[i][j ? j + 3 : 1] = mix(mix(e[0], e[1], w), e[2], v); } } }
      const T = fh ? BODY_F : BODY_B, to = hit ? an.t : armed ? -Math.min(M.in, FALL) : up ? clamp(tossT - FALL, -0.52, -0.1) : this.again || this.s > -0.5 ? -0.6 : -9; this.s = to < -1 ? -9 : !up && !hit && this.s < -0.55 ? -9 : this.s < -1 ? to : to === -0.6 ? this.s + (to - this.s) * (1 - Math.exp(-dt * 9)) : this.s + (to - this.s) * (1 - Math.exp(-dt * 60));
      const bx = hit ? an.hx : ctl.x + (up ? (ctl.tossX - ctl.x) : 0), put = o => o.set(bx + h * (o.x + this.step), o.y, home + d * (o.z + this.stepZ));
      // you go along with your hand: laid far to one side, the body follows most of the way
      { const plain = hit ? a.x : mix(K[0], K[12], this.up), laid = this.byHand * (1 - near), to = hit ? 0 : !fh ? clamp(this.at0 * h * laid * ALONG[0], -0.2, 0.2) : clamp((a.x - plain) * (0.75 + 0.2 * Math.max(0, this.way)) * (1 - near), -0.4, 0.35); const quick = 1 - Math.exp(-dt * (fh ? 14 : 30)); this.step += (to - this.step) * quick; const toZ = hit ? 0 : !fh ? clamp(this.at1 * laid * ALONG[1], -0.42, 0.12) : clamp((a.z - mix(K[2], K[14], this.up)) * 0.8 * (1 - near), -0.25, 0.1); this.stepZ += (toZ - this.stepZ) * quick; }
      put(bodyAt(this.s, 0.2, 0.44, this.S, T)); put(bodyAt(this.s, -0.2, 0.44, this.L, T)); put(bodyAt(this.s, 0, 0.68, this.eye, T)); put(bodyAt(this.s, 0, 0, this.hip, T));
      // the grip: held loosely between thumb and first finger the hand turns round them, so that it stays in line with the forearm however the blade hangs
      if (fh) { chestOf(this.S, this.L, this.hip, h); const e = this.elbow; e.set(cR.x * e.x + cU.x * e.y + cF.x * e.z, cR.y * e.x + cU.y * e.y + cF.y * e.z, cR.z * e.x + cU.z * e.y + cF.z * e.z).normalize(); }
      // only at the hit has the blade to be at one exact angle. At other times it goes with the hand, rather than bend the wrist further than one bends
      { const w = hit ? sm((an.t - 0.01) / 0.06) : armed ? sm((M.in - 0.01) / 0.06) : 1; q.premultiply(FIX.identity().slerp(this.fix, w)); this.q.copy(q); }
      // turned round its own face the blade meets the ball just the same. So there it always goes with the forearm, also at the hit: a hand holds the handle, and the forearm is behind the hand. How you wait for the throw stays just as it is
      { q.multiply(TW.setFromAxisAngle(AX, this.round * h)); this.q.copy(q); if (this.arm.lengthSq() > 0.5) { const n = Math.max(1, Math.ceil(dt / 0.004)), W = ROUND; let e = hit || up ? this.spare(q, p1.copy(this.arm).negate(), h, fh) : -this.round; for (let i = 0; i < n; i++) { this.roundV += (W * W * e - 2 * W * this.roundV) * dt / n; const g = this.roundV * dt / n; this.round += g; e -= g; } } }
      { const l = (fh ? p1.copy(this.S).addScaledVector(this.elbow, UPPER_ARM).sub(wristAt(p2, q, this.pos, h, this.grip)).normalize() : p1.copy(this.elbow)).applyQuaternion(TW.copy(q).invert()), to = fh ? clamp(Math.hypot(l.x, l.y) < 0.25 ? 0.6 : Math.atan2(l.x * h, -l.y) - HAND_DOWN * (1 - this.up), -0.2, mix(TURN_MOST[0], TURN_MOST[1], clamp(this.way, 0, 1))) : 0; this.grip += (to - this.grip) * (this.fresh ? 1 - Math.exp(-dt * 22) : 1); this.fresh = 1; }
      this.S0.copy(this.S); wristAt(a, q, this.pos, h, this.grip); HQ.copy(q).multiply(TW.setFromAxisAngle(AX, this.grip * h)); b.subVectors(a, this.S); let D = b.length(); b.multiplyScalar(1 / (D || 1));
      // you never reach with a stiff arm: before that the whole body comes along. Nor does it stand where the hand has no room
      if (fh && (D > 0.42 || D < 0.33)) { const c = D < 0.33 ? (D - 0.33) * 0.9 : (D - 0.42) * 0.75; for (const v of [this.S, this.L, this.eye, this.hip]) v.addScaledVector(b, c * (v === this.hip ? 0.8 : 1)); D -= c; } 
      if (!fh && D > 0.45) { const c = (D - 0.45) * 0.8; for (const v of [this.S, this.L, this.eye, this.hip]) v.addScaledVector(b, c * (v === this.hip ? 0.8 : 1)); D -= c; }
      if (!fh && D < 0.262) { const c = D - 0.262; for (const v of [this.S, this.L, this.eye, this.hip]) v.addScaledVector(b, c); D = 0.262; }      // an elbow folds 130 degrees at most
      // a hand in front of the body is in front of it, not in it: the body makes room
      if (fh) { p1.subVectors(a, this.S); const f = p1.dot(cF), need = 0.27 * sm((0.28 - p1.dot(cR)) / 0.2); if (f < need) { for (const v of [this.S, this.L, this.eye, this.hip]) v.addScaledVector(cF, f - need); b.subVectors(a, this.S); D = b.length(); b.multiplyScalar(1 / D); } }
      if (!fh && !hit) { p1.subVectors(a, this.S); const f = p1.dot((chestOf(this.S, this.L, this.hip, h), cF)), need = AHEAD * (1 - near); if (f < need) { for (const v of [this.S, this.L, this.eye, this.hip]) v.addScaledVector(cF, f - need); b.subVectors(a, this.S); D = b.length(); b.multiplyScalar(1 / D); } }
      // the body has weight: where the hand needs it, it gets there in a moment, and never from one picture to the next
      p1.subVectors(this.S, this.S0); for (const v of [this.S, this.L, this.eye, this.hip]) v.sub(p1); if (!this.given) { this.given = true; this.give.copy(p1); this.giveV.set(0, 0, 0); } for (let i = 0, m = Math.ceil(dt / 0.004), s = dt / m; i < m; i++) { p2.subVectors(p1, this.give).multiplyScalar(GIVE * GIVE).addScaledVector(this.giveV, -2 * GIVE); this.giveV.addScaledVector(p2, s); this.give.addScaledVector(this.giveV, s); }
      { const G = [this.S, this.L, this.eye, this.hip], k = sm(this.again); for (let i = 0; i < 4; i++) { G[i].add(this.give); if (miss) this.endB[i].copy(G[i]); else if (k) G[i].lerp(this.endB[i], k); } } b.subVectors(a, this.S); D = b.length(); b.multiplyScalar(1 / (D || 1));
      const r = UPPER_ARM + FOREARM - 0.005; if (D < NEAREST) { this.S.addScaledVector(b, D - NEAREST); D = NEAREST; } if (D > r) { this.S.addScaledVector(b, D - r); D = r; }
      const al = (UPPER_ARM * UPPER_ARM - FOREARM * FOREARM + D * D) / (2 * D), ht = Math.sqrt(Math.max(0, UPPER_ARM * UPPER_ARM - al * al));
      chestOf(this.S, this.L, this.hip, h); swivel(t, this.S, a, b, al, ht, HQ, h, this.elbow, this.hinge, this.s > -0.06 && this.s < 0.05, this.s > -0.03 ? (fh ? 0 : 4e4) : 0, 0, true, fh ? 60 : 0);
      if (this.hinge.lengthSq() < 0.5) { this.hinge.copy(t); this.hw = 0; } else { this.hinge.addScaledVector(b, -this.hinge.dot(b)).normalize(); const turn = Math.atan2(p1.crossVectors(this.hinge, t).dot(b), this.hinge.dot(t)), m = Math.max(1, Math.ceil(dt / 0.004)), s = dt / m; let e = turn, go = 0; for (let i = 0; i < m; i++) { this.hw = clamp(this.hw + (HINGE * HINGE * e - 2 * HINGE * this.hw) * s, -15, 15); e -= this.hw * s; go += this.hw * s; } this.hinge.applyAxisAngle(b, go); }      // round the line from shoulder to hand, never through it
      this.elbow.copy(this.S).addScaledVector(b, al).addScaledVector(this.hinge, ht).sub(a).normalize(); this.arm.copy(this.elbow); this.E.copy(this.elbow).multiplyScalar(FOREARM).add(a);
      { u1.set(0, 1, 0).applyQuaternion(HQ); f1.copy(this.elbow).negate(); const over = u1.angleTo(f1) - (fh ? mix(BEND_MOST[0], BEND_MOST[1], Math.max(1 - this.up, clamp(this.way, 0, 1))) : BEND_BACK); this.fix.slerp(FIX.identity(), 1 - Math.exp(-dt * 6)); if (over > 0) { r1.crossVectors(u1, f1).normalize(); this.fix.premultiply(FIX.setFromAxisAngle(r1, over * (1 - Math.exp(-dt * 45)))); } }
      return;
    }
  }
}
