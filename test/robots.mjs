// Robot vs robot: do higher levels win, and do the numbers look like table tennis?
import { World } from '../src/world.js'; import { Robot, ROBOTS } from '../src/ai.js';
const N = +process.argv[2] || 150;
export function play(a, b, n) { const s = { assist: 'standard', sens: 1, power: 1, autoFoot: true };
  const w = new World(s, ROBOTS[b], { bestOf: 9999, firstServer: 0 }); w.near = new Robot(ROBOTS[a], 1); w.startPoint();
  const why = {}; let let_ = 0, sf = 0, wins = [0, 0], fast = 0; let guard = 0;
  while (w.stats.points < n && guard++ < 4e6) { w.step(0, 0); if (w.state === 'over') w.stateT = 99; for (const e of w.events) if (e.type === 'point') { if (e.result.let) let_++; else { wins[e.result.winner]++; why[e.result.reason] = (why[e.result.reason] || 0) + 1; } } w.events.length = 0; }
  const p = w.stats.points; return { points: p, win: wins[0] / p, rally: w.stats.rallySum / p, longest: w.stats.longest, fast: w.stats.fastest.map(v => (v * 3.6).toFixed(0)), rps: w.stats.topSpin.map(v => v.toFixed(0)), why, let_ }; }
if (process.argv[1].endsWith('robots.mjs')) {
  for (let i = 0; i < 6; i++) { const r = play(i, i, N); console.log(ROBOTS[i].name.padEnd(8), 'mirror rally', r.rally.toFixed(1), 'max', r.longest, 'km/h', r.fast.join('/'), 'rps', r.rps.join('/'), JSON.stringify(r.why), 'lets', r.let_); }
  for (let i = 1; i < 6; i++) { const r = play(i, i - 1, N); console.log(ROBOTS[i].name, 'vs', ROBOTS[i - 1].name, 'points won', (r.win * 100).toFixed(0) + '%', 'rally', r.rally.toFixed(1)); }
  const r = play(5, 0, N); console.log('Zenith vs Pip', (r.win * 100).toFixed(0) + '%');
}
