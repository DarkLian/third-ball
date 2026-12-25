// Human control. The mouse IS the racket: sideways motion places it 1:1, and a quick push forward swings it. Its height
// follows the ball by itself.
// Swing speed = power, swing direction = aim, mouse buttons = brush. Nothing about a shot is random.
import { TR_DT, racketHit, TABLE_Y, makeBall, copyBall } from './physics.js';
import { solveStroke, feasibleStroke, hardestStroke, solveServe, solveLob, solveCut, solvePress, solveShort, makeShot, lands } from './solver.js';
import { chooseStrike, makeStrike, window as legalWindow } from './strike.js';

const D = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);

export const COUNT_M = 0.0013;     // metres per mouse count at sensitivity 1

// armF, armB: how far the racket can be from the middle of the body on the forehand and backhand side. giveGround: how far it backs off from
// fast balls to buy time.
// track: how much of the height of the ball the racket finds by itself. slackY, reachY: how far above or below it the ball can
// be before that counts as off-centre, and before it misses. carryV: how fast your feet take you to a wide ball. serveRisk: how much a badly timed or very hard push spoils a serve.
// serveEarly: a push at most this many seconds before the thrown ball is down is the stroke. Before that your hand only moves the paddle.
export const ASSISTS = {
  // reach: how far off-centre the ball can be and still be hit. far: how many times further that is on the outside of a forehand. quick, stay: see QUICK.
  // spinRead: how much of the incoming spin your wrist
  // early: a swing this many seconds before the ball still has all its power when the ball is there. late: a swing this long after the ball has touched a still paddle still carries it on.
  // compensates by itself. press: this near the middle of the blade a stroke pressed forward with W is safe. Further out it goes wrong sooner than any other. told: for such a stroke, this near is a clean hit and this far out is off-centre, in the word on the screen.
  // cross: how far, in metres, hitting well early or late moves the ball to the side. governor: how much of an over-hit is held back. memory: how long a swing stays "live".
  casual:   { reach: 0.20, far: 1.25, quick: 1.2, stay: 0.75, press: 0.03, told: [0.025, 0.045], cross: 0.12, spinRead: 0.98, governor: 1.0, sure: 9, punch: true, maxTx: 0.62, memory: 0.13, early: 0.3, late: 0.12, twist: 0.0, lateToss: true,
              track: 1, slackY: 0.22, reachY: 0.2, armF: 1.05, armB: 0.42, stepV: 4.8, giveGround: 0.6, carryV: 4.8, serveRisk: 0, serveEarly: 0.3 },
  standard: { reach: 0.15, far: 1.12, quick: 0.8, stay: 0.75, press: 0.03, told: [0.025, 0.029], cross: 0.24, sure: 0.055, spinRead: 0.98, governor: 0.98, punch: true, maxTx: 0.72, memory: 0.085, early: 0.2, late: 0.08, twist: 0.03, lateToss: true,
              track: 0.92, slackY: 0.065, reachY: 0.15, armF: 1, armB: 0.42, stepV: 4.4, giveGround: 0.48, carryV: 4, serveRisk: 0.6, serveEarly: 0.25 },
  sim:      { reach: 0.11, quick: 0, stay: 0, press: 0, told: [0.01, 0.029], cross: 0.36, sure: 0, spinRead: 0.94, governor: 0.9, punch: false, maxTx: 0.82, memory: 0.055, early: 0, late: 0, twist: 0.06, lateToss: false,
              track: 0.75, slackY: 0.04, reachY: 0.12, armF: 0.92, armB: 0.4, stepV: 4, giveGround: 0.3, carryV: 3, serveRisk: 1, serveEarly: 0.2 },
};

// All of these from the middle of your body toward the racket hand's side. REST: where the racket waits. OUT: how far out a ball may pass, nearest and
// furthest, before your feet do something about it. FAST: the same for a ball that leaves your hand no time, so your feet have to do more. A high ball is smashed with the arm nearly straight, further out: for that your body steps away, see HIGH in camera.js.
export const REST = 0.09;
const OUT = { fh: [0.4, 0.6], bh: [-0.3, -0.05], high: [0.38, 0.55] }, FAST = { fh: [0.26, 0.42], bh: [-0.19, -0.05] };
// Your feet do not stop as soon as you can reach the ball. They go on to where the stroke is a natural one, the elbow out and the arm neither cramped nor stretched: this far out, in time and in a hurry
const SPOT = { fh: [0.54, 0.5], bh: [-0.15, -0.14], high: [0.5, 0.5] };
// A forehand in a hurry: your hand has twice as far to go to it as to a backhand, and that is what comes too late, not your feet. So they take you this much nearer, but only if they can still get there and stand:
// full: when that takes this part of the speed of your feet or less, none: this part or more
// Your hand has twice as far to go to a forehand as to a backhand, in the same time. Moved toward the ball it goes faster than the mouse (ASSISTS.quick: by how much), less and less so between these two distances from it, in metres
const QUICK = [0.06, 0.2];
// In the last moments the paddle is drawn back for the swing, out to the side, and is not where it will hit. Whoever still goes by it would pull their hand off the ball: once it is on the ball, moving it away again counts that much less (ASSISTS.stay). In seconds before the hit
const STAY = 0.27;
const NEARER = { by: 0.1, full: 0.25, none: 0.45 };
// Your body is never where the table is. Beside it there is room: past BESIDE from the middle you can stand as far forward as the ball asks
export const BESIDE = 1;
export const SERVE_AT = [0.42, -0.1];      // and where it is on your own serve. Forehand: side-on, a forearm's length from the ball along the end line. Backhand: right over it

export const ELBOW = 0.18;         // right of here is the forehand side of the body, left of it the backhand side

// The arm needs at least TURN seconds to change side. It takes TURN_FOR when there is time, and is round TURN_BY before the hit.
const SIDE = 0.12;                   // a ball passing further out than this is a forehand
const TURN = 0.16, TURN_FOR = 0.26, TURN_BY = 0.17;
const ACROSS = 0, BACK_OFF = 0.3, READ = 0.6;
const READY_X = 0.15, BACK_V = 1.9;      // where your racket waits, toward its own side, and how fast you walk back there at most
const STEP_A = 48;                 // how hard your legs push off and brake, m/s2

export const S_MAX = { flat: 14.5, top: 18.5, back: 9.5 };
// How you brush the ball with a button held. up: the way the racket goes up a topspin ball, in degrees, for one at table height and one at your chest, and under backspin that much more; hard: how much of it is left when you
// swing flat out. Measured on world-class loops: 34 degrees against topspin, 53 against backspin, at 14 m/s. side: how much of the swing goes across with Q or E
const BRUSH = { up: [47, 24], under: 14, hard: 0.24, side: 1 };
// Forehand: the longer swing, so more speed and spin. Backhand: a short swing in front of the body, so less power, but steadier: the push
// counts for longer, and a hit off the middle of the blade costs less.
const HAND = { fh: { power: 1, steady: 1, live: 1, serve: 1, cut: 1 }, bh: { power: 0.82, steady: 0.6, live: 1.35, serve: 0.88, cut: 0.8 } };

const WALK = 3.1, WALK_ON = 22, WALK_OFF = 24;       // walking with the keys: top speed, and how fast you get going and stop
const REACH_X = 2.6;               // how far out beside the table the racket can go
// Well behind the end line, where real servers stand too. Any nearer and, from your eyes, the ball hangs in front of the table all the way
// down, so the hit looks as if it happened on the table
export const SERVE_Z = 1.62;
const LAY_F = [-0.4, 0.14];           // and how far back or forward
const LAY = [0.3, 0.5];              // how far your hand can lay the racket to either side before a serve: further across the ball than away from it
const SERVE_X = 0.85;               // and how far to the side of the middle you can serve from
const SERVE_Y = 0.95;              // about net height: struck higher, a serve sits up; much lower, it cannot clear the net

export function strokeBeta(kind, y) {
  if (kind === 'top') return lerp(48, 18, (y - 0.95) / 0.5) * D;
  if (kind === 'back') return lerp(-12, -30, (y - 0.8) / 0.2) * D;
  return (y < 0.95 ? lerp(24, 13, (y - 0.75) / 0.2) : lerp(13, -18, (y - 0.95) / 0.45)) * D;
}

const DECIDE = 0.06;                // your serve: a sweep to the side may be the draw back or the stroke. This long before the ball is down it is taken as the stroke, so that the arm has time for a whole swing
const SERVE_AIM = 0.35;              // your serve: how much of the way your view is turned counts for where straight ahead goes
const CHOP = 0.6, CLEAR = 0.12;      // a cut against a heavy topspin: radians steeper down, and metres higher over the net
const BLOCK = 20;                  // steps of 4 ms: this long before a high ball is gone the racket goes to it even without a push
// How well you met the ball, for the word on the screen. off: this far from the middle of the blade, in metres, and it is no longer a clean hit, centre: this near and it is a perfect one. early: your push was at its fastest this many seconds before the hit, late: it had only just begun, as this.timing says
const TOUCH = { off: 0.055, centre: 0.03, early: 0.1, late: 0.65 };
// When you hit it is part of where it goes: early, with the ball still out in front, the blade has come round further and the ball goes across the table. Late, it goes down the line.
// early: your push was at its fastest this many seconds before the hit, from and to. late: it began only this many seconds before it, from and to, as your hand feels it, also in slow motion
const WHEN = { early: [0.045, 0.12], late: [0.045, 0.012], on: 0.35 };
// A back swing: draw the mouse back and then push, and the swing is longer and faster. Nothing asks for it: without one you have all the power you always had.
// full: metres drawn back for the most of it, most: how much faster the paddle then is, keep: seconds it stays with you if you do not push
const LOAD = { full: 0.09, most: 0.12, keep: 0.4, slow: 0.3 };
const HARD = 9;                      // m/s: a swing at least this hard that does not get the ball over was too hard, not too soft
// W and S as part of the stroke. press: how far up the arm goes, in radians, for each button, with an easy ball and with full backspin, how deep it goes, and how much of the caution over the table is left. wild: how many times worse a hit off the middle is.
// banana: a banana flick, on the backhand over the table and brushed outward. Elbow, forearm and wrist all go into it: how much of the full power it has there, how much its spin counts, and how much of the room for a hit off the middle is left
// short: the same for a soft one.
const MEANT = { press: { top: [0.42, 0.72], flat: [0.1, 0.3], back: [-0.2, -0.1], spin: { top: 0.15, flat: 0, back: -0.5 }, deep: 1.2, near: 0.4, S: 7.5, wild: 2, banana: { power: 1.08, spin: 0.55, sure: 0.7 } }, short: { top: [0.6, 0.8, 1], flat: [-0.4, 0, 0.5, 0.9], back: [-0.6, -0.2, 0.3, 0.8], deep: [0.3, 0.62], loop: [0.45, 0.72], S: [2.4, 5], from: 2.1 } };
const SHORT = { top: 0.45, flat: 0.5, back: 0.25 };      // how much less you can swing at a ball right over the table
const REACH_FROM = 0.34;            // seconds before the hit: a ball a little beside your paddle, which still counts, your arm reaches for from here on, so that you see it go
const SMASH = 0.055;                 // seconds from the start of your push to the hit on a high ball
const OVERHEAD = 1.58;              // metres: a high ball is hit in front of you at the height of your head. Pushed sooner, the racket waits until it has come down to there, and does not go up after it
const HIGH_AIM = 0.6;                // how much of the angle you swing at under a high ball is the way the ball goes
const CROSS = 0.2;                   // radians: a serve pushed this far to the side against Q or E goes the way of the push
const LATE = 0.24;                   // seconds before the hit: a sweep that starts later than this is the stroke, there is no time left to draw back first
const SWEEP = 0.3;                   // the same in a rally, as metres across for each metre forward
const DRAWN = 0.3;                   // your serve: the arm draws the paddle back behind the ball by itself, up to this far, and undoes that in the swing. Everything else is your hand
const SERVE_OK = [0.045, 0.19];    // a push this long before the hit, in seconds, is well timed

export class Player {
  constructor(settings) {
    this.s = settings;
    this.shot = makeShot(); this.tmp = makeShot();
    this.strike = makeStrike();
    this.win = { i0: 0, i1: 0 };
    this.w = { x: 0, y: 0, z: 0 };
    this.keys = { fwd: 0, back: 0, left: 0, right: 0, sideL: 0, sideR: 0 };
    this.spinBtn = 0;              // 0 none, 1 topspin, 2 backspin (latest pressed wins)
    this.hits = 0; this.timeScale = 1; this.paceSeen = 9; this.waitX = 0.15; this.waitZ = 1.75; this.told = false; this.serveX = 0.25 * (settings.leftHanded ? -1 : 1); this.serveBack = 0; this.usual = 2.4;       // usual: how hard you have been swinging lately
    // the stroke that is about to be played, worked out just before the hit, so the racket you see is the one that hits the ball
    this.pre = { on: false, serve: false, at: 0, m: 0, key: 0, load: 0, nx: 0, ny: 0, nz: -1, vx: 0, vy: 0, vz: 0 }; this.preShot = makeShot(); this.pb = makeBall();
    this.serveAt = { x: 0, f: 0, off: 0, ok: true }; this.missed = null; this.laidBy = 0; this.handX = this.handF = 0; this.serveWait = 0.1;              // seconds from your push to the hit, on your last serve
    this.role = { fwd: false, back: false }; this.down = { fwd: 0, back: 0 };
    this.meant = 0;                // W and S as part of this stroke: 1 pressed forward, -1 taken short
    this.how = { kind: 'flat', u: 0, side: 0, asked: 'ok', lob: false, twist: 0, slack: 0, meant: 0 };
    this.last = { kind: 'flat', S: 0, status: 'ok', off: 0, power: 0, early: 0, touch: '' };
    this.anim = { t: 9, nx: 0, ny: 0, nz: -1, vx: 0, vy: 0, vz: 0, hx: 0, hy: 0, hz: 0, fh: true };
    // where and when the racket will meet the ball, if it will: what you see always goes through this point
    this.last.side = 0;
    this.meet = { on: false, in: 9, x: 0, y: 0, z: 0 };
    this.reset();
  }
  get assist() { return ASSISTS[this.s.assist] || ASSISTS.standard; }
  /** Which way you turn body and head, in radians, above 0 to the right: to face down the line of a ball that is coming, so that a wide one comes straight at
   *  you instead of across you. Otherwise toward the middle of the other side. */
  get facing() {
    const s = this.strike; if (this.planT >= 0 && this.decided && s.valid && this.fromZ < 0) return clamp(Math.atan2(this.fromX - s.x, s.z - this.fromZ) * 0.95, -0.6, 0.6);
    return clamp(-Math.atan2(this.bx, 3.6) * 0.6, -0.3, 0.3);
  }
  /** The middle of what you can cover, which is what an opponent plays away from. */
  get cover() { return this.bx + this.hand * 0.12; }
  get hand() { return this.s.leftHanded ? -1 : 1; }
  reset() {
    this.fromX = 0; this.fromZ = -1.5; this.arm = REST * this.hand; this.settled = 0; this.stay = false; this.chase = null; this.tx = REST * this.hand; this.x = this.tx; this.px = this.x;
    this.home = 1.75; this.off = 0; this.z = 1.75; this.pz = 1.75;
    this.y = 0.95; this.ay = 0.95; this.bx = 0; this.bv = 0; this.fh = true; this.decided = false; this.serveFh = true; this.half = 0; this.stand = 0; this.tossX = null; this.held = null; this.armT = 0;
    this.vx = 0; this.vf = 0; this.mf = 0; this.dx = 0; this.df = 0; this.push = 0; this.lifting = false; this.cross = 0; this.lay = 0; this.layF = 0; this.laidBy = 0; this.handX = this.handF = 0; this.missed = null; this.look = 0; this.lookC = 1; this.lookS = 0; this.fallIn = 9; this.move = null; this.swing = null; this.maybe = false; this.strokes = 0; this.hi = false; this.passive = false; this.due = 0; this.dueI = 0; this.smash = 0; this.spent = false; this.lost = false;
    this.pf = 0; this.pfT = -9; this.peak = 0; this.peakT = -9; this.pushOn = -9; this.pushing = this.tardy = false; this.load = 0; this.sweep = 0; this.serveF = 0; this.hiK = 0; this.homeV = 0; this.walkV = 0; this.walkZ = 0; this.wzV = 0; this.turnK = 1; this.turnT = 0; this.turnX = 0; this.stepHold = 0; this.planT = -1; this.strike.valid = false; this.pace = 0;
  }
  /** Time of the last step, for whoever draws you. */
  after = null; now = 0; nearer = 0; calm = 1; settle = 0.09; serving = false; shortK = 0; shortV = 0;
  /** How fast you walk with the keys, for the view: it must not trail behind your own feet. */
  get stride() { return this.serving && this.held !== null ? 0 : this.walkV; }
  /** Where you hold the ball for your serve. */
  get serveZ() { return SERVE_Z + this.serveBack; }
  get gift() { return this.fh ? HAND.fh : HAND.bh; }
  setPlan(tr, bounced, pace) { if (!bounced && this.planT < 0) { this.paceSeen += (clamp(pace || 9, 5, 24) - this.paceSeen) * 0.25; this.decided = false; this.chase = null; this.stay = false; this.settled = 0; } this.pre.on = false; this.hi = this.spent = this.lost = false; this.due = 0; this.tr = tr; this.pace = pace || 0; if (!bounced) { this.fromX = tr.x[0]; this.fromZ = tr.z[0]; } this.bounced = bounced; this.planT = tr.t0; }
  clearPlan() { this.hi = this.spent = this.lost = false; this.due = 0; this.strike.valid = false; this.planT = -1; this.decided = false; this.meet.on = false; this.pre.on = false; }

  /**
   * Forehand or backhand is chosen once per ball, as soon as its direction can be read, by where it comes to beside
   * your body. Nobody hits a forehand in front of their own stomach: a ball at the body is a backhand, and a forehand needs it
   * out to the side. Hold A (left-handed: D) to step across, which puts any ball out to your forehand side.
   * It never changes at the last moment.
   */
  chooseSide(time) {
    const s = this.strike, left = s.t - time, h = this.hand, step = this.keys.right - this.keys.left;
    if (!s.valid || time < this.planT + (this.bounced ? 0 : 0.07)) return;
    // beside your body as you stand now. The paddle counts as well: held out to one side, it takes the ball there
    const o = (s.x - this.bx) * h, rel = o + 0.3 * clamp((this.x - this.bx) * h - REST, -0.4, 0.4) - (this.s.autoFoot ? step * h : 0) - SIDE;
    const was = this.fh;      // between the two sides it is always the forehand: you step to the left of the ball for it
    // a high ball is a forehand smash: there is time, so you walk round it until it hangs out to your racket side. Only one you cannot get round is hit with the backhand
    const round = !this.decided && s.y > 1.12 && !step ? Math.max(0, SPOT.high[0] - o) / Math.max(0.1, left - 0.12) < 2.6 : false;
    if (!this.decided) { this.fh = round || rel > -0.05; this.decided = true; this.startTurn(time, was === this.fh); }
    else if (left > 0.2 && step && (this.fh ? rel < -0.1 : rel > 0.1)) { this.fh = !this.fh; this.startTurn(time, false); }
  }

  /** The arm starts on its way to the side it will play. */
  startTurn(time, same) { this.turnK = 0; this.turnT = time; this.turnX = this.x; this.turnSame = same; }
  /**
   * How far the arm has turned to the side of this ball, 0 to 1. The forearm swings round a steady elbow, so it turns as the hand
   * travels to the ball; if the hand has nowhere to go, it turns in the time there is. Either way it is round in time for the back swing.
   */
  turnArm(dt, time) {
    const s = this.strike; if (!this.decided || !s.valid) { this.turnK = Math.min(1, this.turnK + dt / 0.25); return; }
    const all = Math.max(TURN, s.t - this.turnT - TURN_BY), late = clamp((time - this.turnT - (all - Math.min(all, TURN_FOR))) / Math.min(all, TURN_FOR), 0, 1);
    const way = s.x - this.turnX, hand = Math.abs(way) > 0.25 ? clamp((this.x - this.turnX) / way, 0, 1) : 0;
    const want = Math.max(late * late * (3 - 2 * late), hand); if (want > this.turnK) this.turnK = Math.min(want, this.turnK + dt / 0.11);
  }

  /** Your serve is next: take the side you served with last time. */
  startServe() { this.fh = this.serveFh; this.half = 0; }
  /**
   * Your feet, and the only thing the game does for you sideways. They never move the racket in your hand: body, view and racket go together, so the
   * racket stays where it is in your picture and only the mouse moves it there. For a ball that is coming they bring you to where it passes
   * within comfortable reach, no nearer, so putting the racket on it is up to you. After the shot they take you back to where you wait.
   */
  feet(dt, time) {
    const A = this.assist, s = this.strike, h = this.hand, auto = this.s.autoFoot, coming = this.planT >= 0; let v = 0, a = 40; this.goes = 0;
    if (this.walkV) { v = this.walkV; this.stay = true; a = 400; }                   // the keys: you walk yourself, and stay there until the next ball
    else if (auto && coming && this.decided && s.valid) {
      if (this.chase === null) this.calm = clamp((s.t - this.planT - 0.46) / 0.22, 0, 1);      // how much time there is, once for each ball: worked out again at the bounce it would seem to be none, and you would take one more step just before the hit
      const o = (s.x - this.bx) * h, q = this.calm, side = this.fh ? 'fh' : 'bh', up = this.fh && (this.hi || s.y > 1.14), R = up ? OUT.high : OUT[side], N = up ? R : FAST[side];
      const lo = lerp(N[0], R[0], q), hi = lerp(N[1], R[1], q), need = o < lo ? o - lo : o > hi ? o - hi : 0, P = SPOT[R === OUT.high ? 'high' : side]; if (this.chase === null) { const way = (o - P[1]) / Math.max(0.05, s.t - time - 0.12) / A.carryV, spare = v => clamp((NEARER.none - v) / (NEARER.none - NEARER.full), 0, 1); this.nearer = this.fh && !up ? NEARER.by * spare(way) * (1 - Player.shortOf(s.z, s.y, s.x)) : 0; this.settle = up ? 0.09 : 0.09 + 0.05 * spare(Math.abs(way)); }
      const best = this.beside(s, o - lerp(P[1] - this.nearer, P[0], q) + (this.fh && !up ? 0.16 * Player.shortOf(s.z, s.y, s.x) : 0), o);      // a short ball is in front of you: you reach forward for it, not out to the side
      // the walk is spread over the time there is, and done a moment before the ball: no sprint and no sudden stop, and after a short walk no step any more that carries the paddle on once your hand has aimed (settle: that long before it, in seconds). A ball nobody could get to is let go with
      // a step toward it. It was lost with the shot before
      const left = s.t - time; if (this.chase === null) this.chase = Math.abs(need) - 0.28 < A.carryV * Math.max(0, left - 0.12) * 0.86;
      const T = Math.max(0.1, left - this.settle), g = this.goes = (this.chase ? best : need * 0.25) * h;
      const acc = clamp(6 * g / (T * T) - 4 * this.bv / T, -42, 42); v = clamp(this.bv + acc * dt, -A.carryV, A.carryV); a = 400;
    } else if (auto && coming) { v = this.told && time - this.planT < 0.2 ? this.bv : 0; a = 22; }      // not read yet: keep going for a moment if you saw the swing. A ball that never becomes yours is let go
    else if (auto && !this.stay && this.anim.t > 0.24) {
      const g = this.waitX - REST * h - this.bx; if (Math.abs(g) > 0.03) v = Math.sign(g) * Math.min(this.told ? 2.6 : BACK_V, Math.abs(g) * (this.told ? 11 : 5)); a = this.told ? 26 : 12;
    }
    v = clamp(v, -Math.sqrt(30 * Math.max(0, this.bx + 1.9)), Math.sqrt(30 * Math.max(0, 1.9 - this.bx)));      // room to stop in
    this.bv += clamp(v - this.bv, -a * dt, a * dt); this.bx = clamp(this.bx + this.bv * dt, -1.9, 1.9);
  }
  /** How far to go for a ball that leaves over the side of the table: round the corner, to stand next to the table and not in it. */
  beside(s, go, o) {
    const side = Math.sign(s.x), h = this.hand; if (Math.abs(s.x) < 0.8 || s.z > 1.15) return go;
    const at = (this.bx + go * h) * side, lean = this.fh ? 0.2 * h * side : 0;      // turned to a forehand your body is a little to the left of where your feet aim
    return at - lean >= BESIDE || BESIDE + lean - at > 0.45 ? go : (side * (BESIDE + lean) - this.bx) * h;
  }
  /**
   * Your hand: where the racket is from the middle of your body, one to one with the mouse. After a shot it comes back to the ready place by itself, so
   * you always know where it is. If you bring it back yourself as well, that does not carry it past.
   */
  arm_(dt, dmx) {
    const h = this.hand, A = this.assist, rest = REST * h, idle = this.planT < 0;
    // on its way to a forehand your hand goes further than the mouse, as long as it is well short of it. It takes a mouse that moves toward the ball, and near the ball it is one to one again
    if (!idle && this.fh && this.decided && this.strike.valid) { const gap = this.strike.x - this.x - this.goes; if (gap * dmx > 0) dmx *= 1 + A.quick * clamp((Math.abs(gap) - QUICK[0]) / (QUICK[1] - QUICK[0]), 0, 1); else if (this.strike.t - this.now < STAY && Math.abs(gap) < this.reach(-gap)) dmx *= 1 - A.stay; }
    if (idle && this.settled * dmx > 0) { const past = Math.max(0, (this.arm + dmx - rest) * Math.sign(dmx)), eat = Math.min(Math.abs(dmx), past, Math.abs(this.settled)) * Math.sign(dmx); this.settled -= eat; dmx -= eat; }
    this.arm += dmx;
    if (idle && this.anim.t > 0.3) { const g = (rest - this.arm) * (1 - Math.exp(-dt / 0.11)); this.arm += g; this.settled += g; }
    this.arm = clamp(this.arm * h, -A.armB, A.armF) * h;
  }
  /** No ball on its way: carry the racket past your playing elbow and it changes to that side. */
  carry(serving) {
    const c = (this.x - this.bx) * this.hand, side = c > ELBOW + 0.06 ? 1 : c < ELBOW - 0.06 ? -1 : this.half;
    if (this.half && side !== this.half && !serving && this.planT < 0 && this.anim.t > 0.4) this.fh = side > 0;      // on your serve only R does: drawing back must not change it
    this.half = side;
  }
  /** R: change side yourself, for a serve or for the ball that is coming. */
  flip(serving, time) {
    if (serving) { if (this.held === null) this.fh = this.serveFh = !this.fh; return; }
    if (this.strike.valid && this.strike.t - time < 0.2) return;      // too late to turn the racket round
    this.fh = !this.fh; if (this.planT >= 0) { this.decided = true; this.startTurn(time, false); }
  }

  /** One physics step. dmx, dmf: mouse motion in metres (right, forward) at sensitivity-scaled units. */
  update(dt, time, dmx, dmf, serving) {
    const k = this.keys, A = this.assist, h = this.hand;
    this.px = this.x; this.pz = this.z;
    // your own serve: right and forward are what you see, not what the table says. On the forehand you look half along the end line
    if (serving) { const c = this.lookC = Math.cos(this.look), s = this.lookS = Math.sin(this.look), x = dmx, f = dmf; this.handX = clamp(this.handX + x, -0.6, 0.6); this.handF = clamp(this.handF + f, -0.6, 0.6); dmx = x * c + f * s; dmf = f * c - x * s; }

    // --- swing measurement (independent of the cursor sensitivity so power stays consistent) ---
    const ps = (this.s.power / this.s.sens) * this.timeScale;
    this.meaning(serving);
    const real = dt / this.timeScale, a = 1 - Math.exp(-real / 0.014), a2 = 1 - Math.exp(-real / 0.03);      // your hand does not slow down with the game: the same push is the same swing in slow motion
    this.vx += ((dmx * ps) / dt - this.vx) * a;
    this.vf += ((dmf * ps) / dt - this.vf) * a;
    this.dx += ((dmx * ps) / dt - this.dx) * a2;
    this.df += ((dmf * ps) / dt - this.df) * a2;
    const st0 = this.strike, waits = !serving && !this.hi && this.pf > 0.9 && st0.valid && this.decided && time < st0.t + 0.02 && this.pfT > st0.t - A.early;      // you swung a little early: the swing is still to come
    const keep = waits ? this.pf : this.pf * Math.exp(-dt / (A.memory * (serving ? 1 : this.gift.live)));
    // on the forehand you stand turned to the ball, under a high one side-on, and what is straight ahead of you is not the table. A push the way you look and a swing across toward the table are both the stroke
    const T = !serving && this.fh && this.decided && this.strike.valid ? clamp(this.look * h, 0, 1.3) : 0, fold = T > 0.1 ? this.swungIn(T) : 0, fc = Math.cos(fold), fs = Math.sin(fold);
    const go = this.push = this.vf * fc + this.vx * fs;
    if (go > this.peak) { this.peak = go; this.peakT = time; } else this.peak *= Math.exp(-dt / 0.3);      // when you pushed hardest. Remembered longer than the swing lasts, to tell you that it was too early
    if (!this.pushing && go > WHEN.on) { this.pushing = true; this.pushOn = time; } else if (go < WHEN.on * 0.6) this.pushing = false;
    // drawn back while the ball is on its way to you: a back swing. After a shot the hand comes back anyway, and that is none
    if (serving || this.planT < 0) this.load = 0; else if (go < -LOAD.slow) this.load = Math.min(1, this.load - go * real / LOAD.full); else if (!this.pushing && this.pf < 0.9) this.load *= Math.exp(-real / LOAD.keep);
    if (go > keep) { this.pf = go; this.pfT = time; this.aimX = this.dx * fc - this.df * fs; this.aimF = Math.max(this.df * fc + this.dx * fs, 0.15);
      // under a high ball the middle of the table is half-way between straight ahead in your picture and across at the table: from there, as far to the right as to the left
      if (this.hi && T > 0.1) this.aimX = Math.tan((clamp(Math.atan2(this.dx * h, this.df), -1.4, 1.2) + T / 2) * HIGH_AIM) * h * this.aimF; }
    else this.pf = keep;
    if (!serving) this.held = null;
    if (this.missed && ((this.missed.t += dt) > 3 || !serving)) this.missed = null;
    if (serving && this.tossX !== null && !this.missed) this.serveStroke(time); else this.lastMove(time, serving);
    // Your hand lays the racket where you want it, before the throw and while the ball is up. The stroke starts from there
    if (!serving) { this.lay *= Math.exp(-dt / 0.15); this.layF = this.handX = this.handF = 0; } else { this.layF = clamp(this.layF + dmf, LAY_F[0], LAY_F[1]); const s = this.fh ? h : -h; this.lay = s * clamp(s * (this.lay + dmx), -LAY[0], LAY[1]); }

    // seen from the side a step along the end line looks shorter, so the hand goes further: in the picture the racket still keeps up with the mouse. Once the stroke is on its way it is a stroke, not a step
    if (T > 0.1) dmx *= fold ? (this.due ? 0.25 : this.hi ? 0.7 : 1) : Math.min(2.8, 1 / Math.cos(T));
    // a diagonal swing sweeps the blade across the ball: remember that part so aiming is not judged as an off-centre hit
    this.sweep = (this.sweep + (this.push > 0.5 ? dmx : 0)) * Math.exp(-dt / 0.12);

    // --- lateral: 1:1 mouse, limited only by arm reach from the body ---
    const manual = k.right - k.left;
    // A and D walk, also on top of the automatic footwork: you get going and stop like a person. With a ball on its way to you they step round it instead
    const round = this.s.autoFoot && this.decided && this.strike.valid, place = serving && this.held === null;
    // your serve: A and D walk along behind the table, W and S nearer and further, and you go back to that place by yourself for the next one
    const wv = place ? (manual ? manual * WALK * 0.75 : clamp((this.serveX - this.tx) * 7, -2.6, 2.6)) : manual && !round && !serving ? manual * WALK : 0;
    if (place) { if (manual) this.serveX = clamp(this.tx + this.walkV * 0.06, -SERVE_X, SERVE_X); this.serveBack = clamp(this.serveBack + (k.back - k.fwd) * 1.5 * dt, 0, 0.8); }
    this.walkV += clamp(wv - this.walkV, -(wv ? WALK_ON : WALK_OFF) * dt, (wv ? WALK_ON : WALK_OFF) * dt);
    if (serving) {
      // before your own serve the mouse moves nothing: you choose your place with the keys, and the mouse is only for the swing. The ball is tossed
      // right in front of the racket, and the racket stays behind it
      if (place) this.tx = clamp(this.tx + this.walkV * dt, -SERVE_X, SERVE_X); else this.tx = clamp(this.tx + dmx, this.held - 0.3, this.held + 0.3);
      this.bx = (place ? this.tx : this.held) - h * SERVE_AT[this.fh ? 0 : 1]; this.bv = place ? this.walkV : 0; this.arm = this.tx - this.bx; this.settled = 0; this.stay = false;
    } else { this.feet(dt, time); this.arm_(dt, dmx); this.tx = this.bx + this.arm; }
    this.x = clamp(this.tx, -REACH_X, REACH_X);

    // --- depth: footwork sets the base, the mouse swings through it and the arm recovers by itself ---
    const pref = (this.role.back ? 0 : k.back) - (this.role.fwd ? 0 : k.fwd);
    // W and S walk in and back. Let go and you drift back to your place, but not while a ball is coming
    { const t = pref * (pref > 0 ? 2.3 : 1.8), a = 22 * dt; this.wzV += clamp(t - this.wzV, -a, a); this.walkZ = serving ? 0 : clamp(this.walkZ + this.wzV * dt, -0.55, 1.7);
      if (!pref && this.planT < 0) this.walkZ *= Math.exp(-dt / 0.9); }
    let base = (this.planT < 0 && !serving ? this.waitZ : 1.75) + this.walkZ;
    this.strike.valid = false;
    if (serving) base = this.serveZ + (this.tossX === null ? 0.26 : 0.13);
    else if (this.planT >= 0 && this.tr) {
      // a fast ball: give ground to win time, unless the player asks to stay close with W
      const back = pref < 0 ? 0 : clamp((this.pace - 12) / 9, 0, 1) * A.giveGround;
      chooseStrike(this.tr, 1, this.bounced, Math.min(3, Math.max(pref > 0 ? 1.7 : pref, this.walkZ > 0.5 ? this.walkZ / 0.65 : -1) + back), TR_DT, this.strike, 0, 1.47, this.hand);
      this.highBall(time);
      if (this.strike.valid && time > this.planT + (this.bounced ? 0 : 0.07) && this.s.autoFoot) base = this.strike.z + 0.09;
    }
    if (!this.s.autoFoot && !serving) {
      const t = pref * 2.8; this.homeV += clamp(t - this.homeV, -(pref ? WALK_ON : WALK_OFF) * dt, (pref ? WALK_ON : WALK_OFF) * dt); this.home = clamp(this.home + this.homeV * dt, 0.35, 4.3);
    } else {
      const v = A.stepV * (this.strike.valid || serving ? 1 : clamp(this.anim.t / 0.35, 0.12, 1));     // finish the swing before stepping back in
      const e = base - this.home, go = Math.sign(e) * Math.min(v, Math.abs(e) * 13, Math.sqrt(1.5 * STEP_A * Math.abs(e)));    // push off, run, brake: never from standing to running at once
      this.homeV += clamp(go - this.homeV, -STEP_A * dt, STEP_A * dt); this.home += this.homeV * dt;
    }
    this.off = clamp(this.off + dmf * 0.62, -0.26, 0.42) * Math.exp(-dt / 0.15);
    // a high ball drops steeply, or even spins back: a push must not carry the racket past it, so it waits just behind the ball and goes
    // through the strike point as the ball gets there
    const st = this.strike, hiB = !serving && st.valid ? clamp((st.y - 1.1) / 0.25, 0, 1) : 0; this.hiK += (hiB - this.hiK) * (1 - Math.exp(-dt * 20));
    const off = this.hiK > 0.001 ? lerp(this.off, st.valid ? 0.12 * (1 - clamp((st.t - time) / 0.07, 0, 1)) : 0, this.hiK) : this.off;
    this.z = clamp(this.home - off, serving && this.tossX !== null && !this.armT ? this.serveZ + 0.08 : 0.16, 4.4);
    if (this.hi && !serving) {      // the racket waits behind the ball, however near the net that is, and goes to it when you push
      const j = clamp(Math.round((time - this.tr.t0) / TR_DT), 0, this.tr.n - 1), to = this.due ? st.z + 0.02 : Math.max(Math.min(this.z, st.z + 0.12), this.tr.z[j] < st.z + 0.3 && time > st.t - 0.25 ? this.tr.z[j] + 0.1 : 0);
      this.hz = this.hz === null ? this.pz : this.hz + (this.due ? (to - this.hz) * Math.min(1, 1.3 * dt / Math.max(dt, st.t - time)) : clamp(to - this.hz, -7 * dt, 7 * dt)); this.z = Math.max(0.03, this.hz);
    } else this.hz = null;
    this.carry(serving); this.chooseSide(time); this.turnArm(dt, time);
    this.now = time; this.serving = serving;
    this.waiting = serving;             // before the toss: the racket is held on the side you will serve with
    // --- height: the arm finds most of the height of the ball by itself ---
    let ty = serving ? SERVE_Y : 0.96, mi = -1;
    if (!serving && this.planT >= 0 && this.tr) {
      const w = legalWindow(this.tr, 1, this.bounced, this.win), tr = this.tr;
      if (w.i0 >= 0) {
        const now = Math.max(w.i0, Math.floor((time - tr.t0) / TR_DT));
        for (let i = now; i < w.i1; i++) if (tr.z[i] >= this.z) { ty = 0.96 + (tr.y[i] - 0.96) * A.track; mi = i; break; }
      }
    }
    // while there is time the paddle waits at the height where you will meet the ball. Only at the end does it go by where the ball is
    if (!serving && st.valid && this.decided) ty = lerp(ty, 0.96 + (st.y - 0.96) * A.track, clamp((st.t - time - 0.1) / 0.15, 0, 1));
    if (hiB > 0 || this.hi) ty = lerp(ty, st.y, this.hi ? 1 : hiB);                                  // up to where the ring says, at every assist level
    if (this.z < 1.45 && ty < TABLE_Y + 0.07) ty = TABLE_Y + 0.07;
    this.ay += (clamp(ty, 0.22, 2.1) - this.ay) * (1 - Math.exp(-dt * (this.due ? 40 : serving ? 22 : st.valid ? clamp(7 / Math.max(0.05, st.t - time), 6, 22) : 12)));      // the arm goes up and down in the time there is: no hurry under a lob
    this.y = serving ? clamp(this.ay, 0.86, 1.12) : Math.max(this.ay, this.z < 1.45 ? TABLE_Y + 0.05 : 0.2);
    if (!serving) {
      const M = this.meet, tr = this.tr; M.on = false;
      if (this.hi && st.t > time - 0.01) { M.x = st.x; M.y = st.y; M.z = st.z; M.in = Math.max(0, st.t - time); M.on = this.due > 0 && M.in < 0.2 && this.touches(M.x - this.x, M.y) !== null; }
      else if (mi >= 0) { const j = Math.max(0, mi - 1), g = tr.z[mi] - tr.z[j], f = g > 1e-4 ? clamp((this.z - tr.z[j]) / g, 0, 1) : 1;      // between two samples: at swing speed 4 ms is 5 cm
        M.x = lerp(tr.x[j], tr.x[mi], f); M.y = lerp(tr.y[j], tr.y[mi], f); M.z = this.z; M.in = Math.max(0, tr.t0 + (j + (mi - j) * f) * TR_DT - time); M.on = M.in < REACH_FROM && this.touches(M.x - this.x, M.y) !== null; }
      else if (hiB > 0 && st.t > time) { M.x = st.x; M.y = st.y; M.z = this.z; M.in = st.t - time; M.on = M.in < REACH_FROM && this.touches(M.x - this.x, M.y) !== null; }
    }
    if (!serving) this.foresee(time); else if (!this.armT) this.pre.on = this.pre.serve = false;
    this.anim.t += dt;
    { const to = serving ? 0 : st.valid && this.decided && !this.hi ? Player.shortOf(st.z, st.y, st.x) : this.anim.t < 0.35 ? this.shortK : 0; this.shortV += (100 * (to - this.shortK) - 20 * this.shortV) * dt; this.shortK += this.shortV * dt; }
  }

  /** A short ball: over the table, too near the net for a swing from behind the end line. You lean in, stretch the arm out to it and brush it with forearm and wrist. 0 to 1.
   *  A ball that sits up high is another matter: that one you do hit. And beside the table there is room to swing. */
  static shortOf(z, y, x) { return clamp((0.86 - Math.abs(x)) / 0.12, 0, 1) * clamp((1.22 - z) / 0.3, 0, 1) * clamp((1.3 - y) / 0.12, 0, 1); }
  /** The same for the ball that is coming, gently in and out, for whoever draws you. */
  get short() { return this.shortK; }
  kind() { return this.spinBtn === 1 ? 'top' : this.spinBtn === 2 ? 'back' : 'flat'; }
  powerCurve(m) { return 1 - Math.exp(-Math.max(0, m) / 2.7); }

  /** What you are about to hit, from the ball as it will be at the strike point, your button and how hard you push. */
  foresee(time) {
    const s = this.strike, P = this.pre; if (!s.valid || !this.decided || !this.tr) { P.on = false; return; }
    const left = s.t - time, m = Math.max(this.pf, left > 0.06 ? this.usual : this.usual * 0.35), key = this.spinBtn * 8 + (this.fh ? 4 : 0) + this.brushing + 1 + this.meant * 32;
    if (left > 0.26 || left < 0.012) return;
    if (P.on && P.key === key && (time - P.at < 0.03 || (Math.abs(P.m - m) < 0.5 && Math.abs(P.y - s.y) < 0.03 && Math.abs(P.load - this.load) < 0.25))) return;
    const sh = this.preShot; this.plan(this.tr.at(s.i, this.pb), 0, m, sh); this.show(sh, sh.ph); P.serve = false; P.at = time; P.m = m; P.key = key; P.y = s.y; P.load = this.load;
  }
  foreseeServe(ball, wait) {
    const b = copyBall(this.pb, ball), sh = this.preShot; b.y += b.vy * wait - 4.905 * wait * wait; b.vy -= 9.81 * wait;
    this.planServe(b, this.now + wait - this.armT, sh); this.show(sh, sh.ph); this.pre.serve = true;
  }
  show(sh, ph) { const P = this.pre, c = Math.cos(sh.th); P.nx = c * Math.sin(ph); P.ny = Math.sin(sh.th); P.nz = -c * Math.cos(ph); P.vx = sh.vx; P.vy = sh.vy; P.vz = sh.vz; P.on = true; }

  aim(contactX, forward) {
    const wgt = clamp((forward - 0.35) / 1.1, 0, 1);
    const ratio = this.aimF ? clamp(this.aimX / this.aimF, -1.6, 1.6) : 0;
    return { ratio: ratio * wgt, tx: contactX * 0.42 + ratio * wgt * 1.25 };
  }
  /** When you hit it, -1 to 1: above 0 early, below 0 late, and 0 for as good as anybody gets it. */
  get timing() {
    if (this.tardy) return -1; if (this.hi || this.peak < 0.9) return 0;
    const since = this.now - this.peakT, on = (this.now - this.pushOn) / this.timeScale, [e0, e1] = WHEN.early, [l0, l1] = WHEN.late;
    return since > e0 ? clamp((since - e0) / (e1 - e0), 0, 1) : this.pushing && since < 0.003 ? -clamp((l0 - on) / (l0 - l1), 0, 1) : 0;
  }
  /** The most your paddle does with this button: more after a back swing, but not over the table, where there is no room for one. */
  most(kind, near) { return S_MAX[kind] * this.gift.power * (1 + LOAD.most * this.load * (1 - near) * (kind === 'back' ? 0.5 : 1)); }
  /**
   * A high ball hangs, drops steeply and may even spin back, so there is no one moment to hit it: your push is the moment. Push while it is
   * anywhere you can reach and the racket goes and meets it. Until you do, the racket waits for it. If you never push, it blocks the ball low down.
   */
  highBall(time) {
    const s = this.strike, tr = this.tr; if (!s.valid || (!this.hi && s.y < 1.15)) { this.hi = false; this.due = 0; return; }
    const w = legalWindow(tr, 1, this.bounced, this.win), now = Math.ceil((time - tr.t0) / TR_DT), end = Math.min(w.i1 - 3, tr.n - 1); this.hi = true;
    if (this.lost) { this.due = 0; return; } if (this.spent && this.push < 0.3) this.spent = false;      // you missed it: another push while it is still there is another chance
    if (!this.due && !this.spent && (this.vf > 0.7 || (this.push > 0.7 && Math.abs(s.x - this.x) < this.assist.reach * 1.2)) && this.pf > 0.9) {
      let i = Math.max(now + Math.round(SMASH / TR_DT), w.i0 + 8); const most = now + Math.round(0.3 / TR_DT); while (i <= most && i < end && (tr.y[i] > OVERHEAD || tr.z[i] < 0.03)) i++;
      if (i <= most && i <= end && tr.y[i] > 0.86 && tr.y[i] <= OVERHEAD && tr.z[i] >= 0 && tr.z[i] > this.home - 1.1) { this.due = tr.t0 + i * TR_DT; this.dueI = i; this.passive = false; }
    }
    let i = s.i;
    if (this.due) { i = this.dueI; this.pf = Math.max(this.pf, this.smash = Math.max(this.smash, this.push)); }
    else { this.smash = 0; if (now >= s.i) { let last = s.i; while (last < end && tr.y[last + 1] > 1.02 && tr.z[last + 1] < this.home + 0.4 && tr.z[last + 1] > 0.02) last++; i = Math.min(now + 2, last); if (now >= last - BLOCK) { this.passive = true; this.dueI = i = Math.max(now, Math.min(last, end)); this.due = tr.t0 + i * TR_DT; } } }      // you never pushed: the racket goes to meet it by itself, in time
    s.i = i; s.t = tr.t0 + i * TR_DT; s.x = tr.x[i]; s.y = tr.y[i]; s.z = tr.z[i];
  }
  /** The way the blade brushes across the ball, above 0 to the right: E to the right, Q to the left, and without them the way you swing, as far as you
   *  swing across. The paddle goes where your hand goes, so a swing clearly to the other side beats the key. */
  sideBrush(ratio) {
    const q = this.keys.sideR - this.keys.sideL;
    return q ? (ratio * q < -SWEEP ? -q : q) * BRUSH.side : clamp(ratio * 0.42, -0.5, 0.5);
  }
  /** Which side Q or E brushes to now, for the picture: 1 right, -1 left, 0 neither. */
  get brushing() { const q = this.keys.sideR - this.keys.sideL; return q && this.pf > 0.9 && this.aimF && (this.aimX / this.aimF) * q < -SWEEP ? -q : q; }

  /**
   * What the hand is doing, one movement at a time: it ends when the hand stops or turns round. A sweep across the ball almost always starts
   * with a draw back the other way, and that is not the stroke.
   */
  lastMove(time, on = true) {
    let c = this.move; const v = Math.hypot(this.vx, this.vf);
    if (c && (!on || v < Math.min(0.45, 0.25 * c.v) || (c.v > 0.5 && this.vx * c.x + this.vf * c.f < -0.15 * v * c.v))) { c = this.move = null; }
    if (!c && on && v > 0.45) c = this.move = { t: time, at: time, v: 0, x: 0, f: 0, sx: 0, sf: 0, ok: false, look: this.look, from: this.lay, fromF: this.layF, px: this.lay, pf: this.layF, hx: this.handX, hf: this.handF, due: this.fallIn };
    if (c && v > c.v) { c.v = v; c.px = this.lay; c.pf = this.layF; c.x = this.vx; c.f = this.vf; c.at = time; c.sx = this.vx * this.lookC - this.vf * this.lookS; c.sf = this.vf * this.lookC + this.vx * this.lookS; }      // sx, sf: as you see it
    return c;
  }
  /**
   * Your serve: which movement of the hand is the stroke. Any fast movement that does not go backward can be it, the last one before the hit if
   * there are more, unless it is only the hand drifting back afterwards. A first sweep to the side may still turn out to be the draw back:
   * until that is clear (maybe) the racket just goes with your hand.
   */
  serveStroke(time) {
    const c = this.lastMove(time), q = this.keys.sideR - this.keys.sideL, like = q; let S = this.swing;
    if (c && c !== S && c.due - (c.at - c.t) <= this.assist.serveEarly && c.sf > -0.5 * c.v && c.v > (c.sf > 0.3 * Math.abs(c.sx) ? 0.45 : 1.3)) {
      const back = S && S.x * c.x + S.f * c.f < 0, need = !S ? 0 : this.maybe && back ? (like * c.sx > 0 ? 0.3 : 0.5) : 0.65;
      if (!S || c.v >= need * S.v) { S = this.swing = c; this.strokes++; this.cross = 0; }
    }
    if (!S) return;
    this.armT = S.t; { const a = this.swept = clamp(Math.atan2(S.sx, Math.max(S.sf, 0.15)), -1.3, 1.3), w = clamp(a + S.look * SERVE_AIM, -1.3, 1.3); this.aimX = Math.sin(w) * S.v; this.aimF = Math.max(Math.cos(w) * S.v, 0.15); } this.serveF = S.v * Math.exp(-(time - S.at) / 0.5);
    if (!S.ok) {
      const from = S.from * this.lookC - S.fromF * this.lookS, drawn = from * S.sx < 0 && Math.abs(from) > 0.05, with_ = like * S.sx;
      S.ok = S.sf > 0.6 * Math.abs(S.sx) || (with_ > 0 && (drawn || S.due < 0.2 || this.fallIn < 0.06)) || (drawn && with_ >= 0) || S.due < LATE - .015 || this.fallIn < DECIDE;
      S.drawn = drawn;
    }
    this.maybe = !S.ok;
    // you may sweep across the ball either way, whatever Q or E says. Clearly the other way, and the blade goes the way you push
    if (!this.pre.sure || !this.cross) { const a = Math.atan2(S.sx, Math.max(S.sf, 0.15)); if (q && a * q < 0 && Math.abs(a) > (this.cross ? CROSS - 0.06 : CROSS)) this.cross = Math.sign(a); else this.cross = 0; }
  }

  /**
   * Your serve: does your swing take the paddle through the ball? Nothing brings it there but your hand: from where it was, and from where it was fastest, along the way it went. What your arm
   * does by itself is not held against you: how far it has drawn the paddle back behind the ball and, until your hand has laid it somewhere, to the side.
   * Your view turns with the throw. A hand that is drawn back and comes straight back over the place where it started has gone through the ball as well, whatever has turned meanwhile.
   * x, f: how far the middle of the blade passes from the ball, to the right and toward the net. off: the same as one number.
   */
  aimServe() {
    const S = this.swing, o = this.serveAt; o.x = o.f = o.off = 0; o.ok = true; if (!S) return o; let best = 9; const c = Math.cos(S.look), s = Math.sin(S.look);
    for (const [X, F, sx, sf, hand] of [[S.from + this.laidBy, S.fromF, S.x, S.f, 0], [S.px + this.laidBy, S.pf, S.x, S.f, 0], [S.hx, S.hf, S.sx, S.sf, 1]]) { const l = Math.hypot(sx, sf) || 1, dx = sx / l, df = sf / l; if (hand && -(X * dx + F * df) < 0.9 * Math.hypot(X, F)) continue;
      const back = Math.abs(dx) > 1e-3 ? clamp(X * df / dx, F - DRAWN, F) : F, side = X * df - back * dx, on = -(X * dx + back * df), near = clamp(0, F - DRAWN, F);
      const x = on < 0 ? X : side * df, f = on < 0 ? near : -side * dx, d = Math.hypot(x, f); if (d < best) { best = d; o.x = hand ? x * c + f * s : x; o.f = hand ? f * c - x * s : f; }      // going away from the ball: as near as it was
    }
    o.off = best; o.ok = best <= this.assist.reach; return o;
  }
  /** Your swing went past the ball: it goes on through the air and the ball drops. */
  missServe(b) { const o = this.serveAt, P = this.pre; this.missed = { t: 0, fh: this.fh, nx: P.nx, ny: P.ny, nz: P.nz, vx: P.vx, vy: P.vy, vz: P.vz, hx: b.x, hy: b.y, hz: b.z, off: o.off }; this.armT = 0; this.swing = this.move = null; this.maybe = false; this.meet.on = false; P.on = P.serve = false; }

  /** Side-on, turned by T: how far, in radians, a fast swing toward the table has to be turned to be a push straight ahead. Most of the way: how you swing still aims it. */
  swungIn(T) { const h = this.hand, v = Math.hypot(this.vx, this.vf); return v < 1.3 ? 0 : clamp(Math.atan2(this.vx * h, this.vf), -T, 0) * 0.75 * clamp((v - 1.3) / 0.5, 0, 1) * h; }

  /** The direction of your last push, in radians: 0 straight ahead, above 0 to the right. */
  get pushed() { return this.aimF ? Math.atan2(this.aimX, this.aimF) : 0; }
  /** Your serve: the angle you push at is the way the blade crosses the ball, so it makes sidespin by itself. Held, Q sweeps it to the left and E to the right. */
  serveBrush() { const q = this.cross || this.keys.sideR - this.keys.sideL, a = Math.sin(this.swept || 0); return clamp(q ? q * 0.9 + a * 0.15 : a * 0.9, -1, 1); }
  /** Which way your serve crosses the ball, for the picture: 1 all the way to the right, -1 to the left. Before the stroke, the way you draw back. */
  get crossing() {
    if (this.armT && !this.maybe) return clamp(this.serveBrush() / 0.85, -1, 1);
    return clamp(-this.lay / 0.25 + this.drawing, -1, 1);      // drawn back to the left for E, to the right for Q, and wherever your hand takes it
  }

  /** E draws the racket back to the left by itself and Q to the right, for the sweep the other way: a little while you wait, all the way with the throw. */
  get drawing() { return !this.serving ? 0 : 0.7 * (this.keys.sideR - this.keys.sideL); }
  /** Where your hand has laid the racket for your serve, in metres to the right of the ball. Once you swing, where the swing started. */
  get laid() { const S = this.swing; return this.armT && !this.maybe && S ? S.from : this.lay; }
  /** The same toward the net. */
  get laidF() { const S = this.swing; return this.armT && !this.maybe && S ? S.fromF : this.layF; }

  /**
   * Where you wait for the next ball, worked out from what you can see: where your opponent is about to hit it, how high it has bounced up for them,
   * and how hard they usually hit. From out wide a ball comes back mostly across the table, so you cover that side, and you stand in the middle of the
   * angles that are left. Against hard hitters, and above all when your ball sits up for a smash, you back off to win time.
   */
  expect(x, y, z, seen, tell = null) {
    const h = this.hand, far = Math.abs(z), hard = clamp((this.paceSeen - 9) / 11, 0, 1), up = clamp((y - 1.05) / 0.3, 0, 1);
    this.waitX = clamp(READY_X * h - ACROSS * x, -0.55, 0.55); this.waitZ = 1.75 + BACK_OFF * hard * (seen ? 1 : 0.5) + 0.45 * up * hard - 0.15 * clamp((far - 2.3) / 1.2, 0, 1);
    this.told = tell !== null; if (this.told) this.waitX += (clamp(tell, -1.2, 1.2) - this.waitX) * READ;      // you see the swing coming and are on your way before the ball is
  }
  /** A new point: back to the usual place. */
  expectNothing() { this.told = false; this.waitX = READY_X * this.hand; this.waitZ = 1.75; }

  /** Where on the blade the ball really meets it, given ball minus racket position. */
  offCentre(off) {
    const s = clamp(-this.sweep, -0.16, 0.16);
    if (off * s <= 0) return off;
    return Math.abs(off) <= Math.abs(s) ? 0 : off - s;
  }

  /** How far beside the middle of the blade a ball on this side of it can still be hit: further on the outside of a forehand, where the arm has room to stretch. */
  reach(off) { const A = this.assist; return A.reach * (this.fh && off * this.hand > 0 ? A.far || 1 : 1); }
  /** Would a ball this far to the side, at this height, be hit? Returns how far off-centre, or null for a miss. */
  touches(dx, ballY) {
    const A = this.assist, off = this.offCentre(dx), up = this.hi ? 0 : this.offHeight(ballY);
    if (Math.hypot(off / (this.reach(off) * (this.hi ? 1.4 : 1)), up / A.reachY) > 1) return null;
    return Math.sign(off || 1) * Math.hypot(off, up);
  }

  /** How far the ball is above (+) or below (-) the part of the blade that can hit it cleanly. */
  offHeight(ballY) {
    const g = ballY - this.y, e = Math.abs(g) - this.assist.slackY;
    return e > 0 ? Math.sign(g) * e : 0;
  }
  /** The stroke for this ball, swing m and off-centre distance. Fills sh and this.how, and changes nothing else. */
  plan(ball, off, m, sh) {
    const A = this.assist, kind = this.kind(), w = this.w, H = this.how, G = this.gift;
    const u = this.powerCurve(m), steady = off * G.steady;
    // a short ball leaves no room for a big swing: most of what is left goes up the back of the ball, not through it
    const near = this.hi ? 0 : Player.shortOf(ball.z, ball.y, ball.x), sm = this.most(kind, near), S0 = 1.3 + (sm * (1 - near * SHORT[kind]) - 1.3) * u;
    const { ratio, tx } = this.aim(ball.x, m);
    const goal = clamp(tx + this.timing * A.cross * (this.fh ? -1 : 1) * this.hand, -A.maxTx, A.maxTx);      // early: a forehand to the left, a backhand to the right
    // harder is deeper
    const tp = kind === 'back' ? lerp(0.5, 1.0, u) : kind === 'top' ? lerp(0.82, 1.08, u) : lerp(0.75, 1.06, u);
    let beta = strokeBeta(kind, ball.y); if (kind === 'top') beta = lerp(beta, -6 * D, (ball.y - 1.2) / 0.28);      // a high ball is hit forward and down, not brushed up
    // topspin: a gentle swing brushes up the ball, a hard one goes more and more forward through it. Backspin has to be lifted either way
    if (kind === 'top' && ball.y < 1.34) { const under = clamp(-ball.wx / 200, 0, 1); beta = lerp(BRUSH.up[0], BRUSH.up[1], (ball.y - 0.95) / 0.39) * D * (1 - BRUSH.hard * u * (1 - under)) + BRUSH.under * under * D; if (ball.y > 1.2) beta = Math.min(beta, lerp(beta, strokeBeta('top', ball.y), (ball.y - 1.2) / 0.14)); }
    if (kind === 'top') beta += near * 0.22;
    const side = this.sideBrush(ratio);
    H.kind = kind; H.u = u; H.side = side; H.lob = false;
    w.x = ball.wx * A.spinRead; w.y = ball.wy * A.spinRead; w.z = ball.wz * A.spinRead;
    const mm = kind === 'flat' ? 0.035 : 0.05;
    // far from the table, S and a gentle push without a button: a lob
    if (kind === 'flat' && this.keys.back && ball.z > 2.1 && m < 1.7 && solveLob(ball, w, -1, clamp(goal, -0.45, 0.45), 0.9 + Math.min(0.6, (ball.z - 2.1) * 0.5), sh)) {
      H.asked = sh.status = 'ok'; H.lob = true; H.twist = 0; H.slack = Math.abs(off) * 0.5; return;
    }
    H.meant = 0;
    if (this.meant && !this.hi && (this.meant > 0 || ball.z < MEANT.short.from)) {
      const slack = Math.abs(steady) * (this.s.assist === 'casual' ? 0.4 : 1) * (this.meant > 0 ? MEANT.press.wild : 1), sure = this.meant > 0 ? A.press * lerp(1, MEANT.press.banana.sure, this.banana(kind, side) * near) : A.sure;
      const met = Math.abs(off) < sure; if (met) { w.x = ball.wx; w.y = ball.wy; w.z = ball.wz; }      // near the middle of the blade the wrist gets it right
      if (this.mean(ball, kind, u, near, side, goal * (met ? 0.97 : 1), sh, met ? slack : 0) && !(met && lands(ball, -1, sh, sh.ph, slack))) { H.meant = this.meant; H.asked = 'ok'; H.twist = -A.twist * Math.sign(off) * Math.min(2, (steady / 0.08) ** 2); H.slack = slack; return; }
      w.x = ball.wx * A.spinRead; w.y = ball.wy * A.spinRead; w.z = ball.wz * A.spinRead;
    }
    // backspin: the blade laid open under the ball and brushed thin, whenever this ball lets you
    // against topspin you chop steeper down the back of the ball, the more spin the steeper: only so does it not jump up off the blade. Without a push it is a block
    const cuts = kind === 'back' && !this.hi, heavy = m > 0.5 ? clamp(ball.wx / 400, 0, 1.2) : 0, over = mm + CLEAR * heavy, down = beta - CHOP * heavy, deep = Math.min(1.05, tp + 0.25 * heavy);
    let asked = 'ok';
    if (!cuts || !solveCut(ball, w, -1, Math.max(3.2, S0), down, side, goal, deep, over, sh)) {
      solveStroke(ball, w, -1, S0, beta, side, goal, tp, mm, sh);
      asked = sh.status;
      if ((asked !== 'ok' || sh.lp > tp + 0.2) && (asked !== 'short' || S0 > HARD) && hardestStroke(ball, w, -1, S0, beta, side, goal, tp, mm, this.tmp)) {
        // too hard for this ball: the hardest swing that lands, and what your wrist does not hold back of the rest makes the ball go long
        Object.assign(sh, this.tmp); const more = 1 + (S0 / sh.S - 1) * (1 - A.governor); sh.S *= more; sh.vx *= more; sh.vy *= more; sh.vz *= more; if (sh.S < S0 * 0.99) asked = 'long';
      } else if (sh.status === 'long' || sh.lp > tp + 0.2) {
        feasibleStroke(ball, w, -1, S0, beta, side, goal, tp, mm, 1, sm, this.tmp, true);
        const use = this.tmp.S + (S0 - this.tmp.S) * (1 - A.governor);
        solveStroke(ball, w, -1, use, this.tmp.beta, side, goal, tp, mm, sh);
      } else if (sh.status === 'short') {
        feasibleStroke(ball, w, -1, S0, beta, side, goal, tp, mm, 1, A.punch ? 11 : 4, sh);
      }
    }
    H.twist = -A.twist * Math.sign(off) * Math.min(2, (steady / 0.08) ** 2);
    const slack = H.slack = Math.abs(steady) * (this.s.assist === 'casual' ? 0.4 : 1); H.asked = asked;
    // sure: a hit this close to the middle of the blade stays on the table, because the wrist allows for the rest of the spin too
    if (Math.abs(off) < A.sure && lands(ball, -1, sh, sh.ph, slack)) {
      w.x = ball.wx; w.y = ball.wy; w.z = ball.wz;
      // a cut stays a cut, with a little less swing if it must. Only when this ball cannot be cut at all does it become a push
      let cut = false; if (cuts) for (const k of [1, 0.8, 1.25]) if (solveCut(ball, w, -1, Math.max(3.2, S0) * k, down, side, goal * 0.95, Math.min(deep, 0.95), over, this.tmp, slack) && !lands(ball, -1, this.tmp, this.tmp.ph, slack)) { Object.assign(sh, this.tmp); cut = true; break; }
      if (!cut) for (let i = 0, S = Math.min(sh.S, S0) || S0; i < 4; i++, S = Math.max(1.3, S * 0.75)) { feasibleStroke(ball, w, -1, S, beta, side * (1 - i * 0.25), goal * 0.9, 0.9 - i * 0.03, mm + 0.02, 1, sm, this.tmp, true); if (!lands(ball, -1, this.tmp, this.tmp.ph, slack)) { Object.assign(sh, this.tmp); break; } }
    }
  }
  /** W and S: pressed while a ball is on its way to you they belong to the stroke, until you let go. Pressed at any other time they walk. With automatic footwork only: without it you need them to walk. */
  meaning(serving) {
    const k = this.keys, coming = this.s.autoFoot && !serving && this.planT >= 0;
    for (const i of ['fwd', 'back']) { if (k[i] && !this.down[i]) this.role[i] = coming; else if (!k[i]) this.role[i] = false; this.down[i] = k[i]; }
    this.meant = (this.role.fwd ? 1 : 0) - (this.role.back ? 1 : 0);
  }
  /** A backhand brushed up and outward: 1 if the stroke is one. Over the table that is a banana flick. */
  banana(kind, side) { return kind === 'top' && !this.fh && side * this.hand > 0.6 ? 1 : 0; }
  /** The stroke with W or S in it: pressed forward, or taken short. False if this ball cannot be played like that, and then it is an ordinary stroke. */
  mean(ball, kind, u, near, side, goal, sh, off) {
    const w = this.w, under = clamp(-ball.wx / 200, 0, 1), sm = this.most(kind, near);
    if (this.meant > 0) {
      const M = MEANT.press, up = lerp(M[kind][0], M[kind][1], under), n = this.banana(kind, side) * near, S = kind === 'back' ? lerp(3.2, M.S, u) : 1.3 + (sm * lerp(1 - near * SHORT[kind] * M.near, M.banana.power, n) - 1.3) * u;
      return solvePress(ball, w, -1, S, kind === 'back' ? [up, up + 0.25, up - 0.25] : n > 0.3 ? [up - 0.05, up + 0.05, up + 0.12, up + 0.19] : [up, up - 0.14, up + 0.14], side * lerp(1, 0.5, near), goal, M.deep, M.spin[kind] + (kind === 'top' ? lerp(0.3, M.banana.spin, n) * near : 0), sh, off);
    }
    const M = MEANT.short, loop = kind === 'top', [a, b] = loop ? M.loop : M.deep, S = loop ? 1.3 + (sm * (1 - near * SHORT.top) * 0.75 - 1.3) * u : lerp(M.S[0], M.S[1], u);
    return solveShort(ball, w, -1, S, M[kind], side, goal, lerp(a, b, u), loop ? 1.2 : kind === 'back' ? -1 : 0, sh, off);
  }
  /** Resolve contact. ball sits at the contact point. off: signed distance from blade centre. */
  strikeBall(ball, off) {
    const sh = this.shot, H = this.how, L = this.last, m = this.pf; this.plan(ball, off, m, sh);
    L.early = this.peak > 0.9 && !this.hi ? this.now - this.peakT : 0; L.when = this.timing; L.load = this.load;
    { const [clean, far] = H.meant > 0 && !this.banana(H.kind, H.side) ? this.assist.told : [TOUCH.centre, TOUCH.off], o = Math.abs(off); L.touch = o > far ? 'off' : L.early > TOUCH.early ? 'early' : L.when < -TOUCH.late ? 'late' : o <= clean ? 'centre' : ''; }
    this.apply(ball, sh, sh.ph + H.twist, H.slack);
    L.serve = false; L.kind = H.kind; L.S = sh.S; L.status = sh.status; L.asked = H.asked; L.off = off; L.power = H.u; L.swing = m; L.side = H.side; L.lob = H.lob; L.meant = H.meant;
    this.usual += (clamp(m, 0.6, 6) - this.usual) * 0.3; this.pf *= 0.3; this.load = 0;
    this.clearPlan();
  }
  /** Works the serve out. wait: seconds from your push to the hit. */
  planServe(ball, wait, sh) {
    const kind = this.kind(), G = this.gift, A = this.assist, H = this.how;
    const u = this.powerCurve(this.serveF * 0.9);
    const { ratio, tx } = this.aim(0, 2);
    const S = lerp((kind === 'flat' ? 3.8 : kind === 'back' ? 7.7 : 5) * (0.5 + 0.5 * G.serve), (kind === 'flat' ? 6.6 : 10.5) * G.serve, u), side = this.serveBrush() * G.cut;
    const beta = (kind === 'top' ? 18 : kind === 'back' ? -30 : 2) * D;
    const tp = kind === 'back' ? lerp(0.42, 1.0, u) : lerp(0.62, 1.16, u);
    const to = 0.63 * Math.tanh((tx + ball.x * 0.2) / 0.63);
    // from beside the table some corners cannot be reached with a bounce on your own side first: then it goes as near to there as it can, with a little less side
    for (let i = 0; i < 6; i++) { solveServe(ball, -1, S, beta, side * (1 - i * 0.17), to + (-0.35 * Math.sign(ball.x) - to) * Math.max(0, i - 2) / 3, tp, 5, 3 * u * u, sh, Math.abs(side) > 0.3 ? 6 : 2, kind === 'back' ? 1 : kind === 'top' ? 0.4 : 0); if (sh.status === 'ok') break; }
    // a serve is a touch shot. Push well before the ball is down and the blade has opened by the time it is there: long. Push too late and it
    // is still closed: into the net. The harder and the more spin, the finer the timing. Nothing here is luck
    // (brushed thin, a small angle does more, so there is less of it with a button held)
    const late = wait < SERVE_OK[0] ? (wait - SERVE_OK[0]) / 0.05 : wait > SERVE_OK[1] ? Math.min(1, (wait - SERVE_OK[1]) / 0.16) : 0;
    const wild = Math.max(0, u - 0.8) * 0.5;                                  // flat out, the blade is no longer under control
    H.late = late; sh.th += A.serveRisk * (kind === 'back' ? 0.45 : kind === 'top' ? 0.7 : 1) * ((late > 0 ? late * (0.07 + 0.1 * u * u) : late * (0.6 + 0.3 * u)) + wild);
    H.kind = kind; H.u = u; H.side = side;
  }
  serveBall(ball) {
    const sh = this.shot, H = this.how, L = this.last;
    this.pre.on = this.pre.serve = false; this.planServe(ball, this.serveWait, sh); this.apply(ball, sh, sh.ph, 0.5 * this.assist.serveRisk * this.serveAt.off);
    L.serve = true; L.touch = ''; L.early = 0; L.kind = H.kind; L.S = sh.S; L.status = sh.status; L.asked = sh.status; L.off = 0; L.power = H.u; L.swing = this.serveF; L.side = H.side; L.late = this.assist.serveRisk ? H.late : 0; L.lob = false;
    this.pf = 0; this.serveF = 0;
    this.clearPlan();
  }
  apply(ball, sh, ph, off) {
    const c = Math.cos(sh.th), nx = c * Math.sin(ph), ny = Math.sin(sh.th), nz = -c * Math.cos(ph);
    const an = this.anim;
    an.t = 0; an.nx = nx; an.ny = ny; an.nz = nz; an.vx = sh.vx; an.vy = sh.vy; an.vz = sh.vz;
    an.hx = ball.x; an.hy = ball.y; an.hz = ball.z; an.fh = this.fh;
    racketHit(ball, nx, ny, nz, sh.vx, sh.vy, sh.vz, off);
    this.ay = ball.y;
    this.hits++;
  }
}
