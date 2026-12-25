import { createServer } from 'node:http'; import { readFileSync } from 'node:fs';
createServer((q, r) => { const d = /^\/(driver|poses)\.js(\?|$)/.test(q.url); r.setHeader('content-type', d ? 'text/javascript' : 'text/html'); r.setHeader('cache-control', 'no-store'); r.end(readFileSync(d ? 'test' + q.url.split('?')[0] : 'table-tennis.html')); }).listen(8123, '127.0.0.1', () => console.log('up'));
