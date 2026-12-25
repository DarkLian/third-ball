// Game simulation: fixed 1 ms steps, no rendering, no DOM. Runs identically in the browser and in Node tests.
import { makeBall, copyBall, stepBall, Trajectory, hit, EV_TABLE, EV_NET, EV_FLOOR, EV_SIDE, EV_WALL } from './physics.js';
import { Player } from './player.js';
import { Robot } from './ai.js';
import { Match } from './match.js';
import { FEEDS, PLACES, ANYWHERE, feedOf } from './feeds.js';

export const STEP = 0.001;
const HOLD = 0.84, THROW = 2.84;       // your own ball: held low, just above the table, and thrown up about 40 cm
const LOWEST = 0.86;                 // how far the thrown ball can drop and still be served
const MISSED = 0.55;                 // your swing missed the thrown ball: seconds until you hold it again
const LIFT = 0.13;                    // your hand dips and comes up with the ball before it lets go
const ROBOT_REACH = 0.125;
const LATE = [0.04, 0.15];             // a push that comes this many seconds after the ball has met your paddle was meant for it, and came late

export class World {
  constructor(settings, level, matchOpts = {}) {
    this.settings = settings;
    this.level = level;
    this.ball = makeBall();
    this.tr = new Trajectory();
    this.player = new Player(settings);
    this.foe = new Robot(level, -1);
    this.solo = !!matchOpts.solo;          // serve practice: you, the table and one serve after another. No opponent
    this.drill = matchOpts.drill ? { ball: 'easy', place: 2, pace: 1, on: false, ...matchOpts.drill } : null;      // practice returns: the ball you chose, again and again. on: your opponent plays the rally out
    this.fed = null;                       // the ball being played to you: { kind, place, pace }
    this.near = null;                      // optional robot on the human side (tests, demo mode)
    this.match = new Match(matchOpts);
    this.events = [];
    this.time = 0;
    this.stats = { longest: 0, fastest: [0, 0], topSpin: [0, 0], winners: [0, 0], errors: [0, 0], aces: [0, 0], points: 0, rallySum: 0 };
    this.outcome = null;
    this.startPoint();
  }
  emit(type, data) { this.events.push(Object.assign({ type, x: this.ball.x, y: this.ball.y, z: this.ball.z, t: this.time }, data)); }

  startPoint() {
    this.match.resetRally();
    this.state = 'ready'; this.stateT = 0;
    this.server = this.match.server;
    this.player.clearPlan(); this.player.tossX = this.player.held = null; this.player.armT = 0; this.foe.relax(); if (this.near) this.near.relax();
    this.serveDelay = 0.85 + Math.random() * 0.5;
    this.touched = this.player.after = null; this.lateBy = 0; this.wantToss = false; this.lift = 0; this.tossVisible = true;
    this.outcome = null; this.short = false;
    this.foe.newPoint(); if (this.near) this.near.newPoint();
    this.foe.sv.on = false; if (this.near) this.near.sv.on = false;
    const srv = this.server === 1 ? this.foe : this.near; if (srv) { if (this.drill && srv === this.foe) this.feed(); else srv.prepareServe(); }
    if (this.server === 0 && !this.near) this.player.startServe();
    this.holdBall();
    this.emit('ready', { server: this.server });
  }
  /** Practice returns: your opponent gets ready to play the ball you chose. */
  feed() {
    const d = this.drill, pick = n => Math.floor(Math.random() * n), kind = feedOf(d.ball) || FEEDS[pick(FEEDS.length)], place = d.place === ANYWHERE ? pick(PLACES.length) : d.place;
    this.fed = { kind, place, pace: d.pace }; this.serveDelay = 0.5; this.foe.prepareFeed(kind, place, d.pace);
  }
  /** Change what you get. It counts from the next ball that has not been tossed yet. */
  choose(o) { Object.assign(this.drill, o); if (this.state === 'ready' && ('ball' in o || 'place' in o || 'pace' in o)) { this.stateT = 0; this.feed(); } }
  /** Practice returns without a rally: your opponent leaves your ball alone. */
  get still() { return !!this.drill && !this.drill.on; }
  holdBall() {
    const b = this.ball;
    b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0;
    if (this.server === 0) {
      const p = this.near || this.player;
      b.x = p.held ?? Math.max(-0.85, Math.min(0.85, p.x)); b.y = this.near ? 0.97 : HOLD; b.z = this.near ? 1.56 : p.serveZ;
    } else { b.x = this.foe.x; b.y = 0.97; b.z = -1.56; }
  }
  /** R: change between forehand and backhand. */
  flip() { if (!this.near) this.player.flip(this.server === 0 && (this.state === 'ready' || this.state === 'toss'), this.time); }
  /** Space bar. */
  /** Your opponent while they wait for the ball or get ready to serve: whom you would be watching. */
  get winding() {
    if (this.solo || this.near) return null; const m = this.match, f = this.foe;
    return (this.server === 1 && (this.state === 'ready' || this.state === 'toss')) || (this.state === 'rally' && !m.result && m.hitter === 0 && f.strike.valid) ? f : null;
  }
  toss() { if (this.state === 'ready' && this.server === 0 && !this.near) this.wantToss = true; }
  skip() {
    if (this.drill && this.state === 'rally') { this.startPoint(); return; }      // enough of this one: it does not count
    if (this.drill && this.state === 'ready') this.stateT = 99;
    if (this.solo && this.state === 'rally' && this.match.phase === 'live') { this.match.end(0, 'winner', 0); this.finish(); this.stateT = 99; }      // it was in: no need to watch it roll away
    else if (this.state === 'over' && this.stateT > 0.35) this.stateT = 99;
  }

  replan(bounced) {
    const m = this.match;
    this.tr.compute(this.ball, this.time);
    if (m.result || this.solo) return;
    if (m.hitter === 0 && this.still) return;
    if (m.hitter === 0) this.foe.notice(this.tr, this.time, bounced, this.lastHit.speed, this.ball, this.near || this.player);
    else if (this.near) this.near.notice(this.tr, this.time, bounced, this.lastHit.speed, this.ball, this.foe);
    else this.player.setPlan(this.tr, bounced, this.lastHit.speed);
  }

  /** dmx/dmf: mouse motion for this step in metres. */
  step(dmx, dmf) {
    const dt = STEP, b = this.ball, m = this.match, me = this.near || this.player, foe = this.foe;
    this.time += dt; this.stateT += dt;
    const serving = !this.near && this.server === 0 && (this.state === 'ready' || this.state === 'toss');
    if (this.near) this.near.update(dt, this.time); else this.player.update(dt, this.time, dmx, dmf, serving);
    if (!this.solo) foe.update(dt, this.time);
    if (!this.near) { const f = foe.strike; if (this.state === 'rally' && !m.result && m.hitter === 0) { if (f.valid) this.player.expect(f.x, f.y, f.z, m.shots > 1, foe.tell); } else if (this.state === 'ready' || this.state === 'over') this.player.expectNothing(); }

    if (this.state === 'ready') {
      this.holdBall();
      if (this.wantToss) { if (this.player.held === null) this.player.held = b.x; this.lift += dt; this.player.lifting = true; b.y -= 0.045 * Math.sin(Math.PI * Math.min(1, this.lift / LIFT)); }
      const go = this.server === 0 ? (this.near ? this.stateT > this.serveDelay : this.wantToss && this.lift >= LIFT) : this.stateT > this.serveDelay && (!this.drill || Math.abs(foe.x - foe.sv.x) < 0.004);
      if (go) {
        const bot = this.server === 1 ? foe : this.near;
        if (bot) bot.tossBall(b, this.time); else b.vy = THROW;
        this.state = 'toss'; this.stateT = 0; this.wantToss = false; this.lift = 0;
        if (this.server === 0 && !this.near) { this.player.serveF = 0; this.player.tossX = b.x; this.player.armT = 0; this.player.pre.sure = false; this.player.move = this.player.swing = null; this.player.maybe = false; this.player.missed = null; this.player.lifting = false; this.player.cross = 0; }
        this.emit('toss', { side: this.server });
      }
      return;
    }
    if (this.state === 'toss') {
      stepBall(b, dt);
      const mine = this.server === 0 && !this.near;
      if (b.vy < 0 || mine) {
        if (mine) {
          const p = this.player; p.fallIn = (Math.sqrt(b.vy * b.vy + 19.62 * Math.max(0, b.y - p.y)) + b.vy) / 9.81;      // until it can be hit
          // the push starts the swing at once, even while the ball is still going up, and the ball is struck when it has dropped to the height of the racket
          if (p.armT) {
            // time for the ball to drop to the racket. A late push: a little lower, so that the hand is well on its way. No telling yet if this is the push: as low as it can be
            const down = y => (b.y > y || b.vy > 0 ? (Math.sqrt(Math.max(0, b.vy * b.vy + 19.62 * (b.y - y))) + b.vy) / 9.81 : 0);
            const M = p.meet, wait = p.maybe ? down(LOWEST) : Math.max(down(p.y), Math.min(down(LOWEST), p.armT + 0.085 - this.time)), anew = p.pre.stroke !== p.strokes || p.pre.cross !== p.cross;
            if (!p.maybe && wait < 0.17 && (!p.pre.serve || anew || (!p.pre.sure && wait < 0.05))) { p.pre.sure = p.pre.serve && !anew; p.pre.stroke = p.strokes; p.pre.cross = p.cross; p.foreseeServe(b, wait); }
            M.on = true; M.in = wait; M.x = b.x; M.y = b.y + b.vy * wait - 4.905 * wait * wait; M.z = b.z;
            p.aimServe(); if (wait <= 0.0005) { if (p.serveAt.ok) this.serve(0, p); else { p.missServe(b); this.emit('air', { off: p.serveAt.off }); } }
          } else if (p.missed ? p.missed.t > MISSED : b.vy < 0 && b.y < LOWEST - 0.04) {
            p.tossX = p.held = null;
            if (p.assist.lateToss) { this.state = 'ready'; this.stateT = 0; this.emit('catch', {}); }
            else { this.state = 'rally'; m.onServe(0); m.end(1, 'toss', 0); this.finish(); }
          }
        } else { const bot = this.server === 0 ? this.near : foe; if (b.y < bot.sv.h) this.serve(this.server, bot); }
      }
      return;
    }

    if (this.touched) this.carryOn();
    if (this.time < this.lateBy && this.player.push > 1.5 && this.time - this.hitT > LATE[0]) { this.lateBy = 0; if (this.player.last.touch !== 'off') this.player.last.touch = 'late'; this.emit('late', {}); }      // the ball met a paddle that was standing still, and only now you swing
    const pzb = b.z;
    const ev = stepBall(b, dt);
    if (ev) {
      if (ev & EV_NET) { m.onNet(); this.emit('net', { speed: hit.speed }); if (!m.result) this.replanSame(); }
      if (ev & EV_TABLE) {
        const side = hit.z > 0 ? 0 : 1, had = !!m.result;
        this.emit('table', { x: hit.x, y: hit.y, z: hit.z, speed: hit.speed, side });
        const wasLive = m.phase === 'live' && m.bounced;
        m.onTable(side); if (this.still && m.hitter === 0 && m.phase === 'live' && m.bounced) m.end(0, 'winner', 0);      // on the table: a good return
        if (m.result && !had && m.result.reason === 'winner') this.short = true;      // twice on the far side
        if (!m.result && m.phase === 'live' && m.bounced && !wasLive) this.replan(true);
        else if (!m.result) this.replanSame();
        else if (!had) this.tr.compute(b, this.time);
      }
      if (ev & (EV_FLOOR | EV_SIDE | EV_WALL)) {
        if (hit.speed > 0.4 || !(ev & EV_FLOOR)) this.emit(ev & EV_FLOOR ? 'floor' : 'side', { speed: hit.speed });
        m.onOut();
      }
      if (m.result && this.state === 'rally') this.finish();
    }
    if (this.state === 'rally' && !m.result && this.time - this.hitT > 7) { m.onOut(); this.finish(); }   // ball came to rest somewhere
    if (this.state === 'rally' && !m.result) {
      if (m.canHit(0)) this.tryHit(0, me, pzb, 1);
      else if (!this.solo && m.canHit(1)) this.tryHit(1, foe, pzb, -1);
    }
    if (this.state === 'over') {
      if (this.stateT > (this.outcome === 'match' ? (m.result.winner === 1 || this.near ? 5.2 : 3.4) : this.outcome === 'game' ? 3.8 : this.solo || this.still ? 0.7 : 1.7)) {
        if (this.outcome === 'match') { this.state = 'done'; this.emit('matchOver', {}); return; }
        if (this.outcome === 'game') m.nextGame();
        this.startPoint();
      }
    }
  }
  /** Path changed without changing who hits next (net touch, first serve bounce). */
  replanSame() {
    const m = this.match;
    if (m.phase === 'serveOwn' || this.solo || (this.still && m.hitter === 0)) { this.tr.compute(this.ball, this.time); return; }
    this.tr.compute(this.ball, this.time);
    const to = m.hitter === 0 ? this.foe : this.near;
    if (to) { to.tr = this.tr; to.bounced = m.bounced; if (to.thinkAt < 0) to.thinkAt = this.time + to.L.react; }
    else this.player.setPlan(this.tr, m.bounced, this.lastHit.speed);
  }

  /** The ball came off a paddle that was standing still, and now you swing: a moment late, but your swing still catches it and carries it on. */
  carryOn() {
    const T = this.touched, p = this.player, m = this.match, b = this.ball;
    if (m.result || m.hitter !== 0 || m.bounced || (T.at === null && this.time > T.until) || b.z < 0.12) { this.touched = p.after = null; return; }
    if (T.at === null) { if (p.push > 0.7) { T.at = this.time; p.after = b; } return; }      // after: your paddle goes after the ball
    if (p.push < p.pf * 0.98 || this.time - T.at > 0.03) { this.touched = p.after = null; const c = T.ball; b.vx = c.vx; b.vy = c.vy; b.vz = c.vz; b.wx = c.wx; b.wy = c.wy; b.wz = c.wz; p.tardy = true; p.strikeBall(b, T.off); p.tardy = false; if (this.time - this.hitT > LATE[0] && p.last.touch !== 'off') p.last.touch = 'late'; this.lateBy = 0; this.again = (this.again || 0) + 1; this.afterHit(0, p, true); }
  }
  /** Swept racket plane versus ball, both moving. s: +1 near side, -1 far side. */
  tryHit(side, who, pzb, s) {
    const b = this.ball;
    if (who.hi) {      // a high ball you hit when you push, not when it happens to pass the racket
      if (!who.due || this.time < who.due - 1e-6) return;
      const o = who.touches(b.x - who.x, b.y); if (o === null) { this.emit('whiff', { off: who.offCentre(b.x - who.x), up: 0 }); who.due = 0; who.spent = true; if (!who.smash || who.passive) who.lost = true; return; }
      who.strikeBall(b, o); this.match.onHit(side); this.afterHit(side, who); return;
    }
    const r0 = (pzb - who.pz) * s, r1 = (b.z - who.z) * s;
    if (!(r0 < 0 && r1 >= 0)) return;
    if (b.y < 0.2 || b.y > 2.35) return;
    const f = r0 / (r0 - r1);
    const rx = who.px + (who.x - who.px) * f;
    const human = who === this.player;
    let off = b.x - rx;
    if (human) {
      const o = who.touches(off, b.y);
      if (o === null) { this.emit('whiff', { off: who.offCentre(off), up: who.offHeight(b.y) }); return; }
      off = o;
    } else if (Math.abs(off) > ROBOT_REACH) return;
    b.z = who.pz + (who.z - who.pz) * f;
    if (human) { if (who.pf < 1) this.lateBy = this.time + LATE[1]; const late = who.assist.late, was = late && who.pf < 1 ? copyBall(makeBall(), b) : null; who.strikeBall(b, off); if (was) this.touched = { until: this.time + late, at: null, off, ball: was }; } else who.strikeBall(b, off, side === 1 ? (this.near ? this.near.x : this.player.cover) : this.foe.x);
    this.match.onHit(side);
    this.afterHit(side, who);
  }
  serve(side, who) {
    this.state = 'rally'; this.stateT = 0;
    this.player.serveWait = this.player.armT ? this.time - this.player.armT : 0.1;
    this.player.tossX = this.player.held = null; this.player.armT = 0; this.player.waiting = false;      // at once: a frame drawn right now already shows the hit
    who.serveBall(this.ball);
    if (side === 1 && this.drill && !this.fed.kind.serve) this.match.onFeed(side); else this.match.onServe(side);
    this.afterHit(side, who);
  }
  /** again: the same touch, carried on by a late swing. */
  afterHit(side, who, again = false) {
    this.hitT = this.time;
    const b = this.ball, st = this.stats;
    const speed = Math.hypot(b.vx, b.vy, b.vz), spin = Math.hypot(b.wx, b.wy, b.wz) / (2 * Math.PI);
    if (speed > st.fastest[side]) st.fastest[side] = speed;
    if (spin > st.topSpin[side]) st.topSpin[side] = spin;
    this.lastHit = { side, speed, spin, kind: who.last.kind, top: side === 0 ? -b.wx : b.wx, wy: b.wy };
    this.emit('racket', { side, speed, spin, kind: who.last.kind, S: who.last.S, touch: who === this.player ? who.last.touch : '', off: who === this.player ? who.last.off : 0, trick: who === this.player ? (who.last.lob ? 'lob' : '') : who.last.trick, shot: who.last.shot, shots: this.match.shots, again });
    this.replan(false);
  }
  finish() {
    const m = this.match, r = m.result, st = this.stats;
    this.state = 'over'; this.stateT = 0;
    this.player.clearPlan(); this.foe.relax(); if (this.near) this.near.relax();
    this.outcome = m.apply();
    if (!r.let) {
      st.points++; st.rallySum += m.shots;
      if (m.shots > st.longest) st.longest = m.shots;
      if (r.reason === 'winner') { st.winners[r.winner]++; if (m.shots === 1) st.aces[r.winner]++; } else st.errors[r.by]++;
    }
    this.emit('point', { result: r, outcome: this.outcome, shots: m.shots });
  }
}
