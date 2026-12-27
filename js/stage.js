// Puts the room, the cat and the camera together and draws them.
import * as T from '../lib/three.js';
import { makeDesk } from './desk.js';
import { makeCat } from './cat.js';
import { makeYarn, BALL } from './yarn.js';
import { makeBrain } from './brain.js';
import { games, tools } from './content.js';

const { min, max, abs, hypot, exp, tan, PI, sin, cos } = Math;
const V = (x, y, z) => new T.Vector3(x, y, z), clamp = (x, a, b) => min(b, max(a, x)), mix = (a, b, k) => a + (b - a) * k;
const ease = k => k < .5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2, back = k => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;

export async function makeStage({ canvas, emit, progress }) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
  const lite = touch && min(screen.width, screen.height) < 900; // phones get smaller pictures
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(); scene.background = new T.Color(0x0a0706);
  const cam = new T.PerspectiveCamera(30, 1, .3, 60);

  // ---- files, counted so the button can show how far along it is
  let done = 0, all = 35; const tick = x => { progress(min(1, ++done / all)); return x; };
  const loader = new T.TextureLoader(), load = f => loader.loadAsync(f).then(tick);
  const get = (f, k) => fetch(f).then(r => { if (!r.ok) throw Error(f); return r[k](); }).then(tick);
  const [desk, meta] = await Promise.all([makeDesk({ load, lite, aniso: min(lite ? 8 : 16, gl.capabilities.getMaxAnisotropy()) }), get('assets/cat.json', 'json')]);
  const bin = Uint8Array.from(atob(meta.skin), c => c.charCodeAt(0)).buffer; // the cat's points and faces, see tools/catmesh.py
  scene.add(desk.room);

  { // soft reflections: a warm lamp on the left, a cold window behind it, darkness elsewhere
    const s = new T.Scene(), add = (c, k, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.background = new T.Color(0x0b0807); add(0xffa860, 9, 3, 2, -4, 5, 1); add(0x5b78d8, 1.6, 3.5, 3.5, -6, 3, -4); add(0x6b3a22, .8, 14, 6, 2, 3, -7); add(0x4a2c1c, .8, 14, 10, 0, -4, 2); add(0xff9a50, .7, 6, 2, 5, 5, 6);
    const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(s, .05).texture; pm.dispose();
  }

  const cat = await makeCat({ bin, meta, shells: touch ? 5 : 9 }); desk.room.add(cat.root);
  const catShade = desk.blob(2.0, 1.5, 0, 0, .6);
  const yarn = makeYarn({ start: desk.threadStart, blob: desk.blob, room: desk.room });
  const brain = makeBrain({ cat, yarn, on: (e, v) => emit(e, v), calm });

  // ---- laptop screen: plays the four games in turn, or stays on the one you opened
  const film = { i: -1, want: 0, fade: 0, next: 9, vids: [] };
  const video = i => film.vids[i] ||= (() => {
    const v = document.createElement('video'); v.muted = v.loop = v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.preload = 'auto'; v.src = `assets/${lite ? 's/' : ''}${games[i].id}.mp4`;
    const o = { v, tex: null }; const first = () => { if (o.tex || v.readyState < 2) return; o.tex = new T.VideoTexture(v); o.tex.colorSpace = T.SRGBColorSpace; o.tex.generateMipmaps = true; o.tex.minFilter = T.LinearMipmapLinearFilter; o.tex.anisotropy = 4; o.tex.needsUpdate = true; if (film.i === i) { desk.laptop.film.material.map = o.tex; desk.laptop.film.material.needsUpdate = true; } };
    v.requestVideoFrameCallback ? v.requestVideoFrameCallback(first) : v.addEventListener('timeupdate', first); return o;
  })();
  const show = i => { film.want = i; };
  const cut = i => { settle(1);
    film.i = i; const g = games[i]; desk.laptop.film.material.map = desk.pic['shot_' + g.id]; desk.laptop.bar.material.map = desk.pic['bar_' + g.id]; desk.laptop.film.material.needsUpdate = desk.laptop.bar.material.needsUpdate = true; 
    if (!calm && lit) { film.vids.forEach((o, k) => o && k !== i && o.v.pause()); const o = video(i); if (o.tex) desk.laptop.film.material.map = o.tex; o.v.play().catch(() => {}); }
  };

  // ---- light
  let lit = false, lampT = 9, lampK = 0; const flicker = [[0, 0], [.04, .7], [.1, .1], [.17, .9], [.24, .45], [.32, .8], [.75, 1]];
  const light = on => { if (on === lit) return; if (on && !calm && !open) look.t = 0; lit = on; settle(3); lampT = 0; if (!open) { home(); fly(); } if (on) { film.next = 9; cut(max(0, film.i)); } else film.vids.forEach(o => o?.v.pause()); brain.glance({ x: -3.4, y: 3.8, z: -1.7 }, 1.8); };

  // ---- camera: a home view, and one framed view for each thing you open
  const pan0 = -.5; let W = 1, H = 1, pan = pan0, panTo = pan0, panMax = 0, open = null;
  const view = { pos: V(), look: V(), fov: 30, ox: 0, oy: 0 }, from = { pos: V(), look: V(), fov: 30, ox: 0, oy: 0 }, to = { pos: V(), look: V(), fov: 30, ox: 0, oy: 0 }; let flyT = 1, flyD = 1.15;
  const copy = (a, b) => { a.pos.copy(b.pos); a.look.copy(b.look); a.fov = b.fov; a.ox = b.ox; a.oy = b.oy; };
  const tall = () => W <= 820 || W / H < 1.1;
  const home = () => {
    if (!lit) { // before the lamp is on: closer, with the cat clear of the words
      to.pos.set(.2, 3.5, 12.2); to.look.set(.2, 1.7, -1); panMax = 0; if (tall()) { to.fov = 40; to.look.x = to.pos.x = .75; to.ox = 0; to.oy = H * .2; } else { to.fov = 32; to.ox = -W * .1; to.oy = H * .02; } return;
    }
    const a = W / H, need = 7.35, d = 14.5; let half = clamp(need / d / a, tan(16 * PI / 180), tan(23.5 * PI / 180)); const seen = half * a * d; panMax = max(0, need - seen);
    if (!panMax) pan = panTo = 0; panTo = clamp(panTo, -panMax, panMax);
    to.pos.set(.55, 5.5, 13.4); to.look.set(.55, a < 1 ? 2.5 : 2.32, -1); to.fov = 2 * Math.atan(half) * 180 / PI; to.ox = 0; to.oy = 0;
  };
  const frame = (c, w, h, n, pad = .86) => {
    const t = tall(), sheet = document.getElementById('panel').offsetHeight || H * .46, free = t ? { x: 8, y: 16, w: W - 16, h: max(140, H - sheet - 24) } : { x: 24, y: 70, w: W - min(400, W * .42) - 64, h: H - 146 };
    const f = 28, k = 2 * tan(f * PI / 360), d = max(h * H / (k * free.h * pad), w * H / (k * free.w * pad));
    to.pos.copy(c).addScaledVector(n.normalize(), d); to.look.copy(c); to.fov = f; to.ox = W / 2 - (free.x + free.w / 2); to.oy = H / 2 - (free.y + free.h / 2);
  };
  const gameSpot = V(2.24, 1.5, -.72), phoneSpot = V(5.5, 1.75, 2.7);
  const aimAt = id => {
    desk.room.updateMatrixWorld(true);
    const g = games.findIndex(x => x.id === id), t = tools.findIndex(x => x.id === id), c = V(0, 0, 0);
    if (g >= 0) { desk.laptop.screen.getWorldPosition(c); if (tall()) frame(c, 3.75, 2.5, V(.02, .16, 1), .97); else { c.x += .98; c.y += .02; frame(c, 5.85, 2.75, V(-.04, .17, 1), .9); } }
    else if (t >= 0) { const o = desk.cards[t], [w, h] = o.userData.size; o.getWorldPosition(c); c.z = -4.2; frame(c, w, h, V(-.05, .03, 1), tall() ? .84 : .72); }
    else if (id === 'about') { c.copy(desk.book.position); c.y = .1; c.x -= tall() ? 0 : .18; frame(c, tall() ? 3.0 : 3.7, 2.05, V(0, 1, .36), .92); }
    else if (id === 'contact') frame(c.copy(phoneSpot), 1.0, 1.85, V(0, .14, 1), .88);
  };
  const fly = quick => { copy(from, view); flyT = quick || calm ? 1 : 0; if (flyT) copy(view, to); };
  const go = id => { settle(2);
    const was = open; open = id; look.t = -1; if (id) aimAt(id); else home(); fly();
    const g = games.findIndex(x => x.id === id); if (g >= 0) show(g);
    if (g >= 0) brain.watch({ at: [-3.1, 1.2], look: { x: -.5, y: 1.4, z: -1.6 } }); else if (id && tools.some(x => x.id === id)) brain.watch({ look: { x: 2.4, y: 5, z: -4 } }); else if (id) brain.watch({ look: { x: 4.5, y: .6, z: 2.2 } }); else if (was) brain.watch(null);
    film.next = 12;
  };

  // ---- things that lift when you point at them, or come out when you open them
  const items = desk.hot.map(h => ({ ...h, hover: 0, vh: 0, out: 0, p: h.obj.position.clone(), q: h.obj.quaternion.clone() }));
  const byId = Object.fromEntries(items.map(i => [i.id, i])); let over = null, wob = 0;
  const hold = (() => { // where an opened case or the phone floats, in its parent's space
    desk.room.updateMatrixWorld(true); const o = {}, q = new T.Quaternion();
    for (const c of games) { const it = byId[c.id], inv = it.obj.parent.matrixWorld.clone().invert(); o[c.id] = { p: gameSpot.clone().applyMatrix4(inv), q: q.setFromRotationMatrix(inv).clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(-.12, -.14, .025))) }; }
    o.contact = { p: phoneSpot, q: new T.Quaternion().setFromEuler(new T.Euler(PI / 2 - .13, 0, .03, 'XYZ')) }; return o;
  })();
  const moveItems = dt => {
    for (const it of items) {
      const want = over === it.id && open !== it.id ? 1 : 0; it.vh += ((want - it.hover) * 190 - it.vh * 17) * dt; it.hover += it.vh * dt;
      const h = hold[it.id], o = it.obj; if (h) { const k = open === it.id ? 1 : 0; it.out = clamp(it.out + (k ? dt / .85 : -dt / .7), 0, 1); if (calm) it.out = k; const e = ease(it.out); o.position.lerpVectors(it.p, h.p, e); o.position.y += sin(e * PI) * .5; o.quaternion.slerpQuaternions(it.q, h.q, e); }
      if (it.obj.parent === desk.shelf) { o.position.y += it.hover * .13; o.position.z += it.hover * .1; }
      else if (desk.cards.includes(o)) { o.position.z = it.p.z + it.hover * .07 + (open === it.id ? .05 : 0); o.rotation.x = -it.hover * .06; }
      else if (it.id === 'contact') o.position.y += it.hover * .1 * (1 - it.out);
    }
    const lift = byId.contact.out; desk.phone.userData.blob.material.opacity = .6 * (1 - lift); desk.phone.userData.screen.material.color.setScalar(mix(.42, .95, lift)); desk.phone.userData.clock.material.color.setScalar(mix(.6, 1, lift));
    wob = max(0, wob - dt * 1.4); desk.mug.rotation.z = sin(wob * 26) * wob * .05;
  };

  // ---- pointing
  const ray = new T.Raycaster(), ptr = { x: 0, y: 0, sx: 0, sy: 0, at: V(0, 2, 6), fresh: 0, down: null, drag: null }, ndc = new T.Vector2(), P = V(), Q = V();
  const aim = e => { const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(ndc, cam); };
  const ball = (c, r) => { const o = ray.ray, t = Q.copy(c).sub(o.origin).dot(o.direction); return t > 0 && o.distanceSqToPoint(c) < r * r ? t - r : 1e9; };
  const meshes = items.map(i => i.obj);
  const hit = () => {
    let best = 1e9, id = null; const h = ray.intersectObjects(meshes, true)[0]; if (h) { best = h.distance; let o = h.object; while (o && !meshes.includes(o)) o = o.parent; id = items[meshes.indexOf(o)].id; }
    const S = cat.S, head = cat.toWorld(S.headAt, P), a = ball(head, .56 * S.scale); if (a < best) { best = a; id = 'cat'; }
    const b = ball(P.set(S.x, (S.pose.hy + S.pose.cy) / 2 * S.scale * .8, S.z), .6 * S.scale); if (b < best) { best = b; id = 'cat'; }
    const y = ball(P.copy(yarn.ball.position), BALL * 1.25); if (y < best) id = 'yarn'; return id;
  };
  const near = [[0, 0], [16, 0], [-16, 0], [0, 16], [0, -16], [24, 24], [-24, 24], [24, -24], [-24, -24]]; // fingers are wide: look around the spot too
  const pickAt = e => { for (const [x, y] of e.pointerType === 'mouse' ? near.slice(0, 1) : near) { aim({ clientX: e.clientX + x, clientY: e.clientY + y }); const id = hit(); if (id) return id; } return null; };
  const deskPoint = out => { const o = ray.ray, t = (BALL - o.origin.y) / o.direction.y; return t > 0 ? out.copy(o.origin).addScaledVector(o.direction, t) : null; };
  let dirty = false, last = null; const unit = () => 2 * tan(view.fov * PI / 360) * 14.3 / H, look = { t: -1 }; // one screen pixel on the desk; the glance to both sides
  const onMove = e => {
    last = e; dirty = true; ptr.x = e.clientX / W * 2 - 1; ptr.y = e.clientY / H * 2 - 1; if (e.pointerType === 'mouse' || ptr.down) ptr.fresh = 2.6;
    const d = ptr.down; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.far = max(d.far, hypot(dx, dy));
    if (d.id === 'cat') brain.holdPet(); else if (d.id !== 'yarn' && panMax && !open && d.far > 6) { panTo = clamp(d.pan - dx * unit(), -panMax, panMax); const ms = max(1, e.timeStamp - d.lt); d.vx = mix(d.vx, (e.clientX - d.lx) / ms, .4); d.lx = e.clientX; d.lt = e.timeStamp; emit('panned'); }
  };
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', () => { over = null; last = null; emit('hover', null); });
  canvas.addEventListener('pointerdown', e => {
    const id = lit ? pickAt(e) : null; aim(e); ptr.down = { x: e.clientX, y: e.clientY, t: performance.now(), far: 0, id, pan: panTo, vx: 0, lx: e.clientX, lt: e.timeStamp }; look.t = -1; try { canvas.setPointerCapture(e.pointerId); } catch {}
    onMove(e); if (id === 'cat') { brain.pet(); } if (id === 'yarn') yarn.Y.held = true;
  });
  const up = e => {
    const d = ptr.down; ptr.down = null; if (!d) return; yarn.Y.held = false; const tap = d.far < 9 && performance.now() - d.t < 700 && e.type === 'pointerup';
    if (panMax && !open && d.far > 6 && d.id !== 'cat' && d.id !== 'yarn' && e.timeStamp - d.lt < 60) panTo = clamp(panTo - d.vx * 240 * unit(), -panMax, panMax); // keeps gliding after a flick
    if (d.id === 'yarn') { if (tap) { const a = Math.random() * 6.28; yarn.kick(cos(a) * 3.2, sin(a) * 2.4, 2.2); } emit('yarn'); brain.yarnMoved(); return; }
    if (!tap || d.id === 'cat') return; if (!lit) return emit('light', true);
    if (d.id === 'lamp') return emit('light', false); if (d.id === 'mug') { wob = 1; puff = 1; emit('mug'); brain.glance({ x: -5.4, y: .8, z: 0 }); return; }
    emit('pick', d.id === 'laptop' ? games[max(0, film.i)].id : d.id);
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  const nameOf = id => id === 'cat' ? 'Pet the cat' : id === 'yarn' ? 'Throw the yarn' : byId[id]?.name;
  const hoverStep = () => {
    if (!dirty || !last || last.pointerType !== 'mouse' || ptr.down) return; dirty = false; aim(last); const id = lit ? hit() : null;
    if (id !== over) { over = id; canvas.style.cursor = id ? 'pointer' : ''; emit('hover', id && id !== open ? nameOf(id) : null); }
  };
  const box = new T.Box3(); const top = id => { if (id === 'cat') { cat.toWorld(cat.S.headAt, P); P.y += .85; } else if (id === 'yarn') { P.copy(yarn.ball.position); P.y += .62; } else { box.setFromObject(byId[id].obj); box.getCenter(P); P.y = box.max.y + .12; } P.project(cam); return [(P.x + 1) / 2 * W, (1 - P.y) / 2 * H]; };

  // ---- every frame
  const tint = new T.Color(); let time = 0, puff = 0; const upV = V(0, 1, 0), side = V();
  const step = dt => {
    time += dt;
    // lamp
    lampT += dt; if (lit) { let k = 1; for (let i = 1; i < flicker.length; i++) if (lampT < flicker[i][0]) { const [a, u] = flicker[i - 1], [b, v] = flicker[i]; k = mix(u, v, (lampT - a) / (b - a)); break; } lampK = calm ? 1 : k; } else lampK *= exp(-dt * 16);
    if (!lit && lampT > .5 && lampT - dt <= .5) { const S = cat.S; S.x = .85; S.z = 1.7; S.yaw = -.12; cat.snap('sit'); S.blink = 1; brain.act('sit'); } // in the dark it slips to where its eyes are clear of the words
    desk.lamp.set(lampK); scene.environmentIntensity = mix(.10, .85, lampK); cat.eyeU.lit.value = mix(.62, .9, lampK); desk.moon.intensity = mix(1.0, .6, lampK); desk.laptop.legend.color.setScalar(mix(.30, .62, lampK)); desk.laptop.well.emissiveIntensity = mix(.10, .05, lampK); desk.air.intensity = mix(.16, .36, lampK);
    desk.steam.uniforms.t.value = time; puff = max(0, puff - dt * .5); desk.steam.uniforms.k.value = (.10 + .5 * puff) * mix(.25, 1, lampK);
    // screen
    if (look.t >= 0 && !panMax) look.t = -1; if (lit && !open && !calm) { film.next -= dt; if (film.next < 0) { film.next = 9; film.want = (film.i + 1) % games.length; } }
    if (film.want !== film.i) { film.fade += dt / .16; if (film.fade >= 1) { film.fade = 1; cut(film.want); } } else film.fade = max(0, film.fade - dt / .28);
    const on = mix(.13, .92, lampK) * (1 - film.fade); desk.laptop.film.material.color.setScalar(on); desk.laptop.bar.material.color.setScalar(mix(.10, .85, lampK)); desk.laptop.light.color.setHex(0x86a0ff).lerp(tint.setHex(games[max(0, film.i)].light), lampK); desk.laptop.light.intensity = mix(4.5, 11, lampK) * (1 - film.fade * .8);
    // cat and yarn
    ptr.fresh -= dt; if (last || ptr.down) { const o = ray.ray; aim(last || ptr.down); const z = cat.S.z + 2.6, t = (z - o.origin.z) / o.direction.z; if (t > 0) { ptr.at.copy(o.origin).addScaledVector(o.direction, t); ptr.at.y = max(.05, ptr.at.y); } }
    if (yarn.Y.held && last) { aim(last); const p = deskPoint(P); if (p) { yarn.Y.vx = clamp((p.x - yarn.Y.x) * 11, -9, 9); yarn.Y.vz = clamp((p.z - yarn.Y.z) * 11, -9, 9); } }
    const n = dt > .02 ? 2 : 1; for (let i = 0; i < n; i++) { if (lit || time < .1) brain.update(dt / n, ptr, cam.position); else { cat.S.speed = cat.S.fwd = 0; brain.look.x = cam.position.x; brain.look.y = cam.position.y; brain.look.z = cam.position.z; } P.set(brain.look.x, brain.look.y, brain.look.z); cat.move(dt / n, time, P); const y = yarn.step(dt / n); if (y.hit) emit('bump'); }
    cat.S.wide = lit ? cat.S.wide : true; if (lit && brain.state === 'sit') cat.S.wide = false;
    catShade.position.set(cat.S.x, .006, cat.S.z); catShade.rotation.z = cat.S.yaw + PI / 2;
    moveItems(dt);
    // camera
    if (flyT < 1) { flyT = min(1, flyT + dt / flyD); const e = ease(flyT); view.pos.lerpVectors(from.pos, to.pos, e); view.look.lerpVectors(from.look, to.look, e); view.pos.y += sin(e * PI) * .25; view.fov = mix(from.fov, to.fov, e); view.ox = mix(from.ox, to.ox, e); view.oy = mix(from.oy, to.oy, e); } else copy(view, to);
    const s = 1 - exp(-dt * 3.5); ptr.sx = mix(ptr.sx, calm || touch ? 0 : ptr.x, s); ptr.sy = mix(ptr.sy, calm || touch ? 0 : ptr.y, s); if (look.t >= 0 && !open) { look.t += dt; const t = look.t; panTo = t < 1.6 ? pan0 : t < 3.4 ? panMax * .9 : t < 5 ? -panMax * .55 : pan0; if (t > 5.4) look.t = -1; } pan = mix(pan, open ? 0 : panTo, 1 - exp(-dt * (look.t >= 0 ? 2.6 : ptr.down ? 14 : 6)));
    const far = view.pos.distanceTo(view.look), sw = open ? .012 : .024, px = open ? 0 : pan; side.crossVectors(view.look, upV);
    cam.position.set(view.pos.x + px + ptr.sx * far * sw, view.pos.y - ptr.sy * far * sw * .6, view.pos.z); cam.lookAt(view.look.x + px, view.look.y, view.look.z); cam.fov = view.fov; cam.aspect = W / H; cam.setViewOffset(W, H, view.ox, view.oy, W, H); cam.updateMatrixWorld();
    hoverStep(); if (over) emit('label', top(over));
  };
  const draw = () => gl.render(scene, cam);

  // ---- size and sharpness: as sharp as the screen allows, and only less when the machine is steadily behind
  const dpr = devicePixelRatio || 1, best = touch ? min(dpr, 2) : clamp(dpr, 1.5, 2), shells = cat.coat.map(c => c.visible);
  const steps = [{ r: best }, { r: best, fur: 1 }, { r: best, fur: 1, sh: 1 }]; for (const r of [1.5, 1.25, 1]) if (r < best - .1) steps.push({ r, fur: 1, sh: 1 }); steps.push({ r: .75, fur: 1, sh: 1, last: 1 });
  const pace = { at: 0, wait: 3, ms: [], t: 0, late: 0, was: 0, fixed: false };
  const quality = i => {
    const a = steps[pace.at], b = steps[i], h = desk.lamp.spot.shadow; pace.at = i; pace.wait = 1.2; pace.late = 0;
    cat.coat.forEach((c, k) => { c.visible = shells[k] && (!b.fur || k % 2 === 1); }); if (!a.sh !== !b.sh) { const n = b.sh ? 1024 : 2048; h.mapSize.set(n, n); h.map?.dispose(); h.map = null; }
    if (a.r !== b.r) { gl.setPixelRatio(b.r); gl.setSize(W, H, false); }
  };
  const settle = (s = 1.5) => { pace.wait = max(pace.wait, s); pace.ms.length = pace.t = pace.late = 0; }; // opening things and loading films makes a few slow frames that mean nothing
  const watch = ms => {
    if (pace.fixed) return; if (pace.wait > 0) { pace.wait -= ms / 1000; return; } pace.ms.push(ms); pace.t += ms; if (pace.t < 1000) return;
    const mid = pace.ms.sort((a, b) => a - b)[pace.ms.length >> 1]; pace.ms.length = pace.t = 0;
    if (pace.was && mid < 40 && mid > pace.was * .93) { quality(0); pace.fixed = true; return; }                         // drawing less did not help, so something else sets the pace (a phone saving power): stay sharp
    pace.was = 0; if (mid < 23) { pace.late = 0; return; } if (++pace.late < 2 && mid < 120) return;
    const next = pace.at + 1; if (next >= steps.length || (steps[next].last && mid < 55)) return; if (steps[next].r < steps[pace.at].r) pace.was = mid; quality(next);
  };
  const resize = () => { W = innerWidth; H = innerHeight; gl.setPixelRatio(steps[pace.at].r); gl.setSize(W, H, false); settle(); if (open) aimAt(open); else home(); if (flyT >= 1) copy(view, to); };
  addEventListener('resize', resize); document.addEventListener('visibilitychange', () => settle(2)); resize(); copy(view, to); cut(0); step(1 / 60); gl.compile(scene, cam);
  let was = 0; const run = now => { const ms = now - was; was = now; step(min(.05, ms / 1000)); draw(); if (ms < 1000) watch(ms); };
  if (!window.__hold) gl.setAnimationLoop(run);

  return { light, get lit() { return lit; }, go, get panMax() { return panMax; }, get open() { return open; }, reframe: () => { if (open) { aimAt(open); fly(); } }, start: () => brain.start(), step, draw, pace, steps, cat, yarn, brain, desk, cam, view, gl, calm, touch };
}
