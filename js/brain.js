// What the cat wants. It picks something to do, walks there, does it, and gets distracted.
const { sin, cos, min, max, abs, hypot, atan2, PI, exp, random } = Math;
const clamp = (x, a, b) => min(b, max(a, x)), turn = a => atan2(sin(a), cos(a)), mix = (a, b, k) => a + (b - a) * k;
const AREA = { x0: -4.1, x1: .95, z0: 1.15, z1: 3.1 };

export function makeBrain({ cat, yarn, on, calm }) {
  const S = cat.S, Y = yarn.Y; let st = 'sit', t = 0, dur = 6, goal = null, next = null, wake = 0, count = 0, paw = 1, hit = false, pets = [], bored = 0, watching = null, glance = null, glanceT = 0, sulk = 0;
  const look = { x: 0, y: 3, z: 10 };
  const set = (s, d = 9e9) => { st = s; t = 0; dur = d; };
  const free = () => { for (const f of S.feet) { f.free = null; f.quick = 0; f.tip = 0; } };
  const sit = (d = 4 + random() * 5) => { free(); cat.setPose('sit', 5); S.wag = .5; S.wagRate = 1.5; S.wide = false; set('sit', d); };
  const go = (x, z, then, fast = 0) => { free(); goal = { x: clamp(x, AREA.x0, AREA.x1), z: clamp(z, AREA.z0, AREA.z1), fast }; next = then; cat.setPose('walk', 7); set('walk', 9); };
  const face = (x, z, then) => { goal = { x, z }; next = then; set('face', 2.5); };
  const settle = d => { const dir = random() < .75 ? (random() - .5) * 1.7 : (random() - .5) * 5; if (abs(turn(dir - S.yaw)) < .5) return sit(d); face(S.x + sin(dir) * 5, S.z + cos(dir) * 5, () => sit(d)); }; // mostly turns to the viewer
  const spot = () => { let x, z, n = 0; do { x = mix(AREA.x0, AREA.x1, random()); z = mix(AREA.z0, AREA.z1, random()); } while ((hypot(x - S.x, z - S.z) < 1.4 || hypot(x - Y.x, z - Y.z) < 1) && n++ < 20); return [x, z]; };

  const chase = () => { // stand a paw's reach from the ball, then pounce
    let dx = S.x - Y.x, dz = S.z - Y.z; const d = hypot(dx, dz) || 1; dx /= d; dz /= d; const far = 1.3;
    let x = Y.x + dx * far, z = Y.z + dz * far; if (x < AREA.x0 || x > AREA.x1) { x = clamp(x, AREA.x0, AREA.x1); } if (z < AREA.z0 || z > AREA.z1) z = clamp(z, AREA.z0, AREA.z1);
    if (hypot(x - Y.x, z - Y.z) < .9) { x = clamp(Y.x + (Y.x > -1.6 ? -far : far), AREA.x0, AREA.x1); z = clamp(Y.z, AREA.z0, AREA.z1); }
    go(x, z, () => face(Y.x, Y.z, () => { S.wide = true; if (random() < .6) { cat.setPose('play', 6); set('wiggle', .7 + random() * .5); } else { cat.setPose('sit', 6); set('wiggle', .55); } }), count ? 1 : 0);
  };
  const play = () => { count = 0; chase(); };
  const groom = () => { cat.setPose('sit', 5, { nk: .95, look: .0, hd: -.55, eye: .25 }); set('groom', 3.8); };
  const stretch = () => { free(); cat.setPose('stretch', 4); set('stretch', 2.3); };
  const nap = () => go(-2.35, 2.0, () => face(S.x + 4.8, S.z - 1.5, () => { cat.setPose('loaf', 3.5); set('loaf', 2.6); })); // so the sleeping face is toward the viewer
  const decide = () => {
    if (watching) return sit(5);
    if (calm) return sit(8);
    if (bored > 38) { bored = 0; return nap(); }
    const r = random();
    if (r < .38) return play(); if (r < .68) return go(...spot(), () => settle()); if (r < .82) return groom(); if (r < .9) return stretch(); return sit();
  };

  const api = {
    get state() { return st; }, look,
    pet() { // a press on the cat
      const now = performance.now(); pets = pets.filter(p => now - p < 3200); pets.push(now); bored = 0;
      if (st === 'sleep' || st === 'loaf') { on('mrr'); return stretch(); }
      if (pets.length > 4) { pets = []; free(); on('purr', 0); cat.setPose('sit', 8, { ear: 1, look: .0, hy2: 1.0, hd: .05, eye: .55 }); S.wag = 2.2; S.wagRate = 6.5; return set('annoyed', 1.3); }
      free(); cat.setPose(st === 'walk' ? 'stand' : 'sit', 6, { eye: 0, look: .55, hd: .28, roll: .14 }); S.wag = .8; S.wagRate = 1.2; on('purr', 1); set('pet', 2.6);
    },
    holdPet() { if (st === 'pet') t = min(t, .6); },
    yarnMoved() { bored = 0; if (calm || watching) return; if (st === 'sleep' || st === 'loaf') return stretch(); if (['sit', 'groom', 'walk', 'stretch'].includes(st) && !(st === 'walk' && goal.fast)) { count = 0; S.wide = true; set('notice', .45); cat.setPose('sit', 6); free(); } },
    watch(spot) { // sit somewhere and look at something
      watching = spot; on('purr', 0); if (!spot) return sit(2); bored = 0; if (calm) return;
      if (spot.at) go(spot.at[0], spot.at[1], () => face(spot.look.x, spot.look.z, () => sit(6)), 1); else if (st !== 'sit') sit(6);
    },
    glance(p, s = 1.6) { glance = p; glanceT = s; },
    act(k) { ({ nap, groom, stretch, play, sit })[k](); },
    start() { set('sit', 3.2); },
    update(dt, pointer, camera) {
      t += dt; bored += dt; glanceT -= dt; let speed = 0, tr = 0, fwd = 0;
      const steer = (gx, gz, sp) => {
        const dx = gx - S.x, dz = gz - S.z, d = hypot(dx, dz), e = turn(atan2(dx, dz) - S.yaw); tr = clamp(e * 3.4, -2.7, 2.7); speed = sp; fwd = sp * clamp(cos(e) * 1.15, .12, 1) * clamp(d / .35, .35, 1); speed = max(fwd, .55); return d;
      };
      if (st === 'walk') { const d = steer(goal.x, goal.z, goal.fast ? 2.25 : 1.12); if (d < .14 || t > dur) { const n = next; next = null; S.speed = 0; n ? n() : sit(); } }
      else if (st === 'face') { const e = turn(atan2(goal.x - S.x, goal.z - S.z) - S.yaw); tr = clamp(e * 4, -2.6, 2.6); speed = .8; fwd = .0; if (abs(e) < .12 || t > dur) { speed = 0; tr = 0; const n = next; next = null; n ? n() : sit(); } }
      else if (st === 'notice') { if (t > dur) chase(); }
      else if (st === 'wiggle') { S.pose.hx = sin(t * 17) * .045 * min(1, t * 3); S.wagRate = 5; S.wag = 1.4;
        if (t > dur) { const l = cat.toLocal({ x: Y.x, y: 0, z: Y.z, }, S.tmp ||= S.headAt.clone()); if (hypot(l.x, l.z) > 1.75) { if (count++ < 4) chase(); else sit(); } else { paw = l.x > 0 ? 0 : 1; hit = false; S.feet[paw].quick = 15; set('bat', .62); } } }
      else if (st === 'bat') { // lift, swipe, land
        const f = S.feet[paw], s = paw ? -1 : 1, k = t / dur; const p = f.free ||= S.headAt.clone();
        if (k < .38) { p.set(s * .24, .62, .62); f.tip = .7; } else if (k < .72) { f.quick = 30; p.set(-s * .02, .36, 1.12); f.tip = -.4; } else { f.quick = 14; p.set(s * S.to.fx, 0, S.to.fz); f.tip = 0; }
        if (k > .5 && !hit) { hit = true; const a = S.yaw + (random() - .5) * .8 + clamp(turn(atan2(-1.5 - Y.x, 2.1 - Y.z) - S.yaw), -.7, .7), // roughly forward, back toward the middle
          v = 2.6 + random() * 1.9; yarn.kick(sin(a) * v, cos(a) * v, 1.1 + random()); Y.moved = 0; on('bat'); }
        if (k > 1) { free(); count++; S.wide = count < 3; if (count < 3 && random() < .75) set('notice', .5); else settle(3 + random() * 3); } }
      else if (st === 'groom') { const f = S.feet[1], p = f.free ||= S.headAt.clone(), u = sin(t * 7.5); const on2 = t > .3 && t < dur - .5; f.quick = 12; if (on2) { p.set(-.05, 1.02 + u * .07, .74); f.tip = -.7; S.to.hd = -.42 + u * .12; } else { p.set(-S.to.fx, 0, S.to.fz); f.tip = 0; } if (t > dur) sit(); }
      else if (st === 'stretch') { if (t > dur) decide2(); }
      else if (st === 'loaf') { if (t > dur) { cat.setPose('sleep', 2.2); on('purr', .35); set('sleep', 26 + random() * 16); } }
      else if (st === 'sleep') { if (t > dur) { on('purr', 0); stretch(); } }
      else if (st === 'pet') { if (t > dur) { on('purr', 0); sit(3); } }
      else if (st === 'annoyed') { if (t > dur) go(S.x > -1.6 ? AREA.x0 + .3 : AREA.x1 - .2, 2.0, () => face(S.x + (S.x > -1.6 ? 1 : -1), -4, () => { sit(7); sulk = 6; }), 0); }
      else if (t > dur) decide();
      S.turn = mix(S.turn, tr, 1 - exp(-dt * 10)); S.yaw = turn(S.yaw + S.turn * dt * (speed ? 1 : .0)); if (!speed) S.turn *= exp(-dt * 12);
      S.speed = speed ? mix(S.speed, speed, 1 - exp(-dt * 8)) : 0; S.fwd = speed ? mix(S.fwd, fwd, 1 - exp(-dt * 8)) : 0; S.x += sin(S.yaw) * S.fwd * dt; S.z += cos(S.yaw) * S.fwd * dt;
      // walking into the ball nudges it
      { const dx = Y.x - S.x - sin(S.yaw) * .5, dz = Y.z - S.z - cos(S.yaw) * .5, d = hypot(dx, dz); if (d < .78 && S.fwd > .2) yarn.kick(dx / d * S.fwd * .5, dz / d * S.fwd * .5); }
      // where to look
      sulk -= dt; let L = null; const busy = ['wiggle', 'bat', 'notice'].includes(st) || (st === 'face' && S.wide) || (st === 'walk' && goal?.fast);
      if (busy) L = [Y.x, .3, Y.z]; else if (glanceT > 0 && glance) L = [glance.x, glance.y, glance.z]; else if (watching && st === 'sit') L = [watching.look.x, watching.look.y, watching.look.z];
      else if (st === 'walk') L = [S.x + sin(S.yaw) * 4 + sin(t * 1.1), 1.0, S.z + cos(S.yaw) * 4]; else if (sulk > 0) L = [S.x + sin(S.yaw) * 4, 1.4, S.z + cos(S.yaw) * 4];
      else if (pointer.fresh > 0) L = [pointer.at.x, pointer.at.y, pointer.at.z]; else if (hypot(Y.vx, Y.vz) > .3) L = [Y.x, .3, Y.z];
      else { if (t > (api.ng || 0)) { api.ng = t + 1.6 + random() * 2.6; const r = random(); api.gl = r < .5 ? null : r < .75 ? [Y.x, .3, Y.z] : [S.x + (random() - .5) * 9, 1 + random() * 3.5, S.z + 4]; } if (t < .05) api.ng = 0; L = api.gl || [camera.x, camera.y, camera.z]; }
      const k = 1 - exp(-dt * 9); look.x = mix(look.x, L[0], k); look.y = mix(look.y, L[1], k); look.z = mix(look.z, L[2], k);
    },
  };
  const decide2 = () => settle(1.5 + random() * 2);
  return api;
}
