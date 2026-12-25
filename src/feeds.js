// The balls you can choose in "Practice returns". Each one is worked out from where it should land, how fast and with what spin,
// and is then played by the normal physics, so the same choice is the same ball every time.
import { stepBall, makeBall, copyBall, hit, EV_TABLE, EV_NET, TABLE_Y, NET_TOP, R, HALF_L } from './physics.js';

const REV = 2 * Math.PI;
// spin [topspin (minus: backspin), sideways (plus: curves to your right)] in turns a second. h: height your opponent hits it at.
// p: how deep it lands on your side, metres from the net. v: speed in m/s, or up: how steeply it leaves (radians) when that is what makes the ball.
// v and up have a value for slow, normal and fast. A serve is slowest when it bounces near their end line, and fastest when it only just clears the net.
export const FEEDS = [
  { id: 'shortback', name: 'Short backspin serve', serve: true, spin: [-42, 0], p: 0.42, h: 0.91, style: 'backhand' },
  { id: 'longtop', name: 'Fast topspin serve', serve: true, spin: [38, 0], p: 1.18, h: 0.91, style: 'push' },
  { id: 'sideleft', name: 'Sidespin serve, curves left', serve: true, spin: [-8, -42], p: 0.95, h: 0.91, style: '' },
  { id: 'sideright', name: 'Sidespin serve, curves right', serve: true, spin: [-8, 42], p: 0.95, h: 0.91, style: '' },
  { id: 'nospin', name: 'No-spin serve', serve: true, spin: [0, 0], p: 0.95, h: 0.93, style: 'push' },
  { id: 'easy', name: 'Easy ball', spin: [6, 0], p: 1.0, up: [0.6, 0.4, 0.22], h: 1.0 },
  { id: 'loop', name: 'Topspin loop', spin: [75, 0], p: 1.12, v: [8, 11, 14.5], h: 1.0 },
  { id: 'chop', name: 'Backspin push', spin: [-45, 0], p: 1.12, up: [0.38, 0.22, 0.08], h: 0.95 },
  { id: 'smash', name: 'Smash', spin: [12, 0], p: 1.15, v: [12, 16, 21], h: 1.2 },
  { id: 'high', name: 'High ball', spin: [8, 0], p: 1.0, up: [1.05, 0.95, 0.82], h: 1.0 },
  { id: 'lob', name: 'Lob', spin: [30, 0], p: 1.12, up: [1.3, 1.24, 1.17], h: 1.0 },
  { id: 'drop', name: 'Drop shot', spin: [-26, 0], p: 0.36, up: [0.62, 0.48, 0.36], h: 1.0 },
];
export const feedOf = id => FEEDS.find(f => f.id === id);
export const MIX = 'mix';

// x: where it lands, from, where your opponent plays it from, in: how much shorter it lands so that it leaves over the side of the table
export const PLACES = [
  { name: 'Far left', x: -0.66, from: 0.62, in: 0.32 }, { name: 'Left', x: -0.5, from: 0.1, in: 0 }, { name: 'Middle', x: 0, from: 0, in: 0 },
  { name: 'Right', x: 0.5, from: -0.1, in: 0 }, { name: 'Far right', x: 0.66, from: -0.62, in: 0.32 },
];
export const ANYWHERE = PLACES.length;      // a different place every time
export const PACES = ['Slow', 'Normal', 'Fast'];

const b = makeBall(), DT = 0.002, PLANE = TABLE_Y + R;
const f = { p: 0, x: 0, own: 0, ok: false, over: 0 };
/** Play the ball out until it lands on your side. serve: it has to bounce on their side first. */
function fly(from, serve, stopAtOwn) {
  copyBall(b, from); f.ok = false; f.p = -9; f.x = b.x; f.own = 0; f.over = -1; let own = !serve;
  for (let i = 0; i < 1500; i++) {
    const z0 = b.z, y0 = b.y, x0 = b.x, ev = stepBall(b, DT);
    if (ev & EV_NET) { f.p = 0; f.x = b.x; return; }
    if (z0 < 0 && b.z >= 0) f.over = y0 + (b.y - y0) * z0 / (z0 - b.z) - NET_TOP - R;
    if (ev & EV_TABLE && !own) { own = true; f.own = -hit.z; if (stopAtOwn) return; if (hit.z > 0) return; continue; }
    if ((ev & EV_TABLE) || (b.y < PLANE && b.vy < 0)) { const over = !(ev & EV_TABLE); f.p = over ? b.z : hit.z; f.x = over ? b.x : hit.x; if (!own) f.own = over ? 9 : -f.p; f.ok = !over && f.p > 0; return; }
  }
}
const bisect = (lo, hi, n, up) => { for (let i = 0; i < n; i++) { const m = (lo + hi) / 2; if (up(m)) hi = m; else lo = m; } return (lo + hi) / 2; };

const known = new Map(), start = makeBall();
/** The ball as it leaves the racket from (x, h, z). Remembered, because it is the same every time. */
export function solveFeed(kind, place, pace, z) {
  const P = PLACES[place], x = P.from, key = [kind.id, place, pace, z].join(); if (known.has(key)) return known.get(key);
  const top = kind.spin[0] * REV, turn = kind.spin[1] * REV, short = kind.p < 0.7, tx = P.x * (short ? 0.85 : 1), tp = short ? kind.p : kind.p - P.in, s = start;
  let yaw = Math.atan2(tx - x, tp - z), best = null;
  const set = (v, e, a) => { s.x = x; s.y = kind.h; s.z = z; const c = Math.cos(e) * v; s.vx = c * Math.sin(a); s.vy = Math.sin(e) * v; s.vz = c * Math.cos(a); s.wx = top * Math.cos(a); s.wy = turn; s.wz = -top * Math.sin(a); };
  const depth = (v, e) => { set(v, e, yaw); fly(s, kind.serve); return f.ok || f.p > 0 ? f.p : f.p === 0 ? -1 : f.p; };
  // a serve that bounces this far from the net on their side: how steeply down at speed v, and the slowest speed that then goes as deep as wanted (0: none that clears the net)
  const dip = (first, v) => bisect(-1.2, 0.4, 11, e => { set(v, e, yaw); fly(s, true, true); return f.own <= 0 || f.own < first; });
  const speed = (first, deep) => { let v = 2.5; for (; v < 13; v += 0.4) if (depth(v, dip(first, v)) >= deep) break; if (v >= 13) return 0; v = bisect(v - 0.4, v, 8, m => depth(m, dip(first, m)) >= deep); return depth(v + 0.01, dip(first, v + 0.01)) >= deep - 0.05 && f.over > 0.012 && f.p < deep + 0.08 ? v + 0.01 : 0; };
  const nearest = () => { let a = 1.32; while (a > 0.3 && speed(a - 0.04, tp)) a -= 0.04; return a; };
  let V = 0, E = 0, X0 = 0, Y0 = 0, first = 0, seen = false;
  for (let turnN = 0; turnN < 9; turnN++) {
    if (kind.serve) {
      if (!turnN) { const lo = nearest(); first = lo + (1.32 - lo) * [1, 0.45, 0][pace]; }
      V = speed(first, tp); if (!V) { first = Math.min(1.32, first + 0.04); continue; }
      E = dip(first, V);
    } else if (kind.up) { E = kind.up[pace]; V = bisect(1.5, 14, 14, m => depth(m, E) >= tp); }
    else {
      // as fast as asked, but never so fast that it could only get over the net by going long
      for (V = kind.v[pace]; V > 3; V *= 0.97) { let e = -0.35; for (; e < 0.9; e += 0.02) if (depth(V, e) >= tp && f.over > 0.02) break; E = bisect(e - 0.02, e, 9, m => depth(V, m) >= tp && f.over > 0.02); depth(V, E + 1e-4); if (f.ok && f.p < tp + 0.12) break; }
    }
    depth(V, E); const miss = tx - f.x; if (Math.abs(miss) < 0.004) break;
    const g = seen ? (f.x - X0) / (yaw - Y0) : tp - z; seen = true; X0 = f.x; Y0 = yaw; yaw += Math.max(-0.3, Math.min(0.3, miss / (Math.abs(g) > 0.3 ? g : tp - z)));
  }
  set(V, E, yaw); best = copyBall(makeBall(), s); known.set(key, best); return best;
}

/** The swing that sends a ball falling at vy off like this: what your opponent's arm shows. Friction gives the spin, so the spin tells how the blade was held. */
export function swingFor(out, vy, dir, sh) {
  const dx = out.vx, dy = out.vy - vy, dz = out.vz, j = Math.hypot(dx, dy, dz), w = Math.hypot(out.wx, out.wy, out.wz) || 1e-6;
  // blade across the blow by as much as the spin needs, turned about the axis of the spin
  const a = Math.asin(Math.min(0.9, w * R * 2 / 3 / j)), c = Math.cos(a), s = Math.sin(a), ux = out.wx / w, uy = out.wy / w, uz = out.wz / w, d = (ux * dx + uy * dy + uz * dz) * (1 - c);
  let nx = (dx * c + (uy * dz - uz * dy) * s + ux * d) / j, ny = (dy * c + (uz * dx - ux * dz) * s + uy * d) / j, nz = (dz * c + (ux * dy - uy * dx) * s + uz * d) / j;
  sh.th = Math.asin(Math.max(-1, Math.min(1, ny))); sh.ph = Math.atan2(nx, nz * dir);
  // through the ball at just over half its speed, and along the blade as fast as the rubber has to drag it round
  const thru = (dx * nx + dy * ny + dz * nz) * 0.57, tx = (dx - nx * (dx * nx + dy * ny + dz * nz)) / j, ty = (dy - ny * (dx * nx + dy * ny + dz * nz)) / j, tz = (dz - nz * (dx * nx + dy * ny + dz * nz)) / j, l = Math.hypot(tx, ty, tz) || 1, drag = w * R;
  sh.vx = nx * thru + tx / l * drag; sh.vy = ny * thru + ty / l * drag; sh.vz = nz * thru + tz / l * drag; sh.S = Math.hypot(sh.vx, sh.vy, sh.vz); sh.status = 'ok';
  return sh;
}
