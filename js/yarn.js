// The red yarn ball and the loose thread that ties the desk together.
import * as T from '../lib/three.js';

const { sin, cos, min, max, hypot, PI, sqrt, exp } = Math;
export const BALL = .43;

export function makeYarn({ start, blob, room }) {
  // ---- the ball: one long strand wound round and round, changing direction every few turns
  const pts = [], v = new T.Vector3(), q = new T.Quaternion(), ax = new T.Vector3(); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const base = new T.Mesh(new T.SphereGeometry(BALL * .93, 48, 32), new T.MeshStandardMaterial({ color: 0x5a0f0a, roughness: 1 }));
  const ball = new T.Group(); ball.add(base); base.castShadow = true;
  const red = new T.MeshPhysicalMaterial({ color: 0xc9261b, roughness: .85, sheen: .6, sheenRoughness: .5, sheenColor: 0xff8a70 });
  const parts = [];
  for (let w = 0; w < 13; w++) { // 13 bundles of parallel loops
    ax.set(rnd() - .5, rnd() - .5, rnd() - .5).normalize(); q.setFromUnitVectors(new T.Vector3(0, 0, 1), ax);
    const loops = 7, r = BALL * (.955 + .0045 * w), line = [];
    for (let i = 0; i <= loops * 26; i++) { const a = i / 26 * 2 * PI, off = (i / (loops * 26) - .5) * .30 * (1 + .1 * w % .2), k = sqrt(1 - off * off / (r * r)); line.push(new T.Vector3(cos(a) * r * k, sin(a) * r * k, off).applyQuaternion(q)); }
    parts.push(new T.TubeGeometry(new T.CatmullRomCurve3(line), loops * 36, .0215, 7));
  }
  const wound = new T.Mesh(T.mergeGeometries(parts), red); wound.castShadow = wound.receiveShadow = true; ball.add(wound); room.add(ball);
  const shade = blob(1.3, 1.3, 0, 0, .7);

  // ---- the loose thread: points on the desk, pulled along by the ball
  const N = 54, SEG = 8, R = .019, rope = Array.from({ length: N }, () => ({ x: 0, z: 0, px: 0, pz: 0 }));
  const soft = rope.map(() => ({ x: 0, z: 0 }));
  const geo = new T.BufferGeometry(), pos = new Float32Array(N * SEG * 3), nor = new Float32Array(N * SEG * 3), idx = [];
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < SEG; j++) { const a = i * SEG + j, b = i * SEG + (j + 1) % SEG; idx.push(a, a + SEG, b, b, a + SEG, b + SEG); }
  geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setIndex(idx);
  const thread = new T.Mesh(geo, new T.MeshStandardMaterial({ color: 0xd02a1e, roughness: .8 })); thread.castShadow = true; thread.frustumCulled = false; room.add(thread);

  const Y = { x: -2.6, z: 2.45, vx: 0, vz: 0, hop: 0, vh: 0, held: false, ball, moved: 0 };
  const BOX = { x0: -3.9, x1: 1.1, z0: .55, z1: 3.55 };
  const solid = [[-2.45, 1.55, -2.3, .42]]; // the laptop: thread goes round it
  const place = () => { for (let i = 0; i < N; i++) { const k = i / (N - 1), p = rope[i]; p.x = p.px = start.x + (Y.x - start.x) * k + sin(k * 9) * .28 * sin(k * PI) - .55 * sin(k * PI); p.z = p.pz = start.z + (Y.z - start.z) * k; } };
  const spin = new T.Quaternion(), axis = new T.Vector3();

  const step = dt => {
    // ball
    const sp = hypot(Y.vx, Y.vz); const drag = exp(-dt * (1.05 + .5 / (sp + .3))); Y.vx *= drag; Y.vz *= drag; if (sp < .02 && !Y.held) Y.vx = Y.vz = 0;
    const dx = Y.vx * dt, dz = Y.vz * dt; Y.x += dx; Y.z += dz; let hit = 0;
    if (Y.x < BOX.x0) { Y.x = BOX.x0; hit = -Y.vx; Y.vx *= -.55; } if (Y.x > BOX.x1) { Y.x = BOX.x1; hit = Y.vx; Y.vx *= -.55; }
    if (Y.z < BOX.z0) { Y.z = BOX.z0; hit = -Y.vz; Y.vz *= -.55; } if (Y.z > BOX.z1) { Y.z = BOX.z1; hit = Y.vz; Y.vz *= -.55; }
    Y.vh -= 14 * dt; Y.hop += Y.vh * dt; if (Y.hop < 0) { Y.hop = 0; Y.vh = Y.vh < -1 ? -Y.vh * .35 : 0; }
    const d = hypot(dx, dz); if (d > 1e-5) { axis.set(dz / d, 0, -dx / d); ball.quaternion.premultiply(spin.setFromAxisAngle(axis, d / BALL)); }
    ball.position.set(Y.x, BALL + Y.hop, Y.z); shade.position.set(Y.x, .005, Y.z); shade.material.opacity = .7 / (1 + Y.hop * 3);
    // thread
    const ex = Y.x, ez = Y.z, span = hypot(ex - start.x, ez - start.z), want = max(4.6, span * 1.1) / (N - 1);
    for (let i = 1; i < N - 1; i++) { const p = rope[i], vx = (p.x - p.px) * .82, vz = (p.z - p.pz) * .82; p.px = p.x; p.pz = p.z; p.x += vx; p.z += vz; }
    for (let i = 2; i < N - 2; i++) { const p = rope[i], a = rope[i - 2], b = rope[i + 2]; p.x += ((a.x + b.x) / 2 - p.x) * .16; p.z += ((a.z + b.z) / 2 - p.z) * .16; } // yarn does not like sharp corners
    for (let it = 0; it < 12; it++) {
      rope[0].x = start.x; rope[0].z = start.z; rope[N - 1].x = ex; rope[N - 1].z = ez;
      for (let i = 0; i < N - 1; i++) { const a = rope[i], b = rope[i + 1]; let x = b.x - a.x, z = b.z - a.z; const l = hypot(x, z) || 1e-4, f = (l - want) / l * (l > want ? .5 : .04); x *= f; z *= f; if (i) { a.x += x; a.z += z; } if (i < N - 2) { b.x -= x; b.z -= z; } }
      for (let i = 1; i < N - 1; i++) { const p = rope[i]; for (const [x0, x1, z0, z1] of solid) if (p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1) { const l = p.x - x0, r = x1 - p.x, f = z1 - p.z; if (l < r && l < f) p.x = x0; else if (f < r) p.z = z1; else p.x = x1; }
        const bx = p.x + 5, bz = p.z + 2.5, bl = hypot(bx, bz); if (bl < .95) { p.x = -5 + bx / bl * .95; p.z = -2.5 + bz / bl * .95; } }
    }
    for (let i = 0; i < N; i++) { const p = rope[i], a = rope[max(0, i - 1)], b = rope[min(N - 1, i + 1)], s = soft[i]; s.x = (a.x + b.x + p.x * 2) / 4; s.z = (a.z + b.z + p.z * 2) / 4; }
    for (let i = 0; i < N; i++) {
      const p = soft[i], a = soft[max(0, i - 1)], b = soft[min(N - 1, i + 1)]; let tx = b.x - a.x, tz = b.z - a.z; const l = hypot(tx, tz) || 1e-4; tx /= l; tz /= l;
      const near = hypot(p.x - ex, p.z - ez), y = R + (i === N - 1 ? .1 : 0) + max(0, .1 - near * .4) * .3 + Y.hop * max(0, 1 - near);
      for (let j = 0; j < SEG; j++) { const g = j / SEG * 2 * PI, s = cos(g), u = sin(g), o = (i * SEG + j) * 3; nor[o] = -tz * s; nor[o + 1] = u; nor[o + 2] = tx * s; pos[o] = p.x - tz * s * R; pos[o + 1] = y + u * R; pos[o + 2] = p.z + tx * s * R; }
    }
    geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
    return { hit: hit > .6 ? hit : 0, speed: sp };
  };
  const kick = (vx, vz, up = 0) => { Y.vx += vx; Y.vz += vz; Y.vh = max(Y.vh, up); Y.moved = performance.now(); };
  place(); for (let i = 0; i < 60; i++) step(1 / 60);
  return { Y, ball, step, kick, BOX };
}
