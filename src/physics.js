// Ball flight and surface collisions. SI units. x = right, y = up, z = toward the human player.
// The same step function is used by the live game (1 ms steps) and by every prediction (4 ms steps).

export const G = 9.81;
export const R = 0.02;            // ball radius (40 mm ball)
export const MASS = 0.0027;
export const TABLE_Y = 0.76;
export const HALF_W = 0.7625;     // table 1.525 m wide
export const HALF_L = 1.37;       // table 2.74 m long
export const NET_H = 0.1525;
export const NET_TOP = TABLE_Y + NET_H;
export const NET_HALF = HALF_W + 0.1525;
export const TABLE_THICK = 0.03;

const RHO = 1.204;
const AREA = Math.PI * R * R;
const K = (0.5 * RHO * AREA) / MASS;
const CD = 0.47;
const LIFT = 0.92;
const SPIN_TAU = 9;               // s, slow in-air spin decay

export const EV_NONE = 0;
export const EV_TABLE = 1;        // playing surface (including top edge)
export const EV_NET = 2;
export const EV_FLOOR = 4;
export const EV_SIDE = 8;         // side of the table: not a legal bounce
export const EV_WALL = 16;

export const WALL_X = 4.2;
export const WALL_Z = 5.6;

export function makeBall() {
  return { x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 };
}
export function copyBall(a, b) {
  a.x = b.x; a.y = b.y; a.z = b.z;
  a.vx = b.vx; a.vy = b.vy; a.vz = b.vz;
  a.wx = b.wx; a.wy = b.wy; a.wz = b.wz;
  return a;
}

/**
 * Free flight, midpoint (RK2) integration of gravity, drag and the Magnus force, with lift coefficient
 * Cl = S / (2S + 1), S = r*w / v. Written out by hand with local variables only: this runs hundreds of thousands of
 * times a second during a shot search, and must not create garbage.
 */
export function airStep(b, dt) {
  const vx = b.vx, vy = b.vy, vz = b.vz, wx = b.wx, wy = b.wy, wz = b.wz;
  const rw = 2 * R * Math.sqrt(wx * wx + wy * wy + wz * wz), h = dt * 0.5;
  let v = Math.sqrt(vx * vx + vy * vy + vz * vz);
  let d = -K * CD * v, m = v > 1e-6 ? (K * LIFT * R * v) / (rw + v) : 0;
  const mx = vx + (d * vx + m * (wy * vz - wz * vy)) * h;
  const my = vy + (d * vy + m * (wz * vx - wx * vz) - G) * h;
  const mz = vz + (d * vz + m * (wx * vy - wy * vx)) * h;
  v = Math.sqrt(mx * mx + my * my + mz * mz);
  d = -K * CD * v; m = v > 1e-6 ? (K * LIFT * R * v) / (rw + v) : 0;
  b.x += mx * dt; b.y += my * dt; b.z += mz * dt;
  b.vx = vx + (d * mx + m * (wy * mz - wz * my)) * dt;
  b.vy = vy + (d * my + m * (wz * mx - wx * mz) - G) * dt;
  b.vz = vz + (d * mz + m * (wx * my - wy * mx)) * dt;
  const s = 1 - dt / SPIN_TAU;
  b.wx = wx * s; b.wy = wy * s; b.wz = wz * s;
}

/**
 * Impulse of a thin-shelled ball against a surface with unit normal n moving at velocity (px,py,pz).
 * mu limits friction (slip); et is tangential restitution (0 = grips and rolls, >0 = rubber springs back).
 * Returns the normal approach speed, or 0 if separating.
 */
export function impact(b, nx, ny, nz, e, mu, et, px, py, pz) {
  const rx = b.vx - px, ry = b.vy - py, rz = b.vz - pz;
  const un = rx * nx + ry * ny + rz * nz;
  if (un >= 0) return 0;
  // contact point sits at -R*n; its velocity adds w x (-R n)
  const cx = rx - R * (b.wy * nz - b.wz * ny);
  const cy = ry - R * (b.wz * nx - b.wx * nz);
  const cz = rz - R * (b.wx * ny - b.wy * nx);
  const cn = cx * nx + cy * ny + cz * nz;
  const tx = cx - cn * nx, ty = cy - cn * ny, tz = cz - cn * nz;
  const jn = -(1 + e) * un;
  // hollow sphere (I = 2/3 m r^2): effective tangential mass is 2/5 m
  let k = 0.4 * (1 + et);
  const tl = Math.sqrt(tx * tx + ty * ty + tz * tz);
  if (tl > 1e-9 && k * tl > mu * jn) k = (mu * jn) / tl;
  const jx = -k * tx, jy = -k * ty, jz = -k * tz;
  b.vx += jn * nx + jx; b.vy += jn * ny + jy; b.vz += jn * nz + jz;
  const c = -1.5 / R;             // (-R n) x j / (2/3 R^2)
  b.wx += c * (ny * jz - nz * jy);
  b.wy += c * (nz * jx - nx * jz);
  b.wz += c * (nx * jy - ny * jx);
  return -un;
}

export function tableE(vn) {
  const e = 0.925 - 0.013 * vn;
  return e < 0.74 ? 0.74 : e;
}
const TABLE_MU = 0.25;

/** Filled in by stepBall. */
export const hit = { x: 0, y: 0, z: 0, speed: 0 };

function setHit(b, s) { hit.x = b.x; hit.y = b.y; hit.z = b.z; hit.speed = s; }

/** Advance one step with swept collisions. Returns a bit mask of EV_* flags. */
export function stepBall(b, dt) {
  const x0 = b.x, y0 = b.y, z0 = b.z;
  airStep(b, dt);
  let ev = 0;

  // --- net: plane z = 0 ---
  if ((z0 < 0) !== (b.z < 0) && z0 !== b.z) {
    const t = z0 / (z0 - b.z);
    const x = x0 + (b.x - x0) * t, y = y0 + (b.y - y0) * t;
    if (x > -NET_HALF - R && x < NET_HALF + R && y < NET_TOP + R && y > TABLE_Y - 0.01) {
      const side = z0 < 0 ? -1 : 1;
      const h = y - NET_TOP;
      const speed = Math.abs(b.vz);
      if (h < -0.012) {
        b.x = x; b.y = y; b.z = side * (R + 0.002);
        b.vz *= -0.1; b.vx *= 0.35; b.vy *= 0.45;
        b.wx *= 0.3; b.wy *= 0.3; b.wz *= 0.3;
        setHit(b, speed);
        return EV_NET;
      }
      const ny = Math.max(-0.3, h / R), nz = side * Math.sqrt(1 - ny * ny);
      if (b.vy * ny + b.vz * nz < 0) {
        b.x = x; b.y = y; b.z = nz * R;
        impact(b, 0, ny, nz, 0.3, 0.22, 0, 0, 0, 0);
        setHit(b, speed);
        return EV_NET;
      }
    }
  }

  // --- table ---
  const top = TABLE_Y + R;
  if (b.y < top + 0.001 && b.y > TABLE_Y - 0.9 && y0 > TABLE_Y - 0.6) {
    if (y0 >= top && b.y < top && b.vy < 0) {
      const t = (y0 - top) / (y0 - b.y);
      const x = x0 + (b.x - x0) * t, z = z0 + (b.z - z0) * t;
      if (x >= -HALF_W && x <= HALF_W && z >= -HALF_L && z <= HALF_L) {
        b.x = x; b.y = top; b.z = z;
        b.vy += G * dt * (1 - t);   // velocity at the instant of contact, not at the end of the step
        const s = impact(b, 0, 1, 0, tableE(Math.abs(b.vy)), TABLE_MU, 0, 0, 0, 0);
        b.wy *= 0.96;
        setHit(b, s);
        const rest = dt * (1 - t);
        if (rest > 0) airStep(b, rest);
        if (b.y < top) { b.y = top; if (b.vy < 0) b.vy = 0; }
        return ev | EV_TABLE;
      }
    }
    // edges: sample the path against the closest point on the slab
    const ox = Math.max(Math.abs(x0), Math.abs(b.x)), oz = Math.max(Math.abs(z0), Math.abs(b.z));
    if (ox > HALF_W || oz > HALF_L) {
      for (let i = 1; i <= 8; i++) {
        const t = i / 8;
        const x = x0 + (b.x - x0) * t, y = y0 + (b.y - y0) * t, z = z0 + (b.z - z0) * t;
        const qx = x < -HALF_W ? -HALF_W : x > HALF_W ? HALF_W : x;
        const qz = z < -HALF_L ? -HALF_L : z > HALF_L ? HALF_L : z;
        const qy = y > TABLE_Y ? TABLE_Y : y < TABLE_Y - TABLE_THICK ? TABLE_Y - TABLE_THICK : y;
        const dx = x - qx, dy = y - qy, dz = z - qz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < R * R && d2 > 1e-12) {
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d;
          if (b.vx * nx + b.vy * ny + b.vz * nz < 0) {
            b.x = qx + nx * R; b.y = qy + ny * R; b.z = qz + nz * R;
            const s = impact(b, nx, ny, nz, 0.85, TABLE_MU, 0, 0, 0, 0);
            setHit(b, s);
            return ev | (ny > 0.05 ? EV_TABLE : EV_SIDE);
          }
        }
      }
    }
  }

  // --- floor and arena barriers ---
  if (b.y < R && b.vy < 0) {
    b.y = R;
    const s = impact(b, 0, 1, 0, 0.62, 0.45, 0, 0, 0, 0);
    setHit(b, s);
    if (b.vy < 0.25) b.vy = 0;
    b.vx *= 0.97; b.vz *= 0.97;
    ev |= EV_FLOOR;
  }
  if (b.y < 0.8) {
    if (b.x > WALL_X && b.vx > 0) { b.x = WALL_X; b.vx *= -0.4; ev |= EV_WALL; }
    else if (b.x < -WALL_X && b.vx < 0) { b.x = -WALL_X; b.vx *= -0.4; ev |= EV_WALL; }
    if (b.z > WALL_Z && b.vz > 0) { b.z = WALL_Z; b.vz *= -0.4; ev |= EV_WALL; }
    else if (b.z < -WALL_Z && b.vz < 0) { b.z = -WALL_Z; b.vz *= -0.4; ev |= EV_WALL; }
  }
  return ev;
}

// ---------------------------------------------------------------- racket

export const RUBBER = { e: 0.80, eSlope: 0.0135, eMin: 0.56, mu: 1.25, et: 0.45 };
export const BLADE_R = 0.078;

/**
 * Ball against inverted rubber. n points from the rubber toward the ball. off = distance of the hit from the
 * centre of the blade in metres; off-centre hits are slower, exactly like missing the sweet spot.
 */
export function racketHit(b, nx, ny, nz, px, py, pz, off = 0) {
  const un = (b.vx - px) * nx + (b.vy - py) * ny + (b.vz - pz) * nz;
  let e = RUBBER.e - RUBBER.eSlope * Math.abs(un);
  if (e < RUBBER.eMin) e = RUBBER.eMin;
  const q = Math.min(1.3, off / BLADE_R);
  e *= 1 - 0.28 * q * q;
  return impact(b, nx, ny, nz, e, RUBBER.mu, RUBBER.et, px, py, pz);
}

// ---------------------------------------------------------------- trajectory prediction

export const TR_DT = 0.004;
export const TR_N = 700;

/** Sampled future of the ball. Reused, never reallocated. */
export class Trajectory {
  constructor() {
    this.x = new Float64Array(TR_N); this.y = new Float64Array(TR_N); this.z = new Float64Array(TR_N);
    this.vy = new Float64Array(TR_N);
    this.n = 0; this.t0 = 0;
    this.b = makeBall(); this.s = makeBall();      // s: where it starts, for looking at one moment of it again
    // up to 3 table bounces: sample index and position
    this.bi = new Int32Array(3); this.bx = new Float64Array(3); this.bz = new Float64Array(3);
    this.nb = 0; this.net = false; this.floorI = -1;
  }
  compute(ball, t0) {
    const b = copyBall(this.b, ball); copyBall(this.s, ball);
    this.t0 = t0; this.nb = 0; this.net = false; this.floorI = -1;
    let i = 0;
    for (; i < TR_N; i++) {
      this.x[i] = b.x; this.y[i] = b.y; this.z[i] = b.z; this.vy[i] = b.vy;
      const ev = stepBall(b, TR_DT);
      if (ev & EV_TABLE) {
        if (this.nb < 3) { this.bi[this.nb] = i + 1; this.bx[this.nb] = hit.x; this.bz[this.nb] = hit.z; this.nb++; }
      }
      if (ev & EV_NET) this.net = true;
      if (ev & (EV_FLOOR | EV_SIDE)) { this.floorI = i + 1; i++; break; }
    }
    this.n = i;
    return this;
  }
  /** The whole ball, with its speed and spin, at sample i. */
  at(i, out) { copyBall(out, this.s); for (let k = 0; k < i; k++) stepBall(out, TR_DT); return out; }
}
