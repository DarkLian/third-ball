import assert from 'node:assert/strict';
import { Match } from '../src/match.js';
const ok = n => console.log('  ok', n);
const serve = (m, s) => { m.resetRally(); m.onServe(s); m.onTable(s); m.onTable(1 - s); };
{ const m = new Match(); serve(m, 0); assert(m.canHit(1) && !m.canHit(0)); m.onTable(1); assert.equal(m.result.winner, 0); ok('double bounce on receiver loses the point'); }
{ const m = new Match(); m.onServe(0); m.onTable(1); assert.equal(m.result.winner, 1); ok('serve missing own side is a fault'); }
{ const m = new Match(); m.onServe(0); m.onTable(0); m.onTable(0); assert.equal(m.result.winner, 1); ok('serve bouncing twice on own side is a fault'); }
{ const m = new Match(); m.onServe(1); m.onTable(1); m.onNet(); m.onTable(0); assert(m.result.let); assert.equal(m.apply(), 'let'); assert.deepEqual(m.score, [0, 0]); ok('net serve that lands is a let'); }
{ const m = new Match(); m.onServe(1); m.onTable(1); m.onNet(); m.onOut(); assert.equal(m.result.winner, 0); ok('net serve that goes out is a fault'); }
{ const m = new Match(); serve(m, 0); m.onHit(1); assert(!m.canHit(0)); m.onNet(); m.onTable(0); assert(!m.result && m.canHit(0)); ok('net cord in a rally stays live; no volley before the bounce'); }
{ const m = new Match(); serve(m, 0); m.onHit(1); m.onOut(); assert.equal(m.result.winner, 0); assert.equal(m.result.reason, 'out'); ok('untouched long ball loses'); }
{ const m = new Match(); serve(m, 0); m.onHit(1); m.onTable(1); assert.equal(m.result.winner, 0); ok('ball landing on own side after a hit loses'); }
{ const m = new Match(); serve(m, 0); m.onTable(0); assert.equal(m.result.winner, 0); ok('ball that spins back over the net untouched wins'); }
{ const m = new Match({ firstServer: 0 }); const seq = []; for (let i = 0; i < 24; i++) { seq.push(m.server); m.resetRally(); m.end(i % 2, 'x', 0); assert.equal(m.apply(), 'point'); }
  assert.equal(seq.join(''), '001100110011001100110101'); ok('serve order 2-2, then alternate from 10-10');
  m.resetRally(); m.end(0, 'x', 1); assert.equal(m.apply(), 'point'); m.resetRally(); m.end(0, 'x', 1); assert.equal(m.apply(), 'game'); ok('win by two after deuce'); m.nextGame(); assert.equal(m.server, 1); ok('other player serves first in the next game'); }
{ const m = new Match({ bestOf: 3 }); let r; for (let g = 0; g < 2; g++) { for (let i = 0; i < 11; i++) { m.resetRally(); m.end(1, 'x', 0); r = m.apply(); } if (g === 0) { assert.equal(r, 'game'); m.nextGame(); } } assert.equal(r, 'match'); assert.equal(m.winner, 1); ok('best of 3 ends at two games'); }
