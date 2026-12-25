// Garbage collection during play. node test/gc.mjs
import { PerformanceObserver } from 'node:perf_hooks'; import { World, STEP } from '../src/world.js'; import { ROBOTS } from '../src/ai.js'; import { Hand } from './champion.mjs';
const g = []; new PerformanceObserver(l => l.getEntries().forEach(e => g.push(e.duration))).observe({ entryTypes: ['gc'] });
const w = new World({ assist: 'casual', sens: 1, power: 1, autoFoot: true, leftHanded: false }, ROBOTS[5], { bestOf: 9999 }), H = new Hand();
for (let i = 0; i < 300000; i++) { H.step(w, STEP); w.step(H.mx, H.mf); w.events.length = 0; if (w.state === 'over') w.stateT = 99; if (i % 20000 === 0) await new Promise(r => setTimeout(r)); }
await new Promise(r => setTimeout(r, 50)); console.log('5 min of play: collections', g.length, 'total ms', g.reduce((a, c) => a + c, 0).toFixed(1), 'longest ms', Math.max(0, ...g).toFixed(2));
