// Serve practice: you always serve, nobody returns it, every serve is judged, and the next ball is there soon. node test/solo.mjs
import assert from 'node:assert/strict'; import { World } from '../src/world.js'; import { ROBOTS } from '../src/ai.js';
const world = assist => new World({ assist, sens: 1, power: 1, autoFoot: true, leftHanded: false }, ROBOTS[6], { solo: true });
for (const assist of ['casual', 'standard', 'sim']) { const w = world(assist), p = w.player, x0 = w.foe.x, n = 54; let wait = 0, short = 0, long = 0, foe = 0;
  for (let k = 0; k < n; k++) { p.spinBtn = k % 3; p.keys.sideL = k % 9 < 3 ? 1 : 0; p.keys.sideR = k % 9 > 5 ? 1 : 0; for (let i = 0; i < 60; i++) w.step(0, 0); if (k % 2) w.flip(); for (let i = 0; i < 60; i++) w.step(0, 0);
    assert.equal(w.server, 0); assert.equal(w.state, 'ready'); w.toss(); const pow = [1, 2.2, 5][Math.floor(k / 9) % 3]; let hit = -1, i = 0; const T = k => i / 1000;
    for (; i < 12000; i++) { const u = (w.state === 'toss' ? w.stateT : 9) - .38; w.step(0, u > 0 && u < .11 ? pow * Math.sin(Math.PI * u / .11) * .001 : 0); for (const e of w.events) { if (e.type === 'racket') { if (e.side) foe++; else hit = i; } if (e.type === 'point' && e.result.winner === 0) w.short ? short++ : long++; } w.events.length = 0; if (hit >= 0 && w.state === 'ready') break; }
    assert.ok(hit >= 0 && w.state === 'ready', 'the next ball comes'); wait = Math.max(wait, (i - hit) / 1000); }
  const [good, bad] = w.match.score; console.log(`  ${assist}: ${n} serves, in ${good} (${short} short, ${long} long), missed ${bad}, let ${n - good - bad} | next ball after ${wait.toFixed(1)} s at most`);
  assert.equal(foe, 0, 'nobody hits it back'); assert.equal(w.foe.x, x0); assert.ok(good > n * .8 && short && long && !w.match.over); assert.ok(wait < 4); }
{ // Space takes the next ball as soon as the serve is in, and the serve still counts
  const w = world('casual'); for (let i = 0; i < 200; i++) w.step(0, 0); w.toss(); for (let i = 0; i < 3000 && w.match.phase !== 'live'; i++) { const u = w.stateT - .38; w.step(0, w.state === 'toss' && u > 0 && u < .11 ? .002 * Math.sin(Math.PI * u / .11) : 0); } w.skip(); w.step(0, 0); assert.equal(w.state, 'ready'); assert.deepEqual(w.match.score, [1, 0]); }
{ const w = new World({ assist: 'casual', sens: 1, power: 1, autoFoot: true }, ROBOTS[2], { practice: true }); assert.equal(w.server, 1); assert.equal(w.solo, false); } console.log('  ok skipping, and rally practice as before');
