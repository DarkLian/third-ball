// Making spin readable. A real ball turns 50 to 130 times a second, far faster than any screen can show: drawn as it is, it only
// flickers, and can even seem to turn backwards. So the picture turns the true way round, more spin turns faster, but slowly
// enough for the eye to follow. The physics always uses the real spin.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0), ax = new THREE.Vector3(), q = new THREE.Quaternion(), vd = new THREE.Vector3(), wide = new THREE.Vector3(), turn = new THREE.Vector3();
export const TOP = new THREE.Color(1, 0.4, 0.06), BACK = new THREE.Color(0.1, 0.55, 1), SIDE = new THREE.Color(0.72, 0.3, 1), NONE = new THREE.Color(0.32, 0.37, 0.42);

/** How fast the picture of the ball turns, in radians a second, for a real spin of om. */
export const shown = om => (om < 6 ? 0 : Math.min(30, 5 + om * 0.036));

/** Topspin positive, whichever way the ball travels; sidespin; and the colour for the mix. */
export function spinColour(b, out) {
  const top = b.vz < 0 ? -b.wx : b.wx, a = Math.abs(top), s = Math.abs(b.wy), k = s / (s + a + 1);
  out.copy(top >= 0 ? TOP : BACK).lerp(SIDE, Math.min(1, Math.max(0, (k - 0.3) / 0.3)));
  return Math.min(1, Math.max(0, (Math.hypot(top, s) - 30) / 130));       // 0 to 1: how much spin there is to show
}

/** Two coloured panels on the ball, always laid along the spin axis, like the two-tone balls coaches use to teach spin. */
export class SpinBall {
  constructor(scene, r) {
    this.g = new THREE.Group(); scene.add(this.g); this.axis = new THREE.Quaternion(); this.a = 0; this.k = 0; this.c = new THREE.Color(); this.want = new THREE.Color();
    this.panel = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, toneMapped: false });
    for (const p of [0, Math.PI]) this.g.add(new THREE.Mesh(new THREE.SphereGeometry(r * 1.012, 14, 18, p, Math.PI / 2), this.panel));
  }
  update(dt, dts, b, at, on, colours, mesh) {
    const om = Math.hypot(b.wx, b.wy, b.wz), k = on ? spinColour(b, this.want) : 0; if (!colours) this.want.copy(NONE);
    this.k += (k - this.k) * (1 - Math.exp(-dt * 25)); this.c.lerp(this.want, 1 - Math.exp(-dt * 25));
    if (om > 6) { q.setFromUnitVectors(UP, ax.set(b.wx / om, b.wy / om, b.wz / om)); this.axis.slerp(q, 1 - Math.exp(-dts * 40)); }
    this.a = (this.a + shown(om) * dts) % (Math.PI * 2);
    this.g.position.copy(at); this.g.quaternion.copy(this.axis).multiply(q.setFromAxisAngle(UP, this.a)); mesh.quaternion.copy(this.g.quaternion);
    this.panel.color.copy(this.c); this.panel.opacity = Math.min(1, this.k * 6); this.g.visible = this.k > 0.01;
  }
}
const WHITE = new THREE.Color(1, 1, 1);

/** The path of your racket through the ball, drawn as a fading sweep in the colour of the spin it makes. */
export class Sweep {
  constructor(scene) {
    this.N = 28; this.P = new Float32Array(this.N * 6); this.C = new Float32Array(this.N * 8); this.h = Array.from({ length: this.N }, () => ({ p: new THREE.Vector3(), t: 9, k: 0 })); this.i = 0; this.c = new THREE.Color();
    const g = new THREE.BufferGeometry(), idx = []; for (let i = 0; i < this.N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(this.C, 4).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx);
    this.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 1; scene.add(this.m);
  }
  update(dt, pos, k, kind, side, eye) {
    const N = this.N, H = this.h, LIFE = 0.2; this.c.copy(kind === 'top' ? TOP : kind === 'back' ? BACK : NONE); if (side) this.c.lerp(SIDE, kind === 'flat' ? 1 : 0.6); else if (kind === 'flat') this.c.copy(WHITE);
    for (const e of H) e.t += dt;
    if (dt > 0) { this.i = (this.i + 1) % N; const e = H[this.i]; e.p.copy(pos); e.t = 0; e.k = k; }
    let any = false, set = false;
    for (let j = 0; j < N; j++) {
      const e = H[(this.i - j + N) % N], f = H[(this.i - Math.min(j + 1, N - 1) + N) % N], l = Math.max(0, 1 - e.t / LIFE), a = l * l * e.k * 0.55; if (a > 0.01) any = true;
      if (j < N - 1 && f.t < LIFE * 2) { vd.subVectors(e.p, f.p); if (vd.lengthSq() > 4e-6) { turn.crossVectors(vd, ax.subVectors(eye, e.p)).normalize(); if (!j || !set) wide.copy(turn); else { if (turn.dot(wide) < 0) turn.negate(); wide.lerp(turn, 0.35).normalize(); } set = true; } }
      const w = 0.062 * (0.25 + 0.75 * l), o = j * 6, c = j * 8;
      this.P[o] = e.p.x + wide.x * w; this.P[o + 1] = e.p.y + wide.y * w; this.P[o + 2] = e.p.z + wide.z * w; this.P[o + 3] = e.p.x - wide.x * w; this.P[o + 4] = e.p.y - wide.y * w; this.P[o + 5] = e.p.z - wide.z * w;
      for (let s = 0; s < 8; s += 4) { this.C[c + s] = this.c.r; this.C[c + s + 1] = this.c.g; this.C[c + s + 2] = this.c.b; this.C[c + s + 3] = a; }
    }
    this.m.visible = any; if (any) { this.m.geometry.attributes.position.needsUpdate = true; this.m.geometry.attributes.color.needsUpdate = true; }
  }
}
