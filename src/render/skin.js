// Your own two hands, sculpted: bones with flesh round them, melted into one skin and turned into a mesh once, when the game starts.
// Lengths are those of a real hand, in metres.
import * as THREE from 'three';

const mixN = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** Distance to a bone that is thicker at one end. o: ax ay az ar bx by bz br */
function bone(o, x, y, z) {
  const dx = o[4] - o[0], dy = o[5] - o[1], dz = o[6] - o[2], px = x - o[0], py = y - o[1], pz = z - o[2], t = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz + 1e-12), 0, 1);
  return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - mixN(o[3], o[7], t);
}
/** The smaller of two distances, with the corner between them filled like skin over k metres. */
const melt = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const chain = (...p) => p.slice(1).map((q, i) => [...p[i], ...q]);

/** palm: bones melted together. fingers: { bones, k: how far the skin webs into the palm, nail: which way the nail looks }.
 *  Fingers only touch each other, with a soft fold between them. */
function field(H) {
  const one = (list, k, x, y, z) => { let d = 9; for (const b of list) d = melt(d, bone(b, x, y, z), k); return d; };
  // a ball round each finger, to skip it when it is far away
  for (const f of H.fingers) { const a = f.bones[0], b = f.bones[f.bones.length - 1]; f.c = [(a[0] + b[4]) / 2, (a[1] + b[5]) / 2, (a[2] + b[6]) / 2]; f.R = 0; for (const q of f.bones) for (const e of [0, 4]) f.R = Math.max(f.R, Math.hypot(q[e] - f.c[0], q[e + 1] - f.c[1], q[e + 2] - f.c[2]) + q[e + 3]); }
  return (x, y, z) => {
    const p = one(H.palm, 0.012, x, y, z); let four = 9, thumb = 9;
    for (const f of H.fingers) { const last = f === H.fingers[4], c = f.c, near = Math.hypot(x - c[0], y - c[1], z - c[2]) - f.R; if (near > p + f.k && (last || near > four + 0.002)) continue; const e = one(f.bones, 0.0014, x, y, z); if (last) thumb = e; else four = melt(four, e, 0.002); }
    return Math.min(melt(p, four, H.fingers[0].k), melt(p, thumb, H.fingers[4].k));
  };
}
/** The skin where the field is zero, as a mesh: one point in every small cube the skin passes through, pulled exactly onto it. */
function skinOf(H, s = 0.0025) {
  const f = field(H), all = [...H.palm, ...H.fingers.flatMap(q => q.bones)], lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const b of all) for (const e of [0, 4]) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], b[e + i] - b[e + 3] - 0.013); hi[i] = Math.max(hi[i], b[e + i] + b[e + 3] + 0.013); }
  const B = 5, N = lo.map((l, i) => Math.ceil((hi[i] - l) / s / B) * B + 1), at = (i, j, k) => i + N[0] * (j + N[1] * k), D = new Float32Array(N[0] * N[1] * N[2]).fill(9);
  // only the blocks near the skin are worked out in full
  const far = s * B * 0.87 + 0.004;
  for (let k = 0; k < N[2]; k += B) for (let j = 0; j < N[1]; j += B) for (let i = 0; i < N[0]; i += B) { const h = B / 2, d = f(lo[0] + (i + h) * s, lo[1] + (j + h) * s, lo[2] + (k + h) * s), far_ = Math.abs(d) > far;
    for (let c = k; c < Math.min(k + B, N[2]); c++) for (let b = j; b < Math.min(j + B, N[1]); b++) for (let a = i; a < Math.min(i + B, N[0]); a++) D[at(a, b, c)] = far_ ? d : f(lo[0] + a * s, lo[1] + b * s, lo[2] + c * s); }
  const pos = [], nor = [], col = [], idx = [], id = new Int32Array(D.length).fill(-1), e = 0.0006;
  for (let k = 0; k < N[2] - 1; k++) for (let j = 0; j < N[1] - 1; j++) for (let i = 0; i < N[0] - 1; i++) {
    let n = 0, X = 0, Y = 0, Z = 0, m = 0; for (let c = 0; c < 8; c++) if (D[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))] < 0) m |= 1 << c;
    if (!m || m === 255) continue;
    for (let a = 0; a < 8; a++) for (const w of [1, 2, 4]) { const b = a | w; if (b === a || (m >> a & 1) === (m >> b & 1)) continue; const da = D[at(i + (a & 1), j + (a >> 1 & 1), k + (a >> 2))], db = D[at(i + (b & 1), j + (b >> 1 & 1), k + (b >> 2))], t = da / (da - db);
      X += (a & 1) + (w === 1 ? t : 0); Y += (a >> 1 & 1) + (w === 2 ? t : 0); Z += (a >> 2) + (w === 4 ? t : 0); n++; }
    let x = lo[0] + (i + X / n) * s, y = lo[1] + (j + Y / n) * s, z = lo[2] + (k + Z / n) * s, gx, gy, gz;
    for (let r = 0; r < 2; r++) { gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e); const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; if (!r) { const d = clamp(f(x, y, z), -s, s); x -= gx * d; y -= gy * d; z -= gz * d; } }
    id[at(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(gx, gy, gz);
    // folds between fingers are darker and redder, as skin is where light hardly gets in; the tips are a little pinker
    const open = clamp(f(x + gx * 0.007, y + gy * 0.007, z + gz * 0.007) / 0.007, 0, 1), v = 0.55 + 0.45 * open; let tip = 0; for (const q of H.fingers) { const b = q.bones[q.bones.length - 1]; tip = Math.max(tip, 1 - Math.hypot(x - b[4], y - b[5], z - b[6]) / 0.02); }
    col.push(v * (1 + 0.03 * tip), Math.pow(v, 1.25) * (1 - 0.09 * tip), Math.pow(v, 1.35) * (1 - 0.09 * tip));
  }
  const quad = (a, b, c, d, flip) => (flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d));
  for (let k = 1; k < N[2] - 1; k++) for (let j = 1; j < N[1] - 1; j++) for (let i = 1; i < N[0] - 1; i++) { const o = D[at(i, j, k)] < 0;
    if (o !== D[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !o);
    if (o !== D[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !o);
    if (o !== D[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !o); }
  // nails: thin shells lying on the back of each last joint
  const T = new THREE.Vector3(), U = new THREE.Vector3(), S = new THREE.Vector3(), M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Vector3();
  for (const q of H.fingers) { const b = q.bones[q.bones.length - 1], r = b[7]; T.set(b[4] - b[0], b[5] - b[1], b[6] - b[2]).normalize(); U.set(...q.nail).addScaledVector(T, -U.dot(T)).normalize(); S.crossVectors(T, U);
    P.set(b[4], b[5], b[6]).addScaledVector(T, -r * 0.3); { let h = r * 1.4; for (let i = 0; i < 8; i++) h -= f(P.x + U.x * h, P.y + U.y * h, P.z + U.z * h); P.addScaledVector(U, h - r * 0.11); }
    const g = new THREE.SphereGeometry(1, 14, 10); M.makeBasis(S, T, U); const n0 = pos.length / 3, A = g.attributes.position, sx = r * 0.76, sy = r * 0.95, sz = r * 0.22;
    for (let i = 0; i < A.count; i++) { const x = A.getX(i), y = A.getY(i), z = A.getZ(i), y2 = Math.sign(y) * Math.pow(Math.abs(y), 0.8); Q.set(x * sx, y2 * sy, z * sz - r * (0.22 * x * x + (y > 0 ? 0.2 * y * y : 0))).applyMatrix4(M).add(P); pos.push(Q.x, Q.y, Q.z); Q.set(x / sx, y / sy, z / sz).normalize().applyMatrix4(M); nor.push(Q.x, Q.y, Q.z); const c = y > 0.72 ? 1.2 : 1; col.push(1.08 * c, 1.2 * c, 1.26 * c); }
    for (const i of g.index.array) idx.push(n0 + i); g.dispose(); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); G.setIndex(idx); return G;
}

/** Where your wrist sits, in the racket's own axes. */
export const OWN_WRIST = new THREE.Vector3(0.018, -0.196, -0.027);
/** Where the wrist is when the hand has turned by g radians round the pinch, for a racket at pos turned by q. h: 1 right hand, -1 left. */
export function wristAt(o, q, pos, h, g) { const x = OWN_WRIST.x, y = OWN_WRIST.y - PINCH.y, c = Math.cos(g), s = Math.sin(g); return o.set((x * c - y * s) * h, PINCH.y + x * s + y * c, OWN_WRIST.z).applyQuaternion(q).add(pos); }
/** Thickness of the wrist, where the forearm begins. */
export const WRIST_R = 0.0195;

// Right hand round the handle, in the racket's axes: handle along -Y, forehand rubber +Z. The palm is behind the handle, three fingers come
// round its edge to the front, the first finger lies along the lower rim of the backhand rubber, and the thumb rests on the forehand rubber.
const GRIP = (() => {
  const w = [0.0155, -0.182, -0.027, 0.0165], k = [[-0.008, -0.1, -0.0255, 0.0112], [-0.013, -0.119, -0.0265, 0.0115], [-0.0145, -0.1365, -0.026, 0.0112], [-0.0145, -0.1525, -0.0245, 0.0102]];
  return {
    palm: [[...OWN_WRIST.toArray(), WRIST_R, ...w], ...k.map(q => [...w, ...q]), [0.015, -0.174, -0.021, 0.016, 0.024, -0.147, -0.012, 0.0138], [0.024, -0.136, -0.011, 0.0085, -0.001, -0.107, -0.021, 0.0085]],
    fingers: [
      { k: 0.009, nail: [-0.25, -0.25, -1], bones: chain(k[0], [-0.029, -0.0735, -0.0182, 0.0092], [-0.044, -0.056, -0.0149, 0.0083], [-0.0542, -0.043, -0.0138, 0.0074]) },
      { k: 0.009, nail: [0.1, 0, 1], bones: chain(k[1], [-0.0325, -0.1165, -0.0025, 0.0094], [-0.019, -0.1145, 0.0192, 0.0084], [-0.0005, -0.1135, 0.0197, 0.0074]) },
      { k: 0.009, nail: [0.1, 0, 1], bones: chain(k[2], [-0.0325, -0.1338, -0.0025, 0.0089], [-0.0185, -0.1318, 0.0189, 0.008], [-0.001, -0.1308, 0.0194, 0.0071]) },
      { k: 0.009, nail: [0.1, 0, 1], bones: chain(k[3], [-0.0302, -0.1498, -0.003, 0.008], [-0.0185, -0.1478, 0.0172, 0.0071], [-0.0035, -0.1468, 0.0184, 0.0063]) },
      { k: 0.014, nail: [0.45, 0.15, 1], bones: chain([0.0165, -0.174, -0.021, 0.0145], [0.0288, -0.14, -0.0075, 0.0124], [0.0238, -0.108, 0.0128, 0.0102], [0.0075, -0.085, 0.0166, 0.0088]) }],
  };
})();
/** The serve grip: thumb and first finger pinch the blade at the neck of the racket, here, and the hand turns round that place. */
export const PINCH = new THREE.Vector3(0, -0.088, 0);
// The same hand on a forehand serve, in its own axes (the forearm runs along -Y from the wrist). The handle is free: it comes out sideways across the
// other three fingers. The middle one is hooked loosely round it, the others are curled up beside it.
const LOOSE = (() => {
  const w = GRIP.palm[0].slice(4), k = [[-0.004, -0.1, -0.0255, 0.0112], [-0.011, -0.119, -0.0268, 0.0115], [-0.0135, -0.1365, -0.0268, 0.0112], [-0.0145, -0.1525, -0.025, 0.0102]];
  return {
    palm: [GRIP.palm[0], ...k.map(q => [...w, ...q]), GRIP.palm[5], [0.024, -0.136, -0.011, 0.0085, 0.002, -0.107, -0.021, 0.0085]],
    fingers: [
      { k: 0.009, nail: [0.1, -0.1, -1], bones: chain(k[0], [-0.004, -0.076, -0.0196, 0.0092], [0.0045, -0.0565, -0.0152, 0.0083], [0.0125, -0.042, -0.0142, 0.0074]) },
      { k: 0.009, nail: [-1, 0.1, 0.5], bones: chain(k[1], [-0.0385, -0.1145, -0.0262, 0.0094], [-0.054, -0.1125, -0.0085, 0.0084], [-0.0475, -0.112, 0.0095, 0.0074]) },
      { k: 0.009, nail: [0.1, 0, 1], bones: chain(k[2], [-0.0318, -0.1355, -0.009, 0.0089], [-0.0225, -0.1345, 0.0145, 0.008], [-0.006, -0.1335, 0.0185, 0.0071]) },
      { k: 0.009, nail: [0.1, 0, 1], bones: chain(k[3], [-0.0345, -0.1498, -0.008, 0.008], [-0.026, -0.148, 0.0138, 0.0071], [-0.0115, -0.147, 0.0186, 0.0063]) },
      GRIP.fingers[4]],
  };
})();
// Left hand, open and a little cupped: palm +Y, fingers +Z, thumb +X. The origin is the middle of the palm.
const OPEN = (() => {
  const w = [0, -0.004, -0.04, 0.0165], k = [[0.0265, -0.001, 0.029, 0.0108], [0.009, 0, 0.034, 0.011], [-0.0088, 0, 0.0305, 0.0106], [-0.025, 0.001, 0.0215, 0.0096]];
  // out: how far the finger spreads. curl: bend at its three joints. Both in degrees
  const finger = (a, len, out, curl, r) => { const p = [a]; let [x, y, z] = a, c = 0; const o = out / 57.2958; len.forEach((l, i) => { c += curl[i] / 57.2958; x += l * Math.sin(o) * Math.cos(c); y += l * Math.sin(c); z += l * Math.cos(o) * Math.cos(c); p.push([x, y, z, r[i]]); }); return { k: 0.009, nail: [0, -1, 0], bones: chain(...p) }; };
  return {
    palm: [[0, -0.004, -0.052, WRIST_R, ...w], ...k.map(q => [...w, ...q]), [0.013, -0.001, -0.036, 0.0145, 0.031, 0.003, -0.014, 0.0128], [-0.017, -0.001, -0.034, 0.0135, -0.0245, 0.0005, 0.004, 0.0122], [0.036, 0.0025, -0.008, 0.0075, 0.0275, 0, 0.022, 0.0078]],
    fingers: [finger(k[0], [0.037, 0.022, 0.016], 7, [6, 17, 11], [0.0091, 0.0081, 0.0071]), finger(k[1], [0.041, 0.025, 0.0175], 1, [7, 19, 12], [0.0092, 0.0082, 0.0072]), finger(k[2], [0.038, 0.0235, 0.017], -4, [9, 21, 13], [0.0088, 0.0078, 0.0069]), finger(k[3], [0.029, 0.0175, 0.015], -12, [11, 23, 14], [0.0079, 0.0069, 0.0061]),
      { k: 0.014, nail: [0.8, -0.35, -0.4], bones: chain([0.016, -0.001, -0.036, 0.0145], [0.0385, 0.0045, -0.011, 0.0122], [0.0525, 0.0105, 0.0135, 0.01], [0.0585, 0.0155, 0.0325, 0.0086]) }],
  };
})();

const made = {};
/** kind: 'grip' (right hand on the racket), 'loose' (the same for a forehand serve) or 'open' (left hand, palm up). */
export function ownHand(kind, skin) {
  const m = new THREE.Mesh(made[kind] ||= skinOf(kind === 'grip' ? GRIP : kind === 'loose' ? LOOSE : OPEN), new THREE.MeshLambertMaterial({ color: skin, emissive: new THREE.Color(skin).multiplyScalar(0.09), vertexColors: true })); m.castShadow = true; return m;
}
