// The mouse on the screen: where your hand has just been, how fast, and which buttons and keys you hold.
import { COUNT_M } from './player.js';
const PAST = 0.75;                   // seconds of the way you see
const SCALE = 330, HOME = 0.34;      // pixels for each metre your hand moves the racket, and how quickly the picture comes after the mouse, in seconds
const LINGER = 0.22;                 // seconds a key that was only tapped still shows
const FAST = 2.2;                    // m/s: a movement this fast is a swing, in the colour of the button
const COLOUR = ['#ffffff', '#ff7a33', '#5aa2ee'], CAPS = [['fwd', 'W'], ['left', 'A'], ['back', 'S'], ['right', 'D'], ['sideL', 'Q'], ['sideR', 'E'], ['R', 'R'], ['Space', '']];
export const PAD_W = 176, PAD_H = 128;

export class Pad {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.reset(); }
  reset() { this.x = this.y = this.cx = this.cy = this.t = this.dx = this.dy = 0; this.way = []; this.seen = {}; this.last = [0, 0]; }
  /** Mouse counts since the last picture. */
  move(dx, dy, sens) { this.dx += dx * COUNT_M * sens; this.dy += dy * COUNT_M * sens; }
  tap(key) { this.seen[key] = this.t; }
  /** dt: real seconds. keys: Player.keys. left, right: the buttons. */
  draw(dt, keys, left, right) {
    const g = this.g, r = Math.min(3, window.devicePixelRatio || 1) * (this.zoom || 1), W = PAD_W, H = PAD_H; if (this.c.width !== Math.round(W * r)) { this.c.width = Math.round(W * r); this.c.height = Math.round(H * r); }
    this.t += dt; this.x += this.dx; this.y += this.dy; const v = dt > 0 ? Math.hypot(this.dx, this.dy) / dt : 0; this.dx = this.dy = 0;
    const k = 1 - Math.exp(-dt / HOME); this.cx += (this.x - this.cx) * k; this.cy += (this.y - this.cy) * k;
    this.way.push({ x: this.x, y: this.y, t: this.t, v }); while (this.way.length && this.t - this.way[0].t > PAST) this.way.shift();
    if (left) this.last[0] = this.t; if (right) this.last[1] = this.t; const btn = left || right ? (left ? 1 : 2) : 0;
    g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H); g.fillStyle = this.solid ? '#0d1317' : 'rgba(13,19,23,.62)'; g.beginPath(); g.roundRect(0, 0, W, H, 8); g.fill();
    // nothing leaves the pad, however far the hand goes
    const mx = 62, my = H / 2, px = x => mx + 44 * Math.tanh((x - this.cx) * SCALE / 44), py = y => my + 38 * Math.tanh((y - this.cy) * SCALE / 38);
    g.lineCap = 'round'; for (let i = 1; i < this.way.length; i++) { const a = this.way[i - 1], b = this.way[i], age = 1 - (this.t - b.t) / PAST, hard = Math.min(1, b.v / FAST); g.strokeStyle = hard > 0.5 ? COLOUR[btn || this.way.btn || 0] : '#a9b6bc'; g.globalAlpha = age * (0.35 + 0.65 * hard); g.lineWidth = 2 + 3.5 * hard; g.beginPath(); g.moveTo(px(a.x), py(a.y)); g.lineTo(px(b.x), py(b.y)); g.stroke(); }
    if (btn) this.way.btn = btn; else if (this.t - Math.max(...this.last) > PAST) this.way.btn = 0; g.globalAlpha = 1;
    this.mouse(px(this.x), py(this.y), left, right);
    for (const n in keys) if (keys[n]) this.seen[n] = this.t; const on = CAPS.filter(([n]) => this.seen[n] !== undefined && this.t - this.seen[n] <= LINGER);
    on.forEach(([n, s], i) => { const w = 26, X = W - 12 - w, Y = H / 2 - on.length * 15 + i * 30 + 2; g.fillStyle = '#eef2f3'; g.beginPath(); g.roundRect(n === 'Space' ? X - 14 : X, Y, n === 'Space' ? w + 14 : w, 26, 5); g.fill(); g.fillStyle = '#0d1317'; if (n === 'Space') { g.fillRect(X - 6, Y + 16, 24, 2.5); g.fillRect(X - 6, Y + 11, 2.5, 7); g.fillRect(X + 15.5, Y + 11, 2.5, 7); } else { g.font = '700 16px Bahnschrift,"Segoe UI",system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, X + w / 2, Y + 14); } });
  }
  mouse(x, y, left, right) {
    const g = this.g, w = 24, h = 36; g.save(); g.translate(x - w / 2, y - h / 2); g.beginPath(); g.roundRect(0, 0, w, h, 11); g.fillStyle = '#1c262c'; g.fill(); g.save(); g.clip();
    if (left) { g.fillStyle = COLOUR[1]; g.fillRect(0, 0, w / 2, 15); } if (right) { g.fillStyle = COLOUR[2]; g.fillRect(w / 2, 0, w / 2, 15); } g.restore();
    g.strokeStyle = '#eef2f3'; g.lineWidth = 1.6; g.stroke(); g.beginPath(); g.moveTo(0.5, 15); g.lineTo(w - 0.5, 15); g.moveTo(w / 2, 0.5); g.lineTo(w / 2, 15); g.stroke(); g.restore();
  }
}
