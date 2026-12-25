// A synthetic person who only has a mouse: delayed perception, noisy placement, noisy swing timing, one of three buttons.
import { World } from '../src/world.js'; import { ROBOTS, gauss } from '../src/ai.js'; import { COUNT_M } from '../src/player.js';
export const PEOPLE = {
  beginner: { react: 0.26, place: 0.075, time: 0.060, vmax: 2.6, power: [0.6, 1.8], spin: 0.35, aim: 0.15, aimErr: 0.25 },
  decent:   { react: 0.21, place: 0.045, time: 0.038, vmax: 3.8, power: [1.5, 3.2], spin: 0.8, aim: 0.4, aimErr: 0.16 },
  expert:   { react: 0.17, place: 0.026, time: 0.022, vmax: 5.5, power: [2.5, 5.0], spin: 0.95, aim: 0.6, aimErr: 0.09 },
};
export class Human {
  constructor(p) { this.p = p; this.plan = -1; this.tgt = 0.2; this.swingAt = 1e9; this.err = 0; this.refined = false; this.v = 0; this.cd = 0; this.pow = 0; this.ratio = 0; }
  frame(w, dt) { // returns mouse counts for this frame
    const P = this.p, pl = w.player, t = w.time; let vx = 0, vf = 0;
    if (w.state === 'ready' && w.server === 0) { this.plan = -1; this.tgt = pl.x - pl.lay; if (w.stateT > .5 && this.cd < t) { w.toss(); this.cd = t + 1.2; pl.spinBtn = [0, 1, 2][Math.random() * 3 | 0]; this.pow = P.power[0] + Math.random() * (P.power[1] - P.power[0]); this.ratio = (Math.random() - .5) * P.aim; this.swingAt = t + .44 + gauss() * P.time; } }
    else if (w.state === 'rally' && w.match.hitter === 1) {
      if (this.plan !== w.match.shots) { this.plan = w.match.shots; this.see = t + P.react; this.err = gauss() * P.place * 1.6; this.refined = false; this.swingAt = 1e9; this.set = false; this.tn = gauss() * P.time; }
      if (t > this.see && pl.strike.valid) {
        const tcNow = pl.strike.t;
        if (!this.set) { this.set = true; this.err = gauss() * P.place; this.pow = P.power[0] + Math.random() * (P.power[1] - P.power[0]);
          const top = w.ball.wx; const smart = Math.random() < P.spin; // against backspin: loop or push. against topspin: loop
          pl.spinBtn = smart ? (top < -60 ? (Math.random() < .6 ? 1 : 2) : (Math.random() < .75 ? 1 : 0)) : (Math.random() * 3 | 0);
          const foe = w.foe.x; const want = (Math.random() < P.aim ? -Math.sign(foe || 1) * .5 : 0); this.ratio = (want - pl.strike.x * .42) / 1.25 + gauss() * P.aimErr; }
        this.tgt = pl.strike.x + this.err; this.swingAt = tcNow - .055 + this.tn;
      }
    } else if (w.state !== 'toss') { this.tgt = pl.x; this.swingAt = Math.min(this.swingAt, t) }
    const swinging = t > this.swingAt && t < this.swingAt + .11;
    let want = (this.tgt - pl.x) * 11; want = Math.max(-P.vmax, Math.min(P.vmax, want)); this.v += (want - this.v) * Math.min(1, dt * 25);
    vx = swinging ? this.v * .2 : this.v + gauss() * .05;
    if (swinging) { const s = Math.sin(Math.PI * (t - this.swingAt) / .11); vf = this.pow * 1.25 * s; vx += vf * (this.ratio || 0); }
    const c = COUNT_M; return [Math.round(vx * dt / c), Math.round(vf * dt / c)];
  }
}
export function session(person, lvl, assist, points, fps = 144) {
  const s = { assist, sens: 1, power: 1, autoFoot: true, leftHanded: false }; const w = new World(s, ROBOTS[lvl], { bestOf: 9999 }); const h = new Human(PEOPLE[person]);
  let wins = 0, n = 0, chances = 0, touched = 0, landed = 0, pend = false, sv = 0, svOk = 0; const why = {}; const N = Math.round(1000 / fps); let guard = 0;
  while (n < points && guard++ < 2e6) { const [mx, mf] = h.frame(w, N * .001); for (let i = 0; i < N; i++) w.step(mx * COUNT_M / N, mf * COUNT_M / N);
    if (w.state === 'over') w.stateT = 99;
    for (const e of w.events) { if (e.type === 'racket' && e.side === 1) pend = true; if (e.type === 'racket' && e.side === 0) { if (e.shots === 1) sv++; else { touched++; chances++; } pend = false; }
      if (e.type === 'point' && !e.result.let) { n++; if (e.result.winner === 0) wins++; else { const r = e.result.reason === 'winner' ? 'missed' : e.result.reason; why[r] = (why[r] || 0) + 1; if (r === 'missed') chances++; } } }
    w.events.length = 0; }
  const err = (why.out || 0) + (why.net || 0) + (why.short || 0);
  return { win: wins / n, touch: touched / Math.max(1, chances), land: 1 - err / Math.max(1, touched), serve: 1 - (why.serve || 0) / Math.max(1, sv), rally: w.stats.rallySum / n, why, fast: w.stats.fastest[0] * 3.6 };
}
if (process.argv[1].endsWith('human.mjs')) {
  // node test/human.mjs <points> <person> <assist>  (one config per process, so configs can run in parallel)
  const N = +process.argv[2] || 120, person = process.argv[3] || 'decent', assist = process.argv[4] || 'standard';
  let o = person + ' / ' + assist + '\n';
  for (let l = 0; l < ROBOTS.length; l++) { const r = session(person, l, assist, N, +process.argv[5] || 144); o += '  ' + ROBOTS[l].name.padEnd(7) + ' win ' + (r.win * 100).toFixed(0).padStart(3) + '%  touch ' + (r.touch * 100).toFixed(0) + '%  lands ' + (r.land * 100).toFixed(0) + '%  serve ' + (r.serve * 100).toFixed(0) + '%  rally ' + r.rally.toFixed(1) + '  max ' + r.fast.toFixed(0) + 'km/h ' + JSON.stringify(r.why) + '\n'; }
  console.log(o);
}
