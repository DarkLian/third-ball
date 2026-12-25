import * as THREE from 'three';
import { makeRacket, RacketPose, aboveTable } from './racket.js';
import { ServePose } from './serves.js';
import { gripHand, openHand, WRIST } from './hands.js';
import { Spirit } from './spirit.js';

const V = () => new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const tmp = V(), tmp2 = V(), mid = V(), q = new THREE.Quaternion();
const damp = (c, t, r, dt) => c + (t - c) * (1 - Math.exp(-r * dt));

function limb(r0, r1, mat) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, 1, 14, 1), mat);
  m.castShadow = true; return m;
}
/** Arm segment with muscle shape: radii along its length from a to b. */
function sculpted(radii, mat) {
  const pts = [new THREE.Vector2(0.001, -0.5)]; const c = new THREE.SplineCurve(radii.map((r, i) => new THREE.Vector2(r, i / (radii.length - 1) - 0.5)));
  pts.push(...c.getPoints(18), new THREE.Vector2(0.001, 0.5));
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), mat); m.castShadow = true; return m;
}
const UPPER = 0.295, FORE = 0.265, ARM = UPPER + FORE - 0.006;
function between(m, a, b) {
  tmp.subVectors(b, a); const l = tmp.length() || 1e-4;
  m.position.addVectors(a, b).multiplyScalar(0.5);
  m.scale.set(1, l, 1);
  m.quaternion.setFromUnitVectors(UP, tmp.multiplyScalar(1 / l));
}
/** Two-bone IK. hint is the direction the joint bends toward. keep: the bend from the last frame, so it can only swing round, not flip. */
function joint(a, b, l1, l2, hint, out, keep, k) {
  tmp.subVectors(b, a); let d = tmp.length();
  const s = Math.max(1, d / (l1 + l2 - 0.002)); l1 *= s; l2 *= s;
  tmp.multiplyScalar(1 / (d || 1));
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * (d || 1)), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  tmp2.copy(hint).addScaledVector(tmp, -hint.dot(tmp));
  if (keep) {
    if (keep.lengthSq() === 0) keep.copy(tmp2);
    keep.addScaledVector(tmp, -keep.dot(tmp)).normalize(); const w = Math.min(1, tmp2.length() * 1.6); tmp2.normalize();
    if (keep.dot(tmp2) < -0.95) tmp2.x += 0.3;
    keep.lerp(tmp2, k * w).normalize(); tmp2.copy(keep);
  } else tmp2.normalize();
  return out.copy(a).addScaledVector(tmp, x).addScaledVector(tmp2, h);
}

/** Body part turned on a lathe from [radius, height] pairs, flattened front to back. */
function turned(points, depth, mat, seg = 32) {
  const c = new THREE.SplineCurve(points.map(p => new THREE.Vector2(p[0], p[1])));
  const m = new THREE.Mesh(new THREE.LatheGeometry(c.getPoints(points.length * 5), seg), mat); m.scale.z = depth; m.castShadow = true; return m;
}
const BENDS = 0.75;      // radians: how far a wrist bends without effort
const NECK = 1.35, HEAD_V = 8, HEAD_W = 24;      // radians from straight ahead, radians a second, and how quickly it follows
const HIT = 0.47;      // from shoulder to wrist at the hit of a serve, at most: the elbow is still bent
const FOLD = 80 / 57.3;      // and how far the wrist bends there before they step nearer
const STAND = { fh: [0.68, 0.3], bh: [-0.3, 0.35] };      // where the body is for a stroke: the ball is this far out to the racket side, and this far in front. A forehand is hit beside the body, a backhand before it
const HIP = 0.082, THIGH = 0.43, SHIN = 0.42;
const EDGE_Z = 1.37 + 0.19, EDGE_X = 0.7625 + 0.24;      // the hips stay outside this, so nobody ever stands in the table
const CHEST = [[0.2, 0.07], [0.3, 0.09], [0.42, 0.1], [0.52, 0.06]];    // height up the trunk, half its depth
/** Push a body position out of the table: back over the end line, or out to the side for someone standing beside it. */
function outside(p, d, beside) {
  const dz = EDGE_Z + d * p.z, dx = EDGE_X - Math.abs(p.x);      // d * z is negative on the robot's own side
  if (dz <= 0 || dx <= 0) return;
  if (beside) p.x += Math.sign(p.x || 1) * dx; else p.z -= d * dz;
}

export class RobotFigure {
  constructor(scene, dir) {
    this.dir = dir;                    // facing direction in z
    this.hand = -dir;                  // right-handed: far robot's right is -x
    this.group = new THREE.Group(); scene.add(this.group);
    const shell = this.shell = new THREE.MeshStandardMaterial({ color: 0xe9ecee, roughness: 0.28, metalness: 0.05 });
    const dark = this.dark = new THREE.MeshStandardMaterial({ color: 0x20252a, roughness: 0.42, metalness: 0.45 });
    const accent = this.accent = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.08 });
    const sole = this.sole = new THREE.MeshStandardMaterial({ color: 0xf2f3f4, roughness: 0.7 });
    const glow = this.glow = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.mats = [shell, dark, accent, sole];
    const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; this.group.add(m); return m; };

    this.torso = new THREE.Group(); this.group.add(this.torso);
    const part = (m, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); m.castShadow = true; this.torso.add(m); return m; };
    const solid = (geo, mat, x, y, z) => part(new THREE.Mesh(geo, mat), x, y, z);
    // chest: narrow waist, broad shoulders
    part(turned([[0.001, 0.175], [0.086, 0.18], [0.108, 0.225], [0.138, 0.3], [0.158, 0.375], [0.158, 0.425], [0.132, 0.478], [0.08, 0.512], [0.047, 0.522]], 0.7, shell));
    part(turned([[0.1235, 0.253], [0.1385, 0.285], [0.1525, 0.325]], 0.715, accent));                         // shirt stripe
    this.light = solid(new THREE.CylinderGeometry(0.021, 0.021, 0.012, 22), glow, 0, 0.392, 0.1115); this.light.rotation.x = Math.PI / 2 - 0.12;  // chest light
    solid(new THREE.CapsuleGeometry(0.045, 0.1, 6, 14), dark, 0, 0.37, -0.092).scale.set(1.35, 1, 0.55);       // battery pack
    // waist: three flexible rings
    part(turned([[0.07, 0.035], [0.083, 0.05], [0.083, 0.07], [0.073, 0.082], [0.082, 0.096], [0.082, 0.116], [0.073, 0.128], [0.084, 0.142], [0.086, 0.165], [0.08, 0.19]], 0.78, dark, 26));
    // hips and shorts
    part(turned([[0.001, 0.058], [0.09, 0.052], [0.112, 0.015], [0.124, -0.045], [0.118, -0.075], [0.001, -0.088]], 0.78, dark));
    part(turned([[0.1, 0.062], [0.105, 0.045], [0.103, 0.03]], 0.79, shell));
    part(turned([[0.043, 0.51], [0.036, 0.54], [0.04, 0.585], [0.036, 0.6]], 1, dark, 18));

    this.head = new THREE.Group(); this.group.add(this.head);
    const hp = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; this.head.add(m); return m; };
    hp(new THREE.SphereGeometry(0.098, 34, 26), shell, 0, 0.012, -0.006).scale.set(0.93, 1.1, 1.06);
    hp(new THREE.SphereGeometry(0.06, 24, 16), shell, 0, -0.058, 0.03).scale.set(1.02, 0.72, 1.05);           // jaw
    hp(new THREE.SphereGeometry(0.094, 32, 20, 0.35, Math.PI - 0.7, 1.0, 1.02), dark, 0, 0.008, 0.012).scale.set(0.95, 1, 1.06);
    hp(new THREE.CapsuleGeometry(0.0085, 0.1, 4, 10), accent, 0, 0.114, -0.012).rotation.x = Math.PI / 2;      // crest
    this.eyes = [-1, 1].map(s => { const e = hp(new THREE.SphereGeometry(0.0135, 14, 10), glow, s * 0.034, 0.014, 0.106); e.scale.set(1.25, 1, 0.4); e.rotation.y = s * 0.33; e.castShadow = false; return e; });
    for (const s of [-1, 1]) hp(new THREE.CylinderGeometry(0.028, 0.031, 0.018, 20), accent, s * 0.092, 0.006, -0.004).rotation.z = Math.PI / 2;

    const arm = () => ({ s: add(new THREE.SphereGeometry(0.057, 22, 16), accent), up: null, e: add(new THREE.SphereGeometry(0.0345, 16, 12), dark), lo: null, h: add(new THREE.SphereGeometry(0.0235, 14, 12), dark), S: V(), E: V(), H: V(), keep: V() });
    this.arm = arm(); this.arm2 = arm();
    for (const a of [this.arm, this.arm2]) { a.up = sculpted([0.038, 0.047, 0.046, 0.039, 0.033, 0.031], shell); a.lo = sculpted([0.031, 0.040, 0.040, 0.033, 0.026, 0.0225], shell);
      a.cuff = sculpted([0.0255, 0.0285, 0.0285, 0.0255], accent); this.group.add(a.up, a.lo, a.cuff); }
    const leg = s => {
      const l = { side: s, up: sculpted([0.058, 0.074, 0.073, 0.063, 0.052, 0.045], shell), lo: sculpted([0.041, 0.051, 0.054, 0.046, 0.035, 0.029, 0.028], shell), k: add(new THREE.SphereGeometry(0.046, 18, 14), dark), cap: add(new THREE.SphereGeometry(0.036, 16, 12), accent), a: add(new THREE.SphereGeometry(0.031, 14, 10), dark), j: add(new THREE.SphereGeometry(0.062, 16, 12), dark), H: V(), K: V(), F: V(), from: V(), to: V(), t: 1 };
      this.group.add(l.up, l.lo);
      const shoe = l.shoe = new THREE.Group(); this.group.add(shoe);
      const piece = (r, len, mat, y, z, sx, sy) => { const g = new THREE.CapsuleGeometry(r, len, 6, 16); g.rotateX(Math.PI / 2); const m = new THREE.Mesh(g, mat); m.position.set(0, y, z); m.scale.set(sx, sy, 1); m.castShadow = true; shoe.add(m); };
      piece(0.046, 0.15, sole, 0.013, 0.045, 1, 0.3); piece(0.043, 0.135, accent, 0.036, 0.04, 0.98, 0.62); piece(0.036, 0.04, accent, 0.056, 0.002, 1, 0.95);
      return l;
    };
    this.legs = [leg(-1), leg(1)];
    this.racket = makeRacket(); this.group.add(this.racket);
    const glove = new THREE.MeshStandardMaterial({ color: 0x4a525a, roughness: 0.55, metalness: 0.2 });
    this.racket.add(gripHand(glove));
    this.palm = openHand(glove); this.group.add(this.palm); this.hold = 0; this.B = V();
    this.pose = new RacketPose(dir, false); this.serve = new ServePose(); this.sk = 0; this.stance = 0; this.fh = true; this.chosen = false;
    this.bx = 0; this.bz = -dir * 2.2; this.over = 0; this.lean = 0; this.twist = 0; this.crouch = 0; this.lift = 0; this.yaw = 0; this.bk = 0; this.swivel = this.spin = 0; this.beside = 0.3; this.behind = 0.4; this.tip = new THREE.Quaternion();
    this.err = V(); this.last = V(); this.lastQ = new THREE.Quaternion(); this.errQ = new THREE.Quaternion(); this.push = V(); this.fresh = true; this.turned = false; this.headV = 0;
    this.spirit = new Spirit(dir > 0 ? 3 : 5); this.act = 0; this.hop = 0; this.whirl = 0; this.jig = V(); this.gone = V(); this.air = false; this.headTip = new THREE.Quaternion();
    this.look = new THREE.Vector3(0, 1, 0); this.hint = new THREE.Vector3(this.hand * 0.5, -1, 0); this.base = this.hint.clone();      // which way the elbow goes: by itself, and as it is best for the wrist
    this.P = V().set(0, 0, this.bz); this.v = V(); this.A = V(); this.G = V().copy(this.P); this.T = 0.4; this.carry = 1; this.sway = V(); this.sink = 0; this.clear = 0; this.closer = V();
    for (const l of this.legs) { l.F.set(l.side * 0.2, 0, this.bz); l.to.copy(l.F); l.from.copy(l.F); l.rest = 1; l.dur = 0.2; l.h = 0.03; l.yaw = l.y0 = 0; }
  }
  setLook(r) {
    this.accent.color.setHex(r.color);
    this.glow.color.setHex(r.color).lerp(new THREE.Color(1, 1, 1), r.dark ? 0.05 : 0.35);
    this.shell.color.setHex(r.dark ? 0x23282e : 0xe9ecee); this.shell.metalness = r.dark ? 0.6 : 0.05; this.shell.roughness = r.dark ? 0.3 : 0.28;
  }
  /** Soft studio reflections, so the shell reads as a solid shape instead of a flat colour. */
  setReflections(tex) { for (const m of this.mats) { m.envMap = tex; m.envMapIntensity = 0.55; m.needsUpdate = true; } }
  setVisible(v) { this.group.visible = v; }

  /** life: what is going on, see Spirit. Without it they only play. */
  update(dt, ctl, ball, tc, holding, mood, life = null) {
    const Y = this.spirit, J = Y.now; if (life) Y.update(dt, life); const act = this.act = life ? Y.weight * (1 - this.sk) : 0, toes = life ? Y.bounce * (1 - this.sk) * (tc > 0 && tc < 0.3 ? tc / 0.3 : 1) : 0;
    const d = this.dir, hand = this.hand;
    // body follows the racket so the arm stays natural
    // forehand or backhand: chosen once for each ball by the side it is coming to
    // a forehand needs the ball out to the side, not in front of the body: otherwise it is a backhand. They have made up their own mind about that, see choosePlan
    if (tc <= 0 && ctl.anim.t > 0.3) this.chosen = false;
    else if (tc > 0 && !this.chosen) { this.chosen = true; this.fh = ctl.plan ? ctl.plan.fh : (ctl.strike.x - this.bx) * hand > (this.fh ? 0.14 : 0.22); }
    const plan = ctl.plan, trick = ctl.anim.t < 0.3 ? ctl.last.trick : tc > 0 && tc < 0.75 && plan ? plan.trick : '';
    // behind the back: the body goes to the far side of the ball and in front of it, and the arm wraps round
    this.bk = damp(this.bk, trick === 'behind' ? 1 : 0, 9, dt); if (trick === 'behind') this.fh = false;
    const G0 = STAND[this.fh ? 'fh' : 'bh'], off = this.beside = damp(this.beside, (!this.chosen ? 0.3 : G0[0]) * (1 - this.bk) - 0.33 * this.bk, tc > 0 ? 30 : 7, dt), back = this.behind = damp(this.behind, (!this.chosen ? 0.4 : G0[1]) - 0.58 * this.bk, tc > 0 ? 30 : 7, dt);
    // serving: a scripted motion around the real contact point, blended in at the start and out after the follow-through
    const sv = ctl.sv, P = this.serve, on = sv.on && sv.tc > -0.24;
    const sx = sv.tossed ? ctl.sb.x : ball.x;
    if (!sv.on || !sv.tossed) this.closer.set(0, 0, 0); else if (sv.tc > 0) this.stepIn(sv, sx);
    if (sv.on) P.update(sv.style, sv.tc, sx, sv.h, -d * 1.56, sv.sh, d);
    this.sk = on ? Math.min(1, this.sk + dt * 4) : Math.max(0, this.sk - dt * 4.5);
    const sk = this.sk * this.sk * (3 - 2 * this.sk);
    // The body goes to where the ball will be, not after the racket: it speeds up, slows down and arrives as the ball does
    const G = this.G, coming = !on && tc > 0 && this.chosen;
    if (on) G.set(sx - hand * P.off, 0, -d * (1.56 + P.back)).add(this.closer);
    else if (coming) G.set(ctl.strike.x - hand * off, 0, ctl.strike.z - d * back);
    else G.set(ctl.x - hand * off, 0, ctl.z - d * back);
    const party = life && Y.party; if (party) { this.aside ||= Math.sign(this.P.x) || 1; G.set(this.aside * 1.5, 0, -d * 1.95); } else this.aside = 0;
    const beside = EDGE_Z + d * this.P.z > 0.001; outside(G, d, beside && Math.abs(G.x) > 0.8);
    const T = this.T = coming ? Math.max(0.13, tc - 0.03) : party ? 0.9 : on ? 0.3 : ctl.anim.t < 0.25 ? 0.5 : 0.36;
    for (const k of ['x', 'z']) { const v = this.v[k], a = 6 * (G[k] - this.P[k]) / (T * T) - 4 * v / T; this.A[k] = a; }
    const al = this.A.length(), am = 75; if (al > am) this.A.multiplyScalar(am / al);
    this.v.addScaledVector(this.A, dt); const vl = this.v.length(); if (vl > 6.2) this.v.multiplyScalar(6.2 / vl);
    this.P.addScaledVector(this.v, dt); tmp.copy(this.P); outside(this.P, d, beside);
    if (this.P.x !== tmp.x) this.v.x = 0; if (this.P.z !== tmp.z) this.v.z = 0;
    this.bx = this.P.x; this.bz = this.P.z;
    // between shots the racket is carried by the body; for the stroke itself it is exactly where the physics has it
    this.carry = damp(this.carry, on || (tc > 0 && tc < 0.17) || ctl.anim.t < 0.16 ? 0 : 1, tc > 0 && tc < 0.17 ? 22 : 9, dt);
    this.pose.ax = (this.bx + hand * off - ctl.x) * this.carry; this.pose.az = (this.bz + d * back - ctl.z) * this.carry;
    const kind = ctl.last.kind;
    // short ball: up to the edge, never past it, and the upper body leans over the table instead
    this.over = damp(this.over, Math.abs(this.bx) < EDGE_X + 0.02 ? Math.min(1, Math.max(0, (EDGE_Z - 0.4 - Math.abs(ctl.z)) / 0.55)) * (on ? 0 : 1) : 0, 13, dt);
    this.pose.updateBot(dt, ctl, hand, this.fh, plan, tc, 1 - 0.6 * this.bk);
    this.pose.apply(this.racket);
    if (sk > 0) { this.racket.position.lerp(P.pos, sk); this.racket.quaternion.slerp(P.q, sk); }
    if (sk < 0.5) aboveTable(this.racket.position, ctl.meet.on ? ctl.meet.y : ctl.anim.t < 0.05 ? ctl.anim.hy : 9);
    this.noJumps(Math.max(dt, 0.002));

    // the body coils with the wind-up and uncoils through the ball; harder shots use more of it
    const load = sv.on ? 0 : this.pose.load, go = sv.on ? 0 : this.pose.go, eff = plan && tc > 0 ? Math.min(1, 0.35 + plan.S / 16) : 0.7, swing = go;
    this.lean = damp(this.lean, 0.3 + swing * 0.12 + Math.max(0, 1.6 - Math.abs(ctl.z)) * 0.25, 10, dt);
    this.crouch = damp(this.crouch, 0.13 + (tc > 0 ? 0.03 : 0) + mood * -0.06 + Math.max(0, 0.9 - ctl.y) * 0.6, 8, dt);
    this.twist = damp(this.twist, hand * d * ((this.fh ? 1 : -0.7) * eff * (load * 0.95 - go * 0.6) + 0.12 * (this.fh ? 1 : -1)) * (1 - this.bk) + hand * d * 0.95 * this.bk, 17, dt);
    // turn > 0 brings the chest round to the racket side. The feet follow it only when serving.
    this.stance = hand * d * P.turn * sk + this.twist * 0.35 * (1 - sk) * (1 - act) + this.turnRound(J.whirl * act);
    const crouch = this.crouch + (P.crouch - this.crouch) * sk, lean = this.lean + (P.lean - this.lean) * sk, twist = this.twist + (hand * d * P.turn - this.twist) * sk;
    const mix = (a, b) => a + (b - a) * act, turn = mix(twist, -J.twist) + this.whirl; this.hop = J.hop * act;
    const py = 0.9 - mix(crouch * (1 - this.over) + load * 0.05 * eff, J.low) - this.sink + this.hop + toes * 0.016;
    // the hips sway over feet that stand, or the feet go with them (jig)
    { const c = Math.cos(this.stance), s = Math.sin(this.stance), k = d * act, x = J.gx * k, z = J.gz * k; this.jig.set(x * c + z * s, 0, z * c - x * s); const a = J.sx * k + (life ? Y.rock * 0.012 * (1 - this.sk) * (tc > 0 && tc < 0.3 ? tc / 0.3 : 1) : 0), b = J.sz * k; this.gone.set(a * c + b * s, 0, b * c - a * s); }
    this.torso.position.set(this.bx + this.jig.x + this.gone.x, py, this.bz + this.jig.z + this.gone.z);
    this.torso.rotation.set(mix(lean + this.over * 0.6, J.lean), d > 0 ? turn : Math.PI + turn, J.side * act, 'YXZ');
    this.torso.updateMatrix();
    // arms do not stretch: if the racket is out of reach the trunk leans over from the hips, and only what is left moves the hips
    const A = this.arm;
    A.H.copy(WRIST).applyQuaternion(this.racket.quaternion).add(this.racket.position);
    const Q = this.torso.quaternion, sway = this.sway, tilt = () => { const l = sway.length(); if (l > 1e-4) Q.premultiply(q.setFromAxisAngle(tmp3.set(sway.z / l, 0, -sway.x / l), l)); this.torso.updateMatrix(); };
    const near = on || ctl.anim.t < 0.05 ? 1 : tc > 0 ? 1 - ease((tc - 0.01) / 0.17) : 0;       // a wind-up may be cut short by the arm, the hit may not
    q2.copy(Q); tilt(); tmp.set(-0.2, 0.44, 0).applyMatrix4(this.torso.matrix); tmp2.subVectors(A.H, tmp);
    const far = tmp2.length() - ARM * 0.95; if (far < 0 || near < 0.02) sway.multiplyScalar(Math.exp(-dt * 6 * (near < 0.02 ? 1 : Math.min(1, -far / 0.06))));
    if (far > 0) { tmp2.y = 0; const l = tmp2.length(); if (l > 0.01) sway.addScaledVector(tmp2, far / l / 0.44 * (1 - Math.exp(-dt * 34 * near))); const m = sway.length(); if (m > 0.6) sway.multiplyScalar(0.6 / m); }
    Q.copy(q2); tilt();
    tmp.set(-0.2, 0.44, 0).applyMatrix4(this.torso.matrix).add(this.push); tmp2.subVectors(A.H, tmp); const more = tmp2.length() - ARM;
    if (more > 0 && near > 0.02) this.push.addScaledVector(tmp2, more / tmp2.length() * (1 - Math.exp(-dt * 150 * near * near * near))); else if (near < 0.02) this.push.multiplyScalar(Math.exp(-dt * 7));
    else if (on && more < 0) { const k = Math.exp(-dt * 6 * Math.min(1, -more / 0.06)); this.push.x *= k; this.push.z *= k; }      // a server who had to hurry back stands up straight again before the toss
    this.torso.position.add(this.push); this.torso.position.y = Math.min(0.95, Math.max(0.42, this.torso.position.y)); this.torso.updateMatrix();
    outside(this.torso.position, d, beside); if (this.over > 0.01) this.torso.position.y = Math.max(this.torso.position.y, Math.min(py, 0.5 + 0.38 * Math.min(1, this.over * 2.5))); this.torso.updateMatrix();
    // whatever the table edge took away is made up by leaning further
    for (let i = 0; i < 4 && this.over > 0.01; i++) {
      tmp.set(-0.2, 0.44, 0).applyMatrix4(this.torso.matrix); const m = tmp.distanceTo(A.H) - ARM; if (m <= 0.002) break;
      this.torso.rotation.x = Math.min(1.25, this.torso.rotation.x + m * 1.8); this.torso.updateMatrix();
    }

    // reaching for a low ball at the end line: the chest stays clear of the table edge
    let out = 0; for (let i = 0; i < 4; i++) { tmp.set(0, CHEST[i][0], 0).applyMatrix4(this.torso.matrix); const dz = 1.37 + d * tmp.z, low = 0.765 - tmp.y + CHEST[i][1]; if (dz > 0 && low > 0 && Math.abs(tmp.x) < 0.78) out = Math.max(out, Math.min(dz + 0.02, low)); }
    this.clear = Math.max(this.clear * Math.exp(-dt * 10), Math.min(out, this.clear + 2.5 * dt)); if (this.clear > 0.001) { this.torso.position.z -= d * this.clear; this.torso.updateMatrix(); }

    // round the corner of the table, or lunging for a ball, the body is never from one picture to the next somewhere else
    { const p = this.torso.position, max = 5.5 * Math.max(dt, 0.002); if (!this.stood) { this.stood = V().copy(p); this.lag = V(); } const l = tmp.subVectors(p, this.stood).length(); this.stood.copy(p); this.lag.multiplyScalar(Math.exp(-dt * 13)); if (l > max) this.lag.addScaledVector(tmp, -(1 - max / l)); if (this.lag.lengthSq() > 1e-8) { p.add(this.lag); this.torso.updateMatrix(); } }
    const M = this.torso.matrix;
    const at = (o, x, y, z) => o.set(x, y, z).applyMatrix4(M);
    // head
    at(this.head.position, 0, 0.665, 0.015);
    // the ball, or whoever is on the other side of the table: a look at them, and in a dance straight ahead
    tmp.set(ball.x, ball.y, ball.z); if (act > 0.3) { const T = J.you > 0.4 ? tmp2.set(life.x || 0, 1.35, d * 2.1) : tmp2.set(0, 0.62, 3).applyMatrix4(M); tmp.lerp(T, act); } this.look.lerp(tmp, 1 - Math.exp(-dt * (act > 0.3 ? 9 : 14)));
    // a neck turns only so far from the chest, and only so fast: a ball that passes close by, or a new one, does not whip it round
    hq.copy(this.bare || this.head.quaternion); if (tmp.subVectors(this.look, this.head.position).length() > 0.05) this.head.lookAt(this.look); { const T = this.torso.quaternion, to = this.head.quaternion, a = to.angleTo(T); if (a > NECK) to.slerp(T, (a - NECK) / a); q3.copy(to); if (this.turned) { const e = hq.angleTo(q3), n = Math.max(1, Math.ceil(dt / 0.004)), s = dt / n; let left = e, go = 0; for (let i = 0; i < n; i++) { this.headV = Math.min(HEAD_V, this.headV + (HEAD_W * HEAD_W * left - 2 * HEAD_W * this.headV) * s); const g = Math.min(left, Math.max(0, this.headV) * s); left -= g; go += g; } to.copy(hq); if (e > 1e-5) to.slerp(q3, go / e); } this.turned = true; }
    this.bare = (this.bare || q4.clone()).copy(this.head.quaternion);      // without the nod, which goes on top of it and is not turned after
    if (act > 0.001) { this.head.quaternion.multiply(q3.setFromEuler(eu.set(J.nod * act, (J.no + (J.spin || 0)) * act, J.tilt * act, 'YXZ'))); }
    const ey = mood < 0 ? 0.55 : 1.5; this.lid = damp(this.lid ?? 1.5, ey + (J.eyes - ey) * act, 10, dt); for (const e of this.eyes) e.scale.y = this.lid * (life ? Y.lids : 1); this.light.scale.setScalar(1 + 0.45 * J.pulse * act);

    // racket arm. Away from the hit itself the swing is only as wide as the arm is long
    at(A.S, -0.2, 0.44, 0); tmp2.subVectors(A.H, A.S);
    { const l = tmp2.length() - ARM; if (l > 0) { tmp2.multiplyScalar(-l / (l + ARM)); A.H.add(tmp2); this.racket.position.add(tmp2); } }
    // the elbow hangs down, out and a little behind the chest, whichever way the chest is turned
    const E = P.elbow, bk = this.bk * 0.5; mid.set(-0.55 + (E[0] + 0.55) * sk, -0.8 + (E[1] + 0.8) * sk, -0.45 - bk + (E[2] + 0.45) * sk).applyQuaternion(this.torso.quaternion);
    if (this.pose.banana > 0.01) mid.lerp(tmp3.set(-0.8, 0.25, 0.55).applyQuaternion(this.torso.quaternion), this.pose.banana * (tc > 0 ? 1 : 1 - ease((ctl.anim.t - 0.08) / 0.16)));      // a banana flick: the elbow is up in front
    if (act > 0 && J.wide > 0) mid.lerp(tmp3.set(-1, 0.05, -0.12).applyQuaternion(this.torso.quaternion), act * J.wide);
    this.base.lerp(mid, 1 - Math.exp(-dt * 18)); this.hint.copy(this.base);
    const ra = act * J.rw; if (ra > 0.001 || this.waving) this.wave(A, J, ra, dt, tc);
    if (sk < 0.999) this.fit(A, (1 - sk) * (1 - ra) ** 3, dt, Math.min(ease((ctl.anim.t - 0.02) / 0.1), tc > 0 ? ease((tc - 0.02) / 0.1) : 1));
    tmp2.subVectors(A.H, A.S); { const l = tmp2.length() - ARM; if (l > 0) { tmp2.multiplyScalar(-l / (l + ARM)); A.H.add(tmp2); this.racket.position.add(tmp2); } }
    joint(A.S, A.H, UPPER, FORE, this.hint, A.E, A.keep, 1 - Math.exp(-dt * (16 + P.swift * sk)));
    between(A.up, A.S, A.E); between(A.lo, A.E, A.H); tmp2.copy(A.E).lerp(A.H, 0.84); between(A.cuff, tmp2, mid2.copy(A.E).lerp(A.H, 0.97));
    A.s.position.copy(A.S); A.e.position.copy(A.E); A.h.position.copy(A.H);
    // free arm: balance, or holding and tossing the ball
    const B = this.arm2;
    at(B.S, 0.2, 0.44, 0);
    if (mood > 0) at(tmp2, 0.2, 0.5, 0.24); else at(tmp2, 0.27 + go * 0.08, 0.2 + load * 0.12, 0.3 - go * 0.12);   // free arm balances the swing; a fist after a won point
    if (this.B.lengthSq() === 0) this.B.copy(tmp2);
    if (act * J.lw > 0.001) { at(tmp3, J.lx, J.ly, J.lz); tmp2.lerp(tmp3, act * J.lw); }
    if (holding) tmp2.set(ball.x, Math.min(ball.y, 1.12) - 0.036, ball.z);
    this.B.lerp(tmp2, 1 - Math.exp(-dt * (holding ? 7 + 21 * this.hold * this.hold : 9 + 24 * act * J.lw)));
    if (Math.abs(this.B.x) < 0.8 && Math.abs(this.B.z) < 1.4 && this.B.y < 0.83) this.B.y += (0.83 - this.B.y) * (1 - Math.exp(-dt * 60));    // rests over the table, not in it
    // palm: flat under the ball while serving, otherwise turned in toward the body in line with the arm
    this.hold = damp(this.hold, holding ? 1 : 0, holding ? 12 : 7, dt);
    fz.subVectors(this.B, B.S); fz.y *= 1 - this.hold; fz.normalize();
    fy.set(hand * (1 - this.hold), 0.35 + this.hold, 0).addScaledVector(fz, -(hand * (1 - this.hold) * fz.x + (0.35 + this.hold) * fz.y)).normalize();
    this.palm.position.copy(this.B); this.palm.quaternion.setFromRotationMatrix(fm.makeBasis(fx.crossVectors(fy, fz), fy, fz));
    { const f = act * J.fist; this.palm.scale.set(1 + 0.1 * f, 1 + 0.5 * f, 1 - 0.45 * f); }      // closed, it is a fist
    B.H.copy(this.B).addScaledVector(fz, -0.05).addScaledVector(fy, -0.004);
    tmp2.subVectors(B.H, B.S); const over = tmp2.length() - ARM; if (over > 0) { B.H.addScaledVector(tmp2, -over / (over + ARM)); this.palm.position.addScaledVector(tmp2, -over / (over + ARM)); }
    mid.set(0.5, -1, -0.4).lerp(tmp3.set(1, 0.05, -0.12), act * J.wide).applyQuaternion(this.torso.quaternion);
    joint(B.S, B.H, UPPER, FORE, mid, B.E, B.keep, 1 - Math.exp(-dt * 12));
    between(B.up, B.S, B.E); between(B.lo, B.E, B.H); tmp2.copy(B.E).lerp(B.H, 0.84); between(B.cuff, tmp2, mid2.copy(B.E).lerp(B.H, 0.97));
    B.s.position.copy(B.S); B.e.position.copy(B.E); B.h.position.copy(B.H);

    this.walk(dt, at);
  }

  /**
   * How a serve is hit decides where the wrist is at the hit, and with topspin it is further from the body. The feet make up for it while the
   * ball is up, so that the arm is still bent when it hits: a straight arm cannot follow the paddle, the elbow stops dead and the wrist folds.
   */
  stepIn(sv, sx) {
    const d = this.dir, P = this.serve;
    P.update(sv.style, 0, sx, sv.h, -d * 1.56, sv.sh, d);
    tmp.copy(WRIST).applyQuaternion(P.q).add(P.pos);
    q3.setFromEuler(eu.set(P.lean, (d > 0 ? 0 : Math.PI) + d * this.hand * P.turn, 0, 'YXZ')); const S = tmp3.set(-0.2, 0.44, 0).applyQuaternion(q3);
    S.x += sx - this.hand * P.off; S.y += 0.9 - P.crouch; S.z -= d * (1.56 + P.back);
    tmp.sub(S); const y = tmp.y, l = Math.hypot(tmp.x, tmp.z), can = Math.sqrt(Math.max(0, HIT * HIT - y * y));
    if (l > can) this.closer.set(tmp.x, 0, tmp.z).multiplyScalar(1 - can / l); else this.closer.set(0, 0, 0);
    // a forearm that comes in too flat folds the wrist: from nearer to the ball it points further down, like the blade
    if (!P.near) return;
    S.add(this.closer); mid.fromArray(P.elbow).applyQuaternion(q3); fx.copy(WRIST).applyQuaternion(P.q).add(P.pos); fy.set(0, 1, 0).applyQuaternion(P.q);
    for (let near = 0; near < P.near && fy.angleTo(tmp.subVectors(fx, joint(S, fx, UPPER, FORE, mid, fz))) > FOLD; near += 0.01) { S.x += this.hand * 0.01; this.closer.x += this.hand * 0.01; }
  }

  /**
   * A wrist bends only so far. The blade has to face where it faces, but it may turn in its own plane, and the elbow may go out or in: both of them until the handle lies in line with the forearm, as nearly as that arm can.
   * w: how much of that is wanted, less on a serve, which has its own arm. free: 0 at the hit, when the blade has to face where it faces, 1 well away from it.
   */
  fit(A, w, dt, free) {
    const R = this.racket, b = this.pose.banana; n1.set(0, 0, 1).applyQuaternion(R.quaternion); t1.set(0, 1, 0).applyQuaternion(R.quaternion);
    // the elbow: of all the places it can be, round the line from shoulder to wrist, the one that leaves least to the wrist without being an odd one
    tmp3.subVectors(A.H, A.S).normalize(); let best = 1e9, at = 0;
    for (let i = -6; i <= 6; i++) { const a = i * 0.16; h1.copy(this.hint).applyAxisAngle(tmp3, a); joint(A.S, A.H, UPPER, FORE, h1, mid); f1.subVectors(A.H, mid).normalize(); const up = mid.y - A.S.y, out = Math.asin(Math.min(1, Math.abs(f1.dot(n1)))), c = out * out * (1.6 - 1.2 * free) + a * a * 0.22 + (Math.max(0, up + 0.17) * 4 + Math.max(0, up + 0.02) * 9) * (1 - b); if (c < best) { best = c; at = a; } }
    this.swivel += (at * w - this.swivel) * (1 - Math.exp(-dt * 12)); this.hint.applyAxisAngle(tmp3, this.swivel);
    // the blade: turned about the ball until its tip goes on where the forearm points
    let turn = 0; for (let i = 0; i < 3; i++) { joint(A.S, A.H, UPPER, FORE, this.hint, mid); f1.subVectors(A.H, mid); f1.addScaledVector(n1, -f1.dot(n1)); if (f1.lengthSq() < 1e-5) break; f1.normalize(); h1.copy(t1).applyAxisAngle(n1, turn); let e = Math.atan2(h2.crossVectors(h1, f1).dot(n1), h1.dot(f1)); turn += e * 0.8; A.H.copy(WRIST).applyQuaternion(q3.setFromAxisAngle(n1, turn).multiply(R.quaternion)).add(R.position); }
    if (turn > Math.PI) turn -= 2 * Math.PI; else if (turn < -Math.PI) turn += 2 * Math.PI;
    const keep = 0.45, to = Math.sign(turn) * Math.max(0, Math.abs(turn) - keep) * w * (1 - b); this.spin += Math.max(-18 * dt, Math.min(18 * dt, (to - this.spin) * (1 - Math.exp(-dt * 20))));
    R.quaternion.premultiply(q3.setFromAxisAngle(n1, this.spin)); A.H.copy(WRIST).applyQuaternion(R.quaternion).add(R.position);
    // away from the hit the blade need not face anywhere in particular: then it tips over with the forearm as well
    joint(A.S, A.H, UPPER, FORE, this.hint, mid); f1.subVectors(A.H, mid).normalize(); t1.set(0, 1, 0).applyQuaternion(R.quaternion); const bend = t1.angleTo(f1), over = Math.max(0, bend - BENDS) * free * w * (1 - b);
    q3.identity(); if (over > 1e-3 && bend < 3.1) q3.setFromAxisAngle(h2.crossVectors(t1, f1).normalize(), over); this.tip.slerp(q3, 1 - Math.exp(-dt * (free < 0.5 ? 60 : 16)));
    R.quaternion.premultiply(this.tip); A.H.copy(WRIST).applyQuaternion(R.quaternion).add(R.position);
  }

  /** The racket arm in a dance or a gesture: the hand where the pose has it, and the blade going on from the forearm, as far toward where it should point as a wrist bends. */
  wave(A, J, w, dt, tc) {
    const M = this.torso.matrix, T = this.torso.quaternion, R = this.racket; f1.set(J.rx, J.ry, J.rz).applyMatrix4(M); tmp2.subVectors(f1, A.S); { const l = tmp2.length(), m = ARM * 0.97; if (l > m) f1.copy(A.S).addScaledVector(tmp2, m / l); }
    joint(A.S, f1, UPPER, FORE, this.hint, mid); h1.subVectors(f1, mid).normalize(); t1.set(J.tx, J.ty, J.tz).normalize().applyQuaternion(T); { const a = h1.angleTo(t1); if (a > BENDS) t1.lerp(h1, 1 - BENDS / a).normalize(); }
    n1.set(0, 0, 1).applyQuaternion(T).addScaledVector(UP, 0.02); n1.addScaledVector(t1, -n1.dot(t1)); if (n1.lengthSq() < 0.05) { n1.set(0, 1, 0).applyQuaternion(T); n1.addScaledVector(t1, -n1.dot(t1)); } n1.normalize(); if (J.roll) n1.applyAxisAngle(t1, J.roll);
    q3.setFromRotationMatrix(fm.makeBasis(h2.crossVectors(t1, n1), t1, n1)); h2.copy(WRIST).applyQuaternion(R.quaternion).add(R.position).lerp(f1, w); q3.slerpQuaternions(R.quaternion, q3, w);
    // the paddle turns as fast as a wrist can, also on its way back to where they play from
    if (!this.waving) (this.waveQ ||= q4.clone()).copy(R.quaternion); const a = this.waveQ.angleTo(q3), most = 13 * dt + a * (1 - Math.exp(-dt * 14)) * (tc > 0 && tc < 0.4 ? 3 : 0); if (a > most) this.waveQ.slerp(q3, most / a); else this.waveQ.copy(q3); this.waving = w > 0.001 || a > 0.03;
    R.quaternion.copy(this.waveQ); A.H.copy(h2); R.position.copy(h2).sub(h1.copy(WRIST).applyQuaternion(R.quaternion));
  }
  /** All the way round. Once they are, the angle starts from nothing again, and so do those of the feet. */
  turnRound(a) { if (this.whirl > 5.5 && a < 0.5) for (const l of this.legs) { l.yaw -= 2 * Math.PI; l.y0 -= 2 * Math.PI; } return (this.whirl = a); }
  /** Where the hips will be t seconds from now, on their way to G. */
  ahead(t, o) {
    const T = this.T, u = Math.min(1, t / T), u2 = u * u, u3 = u2 * u, a = 2 * u3 - 3 * u2 + 1, b = (u3 - 2 * u2 + u) * T;
    return o.set(this.P.x * a + this.v.x * b + this.G.x * (1 - a), 0, this.P.z * a + this.v.z * b + this.G.z * (1 - a));
  }
  /**
   * Footwork. A planted foot never slides. The foot on the side they are moving to goes first and lands where the hips will be by
   * then, the other one closes up; in a hurry it leaves before the first has landed, like a real side shuffle.
   */
  walk(dt, at) {
    const d = this.dir, hand = this.hand, L = this.legs, sc = Math.cos(this.stance), ss = Math.sin(this.stance), sp = this.v.length();
    const home = (l, t, o) => { const fw = d * (l.side * hand > 0 ? -0.09 : 0.05); this.ahead(t, o); o.x += this.push.x + this.jig.x + l.side * 0.215 * sc + fw * ss; o.z += this.push.z + this.jig.z - l.side * 0.215 * ss + fw * sc; return o; };
    const hip = l => at(l.H, (d > 0 ? l.side : -l.side) * HIP, -0.03, 0);
    // off the ground both feet go with the body, and come down where it does
    const flat = this.act > 0.5 && this.spirit.now.slide > 0.5 && sp < 0.2; if (this.hop > 0.02 || flat) for (const l of L) { home(l, 0, tmp2); const k = 1 - Math.exp(-dt * 14); if (l.t < 1) { l.t = 1; l.F.y = 0; } l.F.x += (tmp2.x - l.F.x) * k; l.F.z += (tmp2.z - l.F.z) * k; l.yaw += (this.stance - l.yaw) * k; l.rest = 0; }
    let next = null, most = 0;
    for (const l of L) {
      hip(l); l.rest += dt; if (l.t < 1 || this.hop > 0.02 || flat) continue;
      const other = L[l === L[0] ? 1 : 0]; home(l, 0.17, tmp2);
      const x = tmp2.x - l.F.x, z = tmp2.z - l.F.z, e = Math.hypot(x, z), far = Math.hypot(l.H.x - l.F.x, l.H.z - l.F.z) > 0.5;
      const turn = Math.abs(this.stance - l.yaw) > 0.45, still = sp < 0.35 && l.rest > 0.12 && (e > 0.055 || turn);
      if (!(e > 0.13 || still || far || turn)) continue;
      if (other.t < (far ? 0.25 : sp > 1.6 ? 0.62 : 1) || (other.t >= 1 && other.rest < 0.02 && !far)) continue;
      const lead = e > 0.01 ? (x * l.side * sc - z * l.side * ss) / e : 0, w = e * (1 + 0.5 * lead) + (far ? 1 : 0) + Math.min(0.2, l.rest * 0.2);
      if (w > most) { most = w; next = l; }
    }
    if (next) { const l = next; home(l, 0.24, l.to); const e = l.F.distanceTo(l.to); l.dur = Math.min(0.24, 0.145 + e * 0.11) * (sp > 3 ? 0.88 : 1); l.from.copy(l.F); l.t = 0; l.h = 0.025 + Math.min(0.07, e * 0.1); l.y0 = l.yaw; }
    // the hips drop into a wide stance instead of the legs growing longer
    let need = 0; const LEG = (THIGH + SHIN) * 0.985;
    for (const l of L) {
      if (l.t < 1) {
        l.t = Math.min(1, l.t + dt / l.dur); const u = l.t, k = u * u * (3 - 2 * u);
        if (u < 0.75) { home(l, l.dur * (1 - u) + 0.07, tmp2); l.to.lerp(tmp2, 1 - Math.exp(-dt * 16)); }
        l.F.lerpVectors(l.from, l.to, k); l.F.y = Math.sin(u * Math.PI) * l.h; l.yaw = l.y0 + (this.stance - l.y0) * k; if (l.t >= 1) { l.F.y = 0; l.rest = 0; }
      }
      const r = Math.hypot(l.H.x - l.F.x, l.H.z - l.F.z), up = l.H.y - l.F.y - 0.088 - this.hop, can = Math.sqrt(Math.max(0.09, LEG * LEG - r * r)); need = Math.max(need, up - can);
    }
    this.sink = need > this.sink ? damp(this.sink, need, 22, dt) : damp(this.sink, Math.max(0, need), 8, dt);
    this.legsTo(at, sc, ss);
  }
  legsTo(at, sc, ss) {
    const d = this.dir, LEG = (THIGH + SHIN) * 0.995;
    for (const l of this.legs) {
      at(l.H, (d > 0 ? l.side : -l.side) * HIP, -0.03, 0);
      const ankle = mid2.set(l.F.x, l.F.y + 0.088 + this.hop, l.F.z); let heel = 0, kick = 0;
      if (this.act > 0.001) { const J = this.spirit.now, R = (d > 0 ? l.side : -l.side) < 0, a = this.act, z = (R ? J.rfz : J.lfz) * a, x = (R ? J.rfx : J.lfx) * a; ankle.x += (z * ss + x * sc) * d; ankle.z += (z * sc - x * ss) * d; ankle.y += (R ? J.rfy : J.lfy) * a; kick = Math.max(0, z) * (R ? J.rfy : J.lfy) * 14 + (R ? J.rft : J.lft) * a; }
      // at full stretch the heel comes up, then the foot is pulled along
      tmp.subVectors(ankle, l.H); const len = tmp.length(); if (len > LEG) { heel = Math.min(1, (len - LEG) / 0.07); ankle.copy(l.H).addScaledVector(tmp, LEG / len); }
      mid.set(l.side * 0.25 * sc + d * ss, 0.1, d * sc - l.side * 0.25 * ss);
      joint(l.H, ankle, THIGH, SHIN, mid, l.K);
      between(l.up, l.H, l.K); between(l.lo, l.K, ankle);
      l.k.position.copy(l.K); l.j.position.copy(l.H); l.a.position.copy(ankle);
      l.cap.position.copy(l.K).addScaledVector(mid.normalize(), 0.02);
      l.shoe.position.set(ankle.x, Math.max(0, ankle.y - 0.088), ankle.z);
      l.shoe.rotation.set((l.t < 1 ? Math.sin(l.t * Math.PI) * 0.35 : 0) + heel * 0.5 - Math.min(0.8, kick), (d > 0 ? 0 : Math.PI) + l.yaw * 0.8 + l.side * d * 0.16, 0, 'YXZ');
    }
  }

  /** Whatever the reason, the racket never skips: any step faster than a real swing is spread over the next moments. */
  noJumps(dt) {
    const p = this.racket.position, o = this.racket.quaternion;
    if (this.fresh) { this.fresh = false; this.last.copy(p); this.lastQ.copy(o); return; }
    const l = tmp.subVectors(p, this.last).length(), max = 13 * dt; this.last.copy(p);
    this.err.multiplyScalar(Math.exp(-dt * 17)); if (l > max) this.err.addScaledVector(tmp, -(1 - max / l));
    p.add(this.err);
    const an = this.lastQ.angleTo(o), lim = 26 * dt;     // about 1500 degrees a second
    this.errQ.slerp(q.identity(), 1 - Math.exp(-dt * 17));
    if (an > lim) this.errQ.multiply(q2.copy(this.lastQ).slerp(o, lim / an).multiply(q.copy(o).invert()));
    this.lastQ.copy(o); o.premultiply(this.errQ).normalize();
  }
}
const q4 = new THREE.Quaternion(), hq = new THREE.Quaternion(), q3 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), ease = v => { v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };
const n1 = V(), t1 = V(), f1 = V(), h1 = V(), h2 = V(), mid2 = V(), tmp3 = V(), eu = new THREE.Euler(), fx = V(), fy = V(), fz = V(), fm = new THREE.Matrix4();
