// The strokes of table tennis: can you play each of them, and not only at one lucky strength of push? Standard help, hit in the middle of the blade.
// node test/strokes.mjs   LOOK=1 shows every push
import assert from 'node:assert/strict'; import { Player } from '../src/player.js'; import { World } from '../src/world.js'; import { ROBOTS } from '../src/ai.js'; import { makeShot } from '../src/solver.js'; import { solveFeed, feedOf } from '../src/feeds.js'; import { chooseStrike, makeStrike } from '../src/strike.js';
import { Trajectory, TR_DT, NET_TOP, makeBall, copyBall, stepBall, hit, EV_TABLE, EV_NET } from '../src/physics.js';
const REV = 2 * Math.PI, PUSH = [.3, .6, 1, 1.5, 2, 3, 4, 6, 8];
/** The ball where you would hit it. pref: -1 early, 2 and 3 from far back. */
function incoming(id, pref = 0) { const b = copyBall(makeBall(), solveFeed(feedOf(id), 2, 1, -1.6)), tr = new Trajectory(); for (;;) if (stepBall(b, .001) & EV_TABLE && hit.z > 0) return tr.at(chooseStrike(tr.compute(b, 0), 1, true, pref, TR_DT, makeStrike(), 0, 1.47, 1).i, makeBall()); }
/** v: km/h, top and side: turns a second, x and z: where it lands, z from the net, h: cm over the net, twice: it bounces twice over there. */
function stroke(ball, { fh = true, btn = 0, key = 0, aim = 0, meant = 0, lob = false }, m) {
  const p = new Player({ assist: 'standard', leftHanded: false, sens: 1, power: 1 }), sh = makeShot(), b = copyBall(makeBall(), ball); p.fh = fh; p.spinBtn = btn; p.keys.sideR = key > 0 ? 1 : 0; p.keys.sideL = key < 0 ? 1 : 0; p.keys.back = lob ? 1 : 0; p.aimX = Math.sin(aim / 57.3) * m; p.aimF = Math.cos(aim / 57.3) * m; p.pf = m; p.meant = meant; p.hi = ball.y > 1.15;
  p.plan(b, 0, m, sh); p.apply(b, sh, sh.ph, 0); const o = { v: Math.hypot(b.vx, b.vy, b.vz) * 3.6, top: -b.wx / REV, side: Math.abs(b.wy / REV), ok: false, twice: false, x: 0, z: 0, h: 0 };
  for (let i = 0; i < 4000; i++) { const z = b.z, ev = stepBall(b, .001); if (z > 0 && b.z <= 0) o.h = (b.y - NET_TOP) * 100; if (ev & EV_NET) return o; if (ev & EV_TABLE) { if (hit.z > 0) return o; if (o.ok) { o.twice = true; return o; } o.ok = true; o.x = Math.abs(hit.x); o.z = -hit.z; } else if (ev) return o; } return o; }
const W = 1, S = -1, BH = false;
// name, the ball it is played against, how, what makes it that stroke, and at how many of the nine pushes at least
const LIST = [
  ['short push on a short ball', 'shortback', 0, { btn: 2, meant: S }, o => o.twice && o.top < -5 && o.h < 15, 6],
  ['short push on a long backspin', 'chop', 0, { btn: 2, meant: S }, o => o.twice && o.top < -5 && o.h < 20, 2],
  ['fast long push', 'chop', 0, { btn: 2, meant: W }, o => o.z > 1 && o.v > 30 && o.top < -10, 5],
  ['sidespin push', 'chop', 0, { btn: 2, key: 1 }, o => o.top < -12 && o.side > 20, 4],
  ['flick', 'shortback', 0, { btn: 1, meant: W }, o => o.v > 40, 4],
  ['banana flick', 'shortback', 0, { btn: 1, key: 1, fh: BH, meant: W }, o => o.v > 38 && o.top > 50 && o.side > 20, 4],
  ['stop block', 'loop', -1, { fh: BH, meant: S }, o => o.z < .65 && o.v < 28, 4],
  ['chop block', 'loop', -1, { btn: 2, key: 1, fh: BH }, o => o.top < 10 && o.side > 20 && o.v < 40, 4],
  ['spinny loop', 'chop', 0, { btn: 1 }, o => o.top > 90 && o.v < 50, 3],
  ['power loop on backspin', 'chop', 0, { btn: 1, meant: W }, o => o.v > 60 && o.top > 40, 4],
  ['power loop on topspin', 'loop', 0, { btn: 1, meant: W }, o => o.v > 75 && o.top > 40, 3],
  ['hook or fade loop', 'loop', 0, { btn: 1, key: 1, meant: W }, o => o.top > 55 && o.v > 45 && o.side > 35, 2],
  ['backhand off the bounce', 'loop', -1, { btn: 1, fh: BH }, o => o.v > 50 && o.top > 80, 3],
  ['backhand punch', 'loop', -1, { fh: BH, meant: W }, o => o.v > 60 && o.top < 45, 3],
  ['drive through backspin', 'chop', 0, { meant: W }, o => o.v > 50 && o.top < 35, 3],
  ['loop from far back', 'loop', 3, { btn: 1 }, o => o.v > 75 && o.top > 80, 2],
  ['long chop', 'loop', 2, { btn: 2 }, o => o.top < -50, 3],
  ['smash of a high ball', 'high', 0, {}, o => o.v > 75, 2],
  ['lob', 'loop', 3, { lob: true }, o => o.h > 80 && o.z > .6, 2],
  ['drop shot', 'easy', 0, { btn: 2, meant: S }, o => o.twice && o.v < 22, 5],
  ['short angle over the side line', 'easy', 0, { btn: 1, aim: 45, meant: S }, o => o.x > .58 && o.z < .75 && o.top > 25, 5],
];
const bad = []; for (const [name, id, pref, how, is, least] of LIST) { const ball = incoming(id, pref), R = PUSH.map(m => stroke(ball, how, m)), good = R.filter(o => o.ok && is(o)), off = R.filter(o => !o.ok).length, b = good[good.length >> 1]; if (good.length < least || off) bad.push(name);
  console.log(`  ${name.padEnd(32)} ${good.length} of ${R.length} pushes (at least ${least})${off ? `, ${off} miss the table` : ''}${b ? `, such as ${b.v.toFixed(0)} km/h, top ${b.top.toFixed(0)}, side ${b.side.toFixed(0)}, ${(100 * b.z).toFixed(0)} cm past the net` : ''}`);
  if (process.env.LOOK) console.log('     ' + R.map((o, i) => `${PUSH[i]}: ${o.v.toFixed(0)}/${o.top.toFixed(0)}/${o.side.toFixed(0)} z${o.z.toFixed(2)}${o.ok ? '' : ' X'}`).join('  ')); }
assert.deepEqual(bad, [], 'strokes that cannot be played');

// In a real rally: pressed while the ball comes, W and S are the stroke and your feet stay where they are. Held from before the opponent hits, they walk, and the stroke is an ordinary one
function rally(key, when, autoFoot = true) {
  const w = new World({ assist: 'standard', sens: 1, power: 1, autoFoot, leftHanded: false }, ROBOTS[3], { bestOf: 9, practice: true, firstServer: 1, drill: { ball: 'loop', place: 2, pace: 1, on: false } }), p = w.player, R = []; let at = 9e9, prev = 0;
  for (let i = 0; i < 30000 && !(R.length > 2 && R.at(-1).z !== null); i++) { const s = p.strike, live = w.state === 'rally' && w.match.hitter === 1; let x = 0; if (key) p.keys[key] = when === 'before' ? 1 : live && s.valid && p.decided ? 1 : 0;
    if (live && s.valid && p.decided) { x = Math.max(-3, Math.min(3, (s.x - p.x) * 12)); if (w.time < s.t - .25) at = s.t - .05; } else if (w.state !== 'rally') at = 9e9; const u = (w.time - at) / .1; w.step(x * .001, u > 0 && u < 1 ? 3 * Math.sin(Math.PI * u) * .001 : 0);
    for (const e of w.events) { if (e.type === 'racket' && !e.side) R.push({ v: e.speed * 3.6, from: p.anim.hz, z: null, meant: p.last.meant }); if (e.type === 'table' && e.side === 1 && R.length && R.at(-1).z === null) R.at(-1).z = -e.z; } w.events.length = 0; }
  const avg = k => R.reduce((a, r) => a + r[k], 0) / R.length; return { n: R.length, v: avg('v'), z: avg('z'), from: avg('from'), meant: avg('meant') }; }
const plain = rally(), press = rally('fwd', 'coming'), soft = rally('back', 'coming'), back = rally('back', 'before'), near = rally('fwd', 'before'), feet = rally('fwd', 'coming', false);
const say = (n, r) => `${n} ${r.v.toFixed(0)} km/h, ${(100 * r.z).toFixed(0)} cm deep, hit ${r.from.toFixed(2)} m from the net`; console.log('  ' + [say('no key:', plain), say('W:', press), say('S:', soft), say('S held before:', back), say('W held before:', near)].join('\n  '));
assert.ok(press.v > plain.v * 1.05 && press.z > plain.z - .05, 'W does not press'); assert.ok(soft.v < plain.v * .6 && soft.z < plain.z - .3, 'S is not short'); assert.ok(Math.abs(press.from - plain.from) < .12 && Math.abs(soft.from - plain.from) < .12, 'the feet move with the stroke');
assert.ok(back.from > plain.from + .3 && !back.meant && !near.meant, 'held from before it no longer walks'); assert.ok(!feet.meant, 'without automatic footwork W and S only walk');
