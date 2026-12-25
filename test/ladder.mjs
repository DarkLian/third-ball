import { play } from './robots.mjs'; import { ROBOTS } from '../src/ai.js';
const [a, b, n] = process.argv.slice(2).map(Number); const r = play(a, b, n || 200);
console.log(ROBOTS[a].name, 'vs', ROBOTS[b].name, (r.win * 100).toFixed(0) + '%', 'of', r.points, 'points, rally', r.rally.toFixed(1), 'max', r.longest, 'km/h', r.fast.join('/'), 'rps', r.rps.join('/'), JSON.stringify(r.why));
