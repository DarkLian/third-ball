import { ROBOTS } from './ai.js';
import { FEEDS, MIX, PLACES, ANYWHERE, PACES, feedOf } from './feeds.js';
import { CAMERAS, cameraOf } from './render/spectator.js';
import { MOVES } from './moves.js';
import { t, setLang, guessLang, collect, apply, LANGS } from './i18n.js';
const $ = s => document.querySelector(s);
const kmh = v => Math.round(v * 3.6);

export const DEFAULTS = {
  lang: '', robot: 0, bestOf: 3, assist: 'casual', sens: 1, power: 1, speed: 1, leftHanded: false, autoFoot: true, showArm: true, eyes: 1.48, steady: true, watch: false, blackForehand: true,
  feedBall: 'easy', feedPlace: 2, feedPace: 1, feedOn: false, guide: true, pad: true, tips: true, spinColor: false, volume: 0.8, crowd: 0.5, quality: 1, autoQuality: true, showFps: false, cam: 'tv', rival: -1,
};
const KEY = 'third-ball-settings', ONLINE = 'https://darklian.github.io/third-ball/media/strokes/';      // where the recordings are if this file was copied without them
export function loadSettings() {
  const s = { ...DEFAULTS };
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const k in s) if (typeof o[k] === typeof s[k] && (typeof o[k] !== 'number' || Number.isFinite(o[k]))) s[k] = o[k];
  } catch { /* storage may be blocked */ }
  if (s.lang !== 'en' && s.lang !== 'zh') s.lang = guessLang();
  if (!ROBOTS[s.robot]) s.robot = 0;
  if (!['casual', 'standard', 'sim'].includes(s.assist)) s.assist = 'casual';
  s.cam = cameraOf(s.cam).id; if (!ROBOTS[s.rival]) s.rival = -1;
  if (![1, 3, 5, 7].includes(s.bestOf)) s.bestOf = 3;
  if (s.feedBall !== MIX && !feedOf(s.feedBall)) s.feedBall = 'easy';
  if (!(Number.isInteger(s.feedPlace) && s.feedPlace >= 0 && s.feedPlace <= ANYWHERE)) s.feedPlace = 2;
  if (![0, 1, 2].includes(s.feedPace)) s.feedPace = 1;
  for (const [k, lo, hi] of [['sens', 0.2, 3], ['power', 0.4, 2], ['speed', 0.05, 1], ['eyes', 1.4, 1.9], ['quality', 0.5, 1], ['volume', 0, 1], ['crowd', 0, 1]]) s[k] = Math.min(hi, Math.max(lo, s[k]));
  return s;
}
export function saveSettings(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }

// Practice returns: what you choose, and the key for each. The same list is a menu to click while the game is paused
const BALL_KEYS = [...'1234567890-=', 'M'], SPEEDS = [1, 0.5, 0.25, 0.1];
const BALL_CODES = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal', 'KeyM'];
const BALLS = [...FEEDS.map(f => [f.id, f.name]), [MIX, 'A mix of all']];
const PICKS = [
  { k: 'feedBall', title: 'Ball', items: BALLS },
  { k: 'feedPlace', title: 'Where', keys: 'Z X', items: [...PLACES.map((p, i) => [i, p.name]), [ANYWHERE, 'Anywhere']] },
  { k: 'feedPace', title: 'Ball speed', keys: 'C', items: PACES.map((n, i) => [i, n]) },
  { k: 'feedOn', title: 'After your return', keys: 'V', items: [[false, 'Next ball'], [true, 'Play on']] },
  { k: 'speed', title: 'Game speed', keys: 'G', items: SPEEDS.map(v => [v, v * 100 + '%']) },
];

const TRICKS = { behind: 'behind the back!', around: 'around the net!', lob: 'high lob' };
const ASSIST_TEXT = {
  casual: 'Your wrist reads all the spin and holds back over-hits. You place the racket, time the swing and choose the stroke.',
  standard: 'A smaller sweet spot, and a little of the spin gets past you. Wild swings go long, and a badly timed serve can miss.',
  sim: 'A real-size racket and the least help. Heavy spin you ignore will beat you, serves need good timing, and a missed toss costs the point.',
};
const OPTS = [
  ['range', 'sens', 'Racket sensitivity', 'How far the racket moves for the same hand movement', 0.2, 3, 0.05, v => v.toFixed(2)],
  ['range', 'power', 'Swing power', 'Raise it if you have to push too hard to hit fast', 0.4, 2, 0.05, v => v.toFixed(2)],
  ['range', 'speed', 'Game speed', 'Slow the whole game down, to learn or to look closely. Your swing keeps its power', 0.05, 1, 0.05, v => Math.round(v * 100) + '%'],
  ['range', 'eyes', 'Eye height', 'Up to 1.50 is through your own eyes, higher moves back behind you', 1.4, 1.9, 0.02, v => v.toFixed(2) + ' m'],
  ['check', 'steady', 'Steady view', 'For motion sickness: no bobbing or tilting, and your view goes with your swing only a little. Play stays the same'],
  ['check', 'watch', 'Watch the opponent', 'Your view eases a little toward your opponent as they wind up, and back once they hit. Play stays the same'],
  ['check', 'guide', 'Strike guide', 'A ring that closes where and when to hit. The small cross is where your hand meets the ball'],
  ['check', 'pad', 'Show the mouse', 'How your mouse moves, and the buttons and keys you hold, in a corner of the screen'],
  ['check', 'tips', 'Text tips', 'Hints during play and advice after a lost point'],
  ['check', 'spinColor', 'Show spin in color', 'Orange topspin, blue backspin, purple sidespin, on the trail and on the ball'],
  ['check', 'autoFoot', 'Automatic footwork', 'Turn off to move yourself with W A S D'],
  ['check', 'leftHanded', 'Left-handed', ''],
  ['check', 'blackForehand', 'Black rubber on the forehand', 'Off: red on the forehand, black on the backhand'],
  ['check', 'showArm', 'Show your hand and arm', ''],
  ['range', 'volume', 'Volume', '', 0, 1, 0.05, v => Math.round(v * 100) + '%'],
  ['range', 'crowd', 'Crowd', '', 0, 1, 0.05, v => Math.round(v * 100) + '%'],
  ['range', 'quality', 'Resolution', '', 0.5, 1, 0.05, v => Math.round(v * 100) + '%'],
  ['check', 'autoQuality', 'Lower resolution if frames drop', ''],
  ['check', 'showFps', 'Show frame rate', ''],
];

export class UI {
  constructor(settings, on) {
    this.s = settings; this.on = on; this.msgT = 0; this.hintText = ''; this.spin = -1;
    const radio = (host, items, get, set) => {
      const el = $(host);
      const paint = () => [...el.children].forEach((b, i) => { const c = items[i].v === get(); b.setAttribute('aria-checked', c); b.tabIndex = c ? 0 : -1; });
      items.forEach(it => {
        const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.innerHTML = it.html;
        b.onclick = () => { set(it.v); paint(); saveSettings(settings); }; el.append(b);
      });
      el.onkeydown = e => {
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.code]; if (!d) return;
        const i = (items.findIndex(x => x.v === get()) + d + items.length) % items.length; el.children[i].click(); el.children[i].focus(); e.preventDefault();
      };
      paint(); (this.radios ||= []).push(paint);
    };
    radio('#robots', ROBOTS.map((r, i) => ({ v: i, html: `<i style="background:#${r.color.toString(16).padStart(6, '0')}"></i><span>${r.name}</span><small>${r.rank}</small>` })), () => settings.robot, v => { settings.robot = v; this.texts(); on.robot(); });
    radio('#len', [1, 3, 5, 7].map(v => ({ v, html: String(v) })), () => settings.bestOf, v => { settings.bestOf = v; });
    radio('#ast', [['casual', 'Casual'], ['standard', 'Standard'], ['sim', 'Sim']].map(([v, html]) => ({ v, html })), () => settings.assist, v => { settings.assist = v; this.texts(); });
    radio('#lang', LANGS.map(([v, html]) => ({ v, html })), () => settings.lang, v => { settings.lang = v; this.language(); });
    this.texts();
    $('#play').onclick = () => on.play(''); $('#practice').onclick = () => on.play('rally'); $('#serves').onclick = () => on.play('serve'); $('#returns').onclick = () => on.play('return'); $('#spectate').onclick = () => on.play('watch');
    for (const [id, code] of [['cam', 'KeyC'], ['nearer', 'KeyN'], ['farther', 'KeyM']]) $('#' + id).onclick = e => { this.watchKey(code); e.currentTarget.blur(); };
    $('#resume').onclick = on.resume; $('#quit').onclick = on.quit; $('#again').onclick = () => on.play(this.kind); $('#toMenu').onclick = on.quit;
    document.querySelectorAll('[data-open]').forEach(b => { b.onclick = () => this.open(b.dataset.open, b); });
    document.querySelectorAll('.close').forEach(b => { b.onclick = () => this.closeTop(); });
    const box = $('#opts');
    for (const [type, k, name, sub, lo, hi, st, fmt] of OPTS) {
      const l = document.createElement('label'); l.className = 'opt';
      l.innerHTML = `<span>${name}${sub ? `<small>${sub}</small>` : ''}</span>` + (type === 'range' ? `<input type="range" min="${lo}" max="${hi}" step="${st}"><output></output>` : '<input type="checkbox">');
      const i = l.querySelector('input'), o = l.querySelector('output');
      if (type === 'range') { i.value = settings[k]; o.textContent = fmt(settings[k]); i.oninput = () => { settings[k] = +i.value; o.textContent = fmt(settings[k]); on.setting(k); saveSettings(settings); }; }
      else { i.checked = settings[k]; i.onchange = () => { settings[k] = i.checked; on.setting(k); saveSettings(settings); }; }
      box.append(l);
    }
    this.picks = PICKS.map(p => {
      const g = document.createElement('div'); g.className = 'pick' + (p.k === 'feedBall' ? ' balls' : ''); g.innerHTML = `<b>${p.title}</b>${p.keys ? p.keys.split(' ').map(k => `<kbd data-notext>${k}</kbd>`).join('') : ''}<div></div>`;
      const bs = p.items.map(([v, name], i) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = (p.k === 'feedBall' ? `<kbd data-notext>${BALL_KEYS[i]}</kbd>` : '') + `<span>${name}</span>`; b.onclick = () => this.pick(p.k, v); g.lastElementChild.append(b); return b; });
      $('#feed').append(g); return { p, bs };
    });
    { const e = document.createElement('p'); e.innerHTML = '<kbd data-notext>Space</kbd> <span>Next ball now</span>'; $('#feed').append(e); const h = document.createElement('p'); h.className = 'esc'; h.innerHTML = '<kbd data-notext>1 - =</kbd> <span>Other balls. Esc: click</span>'; $('#feed').append(h); }
    MOVES.forEach((m, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = m.name; b.onclick = () => this.move(i); $('#moveList').append(b); });
    this.paintPicks(); collect(document.body); this.language();
    this.show('menu');
    // most people who tap a shared link are on a phone: show them a live match and where to play
    this.phone = !matchMedia('(any-pointer: fine)').matches || /iPhone|iPad|iPod|Android.+Mobile/.test(navigator.userAgent);
    if (this.phone) { $('#menu').hidden = true; $('#phone').hidden = false; }
    $('#copy').hidden = !navigator.clipboard || !location.protocol.startsWith('http');
    $('#copy').onclick = () => navigator.clipboard.writeText(location.href.split('#')[0]).then(() => { $('#copy').textContent = t('Link copied'); }).catch(() => { $('#copy').hidden = true; });
    $('#anyway').onclick = () => { this.phone = false; $('#phone').hidden = true; this.show('menu'); };
  }
  language() { setLang(this.s.lang); apply(); this.texts(); this.side = undefined; this.setSide(0); this.fhNow = undefined; this.setHand(true); this.paintMove(); }
  /** Practice returns: choose something, by key or by click. */
  pick(k, v) { this.s[k] = v; saveSettings(this.s); this.paintPicks(); this.showPicks(2.2); this.on.setting(k); }
  paintPicks() {
    for (const { p, bs } of this.picks) p.items.forEach(([v], i) => bs[i].setAttribute('aria-pressed', v === this.s[p.k]));
    const i = OPTS.findIndex(o => o[1] === 'speed'), l = $('#opts').children[i]; l.querySelector('input').value = this.s.speed; l.querySelector('output').textContent = OPTS[i][7](this.s.speed);
    // any other game speed, from the settings, shows as it is
    const g = this.picks.find(x => x.p.k === 'speed'); g.bs[0].parentElement.dataset.other = SPEEDS.includes(this.s.speed) ? '' : Math.round(this.s.speed * 100) + '%';
  }
  /** The whole list, for a moment. The rest of the time you see only what is chosen. */
  showPicks(secs) { this.pickT = secs; $('#feed').classList.add('open'); }
  /** A key while you play. True if it was one of these. */
  pickKey(code) {
    const s = this.s, i = BALL_CODES.indexOf(code), step = (list, now, d) => list[Math.max(0, Math.min(list.length - 1, list.indexOf(now) + d))];
    if (i >= 0) this.pick('feedBall', BALLS[i][0]);
    else if (code === 'KeyZ' || code === 'KeyX') this.pick('feedPlace', Math.max(0, Math.min(ANYWHERE, s.feedPlace + (code === 'KeyX' ? 1 : -1))));
    else if (code === 'KeyC') this.pick('feedPace', (s.feedPace + 1) % 3);
    else if (code === 'KeyV') this.pick('feedOn', !s.feedOn);
    else if (code === 'KeyG') this.pick('speed', SPEEDS.find(v => v < s.speed - 1e-6) ?? 1);
    else return false;
    return true;
  }
  /** Watching: a key, or a click on what it does. True if it was one of these. */
  watchKey(code) {
    const s = this.s, n = ROBOTS.length, i = /^Digit([1-9])$/.exec(code);
    if (code === 'KeyC') s.cam = CAMERAS[(CAMERAS.findIndex(c => c.id === s.cam) + 1) % CAMERAS.length].id; else if (i && CAMERAS[i[1] - 1]) s.cam = CAMERAS[i[1] - 1].id;
    else if (code === 'KeyN') s.rival = (rivalOf(s) + 1) % n; else if (code === 'KeyM') { s.rival = rivalOf(s); s.robot = (s.robot + 1) % n; } else return false;
    saveSettings(s); this.paintCams(); this.on.setting(code === 'KeyN' || code === 'KeyM' ? 'players' : 'cam'); return true;
  }
  paintCams() { const b = id => $('#' + id).querySelector('b'); b('cam').textContent = t(cameraOf(this.s.cam).name); b('nearer').textContent = ROBOTS[rivalOf(this.s)].name; b('farther').textContent = ROBOTS[this.s.robot].name; }
  /** Who that is: 0 is you, or the near player when you watch. */
  who(w, i) { return w.names ? w.names[i] : i ? w.level.name : t('You'); }
  texts() { $('#style').textContent = t(ROBOTS[this.s.robot].style); $('#astText').textContent = t(ASSIST_TEXT[this.s.assist]); }
  show(name) {
    for (const id of ['menu', 'pause', 'result']) $('#' + id).hidden = id !== name;
    for (const id of ['controls', 'moves', 'settings']) $('#' + id).hidden = true;
    if (name === 'menu') { this.radios.forEach(f => f()); this.texts(); } $('#hud').hidden = name === 'menu'; $('#cams').hidden = name !== 'watch'; $('#spins').hidden = this.kind === 'watch'; $('#feed').hidden = !(this.kind === 'return' && (name === 'play' || name === 'pause')); if (name === 'pause') this.paintPicks();
    document.body.classList.toggle('play', name === 'play');
    const f = { menu: '#play', pause: '#resume', result: '#again' }[name]; if (f) $(f).focus({ preventScroll: true });
  }
  /** The strokes to look at: a recording, what to hold, and what the mouse does. */
  move(i) { this.moveAt = i; this.paintMove(); const g = $('#moveGif'), id = MOVES[i].id + '.gif'; $('#moveNo').hidden = true; g.hidden = false; g.onerror = () => { g.onerror = () => { g.hidden = true; $('#moveNo').hidden = false; }; g.src = ONLINE + id; }; g.src = ''; g.src = 'media/strokes/' + id; }
  paintMove() {
    const m = MOVES[this.moveAt || 0]; [...$('#moveList').children].forEach((b, i) => b.setAttribute('aria-pressed', i === (this.moveAt || 0))); $('#moveName').textContent = $('#moveGif').alt = t(m.name); $('#moveHow').textContent = t(m.how);
    $('#moveKeys').innerHTML = (m.keys.length ? m.keys : ['']).map(k => `<kbd>${t({ L: 'Left button', R: 'Right button', Space: 'Space', '': 'No button' }[k] ?? k)}</kbd>`).join(' + ');
  }
  open(id, from) { if (id === 'moves') this.move(this.moveAt || 0); this.from = from; $('#' + id).hidden = false; $('#' + id + ' .close').focus({ preventScroll: true }); }
  closeTop() { for (const id of ['controls', 'moves', 'settings']) if (!$('#' + id).hidden) { $('#' + id).hidden = true; this.from?.focus(); return true; } return false; }

  begin(w, kind) { this.kind = kind; this.w = w; if (w.names) this.paintCams(); this.names(w); if (w.drill) this.showPicks(7); $('#shot').textContent = ''; this.touch(''); this.hint(''); this.hideMsg(); this.score(w); }
  /** Practice counts what goes in and what does not. In a rally that is points. */
  names(w) { const own = w.solo || w.still; $('#n1').textContent = own ? t('Missed') : this.who(w, 1); $('#n0').firstChild.data = own ? t('In') : this.who(w, 0); $('#board').classList.toggle('solo', own); }
  score(w) {
    const m = w.match; let flag = '';
    for (const i of [0, 1]) { $('#p' + i).textContent = m.score[i]; $('#g' + i).textContent = m.practice ? '' : m.games[i]; $('#r' + i).classList.toggle('serving', !m.over && !m.solo && !w.still && w.server === i); }
    const p = m.pressure(); if (p) { const k = p.kind === 'match' ? 'Match point' : 'Game point'; flag = p.side === 0 && !w.names ? t(k) : t(k + ' {0}', this.who(w, p.side)); }
    else if (!m.practice && m.score[0] === m.score[1] && m.score[0] >= 10) flag = t('Deuce');
    if (w.drill) flag = t('Return practice');
    else if (m.practice) flag = t(m.solo ? 'Serve practice' : 'Practice');
    $('#flag').textContent = flag;
  }
  message(b, s, secs = 1.6) { const e = $('#msg'); e.firstElementChild.textContent = b; e.lastElementChild.textContent = s || ''; e.classList.add('on'); this.msgT = secs; }
  hideMsg() { $('#msg').classList.remove('on'); this.msgT = 0; }
  hint(s) { if (!this.s.tips) s = ''; if (s !== this.hintText) { this.hintText = s; $('#hint').textContent = s; } }
  shot(e) {
    const rps = Math.round(e.spin), k = this.who(this.w, e.side); this.touch(e.touch);
    if (e.trick) { $('#shot').textContent = k + ': ' + t(TRICKS[e.trick]); return; }
    $('#shot').textContent = rps < 12 ? t('{0}: {1} km/h', k, kmh(e.speed)) : t('{0}: {1} km/h, {2} rev/s {3}', k, kmh(e.speed), rps, t(e.kindOut));
  }
  /** How well you met the ball, after its speed and spin: 'centre', 'off', 'early', 'late' or nothing to say. */
  touch(k) { const e = $('#touch'); e.dataset.k = k || ''; e.textContent = k === 'centre' ? t('clean hit') : k === 'off' ? t('off-centre') : k === 'early' ? t('early') : k === 'late' ? t('late') : ''; }
  count(s) { if (this.ct !== s) { this.ct = s; $('#count').textContent = s; } }
  setSpin(k) { if (k !== this.spin) { this.spin = k; document.querySelectorAll('#spins [data-k]').forEach(e => e.classList.toggle('on', +e.dataset.k === k)); } }
  fps(s) { $('#fps').textContent = s; }
  setHand(fh) { if (fh !== this.fhNow) { this.fhNow = fh; $('#hand').lastElementChild.textContent = t(fh ? 'Forehand' : 'Backhand'); } }
  setSide(k) { if (k !== this.side) { this.side = k; $('#sideL').classList.toggle('on', k < 0); $('#sideR').classList.toggle('on', k > 0); } }
  /** W or S as part of the stroke: 1 pressed forward, -1 taken short. */
  setMeant(k) { if (k !== this.meant) { this.meant = k; $('#press').classList.toggle('on', k > 0); $('#soft').classList.toggle('on', k < 0); } }
  tick(dt) { if (this.msgT > 0 && (this.msgT -= dt) <= 0) this.hideMsg(); if (this.pickT > 0 && (this.pickT -= dt) <= 0) $('#feed').classList.remove('open'); }

  result(w) {
    this.hideMsg();
    const m = w.match, st = w.stats, won = m.winner === 0;
    $('#resT').textContent = won && !w.names ? t('You beat {0}', w.level.name) : t('{0} wins', this.who(w, m.winner));
    $('#resS').textContent = t('{0} : {1} in games ({2})', m.games[0], m.games[1], m.history.map(h => h.join('-')).join(', '));
    const rows = [['', this.who(w, 0), this.who(w, 1)], [t('Fastest shot'), kmh(st.fastest[0]) + ' km/h', kmh(st.fastest[1]) + ' km/h'], [t('Most spin'), t('{0} rev/s', Math.round(st.topSpin[0])), t('{0} rev/s', Math.round(st.topSpin[1]))],
      [t('Winners'), st.winners[0], st.winners[1]], [t('Errors'), st.errors[0], st.errors[1]], [t('Longest rally'), t('{0} shots', st.longest), '']];
    $('#stats').innerHTML = rows.map(r => `<tr><th>${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('');
    this.show('result');
  }
}

/** Who plays on your side when you watch. Until you choose, somebody about as good as the other one. */
export function rivalOf(s) { return ROBOTS[s.rival] ? s.rival : s.robot >= 5 ? 11 - s.robot : s.robot + 1; }

/** The same for a match you watch: who gets the point, and why. */
export function report(w, r) {
  if (r.reason === 'let') return [t('Let'), t('The serve touched the net. Play it again.')];
  const n = w.names[r.by], why = { out: t('{0} hit it long', n), net: t('{0} hit the net', n), short: t("{0} didn't get it over", n), serve: t('{0} missed the serve', n) }[r.reason];
  return [t('Point {0}', w.names[r.winner]), why || t('Clean winner')];
}

/** Plain-language reason for the end of a rally, with what to change if the player lost it. */
export function explain(w, r, whiff) {
  const p = w.player.last, me = r.by === 0, name = w.level.name, inc = w.incoming;
  if (r.reason === 'let') return [t('Let'), t('The serve touched the net. Play it again.')];
  if (w.solo && r.winner === 0) return [t('Good serve'), w.short ? t('Short: it bounces twice on the far side') : t('Long: one bounce, then off the table')];
  if (w.still && r.winner === 0) return [t('Good return'), ''];
  if (r.winner === 0) {
    const why = { winner: t('Clean winner'), out: t('{0} hit it long', name), net: t('{0} hit the net', name), short: t("{0} didn't reach your side", name), serve: t('{0} missed the serve', name) }[r.reason] || '';
    return [t('Your point'), why];
  }
  let s = '';
  if (r.reason === 'winner' && whiff && Math.abs(whiff.up) > Math.abs(whiff.off)) s = t(whiff.up > 0 ? 'Your racket was {0} cm too low' : 'Your racket was {0} cm too high', Math.max(1, Math.round(Math.abs(whiff.up) * 100)));
  else if (r.reason === 'winner') s = whiff && Math.abs(whiff.off) < 0.5 ? t('You missed it by {0} cm', Math.max(1, Math.round((Math.abs(whiff.off) - w.player.reach(whiff.off)) * 100))) : t('It got past you. Hold S before they hit to stand further back.');
  else if (r.reason === 'serve' && me) s = p.late > 0.15 ? t('Your serve missed. You pushed too early: wait until the ball is falling.') : p.late < -0.15 ? t('Your serve missed. You pushed too late.') : t('Your serve missed. Try a gentler push.');
  else if (r.reason === 'toss') s = t('You missed the toss');
  else if (me && r.reason === 'out') {
    if (Math.abs(w.outX) > 0.78 && Math.abs(w.outZ) < 1.5) s = t('Wide. Push the mouse straighter.');
    else if (p.kind === 'flat' && p.power > 0.45) s = t('Long. Hold the left button for topspin when you hit hard.');
    else if (inc > 25) s = t('Long. Their topspin jumped off your racket. Hold left, or push softer.');
    else if (p.kind === 'back') s = t('Long. Backspin floats, so push softer.');
    else s = t('Long. Push a little softer.');
  } else if (me) {
    if (inc < -15 && p.kind !== 'top') s = t('Into the net. That ball had backspin: hold left and push harder to lift it.');
    else if (inc < -15) s = t('Into the net. Heavy backspin needs a faster swing.');
    else s = Math.abs(p.off) > 0.09 ? t('You caught it off-centre') : t('Into the net');
  }
  return [w.solo || w.still ? t('Missed') : t('Point {0}', name), w.settings.tips || r.reason === 'toss' ? s : ''];
}
