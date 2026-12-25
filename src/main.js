import { World, STEP } from './world.js';
import { ROBOTS, Robot } from './ai.js';
import { COUNT_M } from './player.js';
import { View } from './render/scene.js';
import { Audio } from './audio.js';
import { Pad } from './pad.js';
import { UI, loadSettings, explain, report, rivalOf } from './ui.js';
import { t, setLang, isZh, untranslated } from './i18n.js';

const canvas = document.getElementById('gl');
const settings = loadSettings(); setLang(settings.lang);
const audio = new Audio(); audio.setVolumes(settings.volume, settings.crowd);
let view;
try { view = new View(canvas); } catch (e) {
  document.body.innerHTML = '<p style="padding:40px;font-size:18px">' + t('This game needs WebGL 2. Turn on hardware acceleration in your browser settings, then reload.') + '</p>'; throw e;
}

let world, mode = 'menu', resumeIn = 0, whiff = null, aired = false, serveHints = 0, rallyHints = 0, locked = false, free = false;
const demoSettings = { ...settings, assist: 'standard' };

/** Practice returns: the ball you have chosen. */
const chosen = () => ({ ball: settings.feedBall, place: settings.feedPlace, pace: settings.feedPace, on: settings.feedOn });
function demo() {
  world = new World(demoSettings, ROBOTS[settings.robot], { bestOf: 9999 });
  const near = settings.robot >= 5 ? 11 - settings.robot : (settings.robot + 5) % 6; view.spectate = '';      // Zenith and Axiom face each other
  world.near = new Robot(ROBOTS[near], 1); world.startPoint(); world.events.length = 0;
  view.foe.setLook(ROBOTS[settings.robot]); view.near.setLook(ROBOTS[near]); view.clearTrail();
}

/** Watch a match: two robots, a real score, and you choose the camera. */
function spectate() {
  audio.start(); const near = rivalOf(settings), far = settings.robot, same = near === far;
  world = new World(demoSettings, ROBOTS[far], { bestOf: settings.bestOf, firstServer: Math.random() < 0.5 ? 0 : 1 });
  world.near = new Robot(ROBOTS[near], 1); world.names = [ROBOTS[near].name + (same ? ' 1' : ''), ROBOTS[far].name + (same ? ' 2' : '')]; world.startPoint(); world.events.length = 0;
  view.foe.setLook(ROBOTS[far]); view.near.setLook(ROBOTS[near]); view.clearTrail(); view.spectate = settings.cam;
  ui.begin(world, 'watch'); keysOff(); enter();
}

const ui = new UI(settings, {
  robot() { if (mode === 'menu') demo(); },
  play(kind) {      // '': a match, 'rally': practice with the robot, 'serve': only you, 'return': the balls you choose, 'watch': two robots
    if (kind === 'watch') { spectate(); return; }
    const drill = kind === 'return' && chosen(), practice = kind === 'rally' || !!drill, solo = kind === 'serve';
    audio.start();
    world = new World(settings, ROBOTS[settings.robot], { bestOf: settings.bestOf, practice, solo, drill, firstServer: practice ? 1 : Math.random() < 0.5 ? 0 : 1 });
    world.events.length = 0; world.incoming = 0; whiff = null;
    view.foe.setLook(world.level); view.clearTrail();
    ui.foe = world.level.name; ui.begin(world, kind); hints();
    keysOff(); enter();
  },
  resume() { audio.start(); enter(); },
  quit() { mode = 'menu'; if (document.pointerLockElement) document.exitPointerLock(); demo(); ui.show('menu'); },
  setting(k) {
    if (k === 'volume' || k === 'crowd') audio.setVolumes(settings.volume, settings.crowd);
    if (k === 'eyes') view.setEyes(settings.eyes);
    if (k === 'steady') view.setSteady(settings.steady);
    if (k === 'watch') view.setWatch(settings.watch);
    if (k === 'pad' || k === 'leftHanded') showPad();
    if (k === 'cam') view.spectate = settings.cam; if (k === 'players') spectate();
    if (k === 'quality') { adapt = 1; view.setScale(settings.quality); }
    if (k === 'tips' && !settings.tips) ui.hint('');
    if (/^feed/.test(k) && world.drill) {
      const c = chosen(), key = { feedBall: 'ball', feedPlace: 'place', feedPace: 'pace', feedOn: 'on' }[k]; world.choose({ [key]: c[key] });
      if (k === 'feedOn') { world.match.score = [0, 0]; ui.names(world); ui.score(world); }
    }
    if (k === 'speed') ui.paintPicks();
    if (k === 'showFps') document.getElementById('fps').hidden = !settings.showFps;
  },
});
document.getElementById('fps').hidden = !settings.showFps;
const pad = new Pad(document.getElementById('pad'));

// ---------------------------------------------------------------- mouse and keyboard

let mx = 0, my = 0, absX = 0, wantLock = 0;
async function lock(tries = 6) {
  const id = ++wantLock;
  // Chrome refuses to re-lock for about a second after Esc, so keep trying quietly
  for (let i = 0; i < tries && id === wantLock && mode === 'play'; i++) {
    try {
      try { await canvas.requestPointerLock({ unadjustedMovement: true }); }
      catch (e) { if (e && e.name === 'NotSupportedError') await canvas.requestPointerLock(); else throw e; }
      free = false; return;
    } catch { await new Promise(r => setTimeout(r, 280)); }
  }
  if (id === wantLock && mode === 'play' && !document.pointerLockElement) free = true;   // embedded pages may forbid it
}
function showPad() { const p = document.getElementById('pad'); p.hidden = !settings.pad; p.classList.toggle('right', settings.leftHanded); pad.reset(); }
function enter() { showPad(); if (world.names) { mode = 'watch'; resumeIn = 0; ui.show('watch'); return; } mode = 'play'; ui.show('play'); resumeIn = 1.0; mx = my = 0; lock(); }
function pause() {
  if (mode !== 'play' && mode !== 'watch') return;
  mode = 'pause'; wantLock++; keysOff(); ui.count(''); ui.show('pause'); audio.suspend();
  if (document.pointerLockElement) document.exitPointerLock();
}
document.addEventListener('pointerlockchange', () => {
  const now = document.pointerLockElement === canvas;
  if (locked && !now) { locked = false; pause(); } else locked = now;
  if (now && mode !== 'play') document.exitPointerLock();
});
window.addEventListener('blur', () => { drag = false; if (mode === 'play') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

function mouse(dx, dy) { if (Math.abs(dx) < 1200 && Math.abs(dy) < 1200) { mx += dx; my += dy; pad.move(dx, dy, settings.sens); } }
window.addEventListener('mousemove', e => {
  if (mode !== 'play') return;
  if (locked || !free) { if (locked) mouse(e.movementX, e.movementY); }
  else { absX = (e.clientX / window.innerWidth - 0.5) * 3.1; mouse(world.player.waiting ? e.movementX : 0, e.movementY); }
});
// watching: the mouse goes round the table instead
let drag = false;
canvas.addEventListener('mousedown', e => { if (mode === 'watch') { drag = true; e.preventDefault(); } }); window.addEventListener('mouseup', () => { drag = false; });
window.addEventListener('mousemove', e => { if (mode === 'watch' && drag) view.watcher.drag(e.movementX, e.movementY); });
canvas.addEventListener('wheel', e => { if (mode === 'watch') { view.watcher.wheel(e.deltaMode ? e.deltaY * 30 : e.deltaY); e.preventDefault(); } }, { passive: false });
let bl = false, br = false;
function buttons() { world.player.spinBtn = bl && br ? lastBtn : bl ? 1 : br ? 2 : 0; ui.setSpin(world.player.spinBtn); }
let lastBtn = 0;
window.addEventListener('mousedown', e => { if (mode !== 'play') return; if (e.button === 0) { bl = true; lastBtn = 1; } else if (e.button === 2) { br = true; lastBtn = 2; } buttons(); e.preventDefault(); });
window.addEventListener('mouseup', e => { if (e.button === 0) bl = false; else if (e.button === 2) br = false; if (mode === 'play') buttons(); });
window.addEventListener('contextmenu', e => { if (mode === 'play') e.preventDefault(); });

const KEYS = { KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyQ: 'sideL', KeyE: 'sideR' };
function keysOff() { const k = world.player.keys; for (const i in k) k[i] = 0; bl = br = false; world.player.spinBtn = 0; ui.setSpin(0); ui.setSide(0); }
function side() { const k = world.player.keys; ui.setSide(k.sideR - k.sideL); }
window.addEventListener('keydown', e => {
  if (e.code === 'Escape' && ui.closeTop()) { e.preventDefault(); return; }
  if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey) { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); return; }
  if (mode === 'watch') {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' || e.code === 'KeyP') pause(); else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat && world.state === 'over') world.skip(); } else if (!e.repeat) ui.watchKey(e.code);
    return;
  }
  if (mode !== 'play') return;
  if (e.code === 'Space') pad.tap('Space'); else if (e.code === 'KeyR' && !world.drill) pad.tap('R');
  if (KEYS[e.code]) { world.player.keys[KEYS[e.code]] = 1; side(); e.preventDefault(); }
  else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat && resumeIn <= 0) { if (world.drill || world.state === 'over' || (world.solo && world.state === 'rally')) world.skip(); else world.toss(); } }
  else if (world.drill && !e.ctrlKey && !e.metaKey && !e.altKey && ui.pickKey(e.code)) e.preventDefault();
  else if (e.code === 'KeyR') { if (!e.repeat && resumeIn <= 0) world.flip(); }
  else if (e.code === 'Escape' || e.code === 'KeyP') pause();
});
window.addEventListener('keyup', e => { if (KEYS[e.code]) { world.player.keys[KEYS[e.code]] = 0; side(); } });
window.addEventListener('resize', () => view.resize());

// ---------------------------------------------------------------- game events to sound and screen

function onEvent(e) {
  const playing = mode === 'play' || mode === 'watch';
  if (e.type === 'table' && e.speed > 0.6) view.bounceMark(e.x, e.y, e.z);
  if (e.type === 'net') view.netHit(e.x, e.speed);
  if (!playing) return;
  if (e.type === 'toss' && (world.solo || world.still)) ui.hideMsg();
  audio.event(e);
  if (e.type === 'racket') {
    const top = world.lastHit.top / 6.2832;
    const wy = world.lastHit.wy / 6.2832, way = Math.abs(wy) < Math.max(4, e.spin * 0.35) ? '' : wy > 0 ? 'right ' : 'left ';      // what really came off the paddle
    e.kindOut = Math.abs(top) < e.spin * 0.45 ? way + 'sidespin' : way + (way ? 'side-' : '') + (top > 0 ? 'topspin' : 'backspin');
    ui.shot(e); if (world.names) return;
    if (e.side === 1) { world.incoming = top; whiff = null; } else { rallyHints++; if (e.shots === 1) serveHints++; }
    if (e.side === 0 && e.shots === 1) ui.hint('');
  } else if (e.type === 'late') { if (!world.names) ui.touch(world.player.last.touch); }
  else if (e.type === 'whiff') { if (!whiff) whiff = e; }
  else if (e.type === 'ready') { ui.score(world); hints(); view.clearTrail(); }
  else if (e.type === 'air') { aired = true; ui.hint(t('Your swing went {0} cm past the ball. Lay the paddle behind it and swing through it.', Math.round(e.off * 100))); }
  else if (e.type === 'catch') { if (!aired) ui.hint(t('Push the mouse forward as the ball falls. Press Space to toss again.')); aired = false; }
  else if (e.type === 'toss' && e.side === 0 && !world.names) ui.hint(serveHints < 3 ? t('Now swing the mouse through the ball') : '');
  else if (e.type === 'point') {
    world.outX = world.ball.x; world.outZ = world.ball.z;
    const N = world.names, [b, s] = N ? report(world, e.result) : explain(world, e.result, whiff);
    ui.score(world);
    const m = world.match;
    if (e.outcome === 'game') { const h = m.history[m.history.length - 1]; ui.message(N ? t('Game {0}', N[e.result.winner]) : e.result.winner === 0 ? t('Your game') : t('Game {0}', world.level.name), `${h[0]} : ${h[1]}`, 3); }
    else if (e.outcome === 'match') ui.message(N ? t('{0} wins the match', N[e.result.winner]) : e.result.winner === 0 ? t('You win the match') : t('{0} wins the match', world.level.name), '', 1.7);
    else ui.message(b, e.shots > 9 ? (s ? s.replace(/[.。]$/, '') + (isZh() ? '。' : '. ') : '') + t('{0}-shot rally', e.shots) : s);
    if (!e.result.let && !world.solo && !world.still) audio.applause(e.outcome === 'match' ? 1 : e.outcome === 'game' ? 0.85 : Math.min(0.75, 0.12 + e.shots * 0.055));
    ui.hint('');
  } else if (e.type === 'matchOver') { mode = 'result'; wantLock++; if (document.pointerLockElement) document.exitPointerLock(); ui.result(world); }
}
function hints() {
  if (world.names) { ui.hint(''); return; }
  if (world.server === 0) ui.hint(t(serveHints < 3 ? 'Your serve. WASD to choose your place, R for forehand or backhand. Press Space to toss, then swing as the ball falls.' : 'Space to serve, R for forehand or backhand, WASD to move'));
  else ui.hint(rallyHints < 4 ? t('Line the racket up with the ring, then push the mouse forward as it closes.') : rallyHints < 9 ? t('Hold the left mouse button while you swing for topspin. You can hit much harder.') : '');
}

// ---------------------------------------------------------------- loop

let last = 0, acc = 0, adapt = 1;
const F = { d: new Float64Array(4096), cpu: new Float64Array(4096), n: 0 };
let winN = 0, winT = 0, bestAvg = 1, slow = 0, fpsT = 0, fpsN = 0;

function advance(dts, scale) {
  acc += dts;
  let n = Math.floor(acc / STEP);
  if (n <= 0) return;
  acc -= n * STEP;
  const p = world.player; p.look = view.rig.gaze;      // the mouse goes the way you see it
  let ddx = 0, ddf = 0;
  if (mode === 'play') {
    if (free && !p.waiting) mx = (absX - p.tx) / (COUNT_M * settings.sens);
    // spread this frame's hand movement over the physics steps; swing speed stays in real time when the game is slowed
    ddx = (mx * COUNT_M * settings.sens) / n; ddf = (-my * COUNT_M * settings.sens) / n;
    p.timeScale = scale; mx = my = 0;
  }
  const w = world;
  while (n-- > 0) w.step(ddx, ddf);
  for (let i = 0; i < w.events.length; i++) onEvent(w.events[i]);
  w.events.length = 0;
}

function frame(ts) {
  requestAnimationFrame(frame);
  let dt = (ts - last) / 1000; last = ts;
  if (!(dt > 0)) return;
  const t0 = performance.now();
  const i = F.n++ & 4095; F.d[i] = dt * 1000;
  monitor(dt);
  if (dt > 0.05) dt = 0.05;
  let dts = 0;
  if (mode === 'play' || mode === 'watch') {
    if (resumeIn > 0) { resumeIn -= dt; ui.count(resumeIn > 0 ? t('Ready') : ''); mx = my = 0; }
    else { dts = dt * settings.speed; advance(dts, settings.speed); }
  } else if (mode === 'menu') { dts = dt; advance(dts, 1); }
  ui.tick(dt); if (mode === 'play') { ui.setHand(world.player.fh); ui.setMeant(world.player.meant); }
  if (mode === 'play' && settings.pad) pad.draw(dt, world.player.keys, bl, br);
  view.draw(dt, dts, mode === 'play' || mode === 'watch' || mode === 'menu' ? acc : 0, world, settings);
  F.cpu[i] = performance.now() - t0;
}
/** Lowers resolution one notch at a time if the display's own refresh rate cannot be held. */
function monitor(dt) {
  if (dt > 0.25) { winN = winT = 0; return; }
  winN++; winT += dt; fpsN++; fpsT += dt;
  if (fpsT > 0.5) { if (settings.showFps) ui.fps(`${Math.round(fpsN / fpsT)} fps`); fpsN = fpsT = 0; }
  if (winT < 1.5) return;
  const avg = winT / winN; winN = winT = 0;
  if (avg < bestAvg) bestAvg = avg;
  if (!settings.autoQuality || (mode !== 'play' && mode !== 'watch')) { slow = 0; return; }
  slow = avg > Math.max(bestAvg * 1.25, 1 / 160) ? slow + 1 : 0;
  if (slow >= 2 && adapt > 0.55) { adapt *= 0.86; view.setScale(settings.quality * adapt); slow = 0; }
}

demo();
if (ui.phone) view.maxDpr = 1.5;
view.setScale(settings.quality); view.setEyes(settings.eyes); view.setSteady(settings.steady); view.setWatch(settings.watch);
view.warm();
requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });

// test hook: injects through the same path as real mouse events
window.__tt = { untranslated, explain, get world() { return world; }, get mode() { return mode; }, get free() { return free; }, view, settings, ui, mouse, pad, frames: F, buttons(l, r) { bl = l; br = r; lastBtn = l ? 1 : 2; buttons(); }, noLock() { free = false; locked = true; wantLock++; } };
