// ITTF scoring and rally rules. Side 0 = human (z > 0), side 1 = robot (z < 0).
export class Match {
  constructor({ bestOf = 3, practice = false, solo = false, firstServer = 0 } = {}) {
    this.bestOf = bestOf; this.practice = practice || solo; this.solo = solo; this.firstServer = firstServer;
    this.games = [0, 0]; this.score = [0, 0]; this.history = [];
    this.over = false; this.winner = -1;
    this.resetRally();
  }
  get server() {
    if (this.solo) return 0;                 // serve practice: nobody else is there
    if (this.practice) return 1;
    const a = this.score[0], b = this.score[1], n = a + b;
    const turn = a >= 10 && b >= 10 ? n % 2 : Math.floor(n / 2) % 2;
    return (this.firstServer + this.history.length + turn) % 2;
  }
  resetRally() {
    this.phase = 'idle';      // idle, serveOwn (must hit own side), serveOpp (must hit far side), live
    this.hitter = -1; this.bounced = false; this.net = false; this.shots = 0;
    this.result = null;
  }
  end(winner, reason, by) {
    if (!this.result) this.result = { winner, reason, by, let: false };
  }
  canHit(side) {
    return !this.result && this.phase === 'live' && this.hitter !== side && this.bounced;
  }
  onServe(side) { this.phase = 'serveOwn'; this.hitter = side; this.bounced = false; this.net = false; this.shots = 1; }
  /** Played straight over the net, not a serve: a ball fed to you in practice. */
  onFeed(side) { this.phase = 'live'; this.hitter = side; this.bounced = false; this.net = false; this.shots = 1; }
  onHit(side) { this.hitter = side; this.bounced = false; this.net = false; this.shots++; }
  onNet() { this.net = true; }
  onTable(side) {
    if (this.result) return;
    const h = this.hitter, o = 1 - h;
    if (this.phase === 'serveOwn') {
      if (side === h) this.phase = 'serveOpp'; else this.end(o, 'serve', h);
    } else if (this.phase === 'serveOpp') {
      if (side !== o) this.end(o, 'serve', h);
      else if (this.net) this.result = { winner: -1, reason: 'let', by: h, let: true };
      else { this.phase = 'live'; this.bounced = true; }
    } else if (this.phase === 'live') {
      if (!this.bounced) {
        if (side === h) this.end(o, this.net ? 'net' : 'short', h); else this.bounced = true;
      } else this.end(h, 'winner', h);     // second bounce, or it spun back over the net untouched
    }
  }
  /** Floor, barrier, or side of the table. */
  onOut() {
    if (this.result) return;
    const h = this.hitter, o = 1 - h;
    if (this.phase === 'serveOwn' || this.phase === 'serveOpp') this.end(o, 'serve', h);
    else if (this.phase === 'live') {
      if (this.bounced) this.end(h, 'winner', h);
      else this.end(o, this.net ? 'net' : 'out', h);
    }
  }
  /** Apply the finished rally. Returns 'let', 'point', 'game' or 'match'. */
  apply() {
    const r = this.result;
    if (!r || r.let) return 'let';
    if (this.practice) { this.score[r.winner]++; return 'point'; }
    this.score[r.winner]++;
    const a = this.score[0], b = this.score[1];
    if (Math.max(a, b) >= 11 && Math.abs(a - b) >= 2) {
      const w = a > b ? 0 : 1;
      this.games[w]++;
      this.history.push([a, b]);
      if (this.games[w] > this.bestOf / 2) { this.over = true; this.winner = w; return 'match'; }
      return 'game';
    }
    return 'point';
  }
  nextGame() { this.score[0] = 0; this.score[1] = 0; }
  /** 'game' or 'match' if someone is one rally from winning it, plus who. */
  pressure() {
    if (this.practice || this.over) return null;
    for (let s = 0; s < 2; s++) {
      const a = this.score[s], b = this.score[1 - s];
      if (a >= 10 && a > b) return { side: s, kind: this.games[s] + 1 > this.bestOf / 2 ? 'match' : 'game' };
    }
    return null;
  }
}
