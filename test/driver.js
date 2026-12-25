// Page-side stand-in for a hand: feeds __tt.mouse, the same function real mouse events call.
(() => { const T = window.__tt; let sw = -9, plan = -1, tn = 0, ratio = 0, cd = 0, kind = 1; T.noLock();
  window.__log = window.__log || []; const C = 0.0013; let last = performance.now(); clearInterval(window.__drv); cancelAnimationFrame(window.__raf);
  const f = () => { window.__raf = requestAnimationFrame(f); const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now; if (T.mode !== 'play' || window.__stop) return;
    const w = T.world, p = w.player, t = w.time; let tgt = .2, vf = 0;
    if (w.state === 'ready' && w.server === 0 && now > cd) { cd = now + 1500; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); kind = Math.random() * 3 | 0; T.buttons(kind === 1, kind === 2); sw = t + .45; }
    if (w.state === 'rally' && w.match.hitter === 1 && p.strike.valid) { if (plan !== w.match.shots) { plan = w.match.shots; tn = (Math.random() - .5) * .05; kind = w.ball.wx < -60 ? 1 : Math.random() < .7 ? 1 : 0; T.buttons(kind === 1, false); ratio = (Math.random() - .5) * .6; } tgt = p.strike.x + tn * .5; sw = p.strike.t - .055 + tn; }
    let vx = Math.max(-4, Math.min(4, (tgt - p.x) * 11)); if (t > sw && t < sw + .11) { vf = 3.4 * Math.sin(Math.PI * (t - sw) / .11); vx = vx * .2 + vf * ratio; }
    T.mouse(vx * dt / C, -vf * dt / C); };
  f(); })();
