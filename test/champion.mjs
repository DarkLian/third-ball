// A champion-quality hand on the mouse against the top robots: where do its points go?
// node test/champion.mjs <assist> <robot> <points>
import { World, STEP } from '../src/world.js'; import { ROBOTS } from '../src/ai.js';
const gs = () => Math.sqrt(-2 * Math.log(Math.random() || 1e-9)) * Math.cos(6.2832 * Math.random());
export class Hand {
  constructor() { this.v = 0; this.shot = -1; this.sw = 1e9; this.pow = 3; this.ratio = 0; this.tgt = .2; this.next = 0; this.f = 0; }
  step(w, dt) { const p = w.player, t = w.time;
    if (w.state === 'ready') { this.shot = -1; this.tgt = w.server === 0 ? p.x - p.lay : .22; if (w.server === 0 && w.stateT > 1 && t > this.next) { w.toss(); this.next = t + 2; p.spinBtn = [2, 1, 2, 0][Math.random() * 4 | 0]; this.pow = 1.2 + Math.random() * 1.8; this.ratio = (Math.random() - .5) * .5; this.sw = t + .43 + gs() * .012; } }
    else if (w.state === 'rally' && w.match.hitter === 1) {
      if (this.shot !== w.match.shots) { this.shot = w.match.shots; this.see = t + .15 + Math.random() * .03; this.err = gs() * .016; this.tn = gs() * .012; this.set = false; this.sw = 1e9; }
      if (t > this.see && p.strike.valid) { const s = p.strike; if (!this.set) { this.set = true; const back = w.ball.wx < -60, fast = w.lastHit.speed > 17; p.spinBtn = back ? (Math.random() < .75 ? 1 : 2) : s.y > 1.16 ? 0 : 1; this.pow = fast ? 1.6 + Math.random() * 1.2 : 2.6 + Math.random() * 2.2; const to = Math.random() < .75 ? -Math.sign(w.foe.x || 1) * (.36 + Math.random() * .18) : (Math.random() - .5) * .6; this.ratio = (to - s.x * .42) / 1.25 + gs() * .05; }
        this.tgt = s.x + this.err; this.sw = s.t - .055 + this.tn; } }
    else if (w.state === 'rally' && w.match.hitter === 0 && p.anim.t > .22) this.tgt = .12;
    else if (w.state === 'over' && w.stateT > .5) this.tgt = .2;
    const k = 21, live = w.state === 'rally' && w.match.hitter === 1; this.v += ((this.tgt - p.x) * (live ? k * k : 60) - this.v * (live ? 2 * k * .92 : 15)) * dt; this.v = Math.max(-7, Math.min(7, this.v));
    let vx = this.v, vf = 0; const q = t - this.sw; if (q > -.13 && q <= 0) vf = -.55 * Math.sin(Math.PI * (q + .13) / .13); if (q > 0 && q < .115) { vf = this.pow * 1.25 * Math.sin(Math.PI * q / .115); vx = vx * .25 + vf * this.ratio; }
    this.mx = vx * dt; this.mf = vf * dt; }
}

if (process.argv[1].endsWith("champion.mjs")) {
const [assist, lvl, N] = [process.argv[2] || 'standard', +(process.argv[3] ?? 5), +(process.argv[4] || 200)];
const w = new World({ assist, sens: 1, power: 1, autoFoot: true, leftHanded: false }, ROBOTS[lvl], { bestOf: 9999 }), H = new Hand(); const why = {}, land = [], ex = []; let wins = 0, L = null, hits = 0;
while (w.stats.points < N) { H.step(w, STEP); const inc = w.ball.wx / 6.2832; w.step(H.mx, H.mf); for (const e of w.events) {
  if (e.type === 'racket' && e.side === 0 && e.shots > 1) { hits++; const p = w.player, q = p.shot; L = { k: p.last.kind, st: p.last.status, pw: p.last.power, S: p.last.S, lp: q.lp, lx: q.lx, inc, off: p.last.off }; }
  if (e.type === 'table' && e.side === 1 && L) { land.push(-e.z - L.lp); L = null; }
  if (e.type === 'point') { const r = e.result; if (r.winner === 0) wins++; else { const k = r.reason + (r.by === 0 && L ? ' ' + L.k + ' ' + L.st + (Math.abs(w.ball.x) > .8 && Math.abs(w.ball.z) < 1.5 ? ' wide' : '') : ''); why[k] = (why[k] || 0) + 1; if (r.by === 0 && L && ex.length < 6) ex.push(L); } L = null; } }
  w.events.length = 0; if (w.state === 'over') w.stateT = 99; }
land.sort((a, b) => a - b); console.log(assist, ROBOTS[lvl].name, 'win', (100 * wins / N).toFixed(0) + '%', 'rally', (w.stats.rallySum / N).toFixed(1), JSON.stringify(why), 'depth error of good shots p10/50/90', [.1, .5, .9].map(f => land[Math.floor(land.length * f)]?.toFixed(2)).join('/'));
if (process.argv[5]) for (const e of ex) console.log('  ', JSON.stringify(e, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v));
}
