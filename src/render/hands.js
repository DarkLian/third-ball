// The robots' hands, and your own two arms (your hands themselves are in skin.js). Each hand is one merged mesh, so fingers cost no extra draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ownHand, wristAt, PINCH, WRIST_R } from './skin.js';
import { swivel, chestOf } from './ownserve.js';

const UP = new THREE.Vector3(0, 1, 0), v = (x, y, z) => new THREE.Vector3(x, y, z);
/** Rounded bone between two points. */
function bone(a, b, r) {
  const d = v(0, 0, 0).subVectors(b, a), l = d.length(), g = new THREE.CapsuleGeometry(r, l, 4, 10);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.multiplyScalar(1 / l)));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g;
}
const finger = (r, ...p) => p.slice(1).map((q, i) => bone(v(...p[i]), v(...q), r * (1 - i * 0.07)));
const ball = (x, y, z, sx, sy, sz) => { const g = new THREE.SphereGeometry(1, 18, 12); g.scale(sx, sy, sz); g.translate(x, y, z); return g; };
function mesh(parts, mat) { const m = new THREE.Mesh(mergeGeometries(parts), mat); m.castShadow = true; return m; }

/** Where a robot's wrist sits, in the racket's own axes. */
export const WRIST = v(0.012, -0.186, -0.026);

/** Right-handed shakehand grip, in the racket's axes: handle along -Y, forehand rubber +Z. */
export function gripHand(mat) {
  const parts = [ball(0.004, -0.147, -0.025, 0.027, 0.036, 0.0135), ball(0.016, -0.128, -0.016, 0.013, 0.02, 0.013), bone(v(0.006, -0.16, -0.026), v(0.012, -0.186, -0.026), 0.0165)];
  // middle, ring and little finger wrap from the palm round the edge of the handle to the forehand side
  for (const [y, r] of [[-0.119, 0.0084], [-0.1365, 0.0082], [-0.153, 0.0074]]) parts.push(...finger(r, [-0.012, y, -0.026], [-0.0255, y + 0.002, -0.013], [-0.026, y + 0.003, 0.008], [-0.012, y + 0.004, 0.0205], [0.004, y + 0.004, 0.0205]));
  // index finger lies along the bottom of the backhand rubber, thumb rests on the forehand rubber
  parts.push(...finger(0.008, [-0.004, -0.122, -0.026], [-0.016, -0.092, -0.0175], [-0.034, -0.071, -0.015]));
  parts.push(...finger(0.0092, [0.018, -0.14, -0.016], [0.023, -0.112, 0.004], [0.011, -0.088, 0.0165], [-0.002, -0.076, 0.0155]));
  return mesh(parts, mat);
}

/** Open left hand: palm faces +Y, fingers point along +Z, thumb on +X. The origin is the middle of the palm. */
export function openHand(mat) {
  const parts = [ball(0, 0, 0, 0.034, 0.0115, 0.038), bone(v(0, -0.002, -0.03), v(0, -0.004, -0.052), 0.0165)];
  for (const [x, len, r, out] of [[0.0235, 0.95, 0.0076, 0.005], [0.008, 1.06, 0.0078, 0.001], [-0.0078, 1, 0.0076, -0.002], [-0.0225, 0.8, 0.0068, -0.006]])
    parts.push(...finger(r, [x, 0, 0.024], [x + out, 0.004, 0.024 + 0.032 * len], [x + out * 1.6, 0.0125, 0.024 + 0.054 * len], [x + out * 1.9, 0.024, 0.024 + 0.068 * len]));
  parts.push(...finger(0.0088, [0.022, 0.001, -0.014], [0.042, 0.007, 0.004], [0.051, 0.016, 0.022]));
  return mesh(parts, mat);
}

const FOREARM = [[WRIST_R, 0], [0.0198, 0.1], [0.0225, 0.26], [0.0295, 0.5], [0.036, 0.75], [0.037, 0.9], [0.034, 1]];      // from the wrist to the elbow
const WRIST_MOST = 1.15;            // how far, in radians, a wrist bends with the weight of the paddle on a serve
const SWAY = 0.9;                  // how far, in radians, the elbow can swing out of the line from hand to shoulder
const FORE = 0.27, UPPER = 0.29, S = v(), E = v(), W = v(), dir = v(), pole = v(), SMASH = v(), UPRIGHT = v(), ELB = v(), AX = v(0, 0, 1), AXW = v(), POLE = v(), COCK = 0.3, OTHER = v(), HIP = v(), HQ = new THREE.Quaternion(), BQ = new THREE.Quaternion(), TW = new THREE.Quaternion();      // UPRIGHT: drawn back for a smash, the forearm stands up from an elbow beside you, out of your view of the ball
const ELBOW_OUT = 0.29, ELBOW_FRONT = 0.12;      // where the elbow is held: metres right of the middle of your body, and in front of it
const WHOLE = [[0.034, 0], [0.038, 0.2], [0.044, 0.45], [0.047, 0.75], [0.046, 0.97]], SHIRT = 0x232a33, SLEEVE = [[0.0475, 0.5], [0.0545, 0.503], [0.0585, 0.62], [0.063, 0.82], [0.062, 0.95], [0.047, 1.05], [0.0001, 1.1]];      // the sleeve ends half-way down the upper arm
/** A limb turned on a lathe, one unit long. alpha: how solid it is along its length. */
function limb(radii, colour, alpha) {
  const g = new THREE.LatheGeometry(new THREE.SplineCurve(radii.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(26), 22), n = g.attributes.position.count, c = new Float32Array(n * 4).fill(1);
  if (alpha) for (let i = 0; i < n; i++) c[i * 4 + 3] = Math.max(0, Math.min(1, alpha(g.attributes.position.getY(i))));
  g.setAttribute('color', new THREE.BufferAttribute(c, 4));
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: colour, emissive: new THREE.Color(colour).multiplyScalar(0.09), vertexColors: true, transparent: !!alpha, depthWrite: !alpha })); m.castShadow = true; return m;
}
/** Fades a part of an arm in or out. What is faded must not cover what is behind it either. It goes at once and comes back slowly. */
function fade(m, was, to, dt) { const k = was + (to - was) * (1 - Math.exp(-dt * (to < was ? 70 : 14))); m.material.opacity = k; m.visible = k > 0.03; m.material.depthWrite = k > 0.7; return k; }
/** Your shoulders are beside your eyes and out of sight, wherever the rest of you is. If the end of an upper arm would show in the picture, it goes on out of it: S moves toward where that shoulder is for you, at most this much longer than an arm. */
const LONGER = 1.15, REAL = [0.2, -0.27, 0.06];
function outOfSight(o, S, E, cam, h, side) { const k = 1 - outside(S, cam); o.copy(S); if (k <= 0) return o; dir.set(REAL[0] * h * side, REAL[1], REAL[2]).applyQuaternion(cam.quaternion).add(cam.position).sub(E); const l = dir.length() || 1; dir.multiplyScalar(Math.min(l, UPPER * LONGER) / l).add(E); return o.lerp(dir, k); }
/** An upper arm that points straight at your eyes is only a round end: endOn is 0 then, 1 when you see it from the side.
 *  And one right beside your eyes is only a blur across the picture: 0 there, 1 once it is a forearm's length away. */
function endOn(s, e, eye) { const a = dir.subVectors(e, s).normalize(), l = Math.hypot(s.x - eye.x, s.y - eye.y, s.z - eye.z) || 1, c = Math.abs(a.x * (s.x - eye.x) + a.y * (s.y - eye.y) + a.z * (s.z - eye.z)) / l; return 1 - Math.max(0, Math.min(1, (c - 0.66) / 0.2)); }
/** The sleeve belongs to a body, and that you do not see. So it is there only while its shoulder is outside of the picture, as it is for real eyes: 1 then, 0 when the end of it would show. */
function outside(s, cam) { dir.copy(s).applyMatrix4(cam.matrixWorldInverse); if (dir.z > -0.03) return 1; const t = Math.tan(cam.fov * Math.PI / 360) * -dir.z, r = 0.07; return Math.max(0, Math.min(1, Math.max((Math.abs(dir.x) - r) / (t * cam.aspect), (Math.abs(dir.y) - r) / t) * 5 - 5.1)); }
function clearOf(s, e, eye) { let n = 9; for (let i = 0; i <= 8; i++) n = Math.min(n, dir.copy(s).lerp(e, i / 8).distanceTo(eye)); return Math.max(0, Math.min(1, (n - 0.105) / 0.06)); }
function along(m, a, b) { dir.subVectors(b, a); const l = dir.length() || 1e-4; m.position.copy(a); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(UP, dir.multiplyScalar(1 / l)); }
const BANANA = [0.03, -0.02, -0.4];      // where the elbow is then, from the shoulder: out, up, and forward toward the net, in metres
/**
 * Your own arm, from the shoulder of your body to the racket. The hand is fixed to the racket. The forearm swings round the elbow with
 * the blade and the wrist adds the rest, as far as a wrist comfortably bends. Reaching out opens the elbow, a ball close to you folds it.
 */
export class OwnArm {
  constructor(scene, racket) {
    const skin = 0xd39a72; this.hand = ownHand('grip', skin); this.loose = ownHand('loose', skin); this.loose.visible = false; this.grip = 0; this.on = true; this.want = v(); this.spin = 0; this.tilt = new THREE.Quaternion(); racket.add(this.hand, this.loose);
    this.fore = limb(FOREARM, skin);
    this.joint = new THREE.Mesh(new THREE.SphereGeometry(0.0374, 22, 16), new THREE.MeshLambertMaterial({ color: skin, emissive: 0x24120a })); this.joint.castShadow = true;
    // one whole arm, as a head camera on a player shows it: it comes from the shoulder, in the sleeve of a shirt, and never ends at the elbow
    this.upper = limb(WHOLE, skin, y => (0.92 - y) / 0.42); this.sleeve = limb(SLEEVE, SHIRT); this.upper.castShadow = this.sleeve.castShadow = false; this.parts = [this.fore, this.joint, this.upper, this.sleeve]; scene.add(...this.parts); for (const m of this.parts) m.material.transparent = true; this.clear = 1;
    this.sideK = 1; this.back = v(); this.went = v(); this.quick = 60; this.wide = 1; this.cloth = 1; this.seenAt = v(); this.hinge = v(); this.out = v(); this.lies = v(); this.elbow = E; this.wrist = W; this.top = S; this.side = 1;
  }
  setVisible(on) { this.on = on; this.hand.visible = on && !this.serving; this.loose.visible = on && !!this.serving; for (const m of this.parts) m.visible = on; }
  /** Places the arm for the racket as it is now. */
  update(racket, p, body, dt = 0.007) {
    const h = p.hand; if (h !== this.side) { this.side = h; this.hand.scale.x = this.loose.scale.x = h; }          // a left hand is a mirrored right hand
    // a forehand serve is held between thumb and first finger, and the hand turns round them
    const g = this.grip = racket.userData.grip || 0; this.serving = !!racket.userData.serveGrip; this.hand.visible = this.on && !this.serving; this.loose.visible = this.on && this.serving; if (this.serving) { this.loose.rotation.z = g * h; this.loose.position.set(PINCH.y * Math.sin(g) * h, PINCH.y * (1 - Math.cos(g)), 0); }
    // the paddle in the hand: round its own face it always goes with the forearm, and away from the hit it tips with it as well
    { const own_ = racket.userData.elbowW || 0, k = 1 - own_; if (k > 0.001) { const loose = (racket.userData.free ?? 1) * k; racket.quaternion.premultiply(TW.identity().slerp(this.tilt, loose)); racket.quaternion.multiply(TW.setFromAxisAngle(AX, this.spin * k)); } }
    // and its weight: it trails the hand into the ball and runs on ahead of it afterwards, round the middle of the blade, so the hit itself stays where it is
    BQ.copy(racket.quaternion); { let f = racket.userData.flick || 0; const sv = racket.userData.elbowW || 0; if (sv > 0 && f && racket.userData.elbowAt) { wristAt(W, BQ, racket.position, h, g); dir.subVectors(W, racket.userData.elbowAt).normalize(); const room = Math.max(0, (racket.userData.serveGrip ? WRIST_MOST : 0.92) - AXW.set(0, 1, 0).applyQuaternion(HQ.copy(BQ).multiply(TW.setFromAxisAngle(AX, g * h))).angleTo(dir)); f += (Math.max(-room, Math.min(room, f)) - f) * sv; }      // a wrist that is already bent has less left to give
      if (Math.abs(f) > 1e-3) { AXW.set(0, 1, 0).applyQuaternion(BQ).cross(dir.copy(racket.userData.way).normalize()); const l = AXW.length(); if (l > 0.05) racket.quaternion.premultiply(TW.setFromAxisAngle(AXW.multiplyScalar(1 / l), f * Math.min(1, l * 1.6))); }
      // on a serve it whips round the wrist and not round the middle of the blade, a moment after the hit: so the arm does not have to follow
      const since = racket.userData.since || 0, turn = sv * Math.max(0, Math.min(1, since / 0.07)) ** 2 * (3 - 2 * Math.max(0, Math.min(1, since / 0.07))); if (turn > 0) racket.position.addScaledVector(wristAt(W, BQ, racket.position, h, g).sub(wristAt(ELB, racket.quaternion, racket.position, h, g)), turn); }
    wristAt(W, racket.quaternion, racket.position, h, g); HQ.copy(racket.quaternion).multiply(TW.setFromAxisAngle(AX, g * h));
    // the forearm carries the racket: from the hand it points back to the shoulder, turned as far toward the line of the handle as an upper arm
    // allows. The elbow is heavier than the racket, so in a quick turn it comes a moment later, and only that moment is left to the wrist
    dir.set(0, -1, 0).applyQuaternion(HQ); body.shoulder(S, p);
    pole.set(S.x, S.y - 0.12, S.z + 0.04).sub(W); pole.multiplyScalar(1 / (pole.length() || 1));
    { const a = pole.angleTo(dir), k = a > 1e-3 ? Math.min(1, SWAY / a) : 0, n = Math.sin(a) || 1; E.copy(pole).multiplyScalar(Math.sin((1 - k) * a) / n).addScaledVector(dir, Math.sin(k * a) / n); if (a <= 1e-3) E.copy(pole); }
    E.y = Math.max(-0.9, Math.min(0.24, E.y)); E.z = Math.max(0.2, E.z); E.normalize();
    // people hold their arms apart: the elbow is out on your racket side, never in front of the stomach, and the forearm comes in from there. Paddle and hand follow
    // the forearm, not the other way round
    const free = 1 - (racket.userData.elbowW || 0); if (body.beside && free > 0) {
      body.beside(ELB, W, p); const k = p.fh ? 1 : 0.35, C = body.centre; POLE.set(C.x + ELB.x * ELBOW_OUT, Math.min(W.y + 0.06, Math.max(0.74, W.y - 0.22)), Math.max(C.z + ELB.z * ELBOW_OUT - ELBOW_FRONT, W.z + 0.05)).sub(W).normalize(); E.lerp(POLE, k).normalize();
      // a banana flick turns round an elbow that is up in front of the shoulder and stays there
      const up = racket.userData.banana || 0; if (up > 0.01) { POLE.set(S.x + BANANA[0] * h, Math.max(1.02, S.y + BANANA[1]), S.z + BANANA[2]).sub(W).normalize(); E.lerp(POLE, free * (up + (racket.userData.curl || 0) * 2) / 3).normalize(); } this.want.copy(E);
    } else this.want.set(0, 0, 0);
    // a high ball is hit with forearm and blade lying flat at the height of the shoulder: the elbow goes where that is natural
    const high = racket.userData.high || 0; if (high > 0.02) {
      TOP.copy(S);
      S.y += Math.max(0.1, Math.min(0.42, W.y + 0.07 - S.y)) * high; S.z -= 0.05 * high; { const f = (this.sideK += ((p.fh ? 1 : 0) - this.sideK) * (1 - Math.exp(-dt * 9))), gap = (W.x - S.x) * h, still = Math.max(0, Math.min(1, (W.y - 1.1) / 0.25)); S.x -= h * high * still * (f * Math.max(0, 0.34 - gap) - (1 - f) * Math.max(0, 0.2 + gap)); } const D = Math.min(pole.subVectors(W, S).length(), FORE + UPPER - 0.005), al = (UPPER * UPPER - FORE * FORE + D * D) / (2 * D); pole.normalize(); S.copy(W).addScaledVector(pole, -D);
      swivel(dir, S, W, pole, al, Math.sqrt(Math.max(0, UPPER * UPPER - al * al)), racket.quaternion, h, SMASH.set((0.92 - 1.87 * this.sideK) * h, 0, 0.3).lerp(UPRIGHT.set(-0.12 * h, -0.95, 0.2), (racket.userData.drawn || 0) * this.sideK), this.hinge, false, 0, 1600 * (1 - (racket.userData.drawn || 0)));
      if (this.hinge.lengthSq() < 0.5) this.hinge.copy(dir); else { this.hinge.addScaledVector(pole, -this.hinge.dot(pole)).lerp(dir, 1 - Math.exp(-dt * 45)); this.hinge.addScaledVector(pole, -this.hinge.dot(pole)).normalize(); }
      ELB.copy(S).addScaledVector(pole, al).addScaledVector(this.hinge, Math.sqrt(Math.max(0, UPPER * UPPER - al * al))).sub(W).normalize(); E.lerp(ELB, high).normalize(); dir.set(0, -1, 0).applyQuaternion(HQ); { const k = high * high * (3 - 2 * high); S.lerpVectors(TOP, S, k); }      // and the shoulder with it, bit by bit
    } else { this.hinge.set(0, 0, 0); this.sideK = p.fh ? 1 : 0; }
    const own = racket.userData.elbowW || 0; if (own > 0) E.lerp(racket.userData.elbow, own).normalize();      // a serve says itself where the elbow goes
    if (this.back.lengthSq() < 0.5 || this.back.dot(E) < -0.2) this.back.copy(E); else this.back.lerp(E, 1 - Math.exp(-dt * (26 + 44 * own))).normalize();
    if (this.want.lengthSq() > 0.5) {      // how far paddle and forearm are apart: what is left for the next moment to follow
      if (this.lies.lengthSq() > 0.5) this.want.copy(this.lies); POLE.copy(this.want).negate(); TW.copy(BQ).invert(); ELB.copy(POLE).applyQuaternion(TW); const flat = Math.hypot(ELB.x, ELB.y), off = this.spin + Math.atan2(-ELB.x, ELB.y), turn = Math.atan2(Math.sin(off), Math.cos(off)), f = 1 - Math.exp(-dt * 30), quick = 8 * dt;
      // measured from where the stroke alone would point the paddle, so when that swings round the hand does not have to run after it
      { const cock = COCK + 0.8 * (racket.userData.curl || 0), to = Math.max(-1.6, Math.min(1.6, turn - Math.max(-cock, Math.min(cock, turn)))), k = Math.max(0, Math.min(1, (flat - 0.2) / 0.35)) * (1 - Math.exp(-dt * 35)), most = 14 * dt; this.spin += Math.max(-most, Math.min(most, (to - this.spin) * k)); } this.tilt.slerp(TW.identity(), 1 - Math.exp(-dt * 5)); dir.set(0, 1, 0).applyQuaternion(BQ); const n = AXW.set(0, 0, 1).applyQuaternion(BQ), out = Math.asin(Math.max(-1, Math.min(1, POLE.dot(n)))), most_ = 0.35;
      if (Math.abs(out) > most_) { ELB.crossVectors(n, POLE); if (ELB.lengthSq() > 1e-4) { const a = (Math.abs(out) - most_) * Math.sign(out); this.tilt.premultiply(TW.setFromAxisAngle(ELB.normalize(), -Math.max(-quick, Math.min(quick, a * f)))); } } dir.set(0, -1, 0).applyQuaternion(HQ);
    } else { this.spin *= Math.exp(-dt * 12); this.tilt.slerp(TW.identity(), 1 - Math.exp(-dt * 12)); }
    // never further from the handle than a wrist bends
    E.copy(this.back); const a = dir.angleTo(E), most = 0.9 + (this.serving ? 0.45 * own : 0) + 0.3 * (racket.userData.curl || 0); if (a > most) { E.lerp(dir, (a - most) / a * (1 - own)).normalize(); this.back.copy(E); }
    E.multiplyScalar(FORE).add(W);
    if (body.eye) { pole.subVectors(E, body.eye); const near = pole.length(); if (near < 0.16) E.addScaledVector(pole.setY(Math.min(pole.y, -0.05)).normalize(), 0.16 - near); }      // never right in front of your eyes
    // arms are held apart: whatever the paddle does, the elbow stays out on its own side of the belly
    if (own < 1 && body.beside) for (let i = 0; i < 3; i++) { const b = body.beside(ELB, E, p), more = (0.085 - b) * (1 - own); if (more <= 0) break; E.addScaledVector(ELB, more * 1.15).sub(W).normalize().multiplyScalar(FORE).add(W); }
    // reaching over the table, the elbow stays above it
    if (own < 1) for (let i = 0; i < 3; i++) { const over = Math.max(0, Math.min(1, (1.45 - E.z) / 0.1)) * Math.max(0, Math.min(1, (0.84 - Math.abs(E.x)) / 0.1)) * (1 - own), low = 0.84 - E.y; if (low <= 0 || over <= 0) break; E.y += low * over; E.sub(W).normalize().multiplyScalar(FORE).add(W); }
    // the shoulder is where the body has it and the hand is on the paddle, so the elbow can only go round the line between them. There it takes the place a real arm would give it, near where it was wanted
    // A banana flick has its own elbow, and a serve its own arm, until you are ready again after it
    body.wrist = own < 0.5 ? W : null; const by = (1 - own) * (p.last.serve && p.anim ? Math.max(0, Math.min(1, (p.anim.t - 0.45) / 0.25)) : 1) * (1 - Math.min(1, (racket.userData.banana || 0) * 1.3)); if (by > 0 && body.other) {
      TOP.copy(S); pole.subVectors(W, TOP); const l = pole.length() || 1, D = Math.max(0.2, Math.min(FORE + UPPER - 0.012, l)), al = (UPPER * UPPER - FORE * FORE + D * D) / (2 * D), ht = Math.sqrt(Math.max(0, UPPER * UPPER - al * al)); pole.multiplyScalar(1 / l); TOP.addScaledVector(pole, l - D);
      body.other(OTHER, p); HIP.copy(TOP).add(OTHER).multiplyScalar(0.5); HIP.y -= 0.42; HIP.z += 0.17; chestOf(TOP, OTHER, HIP, h); ELB.subVectors(E, W).normalize();
      swivel(dir, TOP, W, pole, al, ht, HQ, h, ELB, this.out, false, 0, 0, true); if (this.out.lengthSq() < 0.5) this.out.copy(dir); else { this.out.addScaledVector(pole, -this.out.dot(pole)).lerp(dir, 1 - Math.exp(-dt * 40)); this.out.addScaledVector(pole, -this.out.dot(pole)); if (this.out.lengthSq() < 0.01) this.out.copy(dir); this.out.normalize(); }
      ELB.copy(TOP).addScaledVector(pole, al).addScaledVector(this.out, ht); if (by < 1) { E.lerp(ELB, by).sub(W).normalize().multiplyScalar(FORE).add(W); S.lerp(TOP, by); } else { E.copy(ELB); S.copy(TOP); } this.lies.subVectors(E, W).normalize();
    } else { this.out.set(0, 0, 0); this.lies.set(0, 0, 0); }
    // on a serve the arm hangs in the shoulder of the body that makes it, and nothing pulls it out: from there to the hand, with the elbow on the side where the serve has it
    if (own > 0 && racket.userData.shoulder) { TOP.copy(racket.userData.shoulder); pole.subVectors(W, TOP); const D = Math.min(FORE + UPPER - 0.004, Math.max(0.12, pole.length())), al = (UPPER * UPPER - FORE * FORE + D * D) / (2 * D); pole.normalize(); dir.copy(racket.userData.elbowAt).sub(TOP); dir.addScaledVector(pole, -dir.dot(pole)); if (dir.lengthSq() < 1e-6) dir.set(0, -1, 0); dir.normalize();
      ELB.copy(TOP).addScaledVector(pole, al).addScaledVector(dir, Math.sqrt(Math.max(0, UPPER * UPPER - al * al))); E.lerp(ELB, own).sub(W).normalize().multiplyScalar(FORE).add(W); S.lerp(TOP, own); }
    // out of a serve and into the rally the elbow swings round at the speed of an arm, whichever way the two would have it
    { const mid = own > 0.001 && own < 0.999; this.quick += ((mid ? 13 : 60) - this.quick) * (mid ? 1 : 1 - Math.exp(-dt * 6)); ELB.subVectors(E, W).normalize(); if (this.went.lengthSq() > 0.5) { const a = this.went.angleTo(ELB), m = this.quick * Math.max(dt, 0.001); if (a > m) { AXW.crossVectors(this.went, ELB); if (AXW.lengthSq() < 1e-6) AXW.set(0, 1, 0); ELB.copy(this.went).applyAxisAngle(AXW.normalize(), m); E.copy(W).addScaledVector(ELB, FORE); } } this.went.copy(ELB); }
    dir.subVectors(S, E); const u = dir.length() || 1; S.copy(E).addScaledVector(dir, Math.max(0.9, Math.min(1.12, u / UPPER)) * UPPER / u);       // the shoulder gives a little when you reach
    along(this.fore, W, E); this.joint.position.copy(E); this.seen = body.cam ? outOfSight(this.seenAt, S, E, body.cam, h, 1) : S; along(this.upper, E, this.seen); along(this.sleeve, E, this.seen); { const c = body.cam ? clearOf(this.seen, E, body.eye) : 1, o = body.cam ? outside(this.seen, body.cam) : body.afar ? 0 : 1; this.toWide = c * Math.max(o, body.cam ? endOn(this.seen, E, body.eye) : 1); this.toCloth = c * o; }      // a shoulder right beside your eyes is only a blur
    // an arm that sweeps by right in front of your eyes is only a blur to you, and does not hide the ball
    let near = 9; if (body.eye) for (let i = 1; i <= 4; i++) near = Math.min(near, pole.copy(W).lerp(E, i / 4).distanceTo(body.eye)); const see = Math.max(0.12, Math.min(1, (near - 0.14) / 0.12));
    this.clear += (see - this.clear) * (1 - Math.exp(-dt * 40)); for (const m of [this.fore, this.joint]) { m.material.opacity = this.clear; m.material.depthWrite = this.clear > 0.35; } if (this.on) { this.wide = fade(this.upper, this.wide, this.toWide * this.clear * this.clear, dt); this.cloth = fade(this.sleeve, this.cloth, this.toCloth * this.clear ** 3, dt); }
  }
  /** How far the wrist is bent: angle between the forearm and the hand, in degrees. */
  bend(racket) { return dir.set(0, 1, 0).applyQuaternion(racket.quaternion).applyAxisAngle(pole.set(0, 0, 1).applyQuaternion(racket.quaternion), this.grip * this.side).angleTo(pole.subVectors(W, E)) * 57.2958; }
}

const FREE = 22;                   // how quickly the free arm turns
const TOP = v();
const S2 = v(), E2 = v(), W2 = v(), TR = v(), TU = v(), TF = v(), TL = v(), GO = v(), GE = v(), A1 = v(), B1 = v(), TM = new THREE.Matrix4(), TUCK = [[0.13, -0.36, 0.04], [0.07, -0.33, -0.2]];      // where the free hand goes after the throw, from its shoulder: forward, up the trunk, toward the racket side. Two places: in front of the belly, and beside it when the paddle sweeps across there
// In a rally, from its shoulder: forward, up, toward the racket side. It is bent in front of you, balances the swing and comes in as you turn through the ball, as a head camera on a player shows it. wait, drawn back, after the hit
const CLEAR = [-0.2, 0.2], ease = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };      // once the ball is up the paddle is drawn back right where this arm was: on the forehand it drops out of the way first, on the backhand it goes on up. In metres
const PLAY = [[0.36, -0.25, 0.02], [0.44, -0.13, 0.05], [0.25, -0.3, -0.03]], ROOM = 0.105, KEEP = 26;      // ROOM: how far paddle and racket arm stay from it, in metres, KEEP: how quickly it makes way
/** The nearest points of two bones a-b and c-d. o1 on the first, o2 on the second. */
function nearest(a, b, c, d, o1, o2) { let best = 9; for (let i = 0; i <= 8; i++) { S2.copy(a).lerp(b, i / 8); dir.subVectors(d, c); const t = Math.max(0, Math.min(1, pole.subVectors(S2, c).dot(dir) / (dir.lengthSq() || 1))); pole.copy(c).addScaledVector(dir, t); const l = pole.distanceTo(S2); if (l < best) { best = l; o1.copy(S2); o2.copy(pole); } } return best; }
/** Your free arm: holds the ball before your serve, throws it up and gets out of the way of the paddle, and balances you in a rally. */
export class TossHand {
  constructor(scene) {
    const skin = 0xd39a72, mat = new THREE.MeshLambertMaterial({ color: skin, emissive: 0x24120a }); this.hand = ownHand('open', skin); this.fore = limb(FOREARM, skin);
    this.joint = new THREE.Mesh(new THREE.SphereGeometry(0.0374, 22, 16), mat); this.joint.castShadow = true; this.upper = limb(WHOLE, skin, y => (0.92 - y) / 0.42); this.sleeve = limb(SLEEVE, SHIRT); this.upper.castShadow = this.sleeve.castShadow = false; this.top = S2.clone();
    this.hq = new THREE.Quaternion(); this.ed = v(); this.edv = v(); this.was = false; this.parts = [this.hand, this.fore, this.joint, this.upper, this.sleeve]; scene.add(...this.parts); for (const m of this.parts) m.material.transparent = true; this.k = 0; this.t = 9; this.at = v(); this.side = 1; this.low = 1; this.push = v(); this.pushV = v(); this.away = v(); this.go = v(); this.goV = v(); this.set = false; this.wide = 1; this.cloth = 1; this.show(false);
  }
  show(on) { for (const m of this.parts) m.visible = on; if (!on) this.was = this.set = false; }
  /** Where it is in a rally: GO the hand, GE the elbow, TL its shoulder. */
  play(dt, p, body) {
    const h = p.hand; body.other(TL, p); body.across(TR, p).normalize(); TF.set(TR.z * h, 0, -TR.x * h); const c = Math.max(-1, Math.min(1, body.coil || 0)), a = p.fh ? Math.max(0, c) : Math.max(0, c) * 0.4, b = Math.max(0, -c), g = i => PLAY[0][i] + (PLAY[1][i] - PLAY[0][i]) * a + (PLAY[2][i] - PLAY[0][i]) * b;
    TW.setFromUnitVectors(FWD, TF); GO.set(g(2) * h, g(1), g(0)); if (!this.set) { this.go.copy(GO); this.goV.set(0, 0, 0); this.set = true; } for (let i = 0, m = Math.ceil(dt / 0.004), s = dt / m; i < m; i++) { dir.subVectors(GO, this.go).multiplyScalar(196).addScaledVector(this.goV, -28); this.goV.addScaledVector(dir, s); this.go.addScaledVector(this.goV, s); }
    GO.copy(TL).addScaledVector(TF, this.go.z).addScaledVector(TR, this.go.x * h); GO.y += this.go.y;
    { const over = Math.max(0, Math.min(1, (1.5 - GO.z) / 0.12)) * Math.max(0, Math.min(1, (0.88 - Math.abs(GO.x)) / 0.12)); GO.y += Math.max(0, 0.87 - GO.y) * over; }      // it rests above the table, not in it
    dir.subVectors(GO, TL); const D = Math.min(FORE + UPPER - 0.02, Math.max(0.2, dir.length())), al = (UPPER * UPPER - FORE * FORE + D * D) / (2 * D); dir.normalize(); GO.copy(TL).addScaledVector(dir, D); AXW.set(0, -1, 0).addScaledVector(TR, -0.55).addScaledVector(TF, -0.25); AXW.addScaledVector(dir, -AXW.dot(dir)).normalize(); GE.copy(TL).addScaledVector(dir, al).addScaledVector(AXW, Math.sqrt(Math.max(0, UPPER * UPPER - al * al)));
  }
  /** hold: the ball lies in it. ball: where the ball is, r: how big it is drawn. */
  update(dt, hold, ball, r, p, body, on) {
    const h = p.hand; const B = body.trunk; if (hold) { this.t = 0; this.low = B ? 0 : 1; this.at.set(ball.x, ball.y - r - 0.0125, ball.z); } else this.t += dt;
    this.k = Math.max(0, Math.min(1, this.k + (hold || this.t < 0.1 ? dt / 0.4 : -dt / 0.22))); if (!hold && (!B || !p.waiting && p.anim.t > 0.3)) this.low = Math.min(1, this.low + dt / 0.35); if (!on) { this.show(false); return; }
    this.show(true); if (h !== this.side) { this.side = h; this.hand.scale.x = h; }
    this.play(dt, p, body); const k = this.k * this.k * (3 - 2 * this.k), clear = hold ? 0 : ease(B ? (this.t - 0.03) / 0.2 : this.t / 0.17) * (1 - ease((this.t - 0.5) / 0.35)), up = (B ? 0.05 : 0.1) * (1 - Math.exp(-this.t / 0.045)) + (B ? CLEAR[0] : CLEAR[1]) * clear, z = p.home, low = this.low * this.low * (3 - 2 * this.low), f = body.side, free = (1 - k) * low;      // free: how much of it is the arm of the rally
    pole.copy(GO); S2.set(body.x - h * 0.2, 1.22 + body.dip * 2 - 0.15 * f, z + 0.4 - 0.25 * f).lerp(TL, free); const TS = A1.copy(TL);
    // after the throw you fold that arm in front of your belly, out of the way of the racket, and take it up again when the serve is over
    const fold = B && this.low < 1; if (fold) { TR.subVectors(B.S, B.L).normalize(); TU.copy(B.S).add(B.L).multiplyScalar(0.5).sub(B.hip); TU.addScaledVector(TR, -TU.dot(TR)).normalize(); TF.crossVectors(TU, TR).multiplyScalar(h); TL.copy(B.L); const o = Math.max(0, Math.min(1, B.way * 1.6)), g = i => TUCK[0][i] + (TUCK[1][i] - TUCK[0][i]) * o; dir.copy(TL).addScaledVector(TF, g(0)).addScaledVector(TU, g(1)).addScaledVector(TR, g(2)); pole.lerp(dir, 1 - low); }
    this.hand.position.copy(pole).lerp(dir.set(this.at.x, this.at.y + up, this.at.z), k).add(this.push); if (!B) this.hand.position.y += CLEAR[1] * clear * (1 - k);
    // the arm comes from the free shoulder; the hand points along it, palm up. Side-on, on the forehand, it lies along the end line
    { const rise = (B ? CLEAR[0] : CLEAR[1]) * clear; E2.set(body.x - h * (0.62 - 0.35 * f), 0.9 + 0.05 * k - 0.06 * f + rise, z + 0.2 - 0.36 * f); if (body.left && f > 0.3) { S2.lerp(body.left, f * (1 - free)); E2.lerp(dir.copy(this.at).lerp(S2, 0.62).setY(Math.min(this.at.y, S2.y) - 0.04 + rise), f); } E2.sub(this.hand.position); E2.setY((0.9 + rise - this.hand.position.y) * 0.6 * (1 - f) + (E2.y - 0.03) * f).normalize(); }
    this.hand.rotation.set(0, Math.PI + (0.7 + 0.22 * f) * Math.atan2(E2.x, E2.z), 0); W2.set(0, -0.004, -0.052).applyQuaternion(this.hand.quaternion).add(this.hand.position); E2.multiplyScalar(FORE).add(W2);
    if (fold && k < 1) {      // the elbow hangs beside you, and the hand goes on from the forearm
      const j = (1 - k) * (1 - low); dir.subVectors(W2, TL); const D = Math.min(FORE + UPPER - 0.01, Math.max(0.1, dir.length())), a = (UPPER * UPPER - FORE * FORE + D * D) / (2 * D), q = Math.sqrt(Math.max(0, UPPER * UPPER - a * a)); dir.normalize(); AXW.copy(TU).multiplyScalar(-0.5).addScaledVector(TR, -0.5).addScaledVector(TF, -0.7); AXW.addScaledVector(dir, -AXW.dot(dir)).normalize(); ELB.copy(TL).addScaledVector(dir, a).addScaledVector(AXW, q); E2.lerp(ELB, j).sub(W2).normalize();
      dir.copy(E2).negate(); AXW.copy(TU).addScaledVector(TF, -0.5); AXW.addScaledVector(dir, -AXW.dot(dir)).normalize(); ELB.crossVectors(AXW, dir); this.hand.quaternion.slerp(TW.setFromRotationMatrix(TM.makeBasis(ELB, AXW, dir)), j); W2.set(0, -0.004, -0.052).applyQuaternion(this.hand.quaternion).add(this.hand.position); E2.multiplyScalar(FORE).add(W2); S2.lerp(TL, j); }
    if (free > 0) {      // relaxed: the fingers go on from the forearm, the palm looks in and down
      ELB.copy(GE).add(this.push); if (!B) ELB.y += CLEAR[1] * clear; E2.lerp(ELB, free).sub(W2).normalize(); dir.copy(E2).negate(); body.across(AXW, p).normalize().multiplyScalar(0.8); AXW.y -= 0.6; AXW.addScaledVector(dir, -AXW.dot(dir)).normalize(); ELB.crossVectors(AXW, dir); this.hand.quaternion.slerp(TW.setFromRotationMatrix(TM.makeBasis(ELB, AXW, dir)), free); W2.set(0, -0.004, -0.052).applyQuaternion(this.hand.quaternion).add(this.hand.position); E2.multiplyScalar(FORE).add(W2); S2.lerp(TS, free); }
    // hand and elbow have weight too: they swing round to where they should be, whatever else changes
    if (!this.was) { this.hq.copy(this.hand.quaternion); this.ed.subVectors(E2, W2).normalize(); this.edv.set(0, 0, 0); this.was = true; }
    else { this.hq.slerp(this.hand.quaternion, 1 - Math.exp(-dt * 26)); this.hand.quaternion.copy(this.hq); dir.subVectors(E2, W2).normalize(); for (let i = 0, m = Math.ceil(dt / 0.004), s = dt / m; i < m; i++) { AXW.subVectors(dir, this.ed).multiplyScalar(FREE * FREE).addScaledVector(this.edv, -2 * FREE); this.edv.addScaledVector(AXW, s); this.ed.addScaledVector(this.edv, s); } W2.set(0, -0.004, -0.052).applyQuaternion(this.hand.quaternion).add(this.hand.position); E2.copy(this.ed).normalize().multiplyScalar(FORE).add(W2); }
    this.top.copy(S2); along(this.fore, W2, E2); this.joint.position.copy(E2); dir.subVectors(S2, E2); const u = dir.length() || 1; TL.copy(E2).addScaledVector(dir, Math.max(0.92, Math.min(1.12, u / UPPER)) * UPPER / u); if (body.cam) TL.copy(outOfSight(A1, TL, E2, body.cam, h, -1)); along(this.upper, E2, TL); along(this.sleeve, E2, TL);
    { const c = body.cam ? clearOf(TL, E2, body.eye) : 1, o = body.cam ? outside(TL, body.cam) : body.afar ? 0 : 1; this.wide = fade(this.upper, this.wide, c * Math.max(o, body.cam ? endOn(TL, E2, body.eye) : 1), dt); this.cloth = fade(this.sleeve, this.cloth, c * o, dt); let n = 9; if (body.eye) for (let i = 0; i <= 4; i++) n = Math.min(n, dir.copy(this.hand.position).lerp(E2, i / 4).distanceTo(body.eye)); const see = Math.max(0.12, Math.min(1, (n - 0.15) / 0.15)); for (const m of [this.hand, this.fore, this.joint]) m.material.opacity = see; }
    // paddle and racket arm never go through it. It makes way on the side where it is, and comes back when there is room
    { const P = body.swing, H = body.hand; GO.set(0, 0, 0); if (P && H && !hold) { TR.copy(this.hand.position).addScaledVector(this.ed, -0.06); const l = nearest(P.pos, H, TR, E2, A1, B1), near = A1.distanceTo(P.pos), need = ROOM + 0.05 * Math.max(0, 1 - near / 0.1), g = need - l; B1.sub(A1); if (this.away.lengthSq() < 0.5 || l > need + 0.03) this.away.copy(B1).normalize(); else if (l > 0.02) this.away.lerp(B1.normalize(), 1 - Math.exp(-dt * 12)).normalize(); this.away.y -= 0.02; if (g > 0) GO.copy(this.push).addScaledVector(this.away, g); else GO.copy(this.push).multiplyScalar(Math.max(0, 1 + g / 0.08)); GO.clampLength(0, 0.26); }
      for (let i = 0, m = Math.ceil(dt / 0.004), s = dt / m; i < m; i++) { dir.subVectors(GO, this.push).multiplyScalar(KEEP * KEEP).addScaledVector(this.pushV, -2 * KEEP); this.pushV.addScaledVector(dir, s); this.push.addScaledVector(this.pushV, s); } }
  }
}

/** The rest of you. You do not see it, but its shadow lies on the floor under your arms: chest, hips, head and legs, where the arms say they are. */
export class OwnShade {
  constructor(scene) {
    const mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), part = (r, end = r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(end, r, 1, 12).translate(0, 0.5, 0), mat); m.castShadow = true; this.group.add(m); return m; }; this.group = new THREE.Group(); scene.add(this.group);
    this.trunk = part(0.13, 0.16); this.chest = part(0.07); this.neck = part(0.05); this.arms = [part(0.045), part(0.045)]; this.legs = [0, 1].map(() => [part(0.06, 0.075), part(0.045, 0.058)]); this.head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 10), mat); this.head.castShadow = true; this.group.add(this.head); this.S = v(); this.L = v(); this.H = v(); this.E = v(); this.feet = [v(), v()]; this.fresh = true;
  }
  update(dt, p, body, serve, arm, free) {
    const w = serve && serve.w > 0 ? serve.w : 0, h = p.hand; body.across(TR, p).normalize(); TF.set(TR.z * h, 0, -TR.x * h); const k = this.fresh ? 1 : 1 - Math.exp(-dt * 22);
    S2.copy(arm.top); W2.copy(free.top); E2.copy(S2).add(W2).multiplyScalar(0.5).addScaledVector(TF, -0.2).setY(0.9 + body.knee - 0.02); GE.copy(E2).addScaledVector(TF, 0.24).setY((S2.y + W2.y) / 2 + 0.24);
    if (w) { S2.lerp(serve.S, w); W2.lerp(serve.L, w); E2.lerp(serve.hip, w); GE.lerp(serve.eye, w); }
    this.S.lerp(S2, k); this.L.lerp(W2, k); this.H.lerp(E2, k); this.E.lerp(GE, k); TL.copy(this.S).add(this.L).multiplyScalar(0.5); along(this.trunk, this.H, TL); this.trunk.scale.z = 0.75; along(this.chest, this.L, this.S); along(this.neck, TL, this.E); along(this.arms[0], arm.elbow, arm.top); along(this.arms[1], free.joint.position, free.top); this.head.position.copy(this.E);
    TU.subVectors(this.S, this.L).setY(0).normalize(); for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, F = this.feet[i]; GO.copy(this.H).addScaledVector(TU, s * 0.24).setY(0.04); F.lerp(GO, this.fresh ? 1 : 1 - Math.exp(-dt * 10)); GO.copy(this.H).addScaledVector(TU, s * 0.09); A1.copy(GO).add(F).multiplyScalar(0.5).addScaledVector(TF, 0.13); along(this.legs[i][0], A1, GO); along(this.legs[i][1], F, A1); }
    this.fresh = false;
  }
}
const FWD = v(0, 0, 1);
