import * as THREE from 'three';
import { TABLE_Y, HALF_W, HALF_L, NET_H, NET_HALF, NET_TOP, R } from '../physics.js';
import { makeRacket, RacketPose } from './racket.js';
import { RobotFigure } from './robot.js';
import { CameraRig } from './camera.js';
import { Spectator } from './spectator.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SpinBall, Sweep } from './spin.js';
import { OwnArm, TossHand, OwnShade } from './hands.js';

const canvasTex = (w, h, draw, srgb = true) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
const BALL_SCALE = 1.2;
const TRAIL = 26;
const F = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3();
const SIDE = new THREE.Color(0.78, 0.36, 1);

export class View {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.02;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0e12);
    this.scene.fog = new THREE.Fog(0x0a0e12, 9, 21);
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.05, 60);
    this.camPos = new THREE.Vector3(0, 1.7, 3.7); this.camLook = new THREE.Vector3(0, 0.8, -0.5);
    this.rig = new CameraRig(); this.orbit = 0.6;
    this.scale = 1; this.maxDpr = 2;
    this.lights(); this.arena(); this.table(); this.makeBall(); this.markers();
    this.foe = new RobotFigure(this.scene, 1);
    this.near = new RobotFigure(this.scene, -1); this.near.setVisible(false);
    const pm = new THREE.PMREMGenerator(r), room = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    this.foe.setReflections(room); this.near.setReflections(room);
    this.racket = makeRacket(true); this.scene.add(this.racket); this.arm = new OwnArm(this.scene, this.racket); this.toss = new TossHand(this.scene); this.shade = new OwnShade(this.scene);
    this.racket.traverse(o => { if (o.isMesh) o.renderOrder = 3; });       // over its own sweep
    for (const m of this.racket.userData.mats) m.transparent = true;
    this.through = new THREE.Mesh(new THREE.SphereGeometry(R * BALL_SCALE * 1.03, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthFunc: THREE.GreaterDepth, depthWrite: false }));
    this.through.renderOrder = 5; this.scene.add(this.through);
    // a quick ring and flash exactly where your racket met the ball
    const flash = (g) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthTest: false, depthWrite: false })); m.renderOrder = 6; m.visible = false; this.scene.add(m); return m; };
    this.hitAt = new THREE.Vector3(); this.hitT = 9;     // on the blade, so it shows how well centred the hit was
    this.hitRing = flash(new THREE.RingGeometry(0.86, 1, 40)); this.hitDot = flash(new THREE.CircleGeometry(1, 28));
    this.pose = new RacketPose(-1, true);
    this.resize();
  }
  lights() {
    const s = this.scene;
    s.add(new THREE.HemisphereLight(0xdfe9f5, 0x3a2422, 0.95));
    const k = this.key = new THREE.DirectionalLight(0xfff4e4, 2.6);
    k.position.set(1.3, 7, 1.6); k.target.position.set(0, 0.6, 0); s.add(k, k.target);
    k.castShadow = true; k.shadow.mapSize.set(2048, 2048);
    const c = k.shadow.camera; c.left = -3; c.right = 3; c.top = 3.8; c.bottom = -3.8; c.near = 2; c.far = 10;
    k.shadow.bias = -0.0004; k.shadow.normalBias = 0.012; k.shadow.radius = 3;
    const f = new THREE.DirectionalLight(0xbcd4ff, 0.7); f.position.set(-4, 4, 5); s.add(f);
    const b = new THREE.DirectionalLight(0xffffff, 0.9); b.position.set(0, 4, -7); s.add(b);
  }
  arena() {
    const s = this.scene;
    const floorTex = canvasTex(512, 512, (g, w) => {
      g.fillStyle = '#5c2325'; g.fillRect(0, 0, w, w);
      for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,210,200'},${Math.random() * 0.045})`; g.fillRect(Math.random() * w, Math.random() * w, 2, 2); }
    });
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(8, 11);
    const court = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 11.2), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.78 }));
    court.rotation.x = -Math.PI / 2; court.receiveShadow = true; s.add(court);
    const outer = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x14191e, roughness: 0.95 }));
    outer.rotation.x = -Math.PI / 2; outer.position.y = -0.01; s.add(outer);
    // barriers
    const label = canvasTex(1024, 256, (g, w, h) => {
      g.fillStyle = '#12303f'; g.fillRect(0, 0, w, h); g.fillStyle = '#0d2430'; g.fillRect(0, h - 26, w, 26);
      g.fillStyle = '#e8eef0'; g.font = '700 92px Bahnschrift, "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('TABLE  TENNIS', w / 2, h / 2 - 8);
      g.fillStyle = '#ff7a33'; g.beginPath(); g.arc(w / 2 - 8, h / 2 - 8, 15, 0, 7); g.fill();
    });
    const plain = new THREE.MeshStandardMaterial({ color: 0x12303f, roughness: 0.8 }), logo = new THREE.MeshStandardMaterial({ map: label, roughness: 0.8 });
    const geo = new THREE.BoxGeometry(1.36, 0.7, 0.03);
    const place = (x, z, ry, m) => { const b = new THREE.Mesh(geo, m); b.position.set(x, 0.35, z); b.rotation.y = ry; b.matrixAutoUpdate = false; b.updateMatrix(); s.add(b); };
    for (let i = -3; i <= 3; i++) { place(i * 1.4, -5.65, 0, i % 2 ? plain : logo); place(i * 1.4, 5.65, Math.PI, i % 2 ? plain : logo); }
    for (let i = -3; i <= 3; i++) { place(-4.25, i * 1.55, Math.PI / 2, i % 2 ? logo : plain); place(4.25, i * 1.55, -Math.PI / 2, i % 2 ? logo : plain); }
    // stands and crowd: two instanced draws, static
    const step = new THREE.MeshStandardMaterial({ color: 0x1b2229, roughness: 0.95 });
    for (let k = 0; k < 7; k++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(22, 0.42, 0.95), step); m.position.set(0, 0.2 + k * 0.42, -8.2 - k * 0.95); s.add(m);
      for (const q of [-1, 1]) { const n = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 18), step); n.position.set(q * (6.6 + k * 0.95), 0.2 + k * 0.42, -1); s.add(n); }
    }
    const spots = [];
    for (let k = 0; k < 7; k++) {
      for (let i = 0; i < 34; i++) if (Math.random() < 0.86) spots.push([(i - 16.5) * 0.6 + Math.random() * 0.12, 0.42 + k * 0.42, -8.2 - k * 0.95]);
      for (const q of [-1, 1]) for (let i = 0; i < 24; i++) if (Math.random() < 0.82) spots.push([q * (6.6 + k * 0.95), 0.42 + k * 0.42, -8.5 + i * 0.62 + Math.random() * 0.1]);
    }
    const body = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.17, 0.3, 3, 8), new THREE.MeshLambertMaterial(), spots.length);
    const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.105, 9, 7), new THREE.MeshLambertMaterial(), spots.length);
    const o = new THREE.Object3D(), c = new THREE.Color();
    const cloth = [0x34424e, 0x5a4038, 0x2f4a46, 0x6b5a42, 0x45394f, 0x54606a, 0x7a3b34, 0x274058], skin = [0x8d6a55, 0x6b4a38, 0xa98068, 0x4d352a];
    spots.forEach((p, i) => {
      o.position.set(p[0], p[1] + 0.3, p[2]); o.scale.setScalar(0.92 + Math.random() * 0.16); o.updateMatrix(); body.setMatrixAt(i, o.matrix); body.setColorAt(i, c.setHex(cloth[i * 7 % cloth.length]).multiplyScalar(0.26));
      o.position.y += 0.44; o.updateMatrix(); head.setMatrixAt(i, o.matrix); head.setColorAt(i, c.setHex(skin[i * 5 % skin.length]).multiplyScalar(0.6));
    });
    s.add(body, head);
  }
  table() {
    const s = this.scene;
    const top = canvasTex(1024, 1840, (g, w, h) => {
      g.fillStyle = '#17549c'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 14000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * 0.03})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      const px = w / 1.525; g.fillStyle = '#f4f6f7';
      const e = 0.02 * px; g.fillRect(0, 0, e, h); g.fillRect(w - e, 0, e, h); g.fillRect(0, 0, w, e); g.fillRect(0, h - e, w, e);
      g.fillRect(w / 2 - 0.0015 * px, 0, 0.003 * px, h);
    });
    const mTop = new THREE.MeshLambertMaterial({ map: top }), mSide = new THREE.MeshStandardMaterial({ color: 0x0f2f56, roughness: 0.6 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2, 0.03, HALF_L * 2), [mSide, mSide, mTop, mSide, mSide, mSide]);
    slab.position.y = TABLE_Y - 0.015; slab.castShadow = slab.receiveShadow = true; s.add(slab);
    const metal = new THREE.MeshStandardMaterial({ color: 0x262c33, roughness: 0.45, metalness: 0.6 });
    const box = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), metal); m.position.set(x, y, z); m.castShadow = true; s.add(m); };
    box(HALF_W * 2 - 0.08, 0.05, 0.03, 0, 0.705, 1.2); box(HALF_W * 2 - 0.08, 0.05, 0.03, 0, 0.705, -1.2);
    box(0.03, 0.05, HALF_L * 2 - 0.1, 0.7, 0.705, 0); box(0.03, 0.05, HALF_L * 2 - 0.1, -0.7, 0.705, 0);
    for (const z of [-0.95, 0.95]) { for (const x of [-0.55, 0.55]) box(0.05, 0.68, 0.05, x, 0.37, z); box(1.35, 0.05, 0.09, 0, 0.03, z); }
    // net
    const net = canvasTex(1024, 96, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(12,16,20,.92)'; g.lineWidth = 1.6;
      for (let x = 0; x <= w; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      for (let y = 0; y <= h; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    });
    this.netSeg = 24;
    const ng = new THREE.PlaneGeometry(NET_HALF * 2, NET_H - 0.012, this.netSeg, 1); ng.translate(0, TABLE_Y + (NET_H - 0.012) / 2, 0);
    this.net = new THREE.Mesh(ng, new THREE.MeshStandardMaterial({ map: net, transparent: true, side: THREE.DoubleSide, roughness: 0.9, depthWrite: false })); s.add(this.net);
    const tg = new THREE.PlaneGeometry(NET_HALF * 2, 0.015, this.netSeg, 1); tg.translate(0, NET_TOP - 0.0075, 0);
    this.tape = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ color: 0xf7f8f8, side: THREE.DoubleSide, roughness: 0.7 })); this.tape.castShadow = true; s.add(this.tape);
    for (const x of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, NET_H + 0.03, 10), metal); p.position.set(x * NET_HALF, TABLE_Y + NET_H / 2 - 0.012, 0); p.castShadow = true; s.add(p); box(0.16, 0.02, 0.03, x * (NET_HALF - 0.07), TABLE_Y - 0.03, 0); }
    this.netT = 9; this.netX = 0; this.netA = 0;
  }
  makeBall() {
    const tex = canvasTex(512, 256, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#d9502a'; g.font = '700 40px Bahnschrift, Arial'; g.textAlign = 'center'; g.fillText('3-STAR 40+', w / 4, h / 2 + 6); g.fillText('3-STAR 40+', w * 0.75, h / 2 + 6);
      g.fillStyle = '#28323a'; g.fillRect(0, h * 0.2, w, 5); g.fillRect(0, h * 0.8, w, 5);
    });
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(R * BALL_SCALE, 28, 20), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.28 }));
    this.scene.add(this.ball);
    const soft = canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(0,0,0,.8)'); r.addColorStop(0.45, 'rgba(0,0,0,.5)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, toneMapped: false }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.renderOrder = 2; this.scene.add(this.shadow);
    // trail ribbon, fixed buffers
    const g = new THREE.BufferGeometry(); this.tp = new Float32Array(TRAIL * 6); this.tc = new Float32Array(TRAIL * 8);
    const idx = []; for (let i = 0; i < TRAIL - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(this.tp, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.tc, 4).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx);
    this.trail = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    this.trail.frustumCulled = false; this.scene.add(this.trail);
    this.spin = new SpinBall(this.scene, R * BALL_SCALE); this.sweep = new Sweep(this.scene);
    this.hist = new Float32Array(64 * 4); this.hn = 0; this.hi = 0;
    this.bq = new THREE.Quaternion(); this.sq = new THREE.Quaternion(); this.sv = new THREE.Vector3(); this.trailCol = new THREE.Color(1, 1, 1); this.wantCol = new THREE.Color(1, 1, 1);
  }
  markers() {
    const ring = (r0, r1, mat) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 56), mat); m.renderOrder = 4; this.scene.add(m); m.visible = false; return m; };
    this.guide = ring(0.94, 1, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, depthTest: false, toneMapped: false, side: THREE.DoubleSide }));
    this.guideDot = ring(0.074, 0.08, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false, depthTest: false, toneMapped: false, side: THREE.DoubleSide }));
    // while the paddle is drawn back it is not where it will hit. This spot is: it goes with your hand, and in the ring means on the ball. A cross, and never white: a round one looks like a second ball
    this.spot = ring(0, 1, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, depthTest: false, toneMapped: false, side: THREE.DoubleSide })); this.spot.renderOrder = 5; { const a = 0.021, b = 0.0032, s = new THREE.Shape(); [[-b, -a], [b, -a], [b, -b], [a, -b], [a, b], [b, b], [b, a], [-b, a], [-b, b], [-a, b], [-a, -b], [-b, -b]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); this.spot.geometry.dispose(); this.spot.geometry = new THREE.ShapeGeometry(s); }
    this.marks = [0, 1, 2, 3].map(() => { const m = ring(0.55, 1, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.userData.t = 9; return m; });
    this.mi = 0;
  }
  /** Which camera shows a match between two robots, see spectator.js. Empty: the one behind the menu. */
  spectate = ''; watcher = new Spectator();
  bounceMark(x, y, z) { const m = this.marks[this.mi = (this.mi + 1) % 4]; m.position.set(x, TABLE_Y + 0.002, z); m.userData.t = 0; }
  netHit(x, s) { this.netT = 0; this.netX = x; this.netA = Math.min(0.05, 0.008 + s * 0.004); }
  clearTrail() { this.hn = 0; }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.maxDpr) * this.scale);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = Math.min(96, CameraRig.fov + Math.max(0, 1.7 - w / h) * 26);
    this.camera.updateProjectionMatrix();
  }
  setSteady(on) { CameraRig.steady = on; }
  setWatch(on) { CameraRig.watch = on; }
  setEyes(h) { CameraRig.eyes(h); this.resize(); }
  setScale(s) { if (s !== this.scale) { this.scale = s; this.resize(); } }

  /** Build every shader and upload every buffer before play, so the first rally cannot hitch. */
  warm() {
    const vis = []; this.scene.traverse(o => { if (!o.visible) { vis.push(o); o.visible = true; } });
    this.renderer.compile(this.scene, this.camera); this.renderer.render(this.scene, this.camera);
    for (const o of vis) o.visible = false;
  }

  /** rem: time since the last physics step; dts: elapsed game time for spin and trails. */
  draw(dt, dts, rem, w, opt) {
    const b = w.ball, cam = this.camera, p = w.player;
    const live = w.state === 'rally' || w.state === 'over' || w.state === 'done' || w.state === 'toss';
    const bx = b.x + b.vx * rem, by = b.y + b.vy * rem, bz = b.z + b.vz * rem;
    this.ball.position.set(bx, by, bz);
    // contact shadow under the ball: the main depth cue
    const over = Math.abs(bx) < HALF_W && Math.abs(bz) < HALF_L && by > TABLE_Y;
    const gy = over ? TABLE_Y : 0, h = by - gy, sz = 0.052 + h * 0.055;
    this.shadow.position.set(bx, gy + 0.003, bz); this.shadow.scale.set(sz, sz, 1); this.shadow.material.opacity = Math.max(0.12, 0.95 - h * (over ? 0.75 : 0.45));

    // figures
    const tcF = w.foe.strike.valid ? w.foe.strike.t - w.time : -1;
    const mood = w.state === 'over' && w.match.result && !w.match.result.let ? (w.match.result.winner === 1 ? 1 : -1) : 0;
    this.foe.setVisible(!w.solo);
    if (!w.solo) this.foe.update(dt, w.foe, b, tcF, w.server === 1 && (w.state === 'ready' || (w.state === 'toss' && b.vy > 0)), mood, this.life(w, 1, p));
    const demo = !!w.near;
    this.near.setVisible(demo); this.racket.visible = !demo; this.arm.setVisible(!demo && opt.showArm); this.shade.group.visible = !demo && opt.showArm; if (demo) this.toss.show(false); if (demo) this.through.visible = this.hitRing.visible = this.hitDot.visible = this.sweep.m.visible = false;
    if (demo) this.near.update(dt, w.near, b, w.near.strike.valid ? w.near.strike.t - w.time : -1, w.server === 0 && (w.state === 'ready' || (w.state === 'toss' && b.vy > 0)), -mood, this.life(w, 0, p));
    else {
      const tc = p.strike.valid && w.state === 'rally' ? p.strike.t - w.time : -1;
      this.pose.look(cam); this.pose.update(dt, p, p.hand, p.fh, p.kind(), tc);
      this.rig.body.follow(this.pose, this.arm.elbow); this.pose.apply(this.racket); this.racket.position.add(this.rig.body.sway(F)); this.arm.update(this.racket, p, this.rig.body, dt); this.racket.userData.forehand(opt.blackForehand);
      this.rig.body.left = p.fh && this.pose.serve.w > 0.3 ? this.pose.serve.L : null; this.rig.body.trunk = this.pose.serve.fh && this.pose.serve.w > 0.002 && (p.fh || !p.waiting) ? this.pose.serve : null;      // until your free hand has let go of the serve
      this.toss.update(dt, w.state === 'ready' && w.server === 0, this.ball.position, R * BALL_SCALE, p, this.rig.body, opt.showArm); this.shade.update(dt, p, this.rig.body, this.pose.serve, this.arm, this.toss);
      // the racket stays solid; where it covers the ball, the ball shows through it
      this.through.visible = bz < p.z + 0.12 && w.state !== 'over'; this.through.position.copy(this.ball.position);
      this.impact(dt, p); this.sweep.update(dts, this.pose.pos, this.pose.stroke, p.anim.t < 0.5 ? p.last.kind : p.kind(), p.anim.t < 0.5 ? Math.abs(p.last.side) > 0.4 : p.keys.sideL !== p.keys.sideR, cam.position);
    }

    // strike guide. The camera moves first, so that the ring sits exactly where you look
    this.updateCamera(dt, w, demo); cam.updateMatrixWorld();
    const s = p.strike, show = opt.guide && !demo && w.state === 'rally' && s.valid && w.match.hitter === 1;
    this.guide.visible = this.guideDot.visible = this.spot.visible = show;
    if (show) {
      const tc = Math.max(0, s.t - w.time), k = 0.085 + Math.min(0.5, tc) * 0.34;
      // if the point is outside the picture, the ring waits at the edge on that side, so you always see where to go
      const inside = x => { F.set(x, s.y, s.z).applyMatrix4(cam.matrixWorldInverse); const t = Math.tan(cam.fov * Math.PI / 360), d = Math.max(0.45, -F.z), my = t * d * 0.86, mx = t * cam.aspect * d * 0.9; return F.set(Math.max(-mx, Math.min(mx, F.x)), Math.max(-my, Math.min(my, F.y)), -d).applyMatrix4(cam.matrixWorld); };
      this.spot.position.copy(inside(p.x)); this.spot.material.opacity = 0.9 * Math.min(1, this.pose.round * 1.5); this.guide.position.copy(inside(s.x)); this.guide.scale.setScalar(k);
      const ready = Math.hypot((p.x - s.x) / p.reach(s.x - p.x), p.offHeight(s.y) / p.assist.reachY) < 0.75;
      this.guide.material.color.setHex(ready ? 0x7dffb0 : 0xffffff); this.guide.material.opacity = 0.3 + 0.6 * (1 - Math.min(1, tc / 0.55));
      this.guideDot.position.copy(this.guide.position); this.guideDot.material.color.copy(this.guide.material.color);
      this.guide.quaternion.copy(cam.quaternion); this.guideDot.quaternion.copy(cam.quaternion); this.spot.quaternion.copy(cam.quaternion); this.spot.material.color.setHex(ready ? 0x7dffb0 : 0xff7a33);
    }
    for (const m of this.marks) { const u = m.userData; u.t += dts; m.visible = u.t < 0.5; if (m.visible) { m.scale.setScalar(0.02 + u.t * 0.16); m.material.opacity = 0.55 * (1 - u.t / 0.5); } }

    // net ripple
    if (this.netT < 1) {
      this.netT += dts; const n = this.netSeg + 1, a = this.netA * Math.exp(-this.netT * 6) * Math.cos(this.netT * 42), e = this.netT >= 1;
      const P = this.net.geometry.attributes.position, Q = this.tape.geometry.attributes.position;
      for (let i = 0; i < n; i++) { const x = P.getX(i), dx = x - this.netX, edge = 1 - Math.pow(Math.abs(x) / NET_HALF, 4), v = e ? 0 : a * Math.exp(-dx * dx * 9) * edge; P.setZ(i, v); P.setZ(i + n, v * 0.35); Q.setZ(i, v); Q.setZ(i + n, v); }
      P.needsUpdate = Q.needsUpdate = true;
    }
    this.spin.update(dt, dts, b, this.ball.position, live, opt.spinColor, this.ball);
    this.updateTrail(dts, b, bx, by, bz, live, opt.spinColor);
    this.renderer.render(this.scene, cam);
  }
  /** What a player who is a robot knows of the match, for what they do when the ball is not in play. */
  life(w, side, p) {
    const o = (this.lives ||= [{}, {}])[side], r = w.match.result && !w.match.result.let ? w.match.result : null; o.id = (side ? w.foe : w.near).L.id; o.state = w.state; o.won = !!r && r.winner === side; o.lost = !!r && r.winner !== side; o.great = !!r && r.reason === 'winner'; o.shots = w.match.shots; o.outcome = w.outcome; o.short = !!w.drill; o.first = !w.drill && w.stats.points === 0; o.receiving = w.server !== side; o.x = w.near ? (side ? w.near.x : w.foe.x) : p.bx;
    return o;
  }
  impact(dt, p) {
    const a = p.anim, on = a.t < 0.11; this.racket.updateMatrixWorld();
    if (on && a.t < this.hitT) { this.racket.worldToLocal(this.hitAt.set(a.hx, a.hy, a.hz)); this.hitAt.z = 0; const l = Math.hypot(this.hitAt.x, this.hitAt.y); if (l > 0.07) this.hitAt.multiplyScalar(0.07 / l); }
    this.hitT = a.t; this.hitRing.visible = on && p.last.kind === 'flat' && Math.abs(p.last.side) < 0.4; this.hitDot.visible = on && a.t < 0.045; if (!on) return;
    const f = a.t / 0.11; for (const m of [this.hitRing, this.hitDot]) { m.position.copy(this.hitAt).applyMatrix4(this.racket.matrixWorld); m.quaternion.copy(this.camera.quaternion); }
    this.hitRing.scale.setScalar(0.03 + 0.06 * (1 - (1 - f) * (1 - f))); this.hitRing.material.opacity = 0.7 * (1 - f);
    // harder is bigger. Green: right in the middle, orange: off it
    const hard = Math.min(1, p.last.S / 16), hue = p.last.touch === 'centre' ? 0x7dffb0 : p.last.touch === 'off' ? 0xffb04d : 0xffffff; this.hitRing.material.color.setHex(hue); this.hitDot.material.color.setHex(hue);
    this.hitDot.scale.setScalar(0.02 + 0.014 * hard); this.hitDot.material.opacity = 0.8 * (1 - a.t / 0.045);
  }
  updateCamera(dt, w, demo) {
    const cam = this.camera;
    if (!this.spectate && this.scene.fog.near !== 9) { this.scene.fog.near = 9; this.scene.fog.far = 21; }      // from far away the haze of the hall would swallow the players
    if (demo && this.spectate) {      // you watch a match: the camera you chose
      if (this.voff) { this.voff = 0; cam.clearViewOffset(); } this.watcher.update(dt, cam, this.spectate, this.foe, this.near); { const f = Math.max(0, cam.position.length() - 5), g = this.scene.fog; g.near = 9 + f; g.far = 21 + f * 1.6; } this.cam3 = null; this.cut = true; return;
    }
    if (demo) {
      // broadcast view: slowly circles, and moves in or out so both players stay in the free part of the picture
      const W = window.innerWidth, H = window.innerHeight, up = cam.aspect < 0.85, fov = up ? 48 : 34; this.orbit += dt * 0.05;
      if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
      const dx = !up && W > 900 ? -235 : 0, dy = up ? Math.round(H * 0.15) : 0, key = W * 7 + H * 13 + dx;
      if (this.voff !== key) { this.voff = key; if (dx || dy) cam.setViewOffset(W, H, dx, dy, W, H); else cam.clearViewOffset(); }
      const an = up ? 0.42 + Math.sin(this.orbit) * 0.12 : 1.02 + Math.sin(this.orbit) * 0.4, el = up ? 0.5 : 0.23 + Math.sin(this.orbit * 0.7) * 0.05;
      F.set(-Math.sin(an) * Math.cos(el), -Math.sin(el), -Math.cos(an) * Math.cos(el)); X.set(-F.z, 0, F.x).normalize(); Y.crossVectors(X, F);
      const A = this.foe, B = this.near, tx = (A.bx + B.bx) * (up ? 0.5 : 0.35), ty = up ? 0.8 : 1.0, tz = (A.bz + B.bz) * 0.5, th = Math.tan(fov * Math.PI / 360), tw = th * cam.aspect;
      const mx = tw * (1 - 2 * Math.abs(dx) / W) * (up ? 0.8 : 0.88), my = th * (up ? 0.6 : 0.88); let need = 3;
      for (const f of [A, B]) for (const y of [0, 1.7]) for (const sx of [-0.45, 0.45]) { const x = f.bx + sx - tx, yy = y - ty, z = f.bz - tz, k = x * F.x + yy * F.y + z * F.z; need = Math.max(need, Math.abs(x * X.x + z * X.z) / mx - k, Math.abs(x * Y.x + yy * Y.y + z * Y.z) / my - k); }
      const c = this.cam3 || (this.cam3 = { d: need, x: tx, z: tz }), k = this.cut ? 1 - Math.exp(-dt * (need > c.d ? 5 : 0.8)) : 1, k2 = this.cut ? 1 - Math.exp(-dt * (up ? 4 : 2)) : 1;
      c.d += (need - c.d) * k; c.x += (tx - c.x) * k2; c.z += (tz - c.z) * k2;
      cam.position.set(c.x - F.x * c.d, ty - F.y * c.d, c.z - F.z * c.d); cam.lookAt(c.x, ty, c.z);
      this.cut = true; return;
    }
    const p = w.player;
    if (this.cut) { this.resize(); cam.clearViewOffset(); this.voff = 0; this.rig.snap(p); this.cut = false; }
    this.rig.update(dt, p, cam, w.ball, w.winding);
    // after a point you look up at your opponent. When the match is over you go on looking, slowly closer, and see them dance, or bow
    const last = w.outcome === 'match', end = (w.state === 'over' || w.state === 'done') && !w.solo && !w.drill && !(w.match.result && w.match.result.let) ? (last ? 1 : 0.62) : 0, W = end ? (last ? 3.2 : 5) : 6, c = this.toFoe ||= { k: 0, v: 0, near: 0, by: 0, fov: 0, q: new THREE.Quaternion() }; if (!end && c.k < 0.002) { if (c.fov) { c.fov = c.k = c.v = c.near = c.by = 0; this.resize(); } return; }
    for (let i = 0, n = Math.ceil(dt / 0.008); i < n; i++) { c.v += (W * W * (end - c.k) - 2 * W * c.v) * dt / n; c.k += c.v * dt / n; }
    if (!c.fov) c.fov = cam.fov; const k = Math.max(0, Math.min(1, c.k)); c.q.copy(cam.quaternion); F.set(this.foe.bx * 0.92, 0.95, this.foe.bz); cam.lookAt(F); cam.quaternion.slerp(c.q, 1 - k); if (end) c.near += ((last ? 1 : w.outcome === 'game' ? 0.6 : 0.2) - c.near) * (1 - Math.exp(-dt * 4)); cam.fov = c.fov + (Math.min(c.fov, 40) - c.fov) * k * c.near; cam.updateProjectionMatrix();
    // beside the card with the result, and not behind it
    c.by += ((w.state === 'done' && cam.aspect > 1.25 ? 1 : 0) - c.by) * (1 - Math.exp(-dt * 3)); if (c.by > 0.001) cam.rotateY(Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect * 0.72) * c.by * k);
  }
  updateTrail(dts, b, x, y, z, live, spinColor) {
    if (!live) this.hn = 0;
    if (dts > 0) { this.hi = (this.hi + 1) & 63; this.hist[this.hi * 4] = x; this.hist[this.hi * 4 + 1] = y; this.hist[this.hi * 4 + 2] = z; this.hist[this.hi * 4 + 3] = dts; if (this.hn < 64) this.hn++; }
    const v = Math.hypot(b.vx, b.vy, b.vz);
    const top = b.vz < 0 ? -b.wx : b.wx;               // topspin positive whichever way it travels
    const f = Math.max(-1, Math.min(1, top / 260));
    if (!spinColor) this.wantCol.setRGB(1, 1, 1); else if (f > 0) this.wantCol.setRGB(1, 1 - 0.72 * f, 1 - f); else this.wantCol.setRGB(1 + 0.9 * f, 1 + 0.22 * f, 1);
    const sd = spinColor ? Math.min(1, Math.abs(b.wy) / 170) * Math.abs(b.wy) / (Math.abs(b.wy) + Math.abs(top) * 0.7 + 1) : 0;
    this.wantCol.lerp(SIDE, Math.min(1, sd * 1.5));
    this.trailCol.lerp(this.wantCol, Math.min(1, dts * 30));
    const cp = this.camera.position, P = this.tp, C = this.tc; let age = 0, n = 0;
    let px = x, py = y, pz = z;
    for (let i = 0; i < TRAIL; i++) {
      const j = i < this.hn ? ((this.hi - i) & 63) * 4 : -1;
      if (j >= 0 && age < 0.13) { px = this.hist[j]; py = this.hist[j + 1]; pz = this.hist[j + 2]; n = i; }
      const l = Math.max(0, 1 - age / 0.13), wd = 0.017 * l;
      // widen across the view direction and the velocity
      let ax = b.vy * (cp.z - pz) - b.vz * (cp.y - py), ay = b.vz * (cp.x - px) - b.vx * (cp.z - pz), az = b.vx * (cp.y - py) - b.vy * (cp.x - px);
      const al = Math.hypot(ax, ay, az) || 1; ax = ax / al * wd; ay = ay / al * wd; az = az / al * wd;
      const o = i * 6, c = i * 8, al2 = l * Math.min(0.85, v * 0.075);
      P[o] = px + ax; P[o + 1] = py + ay; P[o + 2] = pz + az; P[o + 3] = px - ax; P[o + 4] = py - ay; P[o + 5] = pz - az;
      for (let e = 0; e < 8; e += 4) { C[c + e] = this.trailCol.r; C[c + e + 1] = this.trailCol.g; C[c + e + 2] = this.trailCol.b; C[c + e + 3] = al2; }
      if (j >= 0) age += this.hist[j + 3];
    }
    const g = this.trail.geometry; g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
    this.trail.visible = live && this.hn > 1;
  }
}
