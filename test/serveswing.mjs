// Your own serve as drawn: does the racket move the moment you push, keep moving, and swing through the ball?
// node test/serveswing.mjs [show]
import assert from 'node:assert/strict'; import { World } from '../src/world.js'; import { ROBOTS } from '../src/ai.js'; import { RacketPose } from '../src/render/racket.js';
const DT = .007, show = process.argv[2], rows = [];
for (const kind of [0, 1, 2]) for (const fh of [true, false]) for (const early of [.29, .33, .38, .44, .5]) {      // seconds from the toss to the push
  const w = new World({ assist: 'standard', sens: 1, power: 1, autoFoot: true }, ROBOTS[2], { bestOf: 9999, firstServer: 0 }), p = w.player, pose = new RacketPose(-1, true); let T = 0, tossAt = -1, hitAt = -1, pz = 0, py = 0, px = 0; const tr = [];
  const tick = (f = 0) => { for (let i = 0; i < 7; i++) w.step(0, f * .001); T += DT; let h = false; for (const e of w.events) { if (e.type === 'toss') tossAt = T; if (e.type === 'racket' && e.side === 0 && hitAt < 0) { hitAt = T; h = true; } } w.events.length = 0;
    const tc = p.strike.valid && w.state === 'rally' ? p.strike.t - w.time : -1; pose.update(DT, p, p.hand, p.fh, p.kind(), tc); const v = Math.hypot(pose.pos.x - px, pose.pos.y - py, pose.pos.z - pz) / DT, fwd = (pz - pose.pos.z) / DT; px = pose.pos.x; py = pose.pos.y; pz = pose.pos.z; tr.push({ t: T, v, fwd, z: pz, y: py, h }); };
  p.spinBtn = kind; for (let i = 0; i < 60; i++) tick(); if (!fh) w.flip(); for (let i = 0; i < 60; i++) tick(); w.toss(); while (tossAt < 0) tick(); while (T < tossAt + early) tick();
  const push = T; for (let i = 0; i < 80; i++) { const u = (T - push) / .12; tick(u < 1 ? 3.2 * Math.sin(Math.PI * u) : 0); }
  if (hitAt < 0) { rows.push(`${kind} ${fh} ${early} no hit`); continue; }
  const wait = tr.filter(s => s.t > push + .015 && s.t <= hitAt), still = wait.filter(s => s.v < .25).length * DT, at = wait.slice(-2).reduce((a, s) => a + s.v, 0) / Math.min(2, wait.length || 1), after = tr.filter(s => s.t > hitAt && s.t < hitAt + .06), slow = Math.min(...after.map(s => s.v)), top = Math.max(...tr.filter(s => s.t > hitAt - .045 && s.t < hitAt - .003).map(s => s.v)), thru = after.slice(0, 3).reduce((a, s) => a + s.v, 0) / 3, move = after.reduce((a, s) => a + s.v * DT, 0);
  rows.push({ kind: ['flat', 'top', 'back'][kind], side: fh ? 'forehand' : 'backhand', push: early, wait: +(hitAt - push).toFixed(3), still: +still.toFixed(3), hitSpeed: +at.toFixed(2), slowestAfter: +slow.toFixed(2), moved60ms: +move.toFixed(3), kept: +(thru / top).toFixed(2) });
  if (show && kind === +show && early === .36 && fh) for (const s of tr) if (s.t > push - .1 && s.t < hitAt + .3) console.log((s.t - hitAt).toFixed(3), 'speed', s.v.toFixed(2), 'forward', s.fwd.toFixed(2), 'z', s.z.toFixed(3), 'y', s.y.toFixed(3), s.h ? '<- hit' : ''); }
console.table(rows);
if (!process.env.LOOK) for (const r of rows) { assert.ok(r.still <= (r.push < .2 ? .12 : .05), 'stands still after the push'); assert.ok(r.hitSpeed > 1.5, 'moving at the hit'); assert.ok(r.slowestAfter > .8, 'swings through'); assert.ok(r.kept > (r.push < .5 ? .75 : .5), 'the racket brakes at the ball'); }
