// Every t('...') in the source and every table of display text must have a Traditional Chinese entry.
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { has } from '../src/i18n.js'; import { ROBOTS } from '../src/ai.js'; import { MOVES } from '../src/moves.js';
const src = ['ui', 'main'].map(f => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8')).join('\n'); const keys = new Set();
for (const m of src.matchAll(/\bt\('((?:[^'\\]|\\.)*)'|\bt\("([^"]*)"/g)) keys.add(m[1] ?? m[2]);
for (const m of src.matchAll(/t\(serveHints[^?]*\? '([^']+)' : '([^']+)'\)/g)) { keys.add(m[1]); keys.add(m[2]); }
for (const m of src.matchAll(/t\(whiff[^?]*\? '([^']+)' : '([^']+)'/g)) { keys.add(m[1]); keys.add(m[2]); }
for (const m of src.match(/const TRICKS = \{(.*)\};/)[1].matchAll(/'([^']+)'/g)) keys.add(m[1]);
for (const r of ROBOTS) { keys.add(r.rank); keys.add(r.style); } for (const k of ['Match point', 'Game point', 'Match point {0}', 'Game point {0}', 'topspin', 'backspin', 'sidespin', ...['left', 'right'].flatMap(k => [k + ' sidespin', k + ' side-topspin', k + ' side-backspin']), 'Left sidespin', 'Right sidespin', 'Hold Q', 'Hold E']) keys.add(k);
for (const m of src.matchAll(/^  (?:casual|standard|sim): '([^']+)'/gm)) keys.add(m[1]); for (const m of src.matchAll(/^  \['(?:range|check)', '\w+', '([^']*)', '([^']*)'/gm)) { if (m[1]) keys.add(m[1]); if (m[2]) keys.add(m[2]); }
for (const m of src.matchAll(/t\((?:w|m)\.solo \? '([^']+)' : '([^']+)'\)/g)) { keys.add(m[1]); keys.add(m[2]); }
for (const m of MOVES) { keys.add(m.name); keys.add(m.how); } for (const k of ['Left button', 'Right button', 'No button', 'Space']) keys.add(k);
const miss = [...keys].filter(k => !has(k)); assert.deepEqual(miss, []); console.log('  ok', keys.size, 'strings translated');
