// Push harder and the ball never gets weaker, and the word on how well you met it is the right one. node test/harder.mjs   LOOK=1 shows every ball
import assert from 'node:assert/strict'; import { Player } from '../src/player.js'; import { World } from '../src/world.js'; import { ROBOTS } from '../src/ai.js'; import { makeShot } from '../src/solver.js'; import { solveFeed, feedOf } from '../src/feeds.js'; import { chooseStrike, makeStrike } from '../src/strike.js';
import { Trajectory, TR_DT, makeBall, copyBall, stepBall, racketHit, hit, R, EV_TABLE, EV_NET, EV_FLOOR } from '../src/physics.js';
const REV = 2 * Math.PI, BALLS = ['easy', 'loop', 'chop', 'longtop', 'nospin', 'smash', 'shortback'];
/** The ball where you would hit it. */
function incoming(id) { const b = copyBall(makeBall(), solveFeed(feedOf(id), 2, 1, -1.6)), tr = new Trajectory(); for (;;) if (stepBall(b, .001) & EV_TABLE && hit.z > 0) { const s = chooseStrike(tr.compute(b, 0), 1, true, 0, TR_DT, makeStrike(), 0, 1.47, 1); return tr.at(s.i, makeBall()); } }
/** One stroke in the middle of the blade, straight ahead: how fast and with how much spin the ball leaves, and whether it lands. */
function stroke(ball, assist, fh, btn, m) {
  const p = new Player({ assist, leftHanded: false, sens: 1, power: 1 }), sh = makeShot(), b = copyBall(makeBall(), ball); p.fh = fh; p.spinBtn = btn; p.aimX = 0; p.aimF = 1; p.pf = m; p.plan(b, 0, m, sh); p.apply(b, sh, sh.ph, 0);
  const v = Math.hypot(b.vx, b.vy, b.vz), top = -b.wx / REV; let lands = false; for (let i = 0; i < 4000; i++) { const ev = stepBall(b, .001); if (ev & (EV_NET | EV_FLOOR)) break; if (ev & EV_TABLE) { lands = hit.z < 0; break; } }
  return { v, top, lands, much: Math.hypot(v, Math.sqrt(2 / 3) * R * REV * top) };      // much: speed and spin together, by the energy in them
}
let worst = { top: 0, flat: 0, back: 0 }, dips = { top: 0, flat: 0, back: 0 }, n = 0; const where = {}, missed = { casual: 0, standard: 0, sim: 0 };
for (const assist of ['casual', 'standard', 'sim']) for (const id of BALLS) { const ball = incoming(id); for (const fh of [true, false]) for (const btn of [0, 1, 2]) { const kind = ['flat', 'top', 'back'][btn]; let most = 0, dip = 0, row = '';
  for (let m = .5; m <= 8; m += .25) { const r = stroke(ball, assist, fh, btn, m); n++; if (!r.lands) missed[assist]++; if (r.much > most) most = r.much; dip = Math.max(dip, 1 - r.much / most); if (m % 1 === 0) row += ` ${(r.v * 3.6).toFixed(0)}/${r.top.toFixed(0)}`; }
  if (dip > .1) dips[kind]++; if (dip > worst[kind]) { worst[kind] = dip; where[kind] = `${assist} ${id} ${fh ? 'forehand' : 'backhand'}`; } if (process.env.LOOK) console.log(`  ${assist} ${id} ${fh ? 'fh' : 'bh'} ${kind}${row}`); } }
const pc = x => (100 * x).toFixed(0) + '%'; console.log(`  ${n} pushes, off the table ${Object.entries(missed).map(([k, v]) => `${k} ${pc(3 * v / n)}`).join(', ')}. A harder push is at most this much weaker: ${Object.keys(worst).map(k => `${k} ${pc(worst[k])} (${where[k]})`).join(', ')}`);
assert.ok(worst.top < .1, 'a harder topspin is a weaker one'); assert.ok(worst.flat < .13 && worst.back < .25 && dips.back <= 12, 'a harder push is a weaker ball'); assert.ok(missed.casual + missed.standard < n * .005 && missed.sim < n / 3 * .12, 'hit in the middle of the blade and off the table');
{ const b = incoming('loop'), soft = stroke(b, 'standard', true, 1, 3), hard = stroke(b, 'standard', true, 1, 8); console.log(`  against a loop, a medium push: ${(soft.v * 3.6).toFixed(0)} km/h ${soft.top.toFixed(0)} rev/s, flat out: ${(hard.v * 3.6).toFixed(0)} km/h ${hard.top.toFixed(0)} rev/s`); assert.ok(hard.v > soft.v * 1.2 && hard.top > soft.top, 'flat out is worth nothing'); }

// a ball met in the middle, off it, with an early push and with a late one. Every assist level must say the same
const bell = u => (u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0);
for (const assist of ['casual', 'standard', 'sim']) for (const [want, off, at] of [['centre', 0, 0], ['off', .08, 0], ['early', 0, -.16], ['late', 0, .1]]) {
  const w = new World({ assist, sens: 1, power: 1, autoFoot: true, leftHanded: false }, ROBOTS[3], { bestOf: 9, practice: true, firstServer: 1, drill: { ball: 'easy', place: 2, pace: 1, on: false } }), p = w.player, said = []; let due = 9e9, now = null;
  for (let i = 0; i < 20000 && said.length < 3; i++) { const s = p.strike; let x = 0; if (w.state === 'rally' && w.match.hitter === 1 && s.valid && p.decided) { x = Math.max(-3, Math.min(3, (s.x - off - p.x) * 12)); if (w.time < s.t - .25) due = s.t + at; } else if (w.state !== 'rally') { due = 9e9; }
    w.step(x * .001, 3 * bell((w.time - due + .05) / .1) * .001);
    for (const e of w.events) { if (e.type === 'racket' && e.side === 0) now = { t: w.time, k: e.touch }; if (e.type === 'late' && now) now.k = p.last.touch; } w.events.length = 0; if (now && w.time > now.t + .25) { said.push(now.k); now = null; } }
  console.log(`  ${assist}, ${want}: ${said.join(', ')}`); assert.ok(said.length === 3 && said.every(k => k === want), 'the wrong word for this hit'); }
