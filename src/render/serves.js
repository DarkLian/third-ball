// Serving motions. Each has four key poses: ready, wind-up, contact and follow-through, joined by smooth curves.
// At contact the blade is exactly where the physics has it: on the ball, at the solved angle, moving at the solved speed.
import * as THREE from 'three';

// pos: racket relative to the contact point, tip: where the blade points, n: which way the hitting side faces.
// Axes: [toward the racket hand's side, up, toward the opponent]. body: [turn toward the racket side, crouch, lean].
// hold: where the racket elbow points while they wait, so that forearm and paddle are in one line, as far as a wrist wants it.
// elbow: which way the racket elbow points, in the chest's axes [away from the chest side is -x, up, forward].
// drop: seconds before contact at which the legs start to give. A body cannot sink faster than it falls.
// swift: how much quicker than otherwise the elbow swings to where it points, for a motion that turns it far in a short time.
// near: how much nearer to the ball they may step when the way it is hit would fold the wrist.
// off, back: where the body stands relative to the ball. face: 1 forehand rubber, -1 backhand rubber.
const k = (pos, tip, body, n = [0, 0.3, 0.95]) => ({ pos, tip, body, n });
export const MOTIONS = {
  push: { face: 1, hold: [.08, -.54, .32], elbow: [-.07, -.04, .10], off: .50, back: .40,
    keys: [k([.13, 0, -.22], [.88, .38, .10], [.30, .12, .28]), k([.17, .03, -.29], [.95, .34, -.14], [.38, .13, .28], [-.05, .32, .96]), k([0, 0, 0], [.97, .21, .04], [.20, .16, .31]), k([-.04, .10, .17], [.77, .55, .24], [-.05, .12, .36], [-.13, .23, 1.00])] },
  // Waiting, the paddle lies flat beside the ball, in line with the forearm, as real servers hold it.
  // side-on in the backhand corner, elbow high, blade hanging down and swinging across the ball like a clock's pendulum
  pendulum: { face: 1, drop: 0.30, near: .06, hold: [-.12, -.66, -.59], elbow: [-.87, .19, -.31], off: .44, back: .30,
    keys: [k([-.05, -.13, -.16], [.82, -.28, .15], [1.10, .17, .42], [.10, .66, .70]), k([.36, .31, -.24], [.73, .47, -.06], [1.25, .15, .32], [-.64, .43, .66]), k([0, 0, 0], [-.53, -.76, .44], [.95, .21, .45]), k([-.34, -.01, .10], [-.93, -.12, .30], [.46, .22, .42], [.01, .33, .97])] },
  // same stance, but the wrist goes in first and wipes back outward
  reverse: { face: 1, drop: 0.30, swift: 18, hold: [-.37, -.07, -.41], elbow: [-.75, .37, -.81], off: .53, back: .32,
    keys: [k([.02, -.16, -.20], [.57, -.47, .37], [1.05, .17, .42], [.10, .66, .70]), k([-.20, .13, -.11], [-.94, -.08, .41], [1.26, .18, .40], [.46, .57, .43]), k([0, 0, 0], [.20, -.62, .49], [1.34, .17, .31]), k([.34, .06, .08], [.85, -.26, .32], [1.12, .20, .40], [-.11, .41, .90])] },
  // the ball goes far above the head: the body stretches up after it, then drops into the hit
  hightoss: { face: 1, drop: 0.36, hold: [0, -.44, -.42], elbow: [-.97, .16, -.37], off: .43, back: .29,
    keys: [k([-.07, -.05, -.18], [.91, -.19, .24], [1.05, .13, .22], [.10, .66, .70]), k([.30, .37, -.26], [.64, .53, -.01], [1.29, .07, .12], [-.57, .47, .60]), k([0, 0, 0], [-.59, -.72, .46], [.90, .23, .41]), k([-.35, 0, .12], [-.97, -.11, .32], [.44, .26, .46], [-.16, .38, .95])] },
  // facing the table with the blade upright beside the head, dropping into a deep squat as it chops down and across
  tomahawk: { face: 1, drop: 0.40, hold: [-.01, -.49, .52], elbow: [.03, -.19, .25], off: .44, back: .41,
    keys: [k([.20, .11, -.16], [.73, .46, .37], [.20, .13, .30]), k([.10, .49, -.15], [.21, .98, -.15], [.07, .10, .18], [.03, .38, .92]), k([0, 0, 0], [.31, .60, .48], [.01, .32, .36]), k([.28, -.09, .13], [.81, .40, .28], [.37, .36, .40], [-.10, .34, 1.02])] },
  // simple backhand: across the body and out
  backhand: { face: -1, hold: [-.80, -.44, .28], elbow: [-.82, -.22, .54], off: -.06, back: .44,
    keys: [k([-.17, -.07, -.05], [-.82, .45, .20], [-.20, .16, .32]), k([-.34, .07, -.19], [-.89, .20, -.32], [-.37, .19, .34], [-.14, .24, .99]), k([0, 0, 0], [-.95, -.24, .27], [.09, .20, .31]), k([.33, .17, .13], [.36, .57, .42], [.25, .16, .30], [.43, .61, .39])] },
  // the squat serve: they wait standing, paddle low beside the ball. While the ball is up the elbow lifts the paddle beside the head, edge
  // forward, and the legs give until the eyes are down at the ball. They stay down through the hit
  crouch: { face: -1, drop: 0.40, hold: [-.75, -.60, .40], elbow: [-0.85, 0.21, 0.01], off: -0.06, back: 0.48,
    keys: [k([.10, -.02, -.13], [-.91, .11, .27], [.05, .10, .28]), k([.38, .47, -.10], [-.82, .50, .17], [.03, .20, .26], [.57, .60, .36]), k([0, 0, 0], [-.86, -.13, .41], [.04, .38, .30]), k([.23, -.05, -.01], [-.04, .20, .71], [.27, .41, .36])] },
};
const WIND = 0.15, FOLLOW = 0.15;     // seconds before contact of the wind-up, and after it of the follow-through
const LAND = 0.04;                   // a drop into a squat comes to rest this long after contact

const V = () => new THREE.Vector3();
const a = V(), b = V(), p = V(), n = V(), tip = V(), vel = V(), x = V(), m4 = new THREE.Matrix4();
const ease = v => { v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };
const mix = (o, u, v, f) => o.set(u[0] + (v[0] - u[0]) * f, u[1] + (v[1] - u[1]) * f, u[2] + (v[2] - u[2]) * f);

export class ServePose {
  constructor() { this.pos = V(); this.q = new THREE.Quaternion(); this.turn = 0; this.crouch = 0; this.lean = 0; this.off = 0; this.back = 0; this.swift = 0; this.near = 0; this.bend = [...MOTIONS.push.elbow]; this.elbow = this.bend; }
  /** style: key of MOTIONS. tc: seconds until contact. cx, cy, cz: contact point. sh: the solved shot. */
  update(style, tc, cx, cy, cz, sh, dir) {
    const M = MOTIONS[style], K = M.keys, hand = -dir;
    let i, f;
    if (tc > WIND) { i = 0; f = ease(1 - (tc - WIND) / 0.3); } else if (tc > 0) { i = 1; f = 1 - tc / WIND; } else { i = 2; f = Math.min(1, -tc / FOLLOW); }
    const A = K[i], B = K[i + 1], bf = i === 0 ? f : ease(f);
    this.turn = A.body[0] + (B.body[0] - A.body[0]) * bf; this.crouch = M.drop ? K[0].body[1] + (K[2].body[1] - K[0].body[1]) * ease((M.drop - tc) / (M.drop + LAND)) + (i === 2 ? (B.body[1] - A.body[1]) * bf : 0) : A.body[1] + (B.body[1] - A.body[1]) * bf; this.lean = A.body[2] + (B.body[2] - A.body[2]) * bf;
    this.off = M.off; this.back = M.back; this.swift = M.swift || 0; this.near = M.near || 0; const since = i === 0 ? f : 1, H = M.hold || M.elbow; for (let j = 0; j < 3; j++) this.bend[j] = H[j] + (M.elbow[j] - H[j]) * since; this.elbow = this.bend;
    // racket path in world axes; the curve passes through the contact point at the speed of the real swing
    vel.set(sh.vx, sh.vy, sh.vz); const S = vel.length() || 1; vel.multiplyScalar(Math.min(3.2, S * 0.55) / S);
    if (i === 0) mix(p, A.pos, B.pos, f);
    else {
      const f2 = f * f, f3 = f2 * f, T = i === 1 ? WIND : FOLLOW, h01 = 3 * f2 - 2 * f3;
      mix(p, A.pos, B.pos, h01);
      const g = (i === 1 ? f3 - f2 : f3 - 2 * f2 + f) * T;
      p.x += vel.x * g * hand; p.y += vel.y * g; p.z += vel.z * g * dir;
    }
    mix(tip, A.tip, B.tip, bf); mix(n, A.n, B.n, bf);
    tip.x *= hand; tip.z *= dir; n.x *= hand; n.z *= dir;
    // ease the blade to the solved angle around contact
    const w = tc > 0.07 || tc < -0.09 ? 0 : 1 - ease(tc > 0 ? tc / 0.07 : -tc / 0.09), c = Math.cos(sh.th);
    a.set(c * Math.sin(sh.ph), Math.sin(sh.th), dir * c * Math.cos(sh.ph));
    n.normalize().lerp(a, w).normalize();
    tip.addScaledVector(n, -tip.dot(n)).normalize();
    this.pos.set(cx + p.x * hand, cy + p.y, cz + p.z * dir).addScaledVector(n, -0.026);
    b.copy(n).multiplyScalar(M.face); x.crossVectors(tip, b);
    this.q.setFromRotationMatrix(m4.makeBasis(x, tip, b));
  }
}
