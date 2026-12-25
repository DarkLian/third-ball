// Can a hand with perfect aim (after a reaction delay) physically reach every good ball? If not, what stopped it?
// node test/reach.mjs <robot 0-5> <assist> <points> [reaction s] [mouse m/s]
import { World } from '../src/world.js'; import { ROBOTS } from '../src/ai.js'; import { COUNT_M } from '../src/player.js';
const [lvl, assist, N, react = 0.2, vmax = 5] = process.argv.slice(2).map((v, i) => i === 1 ? v : Number(v));
const w = new World({ assist, sens: 1, power: 1, autoFoot: true, leftHanded: false }, ROBOTS[lvl], { bestOf: 9999 }); const p = w.player;
let shot = -1, see = 0, balls = 0, miss = 0, cd = 0, sw = 1e9, max = 0, ratio = 0; const why = {}, ex = [];
let info = null, hx = p.x, held = 0, lost = 0; // hx: where the hand itself has moved to
while (w.stats.points < N) {
  const t = w.time; let tgt = .15, vf = 0;
  if (w.state === 'ready' && w.server === 0 && t > cd) { w.toss(); cd = t + 1.2; sw = t + .45; p.spinBtn = 1; }
  if (w.state === 'rally' && w.match.hitter === 1) {
    if (shot !== w.match.shots) { shot = w.match.shots; see = t + react; info = null; ratio = (Math.random() - .5) * .5; }
    if (t > see && p.strike.valid) { tgt = p.strike.x; sw = p.strike.t - .05; if (!info) info = { v: w.lastHit.speed, x0: p.x }; info.x = p.strike.x; info.z = p.strike.z; info.y = p.strike.y; info.tc = p.strike.t - t; } else tgt = hx;
  }
  if (w.match.hitter !== 1) hx = p.x;
  let vx = Math.max(-vmax, Math.min(vmax, (tgt - hx) * 26)); if (t > sw && t < sw + .11) { vf = 3 * Math.sin(Math.PI * (t - sw) / .11); vx = vx * .3 + vf * ratio; }
  hx += vx * .007;
  const c = COUNT_M, a = Math.round(vx * .007 / c) * c / 7, b = Math.round(vf * .007 / c) * c / 7;
  for (let i = 0; i < 7; i++) { const px = p.x, bz0 = w.ball.z; w.step(a, b);
    for (const e of w.events) {
      if (e.type === 'racket' && e.side === 0 && e.shots > 1) balls++;
      if (e.type === 'whiff' && info) { info.off = e.off; info.hand = hx; info.racket = p.x; info.body = p.bx; info.arm = Math.abs(p.tx - p.x) > .02 || Math.abs(Math.abs(p.x - p.bx) - (p.fh ? 1 : 0)) < 0; info.rel = (p.x - p.bx); info.lag = p.home - .09 - info.z; }
      if (e.type === 'point' && e.result.reason === 'winner' && e.result.winner === 1) { balls++; miss++;
        const k = !info ? 'no time to react' : info.off === undefined ? 'depth: ball never crossed the racket' : Math.abs(info.hand - info.racket) > .06 && Math.abs(info.hand - info.x) < .2 ? 'GAME held the racket back' : Math.abs(info.off) < .35 ? 'hand still moving' : 'far away'; why[k] = (why[k] || 0) + 1; if (info && ex.length < 5) ex.push(Object.fromEntries(Object.entries(info).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(2) : v]))); }
    } w.events.length = 0; if (w.state === 'over') w.stateT = 99; }
}
console.log(ROBOTS[lvl].name.padEnd(7), assist, 'unreached', miss + '/' + balls, (100 * miss / balls).toFixed(1) + '%', JSON.stringify(why)); if (process.argv[7]) for (const e of ex) console.log('   ', JSON.stringify(e));
