// Shared by human footwork and robots: where along the ball's future path to meet it.
import { TABLE_Y } from './physics.js';

export function makeStrike() { return { valid: false, i: 0, t: 0, x: 0, y: 0, z: 0, inFront: false }; }

/** Sample range in which side s (+1 human, -1 robot) may legally hit. bounced: it already bounced there. */
export function window(tr, s, bounced, out) {
  out.i0 = -1; out.i1 = tr.n - 1;
  if (bounced) {
    out.i0 = 0;
    if (tr.nb > 0) out.i1 = tr.bi[0];
  } else {
    for (let k = 0; k < tr.nb; k++) {
      if (tr.bz[k] * s > 0) { out.i0 = tr.bi[k]; if (k + 1 < tr.nb) out.i1 = tr.bi[k + 1]; break; }
      if (k === 1) break;
    }
  }
  return out;
}
const RISE = 1.9;                   // metres from the net: a ball that would still be rising beyond this you take on the rise
const win = { i0: 0, i1: 0 }, ASIDE = 0.84, CORNER = 1.2;      // this far from the middle a ball is clear of the side of the table

/** nearest: closest to the net the racket can reach. pref: -1 = early off the bounce, 0 = top of the bounce, +1 = late, away from the table.
 *  head: for a player who smashes high balls, how high that is. hand: 1 if they are right-handed, -1 left-handed. */
export function chooseStrike(tr, s, bounced, pref, dtS, out, nearest = 0, head = 0, hand = 1) {
  window(tr, s, bounced, win);
  out.valid = false;
  if (win.i0 < 0 || win.i1 - win.i0 < 6) return out;
  const { i0, i1 } = win;
  let pk = i0;
  while (pk < i1 - 2 && tr.vy[pk + 1] > 0) pk++;
  const zb = tr.z[i0] * s, zp = tr.z[pk] * s;
  let zt;
  if (pref >= 0) zt = Math.max(zp + 0.06, 1.5) + pref * 0.65;
  else zt = Math.max(zp + 0.06 + pref * 0.3, zb + 0.16, 1.4 + (1 + pref) * 0.1);
  // yours, and still rising far behind the table: do not run back after it, take it on the rise where you stand
  let i = pk; if (head && pref <= 0 && zp > RISE) { zt = Math.max(zb + 0.3, RISE); i = i0; }
  while (i < i1 - 2 && tr.z[i] * s < zt) i++;
  if (tr.z[i] * s < zt - 0.03 || (tr.z[i] * s < 1.42 && i > pk)) {
    // it will not come long enough: go in and take it at the top of the bounce
    i = pk;
  }
  // yours, with the top of its bounce just over the end of the table: lean in and take it there, instead of letting it drop first
  if (head && pref <= 0 && tr.z[i] * s < 1.65) while (i > pk && tr.y[i] < tr.y[pk] - 0.06) i--;
  // yours, and it leaves over the side of the table on your backhand side: go round the corner and take it there, as soon as it is clear of the table and past the top of its bounce, instead of running after it as it gets wider. On the forehand side your arm needs that room, so there you
  // let it come until you can hit it from round the corner
  if (head && pref <= 0 && tr.x[i] * hand < 0) { let j = i; while (j > pk && Math.abs(tr.x[j - 1]) > ASIDE) j--; if (j < i && Math.abs(tr.x[j]) > ASIDE && tr.z[j] * s < 1.37) i = j; }
  if (head && pref <= 0 && tr.x[i] * hand > 0.7) while (i < i1 - 2 && tr.z[i] * s < CORNER && tr.y[i + 1] > TABLE_Y + 0.08 && Math.abs(tr.x[i]) < 1.6) i++;
  // near the end line a ball below the table top can only be hit into the table, so meet it before it drops
  const floorAt = z => (z < 1.42 ? TABLE_Y + 0.05 : z < 1.8 ? TABLE_Y + 0.05 - (z - 1.42) * 0.18 : z < 2.4 ? 0.74 : Math.max(0.5, 0.74 - (z - 2.4) * 0.2));
  while (i > pk && tr.y[i] < floorAt(Math.abs(tr.z[i]))) i--;
  while (i < i1 - 2 && tr.y[i] > 1.62) i++;           // a lob: wait for it to come down to smashing height
  while (i < i1 - 2 && tr.z[i] * s < nearest) i++;    // too close to the net to reach: let it come
  // yours, and it bounces high: smashed at the height of your head, over the end of the table, and never left to drop
  if (head && tr.y[pk] > 1.2) {
    const far = 1.3 + Math.max(-1, Math.min(2, pref)) * 0.35, low = Math.min(tr.y[pk] - 0.04, head - 0.03 - 0.12 * Math.max(0, Math.min(1, pref)));
    i = pk; while (i < i1 - 2 && (tr.y[i] > head + 0.12 || (tr.z[i] * s < far && tr.y[i + 1] > low))) i++;
    while (i > i0 + 6 && tr.z[i] * s < 0.35 && tr.z[i - 1] * s > tr.z[i] * s) i--;      // it spins back toward the net: go in and get it
  }
  out.valid = true; out.i = i; out.t = tr.t0 + i * dtS;
  out.x = tr.x[i]; out.y = tr.y[i]; out.z = tr.z[i];
  out.inFront = Math.abs(out.z) < 1.37;
  return out;
}
