// What the player sees: does the drawn racket touch the ball when it is hit, and how does it switch between forehand and backhand?
// node test/contact.mjs [assist] [robot] [person|champion] [points]
import { Vector3 } from 'three'; import { World, STEP } from '../src/world.js'; import { ROBOTS } from '../src/ai.js'; import { COUNT_M } from '../src/player.js'; import { RacketPose } from '../src/render/racket.js'; import { Hand } from './champion.mjs'; import { Human, PEOPLE } from './human.mjs';
const [assist = 'casual', lvl = 3, who = 'decent', N = 80] = process.argv.slice(2);
const w = new World({ assist, sens: 1, power: 1, autoFoot: true, leftHanded: false }, ROBOTS[+lvl], { bestOf: 9999 }), H = who === 'champion' ? new Hand() : new Human(PEOPLE[who]), p = w.player, pose = new RacketPose(-1, true);
const gaps = { serve: [], rally: [] }, sw = { incoming: 0, late: 0, idle: 0 }, spinRate = [], v = new Vector3(), tip = new Vector3(), last = new Vector3(0, 1, 0); let fh = p.fh, a = 0, b = 0, i = 0, balls = 0, jump = 0, lp = new Vector3(), per = 0, multi = 0, side = [0, 0];
while (w.stats.points < +N) { if (H.step) { H.step(w, STEP); a = H.mx; b = H.mf; } else if (i % 7 === 0) { [a, b] = H.frame(w, .007); a *= COUNT_M / 7; b *= COUNT_M / 7; }
  const s0 = p.strike.valid ? p.strike.t - w.time : -1, bx = w.ball.x, by = w.ball.y, bz = w.ball.z; w.step(a, b); i++;
  for (const e of w.events) { if (e.type === 'racket' && e.side === 0) { // distance from the ball to the blade as last drawn, in the plane of the blade and out of it
      v.set(bx, by, bz).sub(pose.pos); tip.set(0, 0, 1).applyQuaternion(pose.q); const out = Math.abs(v.dot(tip)), off = Math.sqrt(Math.max(0, v.lengthSq() - out * out)); gaps[e.shots === 1 ? 'serve' : 'rally'].push([Math.max(0, off - .078), Math.max(0, out - .03)]); if (e.shots > 1) side[p.fh ? 0 : 1]++; }
    if (e.type === 'racket' && e.side === 1) { balls++; per = 0; } }
  w.events.length = 0;
  if (p.fh !== fh) { fh = p.fh; per++; if (per > 1) multi++; if (s0 > 0 && s0 < .2) sw.late++; else if (s0 > 0) sw.incoming++; else sw.idle++; }
  { const tc = p.strike.valid && w.state === 'rally' ? p.strike.t - w.time : -1; pose.update(.001, p, p.hand, p.fh, p.kind(), tc); tip.set(0, 0, 1).applyQuaternion(pose.q); if (p.anim.t > .3) spinRate.push(last.angleTo(tip) / .001 * 57.3); last.copy(tip); }
  if (w.state === 'over') w.stateT = 99; }
const q = (A, f) => A.length ? [...A].sort((x, y) => x - y)[Math.min(A.length - 1, Math.floor(A.length * f))] : 0, cm = x => (x * 100).toFixed(1);
for (const k in gaps) { const g = gaps[k].map(x => Math.hypot(x[0], x[1])); console.log(`${assist} ${ROBOTS[+lvl].name} ${who} ${k}: gap between blade and ball at the hit, cm p50/90/max ${cm(q(g, .5))}/${cm(q(g, .9))}/${cm(q(g, 1))}, visibly apart (>3 cm) ${(100 * g.filter(x => x > .03).length / Math.max(1, g.length)).toFixed(0)}% of ${g.length}`); }
console.log(`  side switches per 100 balls: early ${(100 * sw.incoming / balls).toFixed(0)}, in the last 0.2 s ${(100 * sw.late / balls).toFixed(0)}, with no ball coming ${(100 * sw.idle / balls).toFixed(0)}; more than one per ball ${(100 * multi / balls).toFixed(0)} | forehand ${(100 * side[0] / (side[0] + side[1])).toFixed(0)}% | blade turn p99 ${q(spinRate, .99).toFixed(0)} deg/s`);
