// Plays every stroke of src/moves.js in the real game, through the same path as a real mouse, and records it: media/strokes/<id>.gif
// node build.mjs && node tools/record.mjs [id ...]      needs playwright with Chromium, and ffmpeg
import { createRequire } from 'node:module'; import { execFileSync } from 'node:child_process'; import { mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { MOVES } from '../src/moves.js';
const { chromium } = createRequire(import.meta.url)('playwright'), root = new URL('..', import.meta.url).pathname, only = process.argv.slice(2), OUT = join(root, 'media/strokes'), W = 960, H = 600, WIDE = 400, FPS = 15, COLOURS = 60; mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] }); let failed = 0;
for (const m of MOVES.filter(m => !only.length || only.includes(m.id))) {
  const page = await browser.newPage({ viewport: { width: W, height: H } }), dir = mkdtempSync(join(tmpdir(), 'stroke-')); page.on('pageerror', e => { failed++; console.log(m.id, 'page error', e.message); });
  await page.addInitScript(() => { let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; window.requestAnimationFrame = f => { window.nextFrame = f; return 1; }; });
  await page.goto('file://' + join(root, 'table-tennis.html'));
  await page.addStyleTag({ content: '#hud>*:not(#pad),#feed,#phone{display:none!important}#pad{zoom:1.75;left:9px!important;bottom:9px!important}' });
  await page.evaluate(m => {
    const T = __tt, r = m.rec, S = T.settings; Object.assign(S, { assist: 'casual', sens: 1, power: 1, speed: 1, leftHanded: false, steady: true, guide: true, tips: false, spinColor: true, autoQuality: false, autoFoot: true, showArm: true, pad: true, feedBall: r.ball || 'easy', feedPlace: r.place ?? 2, feedPace: r.pace ?? 1, feedOn: false, volume: 0, crowd: 0, robot: 3 });
    T.pad.zoom = 1.75; T.pad.solid = true; if (!r.fh) document.head.insertAdjacentHTML('beforeend', '<style>#pad{left:auto!important;right:9px!important}<\/style>'); let ts = 0; const key = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code })), COUNT = 0.0013, real = T.view.renderer.render.bind(T.view.renderer);
    document.querySelector(r.serve ? '#serves' : '#returns').click(); T.noLock(); const w = () => T.world, o = window.rec = { phase: 'wait', hits: w().player.hits, at: 9e9, hit: null, held: false, info: '', t: 0, landed: null, down: false };
    const hold = on => { if (o.held === on) return; o.held = on; for (const k of r.hold || []) key(k, on); };
    const press = on => { if (o.down === on) return; o.down = on; T.buttons(on && r.btn === 1, on && r.btn === 2); };
    const bell = (t, len, x) => (t > 0 && t < len ? 30 * (t / len) ** 2 * (1 - t / len) ** 2 / len * x : 0);      // m/s of a movement of x metres
    window.step = (dt, last) => {
      const g = w(), p = g.player, s = p.strike, now = g.time; let x = 0, f = 0;
      if (r.serve) {
        if (o.phase === 'wait' && g.state === 'ready' && g.stateT > .9) { if (p.fh !== r.fh) g.flip(); else if (g.stateT > 1.3) { o.phase = 'go'; o.start = now; hold(true); } }
        if (o.phase === 'go' && !o.tossed && now > o.start + .3) { key('Space', true); key('Space', false); o.tossed = true; }
        if (g.state === 'toss' && !o.toss) { o.toss = now - g.stateT; press(true); }
        if (o.toss) { const q = now - o.toss; if (r.sweep) { x = r.sweep * (bell(q - .4, .16, .55) - bell(q - .1, .24, .26)); f = bell(q - .4, .16, .16); } else f = q > .42 && q < .55 ? r.push * Math.sin(Math.PI * (q - .42) / .13) : q > .1 && q < .34 ? -bell(q - .1, .24, .1) : 0; }
      } else {
        const live = g.state === 'rally' && g.match.hitter === 1 && !g.match.result; if (r.early && o.phase !== 'done' && g.state === 'toss') hold(true);
        if (live && o.hit === null && o.phase === 'wait') { o.phase = 'go'; o.start = now; }
        if (live && s.valid && p.decided && now > o.start + .14) { hold(true); if (s.t - now < .42) press(true); if (p.fh !== r.fh && s.t - now > .24 && !o.turned) { o.turned = true; g.flip(); } const T0 = s.t; if (o.aimAt === undefined || (now < T0 - .2 && !p.hi)) o.aimAt = T0;
          x = Math.max(-2, Math.min(2, (s.x - p.x) * 11)); const q = now - (o.aimAt - .06); if (q > -.02) x *= .15;
          if (r.push && q > 0 && q < .13) { f = r.push * Math.sin(Math.PI * q / .13); x += f * (r.aim || 0); } else if (r.draw) f = -bell(q + .27, .22, r.draw); }
      }
      if (p.hits > o.hits && o.hit === null) { o.hit = now; o.info = `${p.anim.fh ? 'forehand' : 'backhand'} ${p.last.kind}${p.last.meant ? ' meant ' + p.last.meant : ''}${p.last.lob ? ' lob' : ''} ${(g.lastHit.speed * 3.6).toFixed(0)} km/h, top ${(g.lastHit.top / 6.283).toFixed(0)} side ${(g.lastHit.wy / 6.283).toFixed(0)} rev/s, word "${p.last.touch}"`; o.fh = p.anim.fh; }
      if (o.hit !== null && now > o.hit + .28) { press(false); hold(false); }
      if (o.hit !== null && o.landed === null) { const b = g.match.result; if (b) { o.landed = now; o.good = b.winner === 0; o.why = b.reason; } else if (g.match.hitter === 0 && g.match.bounced) { o.landed = now; o.good = true; } }
      T.mouse(x * dt / COUNT, -f * dt / COUNT); T.view.renderer.render = last ? real : () => {}; ts += dt * 1000; const fr = nextFrame; fr(ts);
      const near = p.hits > o.hits && o.hit === null ? 2 : o.hit !== null ? (now < o.hit + .07 ? 2 : now < o.hit + .22) : !r.serve && s.valid && s.t - now < .09 && o.phase === 'go' ? 2 : r.serve ? o.toss && now - o.toss > .34 : s.valid && s.t - now < .3 && o.phase === 'go';
      return { go: o.phase === 'go', near: +near, end: o.landed !== null && now > o.landed + .3 || (o.hit !== null && now > o.hit + 2.2), good: o.good, info: o.info, fh: o.fh, why: o.why, stuck: o.hit === null && o.phase === 'go' && g.time > o.start + 4 };
    };
    nextFrame(0); ts = 0;
  }, m);
  let s = { go: false }, n = 0; for (let i = 0; i < 900 && !s.go; i++) s = await page.evaluate(() => { let r; for (let i = 0; i < 4; i++) r = step(.008, false); return r; });
  while (!s.end && !s.stuck && n < 200) { const speed = s.near === 2 ? .15 : s.near ? .24 : .75, dt = speed / FPS, k = Math.ceil(dt / .008); s = await page.evaluate(([dt, k]) => { let r; for (let i = 0; i < k; i++) r = step(dt / k, i === k - 1); return r; }, [dt, k]); writeFileSync(join(dir, String(n++).padStart(4, '0') + '.png'), await page.screenshot()); }
  const ok = s.good && s.fh === m.rec.fh, out = join(OUT, m.id + '.gif'); if (!ok) failed++;
  // the colours of the buttons and of the ring always get a place in the palette, however little of them there is
  const frames = ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, '%04d.png')], small = `scale=${WIDE}:-1:flags=area`, table = join(dir, 'palette.rgba'), rgba = ['-f', 'rawvideo', '-pix_fmt', 'rgba'];
  execFileSync('ffmpeg', [...frames, '-vf', `${small},palettegen=max_colors=${COLOURS}:reserve_transparent=0:stats_mode=full`, ...rgba, table]); const P = readFileSync(table); [0xff7a33, 0x5aa2ee, 0x7dffb0, 0xeef2f3].forEach((c, i) => P.set([c >> 16, c >> 8 & 255, c & 255, 255], (COLOURS + i) * 4)); writeFileSync(table, P);
  execFileSync('ffmpeg', [...frames, ...rgba, '-s', '16x16', '-i', table, '-lavfi', `[0]tpad=stop_mode=clone:stop_duration=0.6,${small}[a];[a][1]paletteuse=dither=none:diff_mode=rectangle`, '-loop', '0', out]);
  console.log(`${ok ? 'ok ' : 'NO '} ${m.id.padEnd(10)} ${s.info || 'no hit'}${s.why ? ' (' + s.why + ')' : ''} | ${n} pictures, ${(statSync(out).size / 1024).toFixed(0)} KB`); if (process.env.KEEP) console.log(dir); else rmSync(dir, { recursive: true }); await page.close();
}
await browser.close(); process.exit(failed ? 1 : 0);
