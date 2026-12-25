// The cameras of "Watch a match": where a spectator, or television, would see it from. No drawing in here, so that tests can check what is in the picture.
import * as THREE from 'three';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), F = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3();

// an: from where, in radians round the table: 0 behind the near player, a quarter turn is the side. el: how far up. fov: the lens. circle: how far it wanders to and fro. fit: the players are kept in the picture.
// follow: it walks behind the near player instead
export const CAMERAS = [
  { id: 'tv', name: 'TV', an: 0, el: 0.4, fov: 30 },
  { id: 'court', name: 'Courtside', an: 1.02, el: 0.2, fov: 34, circle: 0.35 },
  { id: 'side', name: 'Side', an: Math.PI / 2, el: 0.12, fov: 32 },
  { id: 'behind', name: 'Behind the player', an: 0, el: 0.3, fov: 58, follow: 2.3 },
  { id: 'top', name: 'From above', an: 0, el: 1.45, fov: 34 },
];
// the barriers round the court, a little inside of them, from the middle sideways and lengthways, from how steep an angle, in radians, a camera looks over the heads of the front rows, the widest lens, in degrees, and how gently the camera comes to a stop there, in metres
const WALL = [4, 5.4], OVER = 0.36, WIDEST = 79, SLACK = 0.4;
/** The smaller of the two, but round the corner where one takes over from the other: at a barrier the camera slows down, it does not stop dead. */
const sooner = (a, b, k = SLACK) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k / 4; };
export const cameraOf = id => CAMERAS.find(c => c.id === id) || CAMERAS[0];

export class Spectator {
  constructor() { this.id = ''; this.t = 0; this.turn = 0; this.lift = 0; this.zoom = 1; this.at = null; this.pts = new Float64Array(36); }
  /** The mouse: you look at it from somewhere else, or from nearer. Another camera starts afresh. */
  drag(x, y) { this.turn -= x * 0.006; this.lift += y * 0.004; }
  wheel(d) { this.zoom = clamp(this.zoom * Math.exp(d * 0.0012), 0.45, 1.8); }
  reset() { this.turn = this.lift = 0; this.zoom = 1; this.at = null; }
  /** A, B: the far and the near figure, bx and bz where they stand. */
  update(dt, cam, id, A, B) {
    const C = cameraOf(id); if (this.id !== C.id) { this.id = C.id; this.reset(); } this.t += dt * 0.12;
    this.lift = clamp(this.lift, 0.04 - C.el, 1.5 - C.el); const an = C.an + this.turn + (C.circle || 0) * Math.sin(this.t), el = C.el + this.lift;
    F.set(-Math.sin(an) * Math.cos(el), -Math.sin(el), -Math.cos(an) * Math.cos(el)); X.set(-F.z, 0, F.x).normalize(); Y.crossVectors(X, F);
    const side = Math.abs(F.z), pts = this.pts; let tx, ty, tz, need, lens = C.fov, n = 0; const add = (x, y, z) => { pts[n++] = x - tx; pts[n++] = y - ty; pts[n++] = z - tz; };
    if (C.follow) { tx = B.bx * 0.62; ty = 1.12; tz = B.bz - 1.5; } else { tx = (A.bx + B.bx) * 0.3; ty = 0.85; tz = (A.bz + B.bz) * 0.5; }
    // how far back there is room: up to the barriers, or on over the heads of the front rows if it looks down steeply enough
    const wall = (x, z) => (el > OVER || C.follow ? 14 : Math.max(1.5, Math.min((WALL[0] + Math.sign(F.x) * x) / Math.max(1e-6, Math.abs(F.x)), (WALL[1] + Math.sign(F.z) * z) / Math.max(1e-6, Math.abs(F.z))))), room = wall(tx, tz) - SLACK / 4;
    if (C.follow) need = Math.min(C.follow + 1.5, room);      // you look over them at the table
    else {
      // as near as it can be with both of them in the picture, from the floor to a raised hand, and the whole table
      for (const f of [A, B]) for (const y of [0, 1.85]) for (const sx of [-0.55, 0.55]) add(f.bx + sx * side, y, f.bz + sx * (1 - side));
      for (const x of [-0.76, 0.76]) for (const z of [-1.37, 1.37]) add(x, 0.76, z);
      const back = fov => { const th = Math.tan(fov * Math.PI / 360) * 0.86, tw = th * cam.aspect; let d = 3.5; for (let i = 0; i < n; i += 3) { const x = pts[i], y = pts[i + 1], z = pts[i + 2], k = x * F.x + y * F.y + z * F.z; d = Math.max(d, Math.abs(x * X.x + z * X.z) / tw - k, Math.abs(x * Y.x + y * Y.y + z * Y.z) / th - k); } return d; };
      need = back(lens); if (need > room) { let lo = lens, hi = WIDEST; for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (back(m) > room) lo = m; else hi = m; } lens = hi; need = room; }      // no room to step back: a wider lens
    }
    // it goes along like a cameraman: out of the way quickly, back in slowly, and never with a jerk
    const c = this.at || (this.at = { d: need, x: tx, y: ty, z: tz, f: lens, vd: 0, vx: 0, vz: 0, vf: 0 }), m = Math.max(1, Math.ceil(dt / 0.008)), h = dt / m; c.y = ty;
    for (let i = 0; i < m; i++) for (const [k, to, w] of [['d', need, need > c.d ? 5 : 1.4], ['f', lens, lens > c.f ? 8 : 1.2], ['x', tx, 4.5], ['z', tz, 4.5]]) { c['v' + k] += (w * w * (to - c[k]) - 2 * w * c['v' + k]) * h; c[k] += c['v' + k] * h; }
    if (Math.abs(cam.fov - c.f) > 1e-3) { cam.fov = c.f; cam.updateProjectionMatrix(); }
    const d = sooner(c.d * this.zoom, wall(c.x, c.z)); cam.position.set(c.x - F.x * d, Math.max(0.25, c.y - F.y * d), c.z - F.z * d); cam.lookAt(c.x, c.y, c.z);
  }
}
