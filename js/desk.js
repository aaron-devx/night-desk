// The room: desk, lamp, laptop, game cases, corkboard, notebook, phone, mug, window.
import * as T from '../lib/three.js';
import { games, tools } from './content.js';

const M = Math, V = (x, y, z) => new T.Vector3(x, y, z);
const std = o => new T.MeshStandardMaterial(o);
const box = (w, h, d, r = .03, s = 3) => new T.RoundedBoxGeometry(w, h, d, s, r);

// Reads printed art one step sharper than the graphics card would on its own.
const crisp = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', T.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )', 'texture2D( map, vMapUv, -.7 )')); }; return m; };
const light = new Set(['wood.jpg', 'wood_br.jpg', 'cork.jpg', 'cork_b.jpg']); // these and the prints also come in a phone size

export async function makeDesk({ load, aniso, lite }) {
  const room = new T.Group(), hot = [];           // hot = things that answer a click
  const tex = async (f, { srgb = true, rep } = {}) => {
    const t = await load((lite && (light.has(f) || /^(cover|bar|card|page|polaroid|phone|shot)/.test(f)) ? 'assets/s/' : 'assets/') + f);
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); }
    t.anisotropy = aniso; return t;
  };
  const put = (geo, mat, x = 0, y = 0, z = 0, parent = room, cast = true, get = true) => {
    const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = get; parent.add(m); return m;
  };
  const names = ['cover', 'bar'].flatMap(k => games.map(g => `${k}_${g.id}.webp`))
    .concat(tools.map(t => `card_${t.id}.webp`), games.map(g => `shot_${g.id}.webp`),
      ['page_left.webp', 'page_right.webp', 'polaroid.webp', 'phone.webp', 'sticky.webp', 'city.jpg']);
  const pic = Object.fromEntries(await Promise.all(names.map(async n => [n.replace(/\.\w+$/, ''), await tex(n)])));
  const [wood, woodBR, wall, wallB, cork, corkB, paperB, feltB] = await Promise.all([
    tex('wood.jpg', { rep: [1, 1] }), tex('wood_br.jpg', { srgb: false, rep: [1, 1] }), tex('wall.jpg', { rep: [2, 1] }),
    tex('wall_b.jpg', { srgb: false, rep: [10, 4.5] }), tex('cork.jpg', { rep: [2.2, 1] }), tex('cork_b.jpg', { srgb: false, rep: [2.2, 1] }),
    tex('paper_b.jpg', { srgb: false }), tex('felt_b.jpg', { srgb: false, rep: [3, 2] })]);

  // soft dark patch under things
  const blobTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), d = g.createImageData(128, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
      const u = M.max(0, M.abs(x - 63.5) - 30) / 32, v = M.max(0, M.abs(y - 63.5) - 30) / 32, a = M.max(0, 1 - M.hypot(u, v));
      d.data[(y * 128 + x) * 4 + 3] = 255 * a * a * (3 - 2 * a);
    }
    g.putImageData(d, 0, 0); return new T.CanvasTexture(c);
  })();
  const blob = (w, d, x, z, k = .6, rot = 0, parent = room, y = .004) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: k, depthWrite: false, color: 0 }));
    m.rotation.set(-M.PI / 2, 0, rot); m.position.set(x, y, z); m.renderOrder = 1; parent.add(m); return m;
  };

  // ---- desk and wall
  const deskMat = std({ map: wood, color: 0xc6cfd4, bumpMap: woodBR, bumpScale: 1.1, roughnessMap: woodBR, roughness: 1, envMapIntensity: .7 });
  const top = put(box(26, .42, 8.6, .07, 4), deskMat, 0, -.21, 0);
  { // lay the planks flat across the top and front
    const p = top.geometry.attributes.position, u = top.geometry.attributes.uv, n = top.geometry.attributes.normal;
    for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 11 + .5, (M.abs(n.getY(i)) > .5 ? p.getZ(i) : p.getZ(i) - p.getY(i)) / 5.5 + .5);
  }
  put(new T.PlaneGeometry(40, 18), std({ map: wall, bumpMap: wallB, bumpScale: .9, roughness: .95, envMapIntensity: .25 }), 0, 7, -4.45, room, false);
  put(new T.PlaneGeometry(40, 20), std({ color: 0x120d0c, roughness: 1 }), 0, -6, 0, room, false).rotation.x = -M.PI / 2;
  put(box(5.6, .02, 3.5, .009, 1), std({ color: 0x2b2a30, roughness: 1, bumpMap: feltB, bumpScale: .5, envMapIntensity: .2 }), -.45, .011, -.55, room, false);

  // ---- window and the city
  const win = new T.Group(); win.position.set(-6.3, 5.0, -4.42); room.add(win);
  const city = put(new T.PlaneGeometry(4.5, 4.4), new T.MeshBasicMaterial({ map: pic.city, color: 0xc8c8d8 }), 0, 0, .02, win, false, false);
  const frameM = std({ color: 0x3a2a22, roughness: .6 });
  for (const [w, h, x, y] of [[4.9, .2, 0, 2.25], [5.2, .2, 0, -2.3], [.2, 4.6, -2.32, 0], [.2, 4.6, 2.32, 0], [.09, 4.4, 0, 0], [4.5, .09, 0, .5]]) put(box(w, h, y < -2 ? .5 : .16, .02), frameM, x, y, y < -2 ? .2 : .06, win);

  // ---- lamp
  const lamp = new T.Group(); lamp.position.set(-5.0, 0, -2.5); room.add(lamp);
  const enamel = new T.MeshPhysicalMaterial({ color: 0x174a4c, roughness: .32, clearcoat: .6, clearcoatRoughness: .2, side: T.DoubleSide });
  const brass = std({ color: 0xb08a4a, metalness: 1, roughness: .32 });
  put(new T.CylinderGeometry(.82, .88, .13, 96), enamel, 0, .07, 0, lamp); blob(2.5, 2.5, -5, -2.5, .7);
  const rod = (a, b, r = .045) => { const d = b.clone().sub(a), m = put(new T.CylinderGeometry(r, r, d.length(), 14), brass, 0, 0, 0, lamp); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m; };
  const j0 = V(0, .1, 0), j1 = V(-.55, 2.45, -.1), j2 = V(1.55, 3.95, .75), aim = V(2.75, 0, 3.35).sub(V(0, 0, 0));
  rod(j0, j1); rod(j1, j2); for (const j of [j1, j2]) put(new T.SphereGeometry(.12, 20, 16), brass, ...j, lamp);
  const head = new T.Group(); head.position.copy(j2); head.quaternion.setFromUnitVectors(V(0, -1, 0), aim.clone().sub(j2).normalize()); lamp.add(head);
  const shade = put(new T.LatheGeometry([[.13, .12], [.16, .1], [.2, -.02], [.42, -.24], [.68, -.52], [.8, -.76], [.82, -.8]].map(p => new T.Vector2(...p)), 112), enamel, 0, 0, 0, head);
  const inner = put(new T.LatheGeometry([[.15, -.02], [.4, -.26], [.66, -.54], [.785, -.78]].map(p => new T.Vector2(...p)), 112), new T.MeshBasicMaterial({ color: 0x000000, side: T.DoubleSide }), 0, 0, 0, head, false, false);
  put(new T.CylinderGeometry(.13, .13, .2, 24), brass, 0, .18, 0, head);
  const bulb = put(new T.SphereGeometry(.21, 24, 18), new T.MeshBasicMaterial({ color: 0 }), 0, -.5, 0, head, false, false);
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,190,110,.9)'); r.addColorStop(.25, 'rgba(255,160,80,.32)'); r.addColorStop(1, 'rgba(255,130,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
  const glow = new T.Sprite(new T.SpriteMaterial({ map: glowTex, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); glow.scale.setScalar(3.4); glow.position.set(0, -.62, 0); head.add(glow);
  const spot = new T.SpotLight(0xffb273, 0, 30, 1.02, .75, 1.35); spot.position.set(0, -.42, 0); head.add(spot);
  spot.target.position.set(0, -4, 0); head.add(spot.target);
  spot.castShadow = true; spot.shadow.mapSize.set(2048, 2048); spot.shadow.radius = 5; spot.shadow.bias = -.0006; spot.shadow.normalBias = .02; spot.shadow.camera.near = .55; spot.shadow.camera.far = 20;
  const bounce = new T.PointLight(0xffb585, 0, 16, 1.4); bounce.position.set(-1.6, 2.0, 1.4); room.add(bounce);
  const wash = new T.PointLight(0xffa35a, 0, 11, 1.5); wash.position.set(-3.2, 5.0, -2.9); room.add(wash);
  const boardLight = new T.SpotLight(0xffd2a6, 0, 16, .62, 1, 1.2); boardLight.position.set(-1.5, 7.6, 3.2); boardLight.target.position.set(2.6, 4.3, -4.4); room.add(boardLight, boardLight.target); // lamp light coming back off the ceiling
  hot.push({ id: 'lamp', name: 'Lamp', obj: lamp });
  const setLamp = k => {
    spot.intensity = 178 * k; bounce.intensity = 8 * k; wash.intensity = 7 * k; boardLight.intensity = 62 * k; glow.material.opacity = k;
    bulb.material.color.setRGB(3.0 * k + .004, 1.75 * k + .004, .72 * k + .004); inner.material.color.setRGB(.95 * k + .002, .44 * k + .002, .13 * k + .002);
    city.material.color.setScalar(.95 - .12 * k);
  };

  // ---- laptop
  const laptop = new T.Group(); laptop.position.set(-.45, .02, -.95); laptop.rotation.y = .05; room.add(laptop);
  const alu = std({ color: 0x5b5c63, metalness: .88, roughness: .38 }), dark = std({ color: 0x0a0a0d, roughness: .32 });
  const flat = (w, d, m, x, y, z) => { const o = put(new T.PlaneGeometry(w, d), m, x, y, z, laptop, false); o.rotation.x = -M.PI / 2; return o; };
  put(box(3.7, .13, 2.45, .06, 6), alu, 0, .075, 0, laptop); put(box(3.5, .02, 2.25, .008, 1), dark, 0, .008, 0, laptop);
  const well = std({ color: 0x0d0d10, roughness: .8, emissive: 0xffd9b0, emissiveIntensity: .05 }); flat(3.38, 1.19, well, 0, .1424, -.385);
  put(new T.CylinderGeometry(.05, .05, 3.1, 20), dark, 0, .125, -1.19, laptop).rotation.z = M.PI / 2;
  put(box(.62, .03, .03, .012, 2), std({ color: 0x2c2d32, metalness: .8, roughness: .5 }), 0, .128, 1.222, laptop, false);
  flat(1.33, .8, std({ color: 0x222226, roughness: .6 }), 0, .1426, .74); put(box(1.30, .008, .772, .003, 1), std({ color: 0x54555c, metalness: .75, roughness: .3 }), 0, .1432, .74, laptop, false);
  blob(4.6, 3.3, -.45, -.95, .75, .05, room, .026);
  const ink = document.createElement('canvas'), inkT = new T.CanvasTexture(ink), legend = new T.MeshBasicMaterial({ map: inkT, transparent: true, depthWrite: false, color: 0x8a8078, toneMapped: false });
  { // keys: width in key units, then what is printed on it
    const U = .22, rows = [
      [.14, [1.5, 'esc'], ...[...Array(12)].map((_, i) => [1, 'F' + (i + 1)]), [1.5, '']],
      [.195, ...['~`', '!1', '@2', '#3', '$4', '%5', '^6', '&7', '*8', '(9', ')0', '_-', '+='].map(k => [1, k]), [2, 'delete', 1]],
      [.195, [2, 'tab', -1], ...[...'QWERTYUIOP'].map(k => [1, k]), [1, '{['], [1, '}]'], [1, '|\\']],
      [.195, [2.25, 'caps lock', -1], ...[...'ASDFGHJKL'].map(k => [1, k]), [1, ':;'], [1, '"\''], [1.75, 'return', 1]],
      [.195, [2.75, 'shift', -1], ...[...'ZXCVBNM'].map(k => [1, k]), [1, '<,'], [1, '>.'], [1, '?/'], [2.25, 'shift', 1]],
      [.195, [1, 'fn', -1], [1, 'ctrl', -1], [1.1, 'opt', -1], [1.4, 'cmd', 1], [6, ''], [1.4, 'cmd', -1], [1.1, 'opt', 1], [.67, 'left'], [.67, 'up'], [.66, 'right']]], keys = []; let z = -.945;
    for (const [d, ...row] of rows) { let x = -7.5 * U; for (const [w, t, side = 0] of row) { if (t === 'up') keys.push([x, z, w * U, d / 2 + .008, 'up', 0], [x, z + d / 2 - .008, w * U, d / 2 + .008, 'down', 0]); else if (t === 'left' || t === 'right') keys.push([x, z + d / 2 - .008, w * U, d / 2 + .008, t, 0]); else keys.push([x, z, w * U, d, t, side]); x += w * U; } z += d; }
    const im = new T.InstancedMesh(box(1, .034, 1, .012, 2), std({ color: 0x19191d, roughness: .55 }), keys.length), m = new T.Matrix4(), G = .026;
    keys.forEach(([x, zz, w, d], i) => im.setMatrixAt(i, m.compose(V(x + w / 2, .152, zz + d / 2), new T.Quaternion(), V(w - G, 1, d - G)))); im.receiveShadow = true; laptop.add(im);
    const K = lite ? 400 : 800, W = 3.3, D = 1.13; ink.width = W * K; ink.height = D * K; inkT.colorSpace = T.SRGBColorSpace; inkT.anisotropy = aniso;
    const print = () => {
      const g = ink.getContext('2d'); g.setTransform(K, 0, 0, K, 1.65 * K, .945 * K); g.clearRect(-2, -1, 4, 3); g.fillStyle = '#fff'; g.textBaseline = 'middle';
      const say = (t, x, y, px, al = 'center') => { g.save(); g.translate(x, y); g.scale(.001, .001); g.font = `500 ${px}px Inter,"Helvetica Neue",Arial,sans-serif`; g.textAlign = al; g.fillText(t, 0, 0); g.restore(); };
      for (const [x, zz, w, d, t, side] of keys) {
        const cx = x + w / 2, cy = zz + d / 2; if (!t) continue;
        if (/^(up|down|left|right)$/.test(t)) { g.save(); g.translate(cx, cy); g.rotate({ up: 0, right: 1, down: 2, left: 3 }[t] * M.PI / 2); g.beginPath(); g.moveTo(0, -.017); g.lineTo(.019, .014); g.lineTo(-.019, .014); g.fill(); g.restore(); }
        else if (t.length === 2 && t[0] !== 'F' && t !== 'fn') { say(t[0], cx, cy - .036, 50); say(t[1], cx, cy + .038, 56); }
        else if (t.length === 1) say(t, cx, cy + .004, 82);
        else if (side) say(t, side < 0 ? x + .034 : x + w - .034, zz + d - .05, 40, side < 0 ? 'left' : 'right'); else say(t, cx, cy, 40);
      }
      inkT.needsUpdate = true;
    };
    print(); document.fonts?.load?.('500 80px Inter').then(print, () => {}); flat(W, D, legend, 0, .1699, -.945 + D / 2).receiveShadow = false;
  }
  { // a cat sticker by the trackpad
    const c = document.createElement('canvas'); c.width = 320; c.height = 270; const g = c.getContext('2d'), P = new Path2D('M14 6l19 13q17-5 34 0L86 6l3 38q-5 32-39 32T11 44z'); g.setTransform(2.9, 0, 0, 2.9, 15, 18); g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = '#f4efe6'; g.stroke(P); g.fillStyle = '#17141a'; g.fill(P); g.fillStyle = '#e0392d'; for (const x of [35, 65]) { g.beginPath(); g.arc(x, 43, 8, 0, 7); g.fill(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; const o = flat(.4, .3375, std({ map: t, transparent: true, roughness: .35 }), 1.3, .1432, .8); o.rotation.z = -.16;
  }
  const lid = new T.Group(); lid.position.set(0, .13, -1.18); lid.rotation.x = -.25; laptop.add(lid);
  put(box(3.7, 2.42, .075, .035, 6), alu, 0, 1.23, -.02, lid); put(box(3.6, 2.32, .02, .009, 3), dark, 0, 1.23, .02, lid);
  put(new T.CircleGeometry(.021, 24), std({ color: 0x23232c, roughness: .2 }), 0, 2.362, .0312, lid, false); put(new T.CircleGeometry(.010, 20), new T.MeshPhysicalMaterial({ color: 0x0a1030, roughness: .05, clearcoat: 1 }), 0, 2.362, .0318, lid, false);
  const SW = 3.42, SH = SW / 1.6, screen = new T.Group(); screen.position.set(0, 1.26, .034); lid.add(screen);
  const scr = (w, h, y, z) => put(new T.PlaneGeometry(w, h), crisp(new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })), 0, y, z, screen, false, false);
  const film = scr(SW, SW / 2, SH / 2 - SW / 4, 0), bar = scr(SW, SW / 8, -SH / 2 + SW / 16, 0);
  const glass = put(new T.PlaneGeometry(SW, SH), new T.MeshPhysicalMaterial({ color: 0, transparent: true, opacity: .06, roughness: .12, clearcoat: 1 }), 0, 0, .004, screen, false, false);
  const scrLight = new T.SpotLight(0xffffff, 0, 9, 1.2, 1, 1.3); scrLight.position.set(0, .3, .2); scrLight.target.position.set(0, -1.6, 3); screen.add(scrLight, scrLight.target);
  hot.push({ id: 'laptop', name: 'Laptop', obj: laptop });

  // ---- game cases on a wooden ledge
  const shelf = new T.Group(); shelf.position.set(4.35, 0, -1.55); shelf.rotation.y = -.13; room.add(shelf);
  const ledge = std({ map: wood, color: 0x86746a, roughness: .7, bumpMap: woodBR, bumpScale: .6 });
  put(box(5.9, .16, .74, .03), ledge, 0, .08, 0, shelf); put(box(5.9, .2, .09, .03), ledge, 0, .18, .36, shelf); put(box(5.9, .95, .08, .03), ledge, 0, .55, -.36, shelf).rotation.x = -.16; blob(6.9, 1.7, 4.35, -1.55, .75, -.13);
  const cases = games.map((g, i) => {
    const c = new T.Group(); c.position.set(-2.12 + i * 1.415, 1.13, .02); c.rotation.set(-.17, .05 - i * .035, [-.012, .014, -.008, .02][i]); shelf.add(c);
    put(box(1.32, 1.86, .17, .035, 4), new T.MeshPhysicalMaterial({ color: 0x1a1416, roughness: .3, clearcoat: .5 }), 0, 0, 0, c);
    put(new T.PlaneGeometry(1.255, 1.757), crisp(new T.MeshPhysicalMaterial({ map: pic['cover_' + g.id], roughness: .5, clearcoat: .7, clearcoatRoughness: .18, emissive: 0xffffff, emissiveMap: pic['cover_' + g.id], emissiveIntensity: .16 })), .012, 0, .0875, c, false);
    c.userData.home = { p: c.position.clone(), q: c.quaternion.clone() }; hot.push({ id: g.id, name: g.title, obj: c, lift: true }); return c;
  });

  // ---- corkboard
  const board = new T.Group(); board.position.set(2.45, 4.72, -4.36); room.add(board);
  const BW = 8.3, BH = 3.75; put(new T.PlaneGeometry(BW, BH), std({ map: cork, bumpMap: corkB, bumpScale: .5, color: 0xaeb6ba, roughness: 1, envMapIntensity: .2 }), 0, 0, .04, board, false);
  for (const [w, h, x, y] of [[BW + .3, .19, 0, BH / 2], [BW + .3, .19, 0, -BH / 2], [.19, BH, -BW / 2 - .05, 0], [.19, BH, BW / 2 + .05, 0]]) put(box(w, h, .2, .03), ledge, x, y, .06, board);
  const redPin = new T.MeshPhysicalMaterial({ color: 0xc9241a, roughness: .25, clearcoat: 1 });
  const spots = { gatemcp: [-3.05, .86, 1.72, .03], kursoko: [-1.0, .98, 1.62, -.035], erd: [1.02, .84, 1.75, .02], nocturnette: [3.05, 1.02, 1.8, -.03], telic: [-3.12, -.93, 1.66, -.03], deepsight: [-1.12, -.8, 1.66, .04], specter: [.98, -.98, 1.76, -.02], more: [3.0, -.72, 1.42, .05] };
  const cards = tools.map(t => {
    const [x, y, w, r] = spots[t.id], m = pic['card_' + t.id], h = w * m.image.height / m.image.width, c = new T.Group(); c.position.set(x, y, .06); c.rotation.z = r; board.add(c);
    const g = new T.PlaneGeometry(w, h, 10, 10), p = g.attributes.position; // paper that lifts at the bottom
    for (let i = 0; i < p.count; i++) { const v = .5 - p.getY(i) / h, u = p.getX(i) / w; p.setZ(i, .016 + .085 * v * v + .05 * v * u * u); } g.computeVertexNormals();
    const f = put(g, crisp(std({ map: m, roughness: .82, bumpMap: paperB, bumpScale: .5, side: T.DoubleSide, envMapIntensity: .3 })), 0, 0, 0, c);
    const pin = put(new T.SphereGeometry(.068, 18, 14), redPin, 0, h / 2 - .1, .09, c); put(new T.CylinderGeometry(.035, .045, .06, 14), redPin, 0, h / 2 - .1, .04, c).rotation.x = M.PI / 2;
    c.userData = { size: [w, h], pin: V(0, h / 2 - .1, .085) }; hot.push({ id: t.id, name: t.title, obj: c, lift: .06 }); return c;
  });
  const threadM = std({ color: 0xc4261b, roughness: .8 });
  const string = (pts, r = .013, parent = room) => put(new T.TubeGeometry(new T.CatmullRomCurve3(pts), pts.length * 14, r, 6), threadM, 0, 0, 0, parent, true, false);
  board.updateMatrixWorld(true); room.updateMatrixWorld(true);
  const pinAt = id => { const c = cards[tools.findIndex(t => t.id === id)]; return c.localToWorld(c.userData.pin.clone()); };
  const order = ['gatemcp', 'kursoko', 'erd', 'nocturnette', 'more', 'specter', 'deepsight', 'telic'];
  for (let i = 0; i < order.length - 1; i++) {
    const a = pinAt(order[i]), b = pinAt(order[i + 1]), m = a.clone().lerp(b, .5); m.y -= .05 + a.distanceTo(b) * .035; m.z += .05;
    const edge = board.position.x + 4.06, round = [V(a.x + .55, a.y + .05, a.z), V(edge, a.y - .3, a.z), V(edge, b.y + .1, b.z), V(b.x + .5, b.y - .08, b.z + .02)]; // beside the card, not over it
    string(order[i] === 'nocturnette' ? [a, ...round, b] : [a, m, b]);
  }
  { const a = pinAt('telic'); string([a, V(a.x - .5, a.y - .03, -4.2), V(a.x - .93, a.y - .22, -4.2), V(-1.78, 3.1, -4.12), V(-2.2, 2.35, -4.18), V(-2.75, 1.4, -4.3), V(-2.9, .3, -4.2), V(-3.0, .02, -3.95)]); }
  const threadStart = V(-3.0, .02, -3.95);

  // ---- notebook and photo
  const book = new T.Group(); book.position.set(3.25, 0, 2.0); book.rotation.y = -.07; room.add(book);
  const PW = 1.42, PH = PW * 1.32; put(box(PW * 2 + .14, .035, PH + .12, .015), std({ color: 0x6d1d18, roughness: .6 }), 0, .018, 0, book); blob(3.7, 2.7, 3.25, 2.0, .6, -.07);
  for (const s of [-1, 1]) {
    const g = new T.PlaneGeometry(PW, PH, 18, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = (p.getX(i) * s + PW / 2) / PW; p.setZ(i, .1 * M.pow(M.sin(M.PI * M.min(1, u * 1.25 + .06)), .8) * (1 - .55 * u) + .045); } g.computeVertexNormals();
    const m = put(g, crisp(std({ map: pic[s < 0 ? 'page_left' : 'page_right'], roughness: .9, bumpMap: paperB, bumpScale: .35, envMapIntensity: .3 })), s * PW / 2, .015, 0, book); m.rotation.x = -M.PI / 2;
    put(box(PW - .02, .024, PH - .02, .01, 1), std({ color: 0xd9d0bf, roughness: 1 }), s * PW / 2, .042, 0, book, false);
  }
  const pen = put(new T.CylinderGeometry(.032, .032, 1.35, 14), std({ color: 0x15161c, roughness: .35 }), 1.72, .06, .1, book); pen.rotation.set(M.PI / 2, 0, .16);
  put(new T.CylinderGeometry(.033, .012, .13, 14), brass, 0, .72, 0, pen);
  const photo = put(new T.PlaneGeometry(.98, .98 * 1.1875), crisp(std({ map: pic.polaroid, roughness: .4, envMapIntensity: .5 })), -1.83, .03, -.42, book); photo.rotation.set(-M.PI / 2, 0, .16); blob(1.4, 1.6, -1.83, -.42, .4, .16, book, .012);
  hot.push({ id: 'about', name: 'About me', obj: book });

  // ---- phone
  const phone = new T.Group(); phone.position.set(6.0, .06, 1.75); phone.rotation.y = -.16; room.add(phone);
  put(box(.86, .09, 1.76, .042, 4), std({ color: 0x232228, metalness: .8, roughness: .3 }), 0, 0, 0, phone); const phoneBlob = blob(1.4, 2.4, 6.0, 1.75, .6, -.16);
  const pscr = put(new T.PlaneGeometry(.79, .79 * 1340 / 640), crisp(new T.MeshBasicMaterial({ map: pic.phone, color: 0x9a9a9a, toneMapped: false })), 0, .0465, 0, phone, false, false); pscr.rotation.x = -M.PI / 2;
  const clockC = document.createElement('canvas'); clockC.width = 1024; clockC.height = 400; const clockT = new T.CanvasTexture(clockC); clockT.colorSpace = T.SRGBColorSpace; clockT.anisotropy = aniso;
  const clock = put(new T.PlaneGeometry(.64, .25), new T.MeshBasicMaterial({ map: clockT, transparent: true, color: 0xb0b0b0, toneMapped: false }), 0, .048, -.53, phone, false, false); clock.rotation.x = -M.PI / 2;
  const tick = () => {
    const g = clockC.getContext('2d'), d = new Date(); g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, 512, 200); g.fillStyle = '#fff'; g.textAlign = 'center';
    g.font = '500 34px "Inter",sans-serif'; g.fillText(d.toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' }), 256, 40);
    g.font = '600 132px "Inter",sans-serif'; g.fillText(d.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M/i, ''), 256, 162); clockT.needsUpdate = true;
  };
  tick(); setInterval(tick, 15000); document.fonts?.ready.then(tick);
  phone.userData = { screen: pscr, clock, blob: phoneBlob, home: { p: phone.position.clone(), q: phone.quaternion.clone() } };
  hot.push({ id: 'contact', name: 'Say hello', obj: phone, lift: .08 });

  // ---- mug
  const mug = new T.Group(); mug.position.set(-5.5, 0, .25); mug.rotation.y = 2.5; room.add(mug);
  const glaze = new T.MeshPhysicalMaterial({ color: 0xd8cdbb, roughness: .38, clearcoat: .5, side: T.DoubleSide });
  put(new T.LatheGeometry([[0, .02], [.3, .02], [.37, .06], [.4, .2], [.41, .78], [.4, .82], [.37, .8], [.36, .2], [0, .1]].map(p => new T.Vector2(...p)), 96), glaze, 0, 0, 0, mug);
  put(new T.TorusGeometry(.21, .052, 14, 30, M.PI * 1.15), glaze, .41, .43, 0, mug).rotation.z = -M.PI * .57;
  put(new T.CircleGeometry(.365, 40), new T.MeshPhysicalMaterial({ color: 0x1c0d06, roughness: .12, clearcoat: 1 }), 0, .68, 0, mug, false).rotation.x = -M.PI / 2; blob(1.35, 1.35, -5.5, .25, .65);
  const steam = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 0 } },
    vertexShader: 'varying vec2 u;uniform float t;void main(){u=uv;vec3 p=position;p.x+=sin(uv.y*5.-t*1.3)*.09*uv.y+sin(uv.y*11.-t*2.1)*.03*uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader: 'varying vec2 u;uniform float t,k;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){float a=n(vec2(u.x*4.,u.y*3.-t*.7))*n(vec2(u.x*7.+4.,u.y*5.-t*1.1));a=smoothstep(.12,.7,a)*smoothstep(0.,.25,u.x)*smoothstep(1.,.75,u.x)*smoothstep(0.,.12,u.y)*(1.-u.y);gl_FragColor=vec4(1.,.86,.72,a*k);}' });
  const puff = new T.Mesh(new T.PlaneGeometry(.62, 1.5, 1, 14), steam); puff.position.set(-5.5, 1.48, .25); room.add(puff);
  hot.push({ id: 'mug', name: 'Coffee', obj: mug });

  // sticky note on the wall
  const st = put(new T.PlaneGeometry(.95, .95), crisp(std({ map: pic.sticky, roughness: .9 })), -2.95, 4.35, -4.37, room, false); st.rotation.set(-.06, 0, -.07);

  // ---- light that is there without the lamp
  const moon = new T.DirectionalLight(0x7f97e6, .55); moon.position.set(-6, 6, -1.5); moon.target.position.set(2, 0, 1.5); room.add(moon, moon.target);
  const air = new T.HemisphereLight(0x6f78a8, 0x3a2218, .32); room.add(air);

  return { room, hot, pic, lamp: { set: setLamp, group: lamp, spot }, laptop: { group: laptop, legend, well, screen, film, bar, light: scrLight, size: [SW, SH] }, cases, shelf, board, cards, book, photo, phone, mug, steam, blob, moon, air, threadStart, threadM, city };
}
