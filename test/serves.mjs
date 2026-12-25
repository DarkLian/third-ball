// How high, deep and legal are serves? node test/serves.mjs [robot|me] [count]
// "peak" is the top of the ball's bounce on the receiver's side above the table (net = 15 cm), "end line" its height there.
import { World } from '../src/world.js'; import { ROBOTS } from '../src/ai.js';
const which = process.argv[2] || 'all', N = +process.argv[3] || 300, q = (a, f) => a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * f))] : NaN, cm = v => (v * 100).toFixed(0);
function follow(w, side) { // from contact to the second bounce on the receiver's side
  const s = side === 0 ? -1 : 1, b = w.ball; let n = 0, bk = w.lastHit.top / 6.283, sd = Math.abs(b.wy) / 6.283, net = -1, peak = 0, end = 0, z0 = b.z, far = 0, len = 0, fault = null, two = false; const ty = .78;
  for (let i = 0; i < 2500; i++) { z0 = b.z; w.foe.tr = null; w.foe.planned = false; w.foe.thinkAt = -1; w.player.x = w.player.px = 9; w.foe.x = w.foe.px = 9; w.step(0, 0);
    for (const e of w.events) if (e.type === 'table') { const own = (e.z * s) < 0; if (n === 0 && !own) fault = 'nobounce'; if (n === 1 && own) fault = 'double'; n++; if (n === 2) { len = e.z * s; } if (n === 3) two = true; }
    w.events.length = 0; if (z0 * s < 0 && b.z * s >= 0) net = b.y - .9325; if (n === 2) { if (b.y - ty > peak) peak = b.y - ty; if (z0 * s < 1.37 && b.z * s >= 1.37) end = b.y - ty; }
    if (n === 1 && w.match.net && !fault) fault = 'net'; if (w.match.result || n > 2 || (n === 2 && b.y < .6)) break; }
  if (n < 2 && !fault) fault = 'miss'; return { fault, bk, sd, net, peak, end, len, two }; }
const show = (name, r, sp) => { const g = r.filter(x => !x.fault), f = r.length - g.length; console.log(name.padEnd(26), 'faults', (100 * f / r.length).toFixed(1).padStart(4) + '%', '| over net cm', cm(q(g.map(x => x.net), .5)), '| peak cm p10/50/90', [.1, .5, .9].map(f => cm(q(g.map(x => x.peak), f))).join('/'), '| end line', cm(q(g.map(x => x.end), .5)), '| long', (100 * g.filter(x => !x.two).length / g.length).toFixed(0) + '%', '| spin top/side', q(g.map(x => x.bk), .1).toFixed(0) + '..' + q(g.map(x => x.bk), .9).toFixed(0), q(g.map(x => x.sd), .5).toFixed(0), '| km/h', (q(sp, .5) * 3.6).toFixed(0), 'max', (q(sp, 1) * 3.6).toFixed(0)); };
const S = a => ({ assist: a, sens: 1, power: 1, autoFoot: true, leftHanded: false });
if (which !== 'me') ROBOTS.forEach((L, i) => { if (which !== 'all' && +which !== i) return; const all = [], sp = [];
  for (let k = 0; k < N; k++) { const w = new World(S('casual'), L, { firstServer: 1, bestOf: 9999 }); for (let j = 0; j < 6000 && w.state !== 'rally'; j++) w.step(0, 0); sp.push(w.lastHit.speed); w.events.length = 0; all.push(follow(w, 1)); } show(L.name, all, sp); });
if (which === 'all' || which === 'me') for (const [kind, kn] of [[0, 'flat'], [1, 'top'], [2, 'back']]) for (const pow of [.7, 1.5, 3, 5]) for (const [at, tn] of [[.22, 'early'], [.42, 'good'], [.52, 'late']]) { const all = [], sp = [], cy = [];
  for (let k = 0; k < N / 10; k++) { const w = new World(S('casual'), ROBOTS[0], { firstServer: 0, bestOf: 9999 }); for (let j = 0; j < 300; j++) w.step(0, 0); w.toss(); w.player.spinBtn = kind; const t0 = w.time, r = (Math.random() - .5) * .5, d = (Math.random() - .5) * .04;
    for (let j = 0; j < 1500 && w.state !== 'rally'; j++) { const u = w.time - t0 - at - d, vf = u > 0 && u < .115 ? pow * 1.25 * Math.sin(Math.PI * u / .115) : 0; w.step(vf * r * .001, vf * .001); } if (w.state !== 'rally') { all.push({ fault: 'nocontact' }); continue; } sp.push(w.lastHit.speed); cy.push(w.ball.y - .76); w.events.length = 0; all.push(follow(w, 0)); }
  show(`me ${kn} push ${pow} ${tn}`, all, sp); if (cy.length) console.log(' '.repeat(26), 'struck', cm(q(cy, .5)), 'cm above table'); }
