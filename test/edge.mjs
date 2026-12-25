import assert from 'node:assert/strict';
import { World } from '../src/world.js'; import { ROBOTS } from '../src/ai.js'; import { Human, PEOPLE } from './human.mjs'; import { COUNT_M } from '../src/player.js'; import { makeBall, stepBall } from '../src/physics.js';
const base = { assist: 'casual', sens: 1, power: 1, autoFoot: true, leftHanded: false };
const run = (o, mo, pts, person = 'decent', lvl = 1, keys) => { const s = { ...base, ...o }, w = new World(s, ROBOTS[lvl], mo), h = new Human(PEOPLE[person]); let g = 0, wins = 0, servers = new Set(), nan = false;
  while (w.stats.points < pts && w.state !== 'done' && g++ < 9e5) { const [a, b] = h.frame(w, .007); assert(Number.isFinite(a + b), 'test hand produced NaN'); if (keys) keys(w); servers.add(w.server); for (let i = 0; i < 7; i++) w.step(a * COUNT_M / 7, b * COUNT_M / 7); if (!Number.isFinite(w.ball.x + w.player.x + w.foe.x)) nan = true; if (w.state === 'over') w.stateT = 99; for (const e of w.events) if (e.type === 'point' && e.result.winner === 0) wins++; w.events.length = 0; }
  assert(!nan, 'NaN'); return { w, win: wins / w.stats.points, servers }; };
let r = run({ leftHanded: true }, { bestOf: 9999 }, 120); assert(r.win > .85); console.log('  ok left-handed win', r.win.toFixed(2));
r = run({ autoFoot: false }, { bestOf: 9999 }, 120, 'decent', 0, w => { const p = w.player, s = p.strike, k = p.keys; k.left = k.right = k.fwd = k.back = 0; if (s.valid) { const d = s.x - .35 - p.bx, z = s.z + .09 - p.home; if (d > .1) k.right = 1; if (d < -.1) k.left = 1; if (z > .07) k.back = 1; if (z < -.07) k.fwd = 1; } });
assert(r.win > .5); console.log('  ok manual W A S D footwork win', r.win.toFixed(2));
r = run({}, { practice: true }, 60); assert.deepEqual([...r.servers], [1]); assert(!r.w.match.over); console.log('  ok practice: robot always feeds, never ends');
r = run({}, { bestOf: 3 }, 999); assert.equal(r.w.state, 'done'); assert(r.w.match.over); console.log('  ok best of 3 finishes', JSON.stringify(r.w.match.history));
for (const [assist, want] of [['casual', 0], ['sim', 1]]) { const w = new World({ ...base, assist }, ROBOTS[0], { bestOf: 3, firstServer: 0 }); for (let i = 0; i < 300; i++) w.step(0, 0); w.toss(); for (let i = 0; i < 1500; i++) w.step(0, 0); assert.equal(w.match.score[1], want); } console.log('  ok missed toss: caught on Casual, costs a point on Sim');
{ const w = new World({ ...base }, ROBOTS[5], { bestOf: 9999 }); for (let i = 0; i < 60000; i++) { w.step((Math.random() - .5) * .2, (Math.random() - .5) * .2); if (i % 500 === 0) { w.toss(); w.player.spinBtn = i % 3; for (const k in w.player.keys) w.player.keys[k] = Math.random() < .5 ? 1 : 0; } w.events.length = 0; } assert(Number.isFinite(w.ball.x + w.player.x + w.player.z)); console.log('  ok 60 s of violent random input stays stable, score', w.match.score.join('-')); }
{ let mx = 0; const w = new World({ ...base }, ROBOTS[5], { bestOf: 9999 }), h = new Human(PEOPLE.expert); const t = []; for (let i = 0; i < 40000; i++) { const [a, b] = h.frame(w, .007), t0 = performance.now(); for (let j = 0; j < 7; j++) w.step(a * COUNT_M / 7, b * COUNT_M / 7); t.push(performance.now() - t0); w.events.length = 0; } t.sort((a, b) => a - b); console.log('  ok sim cost per 144 Hz frame, ms median/p99.9', t[20000].toFixed(3), t[39960].toFixed(2)); assert(t[39960] < 5); }

{ // sidespin: same swing with Q, nothing, E
  const res = [-1, 0, 1].map(q => { const w = new World({ ...base }, ROBOTS[0], { bestOf: 3 }), p = w.player; for (let i = 0; i < 50; i++) p.update(.001, 0, 0, 0, false);
    p.keys.sideL = q < 0 ? 1 : 0; p.keys.sideR = q > 0 ? 1 : 0; p.spinBtn = 1; p.pf = 3; p.aimX = 0; p.aimF = 3;
    const b = Object.assign(makeBall(), { x: 0, y: 1, z: 1.7, vz: 5, wx: 60 }); p.strikeBall(b, 0); const wy = b.wy / 6.2832, x0 = b.x, z0 = b.z, s0 = b.vx / b.vz; let ev = 0, k = 0; while (!(ev & 1) && k++ < 3000) ev = stepBall(b, .001);
    return { rps: Math.round(wy), curve: Math.round((b.x - (x0 + s0 * (b.z - z0))) * 100), z: b.z }; });
  console.log('  ok sidespin Q / none / E: rev/s', res.map(r => r.rps).join(' / '), ' curve in cm', res.map(r => r.curve).join(' / '));
  assert(res[0].rps * res[2].rps < 0 && Math.abs(res[0].rps) > 15 && res[0].rps < 0 && res[0].curve > 5 && res[2].curve < -5 && res.every(r => r.z < 0)); }
