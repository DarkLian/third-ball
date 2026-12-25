import assert from 'node:assert/strict';
import * as P from '../src/physics.js';
import { solveStroke, feasibleStroke, solveServe, makeShot } from '../src/solver.js';
const log = (n, v) => console.log('  ok', n, v ?? '');
const mk = o => Object.assign(P.makeBall(), o);
// 1 restitution
{ const b = mk({ y: P.TABLE_Y + P.R + 0.30, z: 0.7 }); let mx = 0, bounced = false;
  for (let i = 0; i < 1500; i++) { const e = P.stepBall(b, .001); if (e & 1) { if (bounced) break; bounced = true; } if (bounced) mx = Math.max(mx, b.y); }
  const h = mx - P.TABLE_Y - P.R; assert(h > .22 && h < .26); log('30 cm drop rebounds (m)', h.toFixed(3)); }
// 2 spin in flight: moving to -z, topspin wx<0
const fly = (wx, wy = 0) => { const b = mk({ y: 1.1, z: 1.5, vz: -9, vy: 1, wx, wy }); let land; for (let i = 0; i < 2000; i++) if (P.stepBall(b, .001) & 5) { land = { x: P.hit.x, z: P.hit.z, vz: b.vz, vy: b.vy }; break; } return land; };
{ const t = fly(-300), n = fly(0), k = fly(300); assert(t.z > n.z && n.z > k.z); log('landing z topspin/none/backspin', [t.z, n.z, k.z].map(v => v.toFixed(2)).join(' ')); }
// 3 kick / check on bounce, same incoming velocity
{ const f = wx => { const b = mk({ y: P.TABLE_Y + .03, z: .5, vz: -3, vy: -4, wx }); while (!(P.stepBall(b, .001) & 1)); return -b.vz; };
  const t = f(-400), n = f(0), k = f(300); assert(t > 3 && t > n && n > k); log('speed after bounce top/none/back', [t, n, k].map(v => v.toFixed(2)).join(' ')); }
// 4 passive vertical racket: incoming topspin (moving +z, wx>0) pops up; backspin dives
{ const f = wx => { const b = mk({ vz: 7, wx }); P.racketHit(b, 0, 0, -1, 0, 0, 0); return b.vy; };
  assert(f(300) > 1 && f(-300) < -1); log('rebound vy off neutral racket top/back', f(300).toFixed(2) + ' ' + f(-300).toFixed(2)); }
// 5 loop spin rate
{ const b = mk({ vz: 5, wx: 100 }); P.racketHit(b, 0, Math.sin(-.6), -Math.cos(-.6), 0, 11, -10); const rps = -b.wx / 2 / Math.PI; assert(rps > 40 && rps < 150); log('hard loop spin (rev/s), speed', rps.toFixed(0) + ' ' + Math.hypot(b.vy, b.vz).toFixed(1)); }
// 6 energy never increases on static impacts
{ let bad = 0; for (let i = 0; i < 20000; i++) { const r = () => Math.random() * 2 - 1; const b = mk({ vx: r() * 10, vy: -Math.random() * 10, vz: r() * 20, wx: r() * 600, wy: r() * 600, wz: r() * 600 });
  const E = () => .5 * (b.vx ** 2 + b.vy ** 2 + b.vz ** 2) + .5 * (2 / 3) * P.R ** 2 * (b.wx ** 2 + b.wy ** 2 + b.wz ** 2); const e0 = E();
  i & 1 ? P.impact(b, 0, 1, 0, .9, .25, 0, 0, 0, 0) : P.racketHit(b, 0, 1, 0, 0, 0, 0); if (E() > e0 + 1e-9) bad++; } assert.equal(bad, 0); log('no energy created in 20000 random impacts'); }
// 7 no tunnelling at extreme speed
{ let miss = 0; for (let i = 0; i < 5000; i++) { const b = mk({ x: (Math.random() - .5) * 1.4, y: 1.5, z: .3 + Math.random(), vy: -20 - Math.random() * 40, vz: Math.random() - .5 }); let ok = false; for (let k = 0; k < 100; k++) if (P.stepBall(b, .001) & 1) { ok = true; break; } if (!ok) miss++; }
  for (let i = 0; i < 5000; i++) { const b = mk({ x: (Math.random() - .5) * 1.4, y: .84 + Math.random() * .05, z: .2 + Math.random() * .1, vz: -20 - Math.random() * 40 }); let ok = false; for (let k = 0; k < 60; k++) { const e = P.stepBall(b, .001); if (e & 2) { ok = true; break; } } if (!ok || b.z < 0) miss++; }
  assert.equal(miss, 0); log('no tunnelling through table or net at 20-60 m/s'); }
// 8 prediction step matches live step
{ const errs = []; for (let i = 0; i < 1000; i++) { const b = mk({ x: Math.random() * .6 - .3, y: 1.1, z: -1.6, vx: Math.random() - .5, vy: 1.5 + Math.random(), vz: 5 + Math.random() * 4, wx: (Math.random() - .3) * 500, wy: Math.random() * 200 - 100 });
  const T = new P.Trajectory().compute(b, 0); let mx = 0; for (let k = 1; k < T.n; k++) { let e = 0; for (let j = 0; j < 4; j++) e |= P.stepBall(b, .001); if (e & 6) break; if (b.z > 2) break; mx = Math.max(mx, Math.hypot(b.x - T.x[k], b.y - T.y[k], b.z - T.z[k])); } errs.push(mx); }
  errs.sort((a, b) => a - b); assert(errs[980] < .012); log('prediction error median / p98 (mm)', (errs[500] * 1000).toFixed(2) + ' / ' + (errs[980] * 1000).toFixed(2)); }
// 9 solver lands strokes for a grid of incoming balls
{ const out = makeShot(); const res = {}; const d = Math.PI / 180; let t = 0, n = 0;
  const kinds = { block: [1.3, 8, 0], drive: [7, 12, 0], loop: [11, 48, 0], push: [3.5, -35, 0], sideloop: [10, 45, .6] };
  for (const [k, [S, be, side]] of Object.entries(kinds)) for (const wx of [250, 0, -250]) { let ok = 0, tot = 0; const e = [];
    for (let i = 0; i < 200; i++) { const b = mk({ x: Math.random() * 1.2 - .6, y: .8 + Math.random() * .3, z: 1.5 + Math.random() * .4, vz: 3 + Math.random() * 5, vy: Math.random() * 3 - 2, vx: Math.random() - .5, wx, wy: Math.random() * 100 - 50 });
      const tx = Math.random() * 1.2 - .6; const t0 = performance.now(); feasibleStroke(b, { x: b.wx, y: b.wy, z: b.wz }, -1, S, be * d, side, tx, .9, .03, 1, 14, out); t += performance.now() - t0; n++;
      const c = Math.cos(out.th); P.racketHit(b, c * Math.sin(out.ph), Math.sin(out.th), -c * Math.cos(out.ph), out.vx, out.vy, out.vz); let ev; for (let j = 0; j < 3000; j++) { ev = P.stepBall(b, .001); if (ev) break; }
      tot++; if (ev === 1 && P.hit.z < 0) { ok++; e.push(Math.hypot(P.hit.x - tx)); } }
    res[k + '/' + (wx > 0 ? 'vsTop' : wx < 0 ? 'vsBack' : 'vsFlat')] = ok / tot; }
  console.table(res); log('solver mean ms', (t / n).toFixed(3)); for (const v of Object.values(res)) assert(v > .85, 'solver'); }
// 10 serves
{ const out = makeShot(); const d = Math.PI / 180; const res = {}; let t = 0, n = 0;
  for (const [k, [be, side, tp]] of Object.entries({ flatDeep: [0, 0, 1.1], topDeep: [20, 0, 1.1], backShort: [-45, 0, .5], backDeep: [-45, 0, 1.05], sideShort: [-20, .9, .6], sideTop: [20, -.9, 1.0] })) { let ok = 0, tot = 0;
    for (const S of [3, 4, 5, 6, 8]) for (const x of [-.5, 0, .5]) for (const y of [.95, 1.02, 1.12]) { const b = mk({ x, y, z: 1.55, vy: -1.5 }); const tx = -x * .7; const t0 = performance.now(); solveServe(b, -1, S, be * d, side, tx, tp, 5, 0.5, out); t += performance.now() - t0; n++;
      const c = Math.cos(out.th); P.racketHit(b, c * Math.sin(out.ph), Math.sin(out.th), -c * Math.cos(out.ph), out.vx, out.vy, out.vz); const seq = []; for (let j = 0; j < 3000 && seq.length < 2; j++) { const ev = P.stepBall(b, .001); if (ev & 1) seq.push(P.hit.z > 0 ? 'own' : 'opp'); else if (ev) seq.push('x'); }
      tot++; if (seq.join() === 'own,opp') ok++; } res[k] = (ok / tot).toFixed(2); assert(ok / tot > .95, 'serve ' + k); }
  console.table(res); log('serve solve mean ms', (t / n).toFixed(2)); }
