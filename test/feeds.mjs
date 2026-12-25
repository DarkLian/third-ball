// Practice returns: does every ball you can choose come as its name says, the same each time? Does your swing keep its power in slow motion? node test/feeds.mjs
import assert from 'node:assert/strict'; import { World, STEP } from '../src/world.js'; import { ROBOTS } from '../src/ai.js'; import { FEEDS, PLACES, PACES, ANYWHERE, MIX, feedOf } from '../src/feeds.js'; import { has } from '../src/i18n.js';
const make = (drill, robot = 0, more = {}) => new World({ assist: 'casual', sens: 1, power: 1, autoFoot: true, leftHanded: false, ...more }, ROBOTS[robot], { practice: true, drill });
for (const n of [...FEEDS.map(f => f.name), ...PLACES.map(p => p.name), ...PACES, 'Anywhere', 'A mix of all']) assert.ok(has(n), n + ' is not translated');
/** One ball, left alone: where it bounces, how it left the racket, and how the point ends. */
function watch(w) { w.tryHit = () => {}; const o = { own: [], mine: [], net: false }; for (let i = 0; i < 9000; i++) { w.step(0, 0); for (const e of w.events) { if (e.type === 'racket' && !o.out) o.out = { ...w.ball, speed: e.speed, spin: e.spin }; if (e.type === 'table') (e.side ? o.own : o.mine).push([e.x, e.z, e.t - w.hitT]); if (e.type === 'net') o.net = true; if (e.type === 'point') o.end = e.result; if (e.type === 'whiff') o.whiff = true; }
  w.events.length = 0; if (o.out && !o.at && w.ball.z > 1.45) o.at = { t: w.time - w.hitT, x: w.ball.x, y: w.ball.y }; if (o.end) return o; } throw new Error('the ball never ended'); }
let n = 0, worst = 0;
for (const k of FEEDS) { const w = make({ ball: k.id }), row = [];
  for (let place = 0; place < PLACES.length; place++) { let last = 9; for (let pace = 0; pace < 3; pace++) { w.choose({ place, pace }); const name = `${k.name}, ${PLACES[place].name}, ${PACES[pace]}`;
    const o = watch(w), P = PLACES[place], short = k.p < .7, b = o.mine[0]; n++; assert.ok(b && !o.net, name + ': not over the net'); assert.equal(o.own.length, k.serve ? 1 : 0, name + ': bounces on their side'); assert.equal(o.end.let, false);
    const off = Math.hypot(b[0] - P.x * (short ? .85 : 1), b[1] - (short ? k.p : k.p - P.in)); worst = Math.max(worst, off); assert.ok(off < .06, `${name}: lands ${off.toFixed(2)} m from its place`); assert.ok(b[2] < last, name + ': not faster'); last = b[2];
    const top = o.out.wx * (o.out.vz > 0 ? 1 : -1) / 6.2832; if (Math.abs(k.spin[0]) > 12) assert.equal(Math.sign(top), Math.sign(k.spin[0]), name + ': wrong spin');
    if (k.id === 'drop' || k.id === 'shortback') { if (place === 2) assert.ok(o.mine.length > 1, name + ': not short'); } if (P.in && !short && o.at) assert.ok(Math.abs(o.at.x) > .85, name + ': not wide');
    if (place === 2 && pace === 1) row.push(`${(o.out.speed * 3.6).toFixed(0)} km/h, ${o.out.spin.toFixed(0)} turns/s, at the end line after ${o.at ? o.at.t.toFixed(2) + ' s, ' + o.at.y.toFixed(2) + ' m high' : '-'}`); for (let i = 0; i < 900 && w.state === 'over'; i++) w.step(0, 0); w.events.length = 0; } }
  console.log(`  ${k.name.padEnd(28)} ${row[0]}`); }
console.log(`  ok ${n} balls, at most ${(worst * 100).toFixed(0)} cm from their place`);
{ // curves the way it is called: against the same ball without sidespin
  const x = id => { const w = make({ ball: id }); const o = watch(w); return o.at.x - o.mine[0][0]; }; assert.ok(x('sideleft') < -.05 && x('sideright') > .05); }
{ // the same choice is the same ball, whoever plays it
  const outs = [0, 3, 6, 6].map(r => { const w = make({ ball: 'loop', place: 1 }, r); return watch(w).mine[0]; }); for (const o of outs) assert.ok(Math.hypot(o[0] - outs[0][0], o[1] - outs[0][1]) < .02); }
{ // a mix, anywhere, is a mix
  const w = make({ ball: MIX, place: ANYWHERE }), K = new Set(), P = new Set(); for (let i = 0; i < 80; i++) { w.startPoint(); K.add(w.fed.kind.id); P.add(w.fed.place); } assert.ok(K.size > 8 && P.size === 5); }
{ // changing it: at once if it has not been tossed, otherwise from the next ball. Space skips
  const w = make({ ball: 'easy' }); w.choose({ ball: 'lob' }); assert.equal(w.fed.kind.id, 'lob'); while (w.state !== 'rally') w.step(0, 0); w.choose({ ball: 'chop' }); assert.equal(w.fed.kind.id, 'lob'); w.skip(); assert.equal(w.fed.kind.id, 'chop'); assert.equal(w.state, 'ready'); assert.deepEqual(w.match.score, [0, 0]); w.skip(); for (let i = 0; i < 900; i++) w.step(0, 0); assert.notEqual(w.state, 'ready'); }
/** You, at 60 pictures a second: the hand puts the racket on the ball and pushes in real time, however slow the game is. */
function play(w, scale, balls) { const p = w.player, out = []; let acc = 0, hits = 0, foe = 0, good = 0, points = 0, real = 0; p.timeScale = scale;
  while (points < balls && real < 4000) { real += 1 / 60; acc += scale / 60; const s = p.strike, live = w.state === 'rally' && w.match.hitter === 1 && s.valid, left = (s.t - w.time) / scale, u = (live ? left : 9); const vf = u < .06 && u > -.05 ? 3 * Math.sin(Math.PI * (.06 - u) / .11) : 0, dx = live ? Math.max(-.05, Math.min(.05, (s.x - p.tx) * .3)) : 0;
    p.mxq = (p.mxq || 0) + dx; p.mfq = (p.mfq || 0) + vf / 60; let k = Math.floor(acc / STEP); if (!k) continue; acc -= k * STEP; const a = p.mxq / k, b = p.mfq / k; p.mxq = p.mfq = 0;
    while (k--) w.step(a, b); for (const e of w.events) { if (e.type === 'racket' && e.side === 0) { hits++; out.push(e.speed); } if (e.type === 'racket' && e.side === 1 && e.shots > 1) foe++; if (e.type === 'point') { points++; if (e.result.winner === 0) good++; } } w.events.length = 0; }
  return { hits, foe, good, points, speed: out.reduce((a, b) => a + b, 0) / out.length }; }
{ let full = 0; for (const scale of [1, .5, .25, .1, .05]) { const r = play(make({ ball: 'easy', pace: 1 }), scale, 12); full ||= r.speed; console.log(`  game speed ${String(scale * 100).padStart(3)}%: ${r.hits} of ${r.points} hit, ${r.good} in, ${(r.speed * 3.6).toFixed(0)} km/h`); assert.equal(r.foe, 0, 'your opponent leaves it alone'); assert.ok(r.hits > 10 && r.good > 9); assert.ok(Math.abs(r.speed / full - 1) < .2, 'the same swing is another swing in slow motion'); } }
{ const r = play(make({ ball: 'easy', on: true }, 2), 1, 6); assert.ok(r.foe > 2, 'the rally goes on'); console.log(`  playing on: your opponent hits ${r.foe} back in 6 rallies`); }
{ const w = new World({ assist: 'casual', sens: 1, power: 1, autoFoot: true }, ROBOTS[2], { practice: true }); assert.equal(w.drill, null); assert.equal(w.still, false); }
