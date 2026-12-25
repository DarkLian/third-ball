// What an opponent does when the ball is not in play: a dance for a game or a match, a fist, a hop or a shrug after a point, and small things while they wait.
// It is only a picture: RobotFigure lays it over their own movements, and nothing of it reaches the ball, the paddle that hits it or how they play.
//
// Places are in metres in the frame of the trunk: x to the free side (the racket side is below 0), y up from the hips, z ahead. The shoulders are at (-0.2, 0.44, 0) and (0.2, 0.44, 0), the head at 0.67.
const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, mix = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), sm = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
const between = (t, a, b, e = 0.18) => sm((t - a) / e) * (1 - sm((t - b) / e));      // 1 from a to b, with soft edges
const hit = u => { u -= Math.floor(u); return Math.exp(-5 * u) * Math.min(1, u * 14); };      // a beat: quickly there, slowly gone
const snap = u => { const i = Math.floor(u); return i + sm((u - i) * 3.2); };            // from one count to the next and then standing still, as machines do

/** Everything a pose says. rw, lw: how much of the racket arm and of the free arm it takes over. wide: elbows out to the sides instead of hanging. lft, rft: toes up, or below 0 the heel. */
export const blank = () => ({ low: 0.06, lean: 0.1, side: 0, twist: 0, sx: 0, sz: 0, gx: 0, gz: 0, hop: 0, whirl: 0, rx: -0.3, ry: 0.1, rz: 0.25, tx: 0, ty: 0.6, tz: 0.8, roll: 0, rw: 0, lx: 0.3, ly: 0.1, lz: 0.25, lw: 0, nod: 0, no: 0, tilt: 0, spin: 0, you: 0, eyes: 1.2, lfx: 0, lfy: 0, lfz: 0, rfx: 0, rfy: 0, rfz: 0, lft: 0, rft: 0, slide: 0, fist: 0, wide: 0, pulse: 0 });
const racket = (o, x, y, z, tx = 0, ty = 1, tz = 0.2) => { o.rw = 1; o.rx = x; o.ry = y; o.rz = z; o.tx = tx; o.ty = ty; o.tz = tz; };
const free = (o, x, y, z) => { o.lw = 1; o.lx = x; o.ly = y; o.lz = z; };

/**
 * One dance for each of them, after celebrations that everybody knows. Not copied step by step, but you should see which one it is. b: beats since it began. All of them go on for as long as you like, and the first few beats already show
 * what it is, because after a game there is no time for more.
 */
export const DANCES = {
  // Pip, the keen amateur. After the Griddy (Allen Davis, then Justin Jefferson): heels tap in turn, arms swing back and forth, and then the goggles
  pip: { name: 'the Griddy', bpm: 144, f(o, b) { const u = b % 1, l = Math.floor(b) % 2, k = sin(u * Math.PI) ** 0.7, w = sin(b * Math.PI / 2 + 0.6), gog = between(b % 14, 8, 13, 0.8);
    o.low = 0.12 - 0.03 * k; o.lean = 0.16; o.hop = 0.03 * k; if (l) { o.lfz = 0.24 * k; o.lft = 0.75 * k; } else { o.rfz = 0.24 * k; o.rft = 0.75 * k; } o.twist = 0.16 * w * (1 - gog); o.side = 0.05 * w;
    const a = (x, y, z, X, Y, Z) => [mix(x, X, gog), mix(y, Y, gog), mix(z, Z, gog)]; racket(o, ...a(-0.33, 0.1 + 0.05 * abs(w), 0.12 + 0.26 * w, -0.15, 0.6, 0.2), -0.2 - 0.5 * gog, 0.3 + 0.7 * gog, 1 - 0.8 * gog); free(o, ...a(0.33, 0.1 + 0.05 * abs(w), 0.12 - 0.26 * w, 0.11, 0.62, 0.2)); o.wide = gog; o.fist = 1; o.nod = 0.1 + 0.08 * k; o.eyes = 1.7; } },
  // Dexter, the steady blocker. After Peter Crouch's robot: everything goes from count to count and stops dead
  dexter: { name: 'the Robot', bpm: 112, rate: 48, f(o, b) { const c = snap(b), k = Math.floor(b) % 4, up = [1, 0, 1, 0][k], pr = [0, 1, 0, 1][k], e = sm((b % 1) * 3.2), a = up * e + pr * (1 - e), A = 1 - a;
    o.wide = 1; o.lean = 0; o.twist = 0.5 * (floorTri(c)); o.low = 0.05 + 0.03 * a; racket(o, -0.42, 0.44 + 0.24 * (2 * a - 1), 0.1 + 0.06 * A, 0, 2 * a - 1, 0.35); free(o, 0.42, 0.44 + 0.24 * (2 * A - 1), 0.16); o.no = -0.7 * floorTri(c); o.eyes = 1.3; o.sx = 0.03 * floorTri(c); } },
  // Mira, the defender. After Roger Milla at the corner flag, Italy 1990: the hips do it all, at the corner of the table
  mira: { name: 'the corner-flag Makossa', bpm: 118, f(o, b) { const h = sin(b * TAU), s = sin(b * Math.PI / 4), t = b % 16, up = sm((sin(b * Math.PI / 8) + 0.3) * 2);
    o.sx = 0.085 * h; o.side = -0.17 * h; o.twist = 0.22 * sin(b * TAU + 1.2) + 0.2 * s; o.low = 0.11 + 0.02 * cos(b * TAU * 2); o.lean = -0.05; o.sz = 0.03 * cos(b * TAU); racket(o, mix(-0.36, -0.4, up), mix(0.22, 0.74, up), mix(0.2, 0.1, up) + 0.03 * h, -0.3, mix(0.5, 1, up), 0.3); free(o, 0.06, 0.13 + 0.015 * h, 0.17); o.gx = 0.1 * s; o.tilt = 0.12 * h; o.nod = -0.08; o.whirl = t > 11 ? TAU * sm((t - 11) / 5) : 0; o.eyes = 1.6; } },
  // Viktor, the power looper. After Cristiano Ronaldo's Siu: turns away, jumps, comes round in the air, and lands wide with both arms flung down. Then the strongman
  viktor: { name: 'the Siu', bpm: 104, f(o, b) { const t = b % 14, away = sm((t - 0.1) / 1.5), dip = between(t, 1.7, 2.5, 0.35), u = clamp((t - 2.7) / 1.15, 0, 1), land = sm((t - 3.55) / 0.3), hold = land * (1 - sm((t - 7.2) / 0.6)), flex = sm((t - 7.4) / 0.6), shake = hold * hit((t - 3.8) / 3.4);
    o.whirl = t < 13.9 ? Math.PI * away + Math.PI * sm(u) : 0; o.hop = 0.36 * 4 * u * (1 - u); o.low = 0.06 + 0.15 * dip + 0.12 * shake + 0.06 * hold; o.lean = 0.02 + 0.24 * dip - 0.1 * hold; const air = sin(u * Math.PI);
    const c = flex * sm(1.25 - 1.5 * abs((t % 2) - 1)); let x = 0.3 + 0.1 * air, y = 0.05 + 0.85 * air - 0.14 * dip, z = 0.12 - 0.3 * dip; x = mix(x, 0.4, hold); y = mix(y, -0.02, hold); z = mix(z, -0.1, hold); x = mix(x, 0.6 - 0.23 * c, flex); y = mix(y, 0.36 + 0.32 * c, flex); z = mix(z, 0.14, flex);
    racket(o, -x, y, z, mix(-0.4, -0.6 + 1.1 * c, flex), mix(air > 0.3 ? 1 : -0.5, 0.3 + 0.7 * c, flex), 0.3); free(o, x, y, z); o.fist = Math.max(hold, c); o.lfx = 0.1 * hold; o.rfx = -0.1 * hold; o.nod = -0.22 * hold + 0.1 * dip; o.eyes = 1.1 + 0.6 * hold; } },
  // Sora, who serves out of a squat. After Gangnam Style (PSY): rides with crossed wrists, then swings the lasso
  sora: { name: 'Gangnam Style', bpm: 132, f(o, b) { const u = b % 1, k = sin(u * Math.PI) ** 0.8, n = Math.floor(b) % 8, l = [1, 0, 1, 1, 0, 1, 0, 0][n], las = between(b % 16, 8, 15.3, 0.6), p = b * TAU, bob = 0.045 * sin(p);
    o.low = 0.2 - 0.05 * k; o.hop = 0.045 * k; o.lean = 0.06; o.side = (l ? -0.06 : 0.06) * k; if (l) { o.lfy = 0.15 * k; o.lfz = 0.08 * k; } else { o.rfy = 0.15 * k; o.rfz = 0.08 * k; }
    racket(o, mix(0.02, -0.24 + 0.1 * cos(p), las), mix(0.29 + bob, 0.84, las), mix(0.31, 0.08 + 0.12 * sin(p), las), mix(0.75, 0.5 * cos(p), las), 0.6, mix(0.3, 0.5 * sin(p), las)); free(o, mix(-0.03, 0.02, las), mix(0.25 + bob, 0.4, las), mix(0.27, 0.24, las)); o.twist = 0.12 * sin(b * Math.PI / 2); o.nod = 0.1 * k; o.eyes = 1.6; } },
  // Zenith, the champion. After Usain Bolt's To Di World: leans back, one arm drawn, both pointing at the sky. Then Saturday Night Fever, finger to the ceiling
  zenith: { name: 'To Di World', bpm: 112, f(o, b) { const t = b % 18, bolt = between(t, 0.7, 8, 0.7), pull = bolt * 0.05 * sin(b * Math.PI), a = sm(((b % 2) < 1 ? (b % 2) : 2 - (b % 2)) * 1.7), v = 2 * a - 1;
    racket(o, mix(-0.12 - 0.36 * a, -0.09 - pull, bolt), mix(0.12 + 0.74 * a, 0.52 - pull * 0.6, bolt), mix(0.28 - 0.14 * a, 0.2, bolt), mix(-0.6 * v, 0.8, bolt), mix(v, 0.6, bolt), 0.2); free(o, mix(0.2, 0.52, bolt), mix(0.06, 0.8, bolt), mix(0.05, 0.12, bolt));
    o.sx = mix(-0.08 * v, -0.05, bolt); o.side = mix(0.14 * v, 0.27 + pull, bolt); o.twist = mix(-0.3 * v, 0.3, bolt); o.no = mix(-0.5 * v, 0.45, bolt); o.nod = mix(-0.25 * a, -0.35, bolt); o.low = mix(0.09 + 0.03 * abs(sin(b * Math.PI)), 0.1, bolt); o.lean = mix(0, -0.12, bolt); o.lfx = 0.07 * bolt; o.wide = bolt * 0.6; o.whirl = t > 14.5 ? TAU * sm((t - 14.5) / 3.3) : 0; o.eyes = 1.4; } },
  // Axiom, the real robot. After Michael Jackson's moonwalk: side-on, one foot flat and sliding back, the other up on its toes, and they change. Then a spin, and a head that goes all the way round
  axiom: { name: 'the Moonwalk', bpm: 108, rate: 36, f(o, b) { const t = b % 20, side = sm(t / 1.4), go = clamp((t - 1.3) / 7.4, 0, 1), on = between(t, 1.2, 8.7, 0.3), f = floorTri(b * 2 + 1), l = Math.floor(b + 0.5) % 2, back = sm((t - 13) / 4);
    o.whirl = t < 19.9 ? Math.PI / 2 * side + 1.5 * Math.PI * sm((t - 9) / 1.6) : 0; o.gz = -0.62 * go * (1 - sm((t - 9) / 1.6)); o.gx = -0.62 * sm((t - 9) / 1.6) * (1 - back); o.slide = t > 1.2 && t < 10.8 ? 1 : 0;
    o.lfz = 0.13 * f * on; o.rfz = -0.13 * f * on; if (l) { o.lft = -0.65 * on; o.lfy = 0.035 * on; } else { o.rft = -0.65 * on; o.rfy = 0.035 * on; } o.low = 0.07; o.lean = 0.1 * on; const w = sin(b * Math.PI);
    racket(o, -0.3, mix(0.3, 0.1, on), mix(0.28, 0.2 + 0.1 * w, on), 0, mix(1, 0.1, on), 0.6); free(o, mix(0.3, 0.12, on), mix(0.3, 0.6, on), mix(0.28, 0.2, on)); o.nod = 0.22 * on; o.spin = t > 11.5 && t < 15 ? TAU * sm((t - 11.5) / 3.5) : 0; o.twist = t > 15 ? 0.6 * floorTri(snap(b)) * between(t, 15, 19, 0.4) : 0; o.eyes = 1 + 0.5 * hit(b); } },
};
/** 1, 0, -1, 0 and so on, with the way between them. */
function floorTri(c) { const u = ((c % 4) + 4) % 4; return u < 2 ? 1 - u : u - 3; }

/** Short ones. t: seconds since they began, k: 0 to 1, how much there is to be glad or sorry about. */
export const MOODS = {
  // won
  fist: { len: 1.15, f(o, t, k) { const p = t < 0.62 ? hit(clamp(t / 0.62, 0, 0.999)) : hit(clamp((t - 0.62) / 0.6, 0, 0.999)); free(o, 0.22, 0.34 + 0.12 * p, 0.3 - 0.07 * p); o.fist = 1; o.low = 0.1 + 0.08 * p * (0.6 + k); o.lean = 0.16 + 0.1 * p; o.nod = 0.2 * p; o.twist = 0.2; o.you = 1; o.eyes = 1.6; } },
  arms: { len: 1.2, f(o, t, k) { const p = sm(t / 0.25), w = sin(t * 13) * 0.05; racket(o, -0.32 + w, 0.4 + 0.44 * p, 0.12, -0.3, 1, 0.1); free(o, 0.32 + w, 0.4 + 0.44 * p, 0.12); o.lean = -0.02; o.low = 0.03; o.nod = -0.12; o.hop = k > 0.4 ? 0.1 * Math.max(0, sin((t - 0.25) * 9)) * (t < 0.95 && t > 0.25 ? 1 : 0) : 0; o.eyes = 1.7; } },
  hops: { len: 1.1, f(o, t) { const u = (t / 0.36) % 1, on = t < 1.08 ? 1 : 0; o.hop = on * 0.09 * 4 * u * (1 - u); racket(o, -0.22, 0.42, 0.24, 0.2, 1, 0.2); free(o, 0.2, 0.42, 0.26); o.fist = 1; o.lean = 0.05; o.low = 0.1 - 0.05 * 4 * u * (1 - u) * on; o.eyes = 1.7; o.tilt = 0.12 * sin(t * 9); } },
  cool: { len: 1.2, f(o, t) { racket(o, -0.24, 0.36, 0.34, 0.1, 1, 0.25); o.roll = -TAU * 2 * sm(t / 1); o.lean = 0.02; o.low = 0.04; o.nod = 0.22 * between(t, 0.55, 0.75, 0.15); o.side = -0.05; o.you = 1; } },
  point: { len: 1.15, f(o, t) { const p = sm(t / 0.22); racket(o, -0.25, 0.3 + 0.16 * p, 0.25 + 0.27 * p, 0, 0.12, 1); o.twist = -0.25 * p; o.lean = 0.08; o.low = 0.06; o.you = 1; o.nod = 0.12 * hit(clamp(t - 0.35, 0, 0.99) * 1.4); } },
  sky: { len: 1.25, f(o, t) { const p = sm(t / 0.3); racket(o, -0.24, 0.4 + 0.46 * p, 0.2, 0.05, 1, 0.1); free(o, 0.24, 0.4 + 0.46 * p, 0.2); o.lean = -0.06 * p; o.low = 0.03; o.nod = -0.5 * p; o.eyes = 1.4; } },      // after Messi: both hands to the sky
  crossed: { len: 1.25, f(o, t) { const p = sm(t / 0.25); racket(o, 0.1, 0.3, 0.2, 0.7, 0.75, 0.05); free(o, -0.1, 0.24, 0.19); o.lean = -0.06; o.low = 0.04; o.nod = -0.16 * p; o.side = 0.03; o.you = 1; o.eyes = 1; } },      // after Mbappé: arms folded, chin up
  night: { len: 1.3, f(o, t) { const p = sm(t / 0.28); racket(o, -0.27, 0.02, 0.14, 0.1, -0.35, 0.9); free(o, 0.14, 0.4 + 0.2 * p, 0.12); o.tilt = -0.42 * p; o.side = 0.05 * p; o.lean = 0.03; o.low = 0.05; o.you = 1; o.eyes = t > 0.3 ? 0.12 : 1.2; } },      // after Curry: good night
  // lost
  droop: { len: 1.25, f(o, t) { const p = sm(t / 0.4); racket(o, -0.27, -0.03, 0.15, 0.1, -0.35, 0.9); free(o, 0.27, -0.03, 0.14); o.lean = 0.3 * p; o.low = 0.07; o.nod = 0.42 * p; o.no = 0.24 * sin(t * 7.5) * sm((t - 0.2) / 0.2); o.eyes = 0.5; } },
  shrug: { len: 1.2, f(o, t) { const p = between(t, 0.05, 0.8, 0.22); racket(o, -0.38, 0.12 + 0.12 * p, 0.24, -0.7, 0.35, 0.4); free(o, 0.4, 0.12 + 0.13 * p, 0.24); o.lean = 0.02; o.low = 0.05 - 0.02 * p; o.tilt = 0.26 * p; o.you = 1; o.eyes = 0.8; } },
  head: { len: 1.25, f(o, t) { const p = sm(t / 0.3); free(o, 0.13, 0.4 + 0.33 * p, 0.09 + 0.02 * p); o.lean = -0.08 * p; o.nod = -0.38 * p; o.low = 0.05; racket(o, -0.27, 0, 0.14, 0.1, -0.35, 0.9); o.eyes = 0.6; } },
  look: { len: 1.25, f(o, t) { racket(o, -0.12, 0.3, 0.32, 0.35, 0.9, 0.1); o.roll = 0.7 * sin(t * 5); o.nod = 0.35; o.no = -0.2; o.lean = 0.08; o.low = 0.05; free(o, 0.2, 0.22, 0.24); o.eyes = 0.65; } },
  clap: { len: 1.3, f(o, t) { const u = abs(sin(t * 10.5)); racket(o, -0.09, 0.27, 0.31, 0.55, 0.85, 0.15); free(o, 0.09 + 0.11 * u, 0.36 + 0.02 * u, 0.33); o.lean = 0.08; o.low = 0.05; o.nod = 0.14 * between(t, 0.5, 0.75, 0.15); o.you = 1; o.eyes = 1.3; } },
  // the match is over and you won it: a bow, and then they clap for you
  bow: { len: 1e9, f(o, t) { const p = between(t, 0.15, 1.1, 0.4), c = sm((t - 1.6) / 0.3); if (c > 0) { MOODS.clap.f(o, t % 60); const rest = between(t % 6, 3, 5.4, 0.3); o.ly += rest * -0.2; o.lx += rest * 0.12; o.ry -= rest * 0.12; } else { racket(o, -0.26, 0, 0.12, 0, -0.6, 0.5); free(o, 0.26, 0, 0.12); } o.lean = 0.08 + 0.7 * p; o.low = 0.05; o.nod = 0.3 * p + 0.12 * c * between(t % 6, 0.4, 0.7, 0.2); o.you = 1 - p; o.eyes = 1.1; } },
  // while they wait
  hello: { len: 1.7, f(o, t) { free(o, 0.36 + 0.09 * sin(t * 13), 0.74, 0.14); o.lean = 0.02; o.low = 0.05; o.tilt = 0.12; o.you = 1; o.eyes = 1.6; } },
  twirl: { len: 1.1, f(o, t) { racket(o, -0.2, 0.27, 0.31, 0.15, 0.95, 0.3); o.roll = TAU * 2 * sm(t / 0.95); o.lean = 0.2; o.low = 0.11; o.you = 1; } },
  neck: { len: 1.7, f(o, t) { o.tilt = 0.34 * sin(clamp(t / 1.6, 0, 1) * TAU); o.lean = 0.1; o.low = 0.07; o.nod = 0.1; } },
  loosen: { len: 1.4, f(o, t) { const s = sin(t * 17); racket(o, -0.36, 0.08 + 0.025 * s, 0.17, -0.2, -0.7 + 0.25 * s, 0.6); free(o, 0.36, 0.08 - 0.03 * s, 0.17); o.lean = 0.12; o.low = 0.08; o.you = 1; } },
  check: { len: 1.4, f(o, t) { racket(o, -0.14, 0.27, 0.3, 0.4, 0.9, 0.1); free(o, 0.04 + 0.05 * sin(t * 9), 0.36, 0.33); o.nod = 0.3; o.no = -0.12; o.lean = 0.14; o.low = 0.08; } },
};
const WAITING = ['twirl', 'neck', 'loosen', 'check', 'twirl'];
/** Who they are: how much they show, and what they like to do when they win and when they lose a point. */
export const NATURE = {
  pip: { show: 1, won: ['hops', 'arms', 'fist', 'sky'], lost: ['shrug', 'head', 'droop'] }, dexter: { show: 0.8, won: ['fist', 'cool', 'arms'], lost: ['look', 'shrug', 'droop'] }, mira: { show: 0.75, won: ['sky', 'fist', 'cool'], lost: ['look', 'droop', 'shrug'] },
  viktor: { show: 0.95, won: ['fist', 'arms', 'fist'], lost: ['head', 'droop', 'look'] }, sora: { show: 1, won: ['fist', 'night', 'hops'], lost: ['head', 'look', 'shrug'] }, zenith: { show: 0.7, won: ['cool', 'crossed', 'shrug', 'fist'], lost: ['look', 'shrug'] }, axiom: { show: 0.6, won: ['crossed', 'cool', 'point'], lost: ['look'] },
};
const KEYS = Object.keys(blank()).filter(k => k !== 'whirl' && k !== 'spin' && k !== 'roll'), IN = 0.22, OUT = 0.45, BOUNCE = 2.1;

export class Spirit {
  /** seed: their own dice, so that nothing they do changes the match. */
  constructor(seed = 1) { this.o = blank(); this.now = blank(); this.v = {}; this.act = null; this.t = 0; this.w = 0; this.k = 0; this.seed = seed * 7919 + 13; this.was = ''; this.wait = 2; this.last = ''; this.blinkIn = 2; this.shut = 0; this.toes = 0; this.clock = 0; this.points = 0; this.weight = 0; }
  dice() { return (this.seed = (this.seed * 16807) % 2147483647) / 2147483647; }
  pick(list) { const l = list.filter(x => x !== this.last || list.length < 2); return (this.last = l[Math.floor(this.dice() * l.length)]); }
  /** They have won the match: then they come out from behind the table, where you see all of them. */
  get party() { return this.act && this.name === 'dance' && this.end > 1e8 && this.was !== 'ready'; }
  start(a, k = 0.5, id = '') { this.act = a; this.name = id; this.t = 0; this.k = k; this.end = a.len || 1e9; }
  /**
   * s: { id, state, won, lost, great, shots, outcome, short, first, receiving }. great: the point was won with a clean shot, short: there is no time for more than a nod.
   * After it, now is the pose, weight how much of it there is, bounce how far they are up on their toes and lids how far their eyes are open.
   */
  update(dt, s) {
    this.clock += dt; const N = NATURE[s.id] || NATURE.dexter, D = DANCES[s.id] || DANCES.dexter, over = s.state === 'over' || s.state === 'done';
    if (s.state !== this.was) {
      if (s.state === 'over' && (s.won || s.lost)) {
        const k = clamp((s.shots - 2) / 10, 0, 1), much = 0.45 + 0.55 * Math.max(k, s.great ? 0.5 : 0); this.points++;
        if (s.outcome === 'match') this.greeted = false; if (s.outcome === 'match') this.start(s.won ? D : MOODS.bow, 1, s.won ? 'dance' : 'bow');
        else if (s.outcome === 'game' && s.won) { this.start(D, 1, 'dance'); this.end = 3.3; }
        else if (s.lost && s.great && s.shots > 5 && this.dice() < 0.55) this.start(MOODS.clap, much, 'clap');
        else if (s.outcome === 'game' || this.dice() < N.show * much + 0.15) { const n = this.pick(s.won ? N.won : N.lost); this.start(MOODS[n], much, n); }
        if (s.short) this.end = Math.min(this.end, 0.35);
      } else if (!over) { if (this.end > this.t) this.end = this.t; this.wait = s.first && s.state === 'ready' ? 0.35 : 1.6 + 3 * this.dice(); }
      this.was = s.state;
    }
    // waiting for your serve there is time for small things. They stop the moment you throw the ball up
    const idle = s.state === 'ready' && s.receiving && !s.short; if (idle && this.w <= 0 && (this.wait -= dt) < 0) { const n = s.first && !this.greeted ? 'hello' : this.pick(WAITING); if (n === 'hello') this.greeted = true; this.start(MOODS[n], 0.5, n); this.wait = 3 + 4 * this.dice(); }
    this.t += dt; const on = this.act && this.t < this.end; this.w = clamp(this.w + (on ? dt / IN : -dt / OUT), 0, 1); this.weight = sm(this.w);
    if (this.act) {
      const o = this.o, n = this.now; for (const k in NONE) o[k] = NONE[k]; if (this.act.bpm) { const b = this.t * this.act.bpm / 60; this.act.f(o, b); o.pulse = hit(b); } else this.act.f(o, this.t, this.k);
      // from one pose to the next with weight: it starts gently and never jumps
      const V = this.v, fresh = this.w <= 0.1 && this.t < 0.03, W = this.act.rate || 30, m = Math.ceil(dt / 0.006), h = dt / m; for (const k of KEYS) { if (fresh) { n[k] = o[k]; V[k] = 0; } else for (let i = 0; i < m; i++) { V[k] += (W * W * (o[k] - n[k]) - 2 * W * V[k]) * h; n[k] += V[k] * h; } } n.whirl = o.whirl; n.spin = o.spin; n.roll = o.roll;
      if (this.w <= 0 && !on) this.act = null;
    }
    // on the balls of their feet while a serve or a shot of yours is coming
    const go = (s.state === 'ready' && s.receiving) || s.state === 'toss' && s.receiving || s.state === 'rally' ? 1 - this.weight : 0; this.toes += (go - this.toes) * (1 - Math.exp(-dt * 6)); this.bounce = this.toes * (0.5 - 0.5 * cos(this.clock * TAU * BOUNCE)); this.rock = this.toes * sin(this.clock * Math.PI * BOUNCE);
    if ((this.blinkIn -= dt) < 0) { this.shut = 0.13; this.blinkIn = this.dice() < 0.2 ? 0.25 : 1.8 + 3.6 * this.dice(); } this.shut = Math.max(0, this.shut - dt); this.lids = this.shut > 0 ? 1 - sin(this.shut / 0.13 * Math.PI) * 0.92 : 1;
  }
}
const NONE = blank();
