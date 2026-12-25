// Robots play through the same contact physics and wrist solver as the human. Skill comes only from human-like limits:
// reaction time, foot speed, reading spin, precision, racket speed and shot choice.
import { TR_DT, racketHit, makeBall, copyBall, stepBall } from './physics.js';
import { feasibleStroke, hardestStroke, solveStroke, solveCut, solvePress, solveShort, solveLob, solveAround, slip, ServeSearch, makeShot } from './solver.js';
import { chooseStrike, makeStrike } from './strike.js';
import { strokeBeta } from './player.js';
import { solveFeed, swingFor } from './feeds.js';

const D = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;

// safe: 0-1, how much a player allows for their own error when choosing pace and height over the net.
// play: how much a player likes each kind of shot when it fits the ball. counter: loops a fast ball straight back.
// defend: chance of dropping far back and retrieving when attacked hard. trick: how quick their instinct is when a normal stroke can no longer reach the ball.
// serve.mix: how often each style in SERVES is used. serve.low: how hard they work to keep the ball low after the bounce.
// ground: how far (x 0.65 m) they back away from very fast balls to win time.
// calm: 0-1, how well a player settles for a controlled ball when stretched or facing heavy spin or pace.
// cut: how fast they brush under a ball for backspin, m/s. banana: how much they like to open with a banana flick, the backhand curled round a short ball. place: 0-1, how well they
// stand where the angles left to you are covered, before you hit. pivot: 0-1, how gladly they step round a ball on the backhand side to play it with the forehand.
// serve.heavy: how much they work to get the most spin out of a serve. miss: how often a stroke simply goes wrong, on an easy ball. Under pressure it is more.
export const ROBOTS = [
  { id: 'pip', name: 'Pip', rank: 'Amateur', style: 'Keen amateur. Keeps the rally going, but nothing too fast or too tricky.',
    calm: 0.5, safe: 1.1, miss: 0.14, cut: 3.4, banana: 0, place: 0, pivot: 0, react: 0.225, speed: 3.6, acc: 23, sigma: 0.0185, spinRead: 0.78, maxTop: 8.5, maxFlat: 7, loop: 0.35, flick: 0.1, attack: 0.2, width: 0.34, away: 0.25,
    play: { block: 1, chop: 0.05, drop: 0.05, lob: 0.25, snake: 0, counter: 0, defend: 0.1, trick: 0 },
    serve: { mix: { push: 1 }, back: 0.1, top: 0.2, S: 4, sig: 0.010, low: 1, fast: 0, heavy: 0 }, pref: 0.15, color: 0x4fc3a1 },
  { id: 'dexter', name: 'Dexter', rank: 'Club player', style: 'Steady blocker. Puts away the easy ones and lobs when pushed back.',
    calm: 0.5, safe: 1.0, miss: 0.11, cut: 4.2, banana: 0, place: 0.15, pivot: 0.05, react: 0.21, speed: 4.0, acc: 26, sigma: 0.0172, spinRead: 0.84, maxTop: 9.5, maxFlat: 8.2, loop: 0.5, flick: 0.2, attack: 0.3, width: 0.38, away: 0.4,
    play: { block: 1.3, chop: 0.12, drop: 0.15, lob: 0.35, snake: 0.04, counter: 0.1, defend: 0.25, trick: 0.01 },
    serve: { mix: { push: 0.4, backhand: 0.6 }, back: 0.4, top: 0.3, S: 5, sig: 0.009, low: 2, fast: 0.12, heavy: 0 }, pref: 0.05, color: 0x5b9bf0 },
  { id: 'mira', name: 'Mira', rank: 'League player', style: 'Modern defender. Chops from far behind the table, then attacks when you slow down.',
    calm: 0.5, safe: 1.0, miss: 0.08, cut: 7.2, banana: 0, place: 0.4, pivot: 0.1, react: 0.19, speed: 4.4, acc: 29, sigma: 0.0152, spinRead: 0.9, maxTop: 11, maxFlat: 9.8, loop: 0.55, flick: 0.3, attack: 0.36, width: 0.46, away: 0.5,
    play: { block: 0.5, chop: 1.6, drop: 0.4, lob: 0.5, snake: 0.12, counter: 0.15, defend: 0.7, trick: 0.06 },
    serve: { mix: { backhand: 0.55, reverse: 0.45 }, back: 0.7, top: 0.15, S: 6, sig: 0.007, low: 3, fast: 0.12, heavy: 0.5 }, pref: 0.75, color: 0xb884f5 },
  { id: 'viktor', name: 'Viktor', rank: 'National', style: 'Power looper with a sky-high serve toss. Give him time and he opens up both corners.',
    ground: 0.4, miss: 0.045, cut: 5.4, banana: 0.25, place: 0.5, pivot: 0.55, react: 0.18, calm: 0.45, speed: 4.8, acc: 33, sigma: 0.0138, spinRead: 0.92, maxTop: 12.8, maxFlat: 11.4, loop: 0.72, flick: 0.35, attack: 0.42, width: 0.45, away: 0.46,
    play: { block: 0.8, chop: 0.04, drop: 0.25, lob: 0.6, snake: 0.12, counter: 0.5, defend: 0.4, trick: 0.05 },
    serve: { mix: { hightoss: 0.55, pendulum: 0.45 }, back: 0.5, top: 0.3, S: 6.8, sig: 0.005, low: 4, fast: 0.25, heavy: 0.7 }, safe: 0.9, pref: 0.25, color: 0xf0883e },
  { id: 'sora', name: 'Sora', rank: 'World tour', style: 'Early-ball attacker with a squatting tomahawk serve. Takes your time away.',
    ground: 0.7, miss: 0.07, cut: 5.8, banana: 0.7, place: 0.5, pivot: 0.3, react: 0.155, calm: 0.7, speed: 5.3, acc: 40, sigma: 0.0112, spinRead: 0.94, maxTop: 13.8, maxFlat: 12.4, loop: 0.85, flick: 0.6, attack: 0.58, width: 0.54, away: 0.62,
    play: { block: 1, chop: 0.05, drop: 0.45, lob: 0.5, snake: 0.18, counter: 0.7, defend: 0.25, trick: 0.09 },
    serve: { mix: { tomahawk: 0.7, pendulum: 0.3 }, back: 0.55, top: 0.3, S: 7.2, sig: 0.004, low: 5, fast: 0.28, heavy: 0.9 }, safe: 0.85, pref: -0.35, color: 0xf25f7a },
  { id: 'zenith', name: 'Zenith', rank: 'World champion', style: 'No weaknesses. Reads everything and moves you corner to corner.',
    ground: 0.8, miss: 0.02, cut: 7.4, banana: 1.1, place: 1, pivot: 0.4, react: 0.115, calm: 1, speed: 6.3, acc: 48, sigma: 0.0072, spinRead: 0.98, maxTop: 16.6, maxFlat: 13.4, loop: 0.92, flick: 0.85, attack: 0.88, width: 0.55, away: 0.76,
    play: { block: 0.8, chop: 0.07, drop: 0.45, lob: 0.4, snake: 0.18, counter: 0.9, defend: 0.2, trick: 0.09 },
    serve: { mix: { pendulum: 0.5, reverse: 0.3, hightoss: 0.2 }, back: 0.6, top: 0.25, S: 7.8, sig: 0.0025, low: 6, fast: 0.3, heavy: 1.1 }, safe: 0.85, pref: -0.15, color: 0xf4c542 },
  // not limited like a person: hardly any delay or error, and it plays away from wherever you are
  { id: 'axiom', name: 'Axiom', rank: 'Real robot', style: 'Not pretending to be human. No hesitation, almost no errors, full power into the space you left.',
    ground: 0.5, miss: 0.012, cut: 7.4, banana: 1.2, place: 1, pivot: 0.2, react: 0.07, calm: 0.35, smart: 0.3, speed: 6.4, acc: 60, sigma: 0.0072, spinRead: 1, maxTop: 16, maxFlat: 15, loop: 1, flick: 1, attack: 1, width: 0.5, away: 0.6,
    play: { block: 0.7, chop: 0.07, drop: 0.35, lob: 0.3, snake: 0.25, counter: 1.1, defend: 0.12, trick: 0.13 },
    serve: { mix: { crouch: 0.35, tomahawk: 0.25, pendulum: 0.2, reverse: 0.2 }, back: 0.55, top: 0.3, S: 8.4, sig: 0.001, low: 6, fast: 0.35, heavy: 1.1 }, safe: 1, pref: 0, color: 0xff3326, dark: true },
];

// Serving styles. toss: upward speed of the toss. h: height the ball is struck at. side: which way the blade brushes across
// the ball (+1 from the racket hand's side toward the other, -1 the opposite). cut: how much sidespin.
export const SERVES = {
  push:     { toss: 2.1, h: 0.98, side: 0,  cut: 0 },
  pendulum: { toss: 2.8, h: 0.91, side: 1,  cut: 0.55 },
  reverse:  { toss: 2.8, h: 0.91, side: -1, cut: 0.5 },
  hightoss: { toss: 4.7, h: 0.92, side: 1,  cut: 0.6 },
  tomahawk: { toss: 3.1, h: 0.89, side: -1, cut: 0.6 },
  backhand: { toss: 2.5, h: 0.93, side: -1, cut: 0.35 },
  crouch:   { toss: 2.9, h: 0.89, side: -1, cut: 0.65 },
};
const SERVE_X = 0.32;             // serves start from the backhand corner, like most players'

export function gauss() {
  let u = 0; while (u === 0) u = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random());
}

const COMMIT = 0.17;               // seconds before the hit from which a swing goes where it goes
// How steeply the arm goes up a topspin ball, in degrees: a slow one that is all spin, a normal loop, a hard one, and now and then one with everything they have, which goes forward through the ball. Under backspin that much more
const UP = { slow: 50, loop: 47, hard: 42, kill: 31, under: 5 };
const TOUCH = [-0.6, -0.2, 0.3, 0.8];      // a ball taken short: the ways the arm may go, in radians
const WRONG = 5;                   // how many times worse than usual a stroke is that goes wrong
const BACKHAND = 0.88;            // the shorter swing: this much of the power of a forehand
const BANANA = { S: 0.88, tp: 1.12, side: 0.5, spin: 0.6, up: [0.42, 0.72] };      // how hard, of all they have, how deep, how far out it is brushed, how much its spin counts, and the way up the arm goes with an easy ball and with full backspin
const SEEN = 0.13;                // seconds before the hit from which the paddle comes to the angle it will hit at
const REACH_IN = 0.62;            // nobody walks into the table: this close to the net is as far as an arm gets over it

const blockPlan = L => ({ shot: 'block', kind: 'flat', S: 1.6 + 2 * L.attack, tp: 0.9, side: 0, mm: 0, rise: 0, trick: '', way: '', fh: true, up: 0, beta: 0.2, under: 1, bend: 0 });

export class Robot {
  /** side: -1 = far side (normal), +1 = near side (used by headless robot-vs-robot tests). */
  constructor(level, side = -1) {
    this.L = level; this.side = side; this.dir = -side; this.hand = -this.dir;      // all of them are right-handed: that hand is on this side, in x
    this.shot = makeShot(); this.spare = makeShot(); this.preShot = makeShot(); this.pb = makeBall(); this.pre = { on: false, nx: 0, ny: 0, nz: 1, vx: 0, vy: 0, vz: 0 }; this.strike = makeStrike();
    this.w = { x: 0, y: 0, z: 0 };
    this.anim = { t: 9, nx: 0, ny: 0, nz: 1, vx: 0, vy: 0, vz: 0, hx: 0, hy: 0, hz: 0 };
    this.last = { kind: 'flat', S: 0, status: 'ok' };
    // serve in progress: on, style, tc = seconds until contact (99 before the toss, negative after the hit)
    this.sv = { on: false, style: 'push', tc: 99, tossed: false, at: 0, h: 0.95, x: 0, toss: 2.1, feed: null, kind: 'flat', S: 5, side: 0, tx: 0, tp: 0.8, pace: 0, sh: makeShot(), k: 0 };
    this.meet = { on: false, in: 9, x: 0, y: 0, z: 0 };
    this.tries = 0; this.search = new ServeSearch(); this.sb = makeBall();
    this.reset();
  }
  /** A new point: forget the last rally. */
  newPoint() { this.mode = 'normal'; this.plan = null; this.aimed = null; this.opp = null; this.cover = 0; }
  reset() {
    this.newPoint();
    this.x = this.dir * -0.2; this.z = this.side * 1.75; this.y = 0.95;
    this.px = this.x; this.pz = this.z;
    this.vx = 0; this.vz = 0;
    this.err = 0; this.pace = 0; this.thinkAt = -1; this.planned = false; this.tr = null; this.serveKind = null;
  }
  /** The opponent just hit, or the ball just bounced on our side. */
  notice(tr, time, bounced, pace, ball, opp) {
    if (!bounced) { this.pace = pace; this.plan = null; this.aimed = null; this.opp = opp; this.readMood(); }
    this.topIn = this.dir > 0 ? -ball.wx : ball.wx; this.spinIn = Math.hypot(ball.wx, ball.wy, ball.wz);
    this.tr = tr; this.bounced = bounced; this.pre.on = false;
    const L = this.L;
    if (!bounced) {
      this.thinkAt = time + L.react * (0.9 + Math.random() * 0.25);
      this.planned = false;
      this.err = gauss() * L.sigma * 4.2;
    } else {
      this.err *= 0.3;
      if (this.thinkAt < 0) this.thinkAt = time + L.react * 0.5;
    }
  }
  /**
   * Good players do not aim at the very edge of what lands. If a normal-sized slip would put this swing in the net or off
   * the end, open or close the blade toward the middle of what works; if nothing in the middle is safe, take pace off.
   */
  allowForError(ball, sh, w, wobble, tx, tp, mm, side) {
    const d = this.dir;
    for (let i = 0; i < 5; i++) {
      const need = wobble(sh.S) * 2.6 * this.L.safe;
      const lo = slip(ball, w, d, sh, -need), hi = slip(ball, w, d, sh, need);
      if (!lo && !hi) return;
      const move = lo && !hi ? need * 0.5 : hi && !lo ? -need * 0.5 : 0;
      if (move && !slip(ball, w, d, sh, move - need * 0.95) && !slip(ball, w, d, sh, move + need * 0.95)) { sh.th += move; return; }
      if (sh.S < 2) return;
      solveStroke(ball, w, d, sh.S * 0.87, sh.beta, side, tx * 0.94, Math.max(0.7, tp - 0.05 * i), mm + 0.012 * (i + 1), sh);
    }
  }
  /** Choose the next serve and take up the stance for it. */
  prepareServe() {
    const v = this.L.serve, sv = this.sv, L = this.L;
    let r = Math.random(), total = 0; for (const k in v.mix) total += v.mix[k];
    r *= total; for (const k in v.mix) { sv.style = k; r -= v.mix[k]; if (r <= 0) break; }
    const st = SERVES[sv.style], q = Math.random();
    const fast = Math.random() < v.fast;
    sv.kind = fast ? (Math.random() < 0.7 ? 'top' : 'flat') : q < v.back ? 'back' : q < v.back + v.top ? 'top' : 'flat';
    sv.side = st.side * this.dir * st.cut * (0.7 + 0.6 * Math.random()) * (fast ? 0.4 : 1);
    sv.S = v.S * (sv.kind === 'flat' ? 0.7 : 1) * (0.92 + 0.16 * Math.random());
    sv.tp = fast ? 1.14 : sv.kind === 'back' && L.attack > 0.3 ? 0.42 + Math.random() * 0.2 : L.attack > 0.3 ? 0.62 + Math.random() * 0.3 : 0.85;
    sv.pace = fast ? 2.5 : 0.2;
    sv.tx = (Math.random() * 2 - 1) * Math.min(0.55, L.width);
    sv.h = st.h; sv.x = this.dir * SERVE_X; sv.toss = st.toss; sv.feed = null; sv.on = true; sv.done = false; sv.tossed = false; sv.tc = 99; sv.k = 0;
  }
  /** Practice: get ready to play this ball and no other. */
  prepareFeed(kind, place, pace) {
    const sv = this.sv, out = solveFeed(kind, place, pace, this.side * 1.56), T = SERVES[kind.style || 'push'].toss;
    sv.toss = Math.max(T, Math.sqrt(19.62 * (kind.h + 0.06 - 0.97))); swingFor(out, -Math.sqrt(sv.toss * sv.toss - 19.62 * (kind.h - 0.97)), this.dir, sv.sh);
    sv.style = kind.style || (kind.serve ? (sv.sh.vx * this.dir > 0 ? 'pendulum' : 'reverse') : 'push');
    sv.kind = kind.spin[0] > 20 ? 'top' : kind.spin[0] < -10 ? 'back' : 'flat'; sv.side = 0; sv.S = sv.sh.S; sv.h = kind.h; sv.x = out.x; sv.feed = out;
    sv.on = true; sv.done = false; sv.tossed = false; sv.tc = 99; sv.k = 0; this.search.done = true;
  }
  /** Toss: work out exactly where the ball will be at contact, then plan the serve while it is in the air. */
  tossBall(ball, time) {
    const sv = this.sv, v = this.L.serve, b = copyBall(this.sb, ball);
    if (!sv.on) this.prepareServe();
    ball.vy = b.vy = sv.toss;
    let n = 0; while (!(b.vy < 0 && b.y < sv.h) && n < 3000) { stepBall(b, 0.001); n++; }
    sv.at = time + n * 0.001; sv.tossed = true;
    if (!sv.feed) { const spun = v.heavy > 0 && sv.kind !== 'flat' && sv.pace < 1; this.search.start(b, this.dir, sv.S, (sv.kind === 'back' ? -42 : sv.kind === 'top' ? 16 : 2) * D, sv.side, sv.tx, sv.tp, v.low * (spun ? 2.5 : 1), sv.pace, sv.sh, 0.022 + v.sig * 3, 0.25, spun ? v.heavy : 0); }
  }
  /** Attack or defend? Under heavy fire some players drop back and retrieve until the attack weakens. */
  readMood() {
    const P = this.L.play;
    if (this.mode === 'defend') { if (Math.random() < (this.pace < 9.5 ? 0.6 : 0.42 * this.L.attack)) this.mode = 'normal'; }
    else if (this.pace > 15 && Math.random() < P.defend * (this.pace > 20 ? 0.9 : 0.6)) { this.mode = 'defend'; this.deep = 1.5 + Math.random() * 1.2; }
  }
  /** Decide what to play as soon as the ball has been read, so the body can prepare for that shot and no other. */
  choosePlan(time) {
    const L = this.L, P = L.play, s = this.strike, z = Math.abs(s.z), left = s.t - time, opp = this.opp;
    const dist = Math.hypot(s.x - this.x, s.z - this.z), hurry = dist / Math.max(0.05, left) / L.speed;
    const short = z < 1.3, out = (s.x - this.x) * this.hand + 0.3, high = s.y > 1.12, far = z > 2.6, back = this.topIn < -50, fast = this.pace > 14 + L.attack * 6 || hurry > 0.8;
    const oppFar = opp && Math.abs(opp.z) > 2.5, hard = clamp(L.attack + (Math.random() - 0.5) * 0.35, 0, 1);
    const plan = { shot: '', kind: 'flat', way: '', fh: out > 0.18, S: 3, tp: 0.85, side: 0, mm: 0, rise: 0, trick: '', up: 0, under: 1 - Math.random() * (1 - L.spinRead) * 0.75, bend: 0 };      // under: how much of the spin they see, bend: a little sidespin that good players put on a topspin
    // Nobody plays a special shot for show. Two happen on instinct, when a normal stroke is not there: round the net post from far
    // outside the table, and behind the back when the ball is already going past them and there is no time to get a normal stroke to it.
    if (z > 1.4 && Math.abs(s.x) > 1.05) { if (Math.random() < P.trick * 2) plan.trick = 'around'; }
    else if (z > 1.7 && s.y < 1.15 && left < 0.5 && hurry > 0.8 && Math.random() < P.trick * 2) plan.trick = 'behind';
    const opts = []; let sum = 0; const add = (shot, w) => { if (w > 0.01) { opts.push(shot, w); sum += w; } };
    if (high && !far) { add('smash', 2 * (L.attack + 0.35)); add('drive', 0.5); if (oppFar) add('drop', P.drop * 1.6); }
    else if (short) { add('flick', L.flick); if (left > 0.3 && s.y < 1.1 && z < 1.2 && s.x * this.hand < 0.45) add('banana', L.banana); if (this.topIn < 40) { add('push', 0.35 + 0.7 * (1 - L.flick)); add('drop', P.drop * 0.8); } else add('block', 0.6); }
    else if (far) { add('fish', P.lob); add('loop', 0.9 * L.loop); add('chop', P.chop * 0.9 + 0.05); add('counter', P.counter * 0.6); if (high) add('smash', L.attack); add('block', 0.15); }
    else if (fast) { add('block', P.block); add('counter', hurry < 0.9 ? P.counter : 0.05); add('chop', P.chop); }
    else if (back) { add('loop', L.loop); add('push', (1 - L.loop) * 0.9 + 0.05); if (oppFar) add('drop', P.drop); }
    else { add('loop', L.loop); add('drive', 0.15 + (1 - L.loop)); add('chop', P.chop * 1.1); add('snake', P.snake * 0.5); if (oppFar) add('drop', P.drop * 1.5); }
    let r = Math.random() * sum, shot = 'block'; for (let i = 0; i < opts.length; i += 2) { shot = opts[i]; if ((r -= opts[i + 1]) <= 0) break; }
    if (plan.trick === 'behind') shot = 'block';
    plan.shot = shot;
    const q = Math.random();
    // forehand or backhand. One they want to hit hard they step round, if there is time and it is not out wide anyway
    if (shot === 'banana') plan.fh = false;
    else if (!plan.fh && !short && left > 0.45 && out > -0.45 && (shot === 'loop' || shot === 'drive' || shot === 'smash') && Math.random() < L.pivot * (hurry < 0.55 ? 1 : 0.3)) plan.fh = true;
    if (shot === 'smash' && left > 0.35) plan.fh = true;
    switch (shot) {
      case 'smash': plan.S = L.maxFlat * (0.72 + 0.28 * hard); plan.tp = 1.0; break;
      case 'drive': plan.S = L.maxFlat * (0.4 + 0.4 * hard); plan.tp = 0.9; break;
      case 'loop': plan.kind = 'top'; plan.S = L.maxTop * (back ? 0.72 + 0.28 * hard : 0.55 + 0.45 * hard); plan.tp = 1.0; plan.up = lerp(UP.loop, UP.hard, hard); if (q < 0.25) { plan.S *= 0.8; plan.up = UP.slow; } else if (q > 1 - 0.2 * hard && hurry < 0.6) { plan.S = L.maxTop * (0.9 + 0.1 * hard); plan.up = UP.kill; } break;   // sometimes slow and spinny, sometimes to end the point
      case 'counter': plan.kind = 'top'; plan.S = L.maxTop * (0.5 + 0.3 * hard); plan.tp = 0.98; plan.up = lerp(UP.loop, UP.hard, 0.4 + 0.6 * hard); break;
      case 'flick': plan.kind = 'top'; plan.way = 'press'; plan.S = L.maxTop * 0.55; plan.tp = 1.05; break;
      case 'banana': plan.kind = 'top'; plan.way = 'banana'; plan.S = L.maxTop * BANANA.S * (0.85 + 0.15 * q); plan.tp = BANANA.tp; plan.side = BANANA.side * this.hand; break;
      case 'push': plan.kind = 'back'; plan.way = 'cut'; plan.S = L.cut * (0.7 + 0.3 * q); plan.tp = 0.92; if (short && L.sigma < 0.017 && q < 0.5) { plan.way = 'short'; plan.S = 3; plan.tp = 0.45; } break;
      case 'drop': plan.kind = 'back'; plan.way = 'short'; plan.S = 3.2; plan.tp = 0.4; break;
      case 'chop': plan.kind = 'back'; plan.way = 'cut'; plan.S = L.cut * (0.85 + 0.2 * q) * (far ? 1.1 : 1); plan.tp = 0.98; break;
      case 'snake': plan.kind = 'top'; plan.S = L.maxTop * 0.62; plan.tp = 0.95; plan.side = (q < 0.5 ? -1 : 1) * 0.8; plan.up = UP.loop; break;
      case 'fish': plan.kind = 'top'; plan.S = 5; plan.tp = 1.0; plan.rise = 0.55 + 0.7 * q; break;
      default: plan.S = 1.6 + 2 * L.attack; plan.tp = 0.9;
    }
    if (!plan.fh && plan.S > 4 && (plan.kind !== 'back')) plan.S *= shot === 'banana' ? 1 : BACKHAND;
    plan.beta = plan.rise ? 0.8 : plan.way === 'press' || plan.way === 'banana' ? lerp(BANANA.up[0], BANANA.up[1], clamp(-this.topIn / 200, 0, 1)) : this.pathOf(plan, s.y, this.topIn);
    if (L.attack > 0.5 && plan.kind === 'top') plan.bend = (Math.random() - 0.5) * 0.35;
    this.plan = plan;
  }
  /** The way the arm goes, in radians, above 0 upward, for a ball this high and with this much topspin. A ball up high is hit forward, not brushed up. */
  pathOf(plan, y, top) {
    if (plan.kind !== 'top' || !plan.up || y > 1.28) return strokeBeta(plan.kind, y) - (plan.way === 'cut' ? 0.6 * clamp(top / 400, 0, 1.2) : 0);
    return (plan.up + UP.under * clamp(-top / 200, 0, 1) - 22 * clamp((y - 0.98) / 0.3, 0, 1)) * D;
  }
  relax() { this.pre.on = false; this.tr = null; this.planned = false; this.thinkAt = -1; }

  update(dt, time) {
    const L = this.L;
    this.px = this.x; this.pz = this.z;
    const sv = this.sv;
    // while you get ready to hit they stand in the middle of what you can reach from there: across from you, not in the middle of the table
    if (!this.tr && this.opp) { const o = this.opp, at = o.strike && o.strike.valid ? o.strike.x : (o.cover ?? o.x); this.cover += (clamp(-0.36 * at, -0.4, 0.4) * L.place - this.cover) * (1 - Math.exp(-dt * 7)); }
    let gx = this.hand * 0.12 + this.cover, gz = this.side * (this.mode === 'defend' ? 2.7 + (this.deep - 1.5) * 0.4 : 1.78 + Math.max(0, L.pref) * 0.5), gy = 0.98;
    this.strike.valid = false;
    if (sv.on) {
      sv.tc = this.anim.t < 0.6 && sv.done ? -this.anim.t : sv.tossed ? sv.at - time : 99;
      if (sv.done && this.anim.t > 0.6) sv.on = false;
      if (!sv.done) {
        gx = sv.x; gz = this.side * 1.62;
        if (sv.tossed) { gx = this.x; if (++sv.k % 8 === 0) this.search.next(); }
      }
    }
    if (this.tr && this.thinkAt >= 0 && time >= this.thinkAt) {
      chooseStrike(this.tr, this.side, this.bounced, L.pref + clamp((this.pace - 12) / 8, 0, 1) * (L.ground || 0) + (this.mode === 'defend' ? this.deep : 0), TR_DT, this.strike, REACH_IN + 0.08);
      if (this.strike.valid && !this.plan) this.choosePlan(time);
      if (this.strike.valid && this.aimed === null && this.plan && this.strike.t - time < COMMIT && this.opp) this.aimed = this.takeAim(this.strike, this.opp.cover ?? this.opp.x, L.width, this.plan.tp);
      if (this.strike.valid && !this.pre.on && this.aimed !== null && this.strike.t - time < SEEN) this.foresee();
      if (this.strike.valid) { gx = this.strike.x + this.err; gz = this.strike.z; gy = this.strike.y; }
    }
    const k = 14, m = L.speed;
    let tvx = (gx - this.x) * k, tvz = (gz - this.z) * k;
    const tv = Math.hypot(tvx, tvz);
    if (tv > m) { tvx *= m / tv; tvz *= m / tv; }
    const ax = tvx - this.vx, az = tvz - this.vz, al = Math.hypot(ax, az), lim = L.acc * 2.2 * dt;
    const f = al > lim ? lim / al : 1;
    this.vx += ax * f; this.vz += az * f;
    this.x = clamp(this.x + this.vx * dt, -2.2, 2.2);
    this.z += this.vz * dt;
    if (this.z * this.side < REACH_IN) this.z = REACH_IN * this.side;
    this.y += (gy - this.y) * (1 - Math.exp(-dt * 16));
    const M = this.meet, s = this.strike;
    M.on = false;
    if (s.valid && s.t - time < 0.2) {                 // where the ball will really cross the racket
      const tr = this.tr; let i = Math.max(0, Math.floor((time - tr.t0) / TR_DT)); const end = Math.min(tr.n - 1, s.i + 12);
      while (i < end && tr.z[i] * this.side < this.z * this.side) i++;
      M.in = Math.max(0, tr.t0 + i * TR_DT - time); M.x = tr.x[i]; M.y = tr.y[i]; M.z = this.z;
      M.on = M.in < 0.16 && Math.abs(M.x - this.x) < 0.13 + M.in * L.speed * 0.6;
    }
    this.anim.t += dt;
  }

  /** Where to put the ball, -1 to 1 across the table. Settled as the swing starts: after that nobody changes their mind, and whoever reads the swing can go. */
  takeAim(ball, foeX, width, tp) {
    const L = this.L, d = this.dir; let u = Math.random() * 2 - 1;
    if (Math.random() < L.away) u = -Math.sign(foeX || Math.random() - 0.5) * (0.7 + 0.35 * Math.random());
    if (L.smart && Math.random() < L.smart) {
      // picture where each target would reach the opponent's hitting depth, and take the one furthest from them
      let best = -1;
      for (let i = -4; i <= 4; i++) {
        const c = (i / 4) * width, at = ball.x + (c - ball.x) * (2.1 - ball.z * d) / (tp - ball.z * d);
        const gap = Math.abs(at - foeX) + Math.random() * 0.12;
        if (gap > best) { best = gap; u = i / 4; }
      }
    }
    return u;
  }
  /** What a good eye sees of the swing that is coming: how far to the side the ball will be at the opponent's hitting depth. Null before the swing. */
  get tell() { const s = this.strike, d = this.dir; if (this.aimed === null || !s.valid) return null; const c = this.aimed * this.L.width; return s.x + (c - s.x) * (2.1 - s.z * d) / (0.95 - s.z * d); }

  /**
   * How this ball is going to be hit: the shot that was chosen, with as much power as the moment allows and as much care as they need. Fills sh and returns what it became. It changes nothing
   * else, so it can also be asked shortly before the hit, for the paddle you see.
   */
  work(ball, foeX, sh) {
    const L = this.L, d = this.dir, w = this.w, plan = this.plan;
    const vin = Math.hypot(ball.vx, ball.vy, ball.vz);
    const spin = Math.hypot(ball.wx, ball.wy, ball.wz);
    const rush = clamp(Math.hypot(this.vx, this.vz) / Math.max(1, L.speed), 0, 1);
    let { kind, S, tp, way } = plan;
    // the plan was for another ball: too high to chop, too low to smash
    if (kind === 'back' && ball.y > 1.25) { kind = 'flat'; way = ''; S = Math.max(S, 5); tp = 0.9; }

    // under pressure a good player gives up some pace, angle and depth instead of the point
    const calm = L.calm || 0;
    const stress = clamp(rush * 0.9 + Math.max(0, spin - 330) / 450 + Math.max(0, vin - 12) / 14, 0, 1);
    if (S > 3 && !way) S *= 1 - 0.32 * calm * stress;
    if (way !== 'short') tp -= calm * (0.04 + 0.1 * stress);
    const width = L.width * (1 - 0.35 * calm * stress);
    if (this.aimed === null) this.aimed = this.takeAim(ball, foeX, width, tp);
    const tx = this.aimed * width;

    w.x = ball.wx * plan.under; w.y = ball.wy * plan.under; w.z = ball.wz * plan.under;
    const side = plan.side || plan.bend;
    if (way !== 'short') tp -= L.sigma * 5;            // less precise players aim further from the end line
    const mm = 0.03 + L.sigma * 0.9 + plan.mm;
    const wobble = S => L.sigma * (0.6 + 0.35 * clamp((vin - 5) / 7, 0, 2) + 0.3 * (spin / 400) + 0.75 * rush * (1 - 0.5 * calm) + 0.35 * (S / L.maxTop));
    let done = '';
    if (plan.trick === 'around' && solveAround(ball, w, d, sh)) done = 'around';
    else if (plan.rise && solveLob(ball, w, d, clamp(tx, -0.4, 0.4), plan.rise, sh)) done = 'lob';
    if (!done) {
      if (plan.rise) { S = L.maxTop * 0.5; }
      if (!way || !this.special(way, ball, w, S, side, tx, tp, mm, wobble, sh)) {
        const most = Math.max(6, kind === 'top' ? L.maxTop : L.maxFlat), beta = this.pathOf({ kind, up: plan.up, way: '' }, ball.y, this.topOf(ball));
        if (kind !== 'top' || !hardestStroke(ball, w, d, S, beta, side, tx, tp, mm, sh)) feasibleStroke(ball, w, d, S, beta, side, tx, tp, mm, 1, most, sh);
        if (L.safe) this.allowForError(ball, sh, w, wobble, tx, tp, mm, side); way = '';
      }
      if (plan.trick === 'behind') done = 'behind';
    }
    return { kind, way, side, done, stress, sig: wobble(sh.S) * (done === 'behind' ? 1.4 : done === 'lob' ? 0.8 : done === 'around' ? 0.6 : 1) };
  }
  /** Pick and play a shot. foeX: where the opponent's racket is. */
  strikeBall(ball, off, foeX) {
    const L = this.L, sh = this.shot;
    if (!this.plan) this.plan = blockPlan(L);
    const plan = this.plan, o = this.work(ball, foeX, sh); this.aimed = null;
    const sig = o.sig * (Math.random() < L.miss * (1 + 1.5 * o.stress) ? WRONG : 1);
    const th = sh.th + gauss() * sig, ph = sh.ph + gauss() * sig * 0.9;
    this.apply(ball, sh, th, ph, 1 + gauss() * sig * 0.8, Math.abs(off) * 0.6);
    const l = this.last; l.kind = o.kind; l.S = sh.S; l.status = sh.status; l.trick = o.done; l.shot = plan.shot; l.side = o.side; l.fh = plan.fh; l.way = o.way;
    this.relax();
  }
  /** Just before the hit: the paddle as it will be, for whoever draws it. */
  foresee() {
    const P = this.pre, sh = this.preShot, s = this.strike; this.work(this.tr.at(s.i, this.pb), this.opp.cover ?? this.opp.x, sh); const c = Math.cos(sh.th);
    P.nx = c * Math.sin(sh.ph); P.ny = Math.sin(sh.th); P.nz = this.dir * c * Math.cos(sh.ph); P.vx = sh.vx; P.vy = sh.vy; P.vz = sh.vz; P.on = true;
  }
  topOf(ball) { return this.dir > 0 ? -ball.wx : ball.wx; }
  /** A stroke that is all touch: cut thin under the ball, dropped short, or flicked off the table. If a normal-sized slip would lose the point, more room over the net and less swing. False if this ball cannot be played like that. */
  special(way, ball, w, S, side, tx, tp, mm, wobble, sh) {
    const d = this.dir, L = this.L, top = this.topOf(ball), under = clamp(-top / 200, 0, 1), heavy = clamp(top / 400, 0, 1.2), up = lerp(BANANA.up[0], BANANA.up[1], under);
    let ok = false;
    for (let i = this.pre.on ? this.tries : 0; i < 3; i++) {      // it begins where the look ahead just before the hit ended up: that saves the time
      this.tries = i; const s = S * 0.82 ** i, x = tx * 0.94 ** i, p = way === 'short' ? tp + 0.08 * i : tp - 0.06 * i, m = mm + 0.022 * i;
      const got = way === 'cut' ? solveCut(ball, w, d, Math.max(2.8, s), strokeBeta('back', ball.y) - 0.6 * heavy, side, x, p, m + 0.1 * heavy, this.spare)
        : way === 'short' ? solveShort(ball, w, d, s, TOUCH, side, x, p, -1, this.spare)
          : solvePress(ball, w, d, s, way === 'banana' ? [up - 0.05, up + 0.05, up + 0.12, up + 0.19] : [up, up - 0.14, up + 0.14], side, x, p, way === 'banana' ? BANANA.spin : 0.35, this.spare);
      if (!got) break;
      Object.assign(sh, this.spare); ok = true; const need = wobble(sh.S) * 2 * (L.safe ?? 1);
      if (!slip(ball, w, d, sh, -need) && !slip(ball, w, d, sh, need)) break;
    }
    return ok;
  }
  serveBall(ball) {
    const L = this.L, sv = this.sv, sh = sv.sh;
    while (!this.search.next());
    if (sv.feed) { const f = sv.feed; this.apply(ball, sh, sh.th, sh.ph, 1, 0); ball.vx = f.vx; ball.vy = f.vy; ball.vz = f.vz; ball.wx = f.wx; ball.wy = f.wy; ball.wz = f.wz; }
    else this.apply(ball, sh, sh.th + gauss() * L.serve.sig, sh.ph + gauss() * L.serve.sig, 1, 0);
    sv.done = true; sv.tc = 0; this.last.trick = ''; this.last.shot = 'serve'; this.plan = null;
    this.last.kind = sv.kind; this.last.S = sh.S; this.last.status = sh.status;
    this.relax();
  }
  apply(ball, sh, th, ph, sp, off) {
    const c = Math.cos(th), nx = c * Math.sin(ph), ny = Math.sin(th), nz = this.dir * c * Math.cos(ph);
    const an = this.anim;
    an.t = 0; an.nx = nx; an.ny = ny; an.nz = nz; an.vx = sh.vx; an.vy = sh.vy; an.vz = sh.vz;
    an.hx = ball.x; an.hy = ball.y; an.hz = ball.z;
    racketHit(ball, nx, ny, nz, sh.vx * sp, sh.vy * sp, sh.vz * sp, off);
  }
}
