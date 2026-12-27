// The cat. One skin over 30 bones; every bone is placed each frame from a few pose numbers,
// so the feet can stay planted while the body moves.
import * as T from '../lib/three.js';

const { sin, cos, min, max, abs, hypot, atan2, sqrt, PI, exp, random } = Math;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const clamp = (x, a, b) => min(b, max(a, x)), mix = (a, b, k) => a + (b - a) * k;
const ease = k => k * k * (3 - 2 * k), fract = x => x - Math.floor(x);
const turn = a => atan2(sin(a), cos(a));
const LEGS = ['fuL', 'fuR', 'huL', 'huR'];

// Poses, in the cat's own space: it faces +z, 1 unit is about its shoulder height.
// h* hips, c* chest, *p pitch, *w yaw, nk neck pitch, f*/b* front and back feet (half width, z),
// hock 0 standing to 1 flat, tp/tc/tw tail pitch, curl and wrap.
const STAND = { hx: 0, hy: .9, hz: -.62, cx: 0, cy: .92, cz: .52, hp: 0, cp: 0, hw: 0, cw: 0, nk: .95, nw: 0, fx: .16, fz: .55, bx: .18, bz: -.52, hock: 0, tp: .35, tc: .13, tw: 0, ts: 0, look: 1, hd: 0, hy2: 0, roll: 0, ear: 0, eye: 1 };
export const POSES = {
  stand: STAND,
  walk: { ...STAND, hy: .87, cy: .88, nk: .72, tp: .55, tc: .15 },
  sit: { ...STAND, hy: .37, hz: -.36, cy: .90, cz: .20, hp: 1.12, cp: .62, nk: 1.12, fx: .105, fz: .34, bx: .235, bz: .10, hock: 1, tp: -.5, tc: 0, tw: .36, ts: 1.25 },
  play: { ...STAND, hy: .84, hz: -.6, cy: .46, cz: .44, hp: -.25, cp: -.12, nk: .7, fx: .2, fz: .86, bx: .22, bz: -.5, hock: .1, tp: .7, tc: .12 },
  stretch: { ...STAND, hy: .98, hz: -.72, cy: .34, cz: .36, hp: -.45, cp: -.1, nk: .75, fx: .15, fz: 1.0, bx: .19, bz: -.62, tp: .95, tc: .14, look: .2, hd: .15, eye: .1 },
  loaf: { ...STAND, hy: .33, hz: -.5, cy: .36, cz: .44, hp: .12, cp: .05, nk: 1.0, fx: .1, fz: .52, bx: .2, bz: -.2, hock: 1, tp: -.4, tc: 0, tw: .36, ts: 1.2, eye: .6 },
  sleep: { ...STAND, hx: .1, hy: .27, hz: -.44, cx: .14, cy: .27, cz: .42, hw: 1.3, cw: -1.22, nk: .12, nw: -1.75, fx: .09, fz: .1, bx: .1, bz: -.1, hock: 1, tp: -.25, tc: 0, tw: .3, ts: .1, look: 0, hd: -.12, hy2: -2.05, roll: .22, eye: 0 },
};

export async function makeCat({ bin, meta, shells = 8 }) {
  const n = meta.points, m = meta.faces; let o = 0;
  const take = (A, k, step) => { const a = new A(bin, o, k); o += k * step; return a; };
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(take(Float32Array, 3 * n, 4), 3));
  geo.setAttribute('normal', new T.BufferAttribute(take(Int16Array, 3 * n, 2), 3, true));
  geo.setAttribute('skinIndex', new T.BufferAttribute(take(Uint8Array, 4 * n, 1), 4));
  geo.setAttribute('skinWeight', new T.BufferAttribute(take(Uint16Array, 4 * n, 2), 4, true));
  geo.setIndex(new T.BufferAttribute(take(Uint16Array, 3 * m, 2), 1));

  // ---- bones: matrixWorld holds "rest pose to current pose" directly
  const names = meta.bones, id = Object.fromEntries(names.map((b, i) => [b, i]));
  const bones = names.map(() => { const b = new T.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
  const skeleton = new T.Skeleton(bones, names.map(() => new T.Matrix4()));
  const root = new T.Group();
  const skinned = mat => {
    const s = new T.SkinnedMesh(geo, mat); s.bindMode = T.DetachedBindMode; s.bind(skeleton, new T.Matrix4());
    s.frustumCulled = false; root.add(s); return s;
  };

  // ---- fur
  const common = `
    varying vec3 vRest; varying vec3 vRestN;
    float furLen(vec3 p){
      vec3 q=vec3(abs(p.x),p.y,p.z); float l=.062;
      l*=mix(.35,1.,smoothstep(.1,.24,distance(q,vec3(.16,1.56,1.27))));   // short round the eyes
      l*=mix(.25,1.,smoothstep(.05,.2,distance(q,vec3(0.,1.43,1.34))));    // and the nose
      l*=mix(1.,.45,smoothstep(1.74,1.95,p.y));                             // ears
      l*=mix(.55,1.,smoothstep(.05,.35,p.y));                               // paws
      l*=1.+.5*smoothstep(.16,.0,distance(q,vec3(.29,1.40,.95)))+.35*smoothstep(.25,0.,distance(q,vec3(0.,1.08,.74)));
      return l; }`;
  const furMat = h => {
    const mat = new T.MeshPhysicalMaterial({ color: 0x161214, roughness: .68, sheen: 1, sheenRoughness: .42, sheenColor: 0x5c4c47, envMapIntensity: 1.5 });
    if (h > 0) Object.assign(mat, { alphaToCoverage: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.ZeroFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }); // hair ends fade instead of stepping
    mat.onBeforeCompile = s => {
      s.uniforms.uH = { value: h };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uH;' + common)
        .replace('#include <begin_vertex>', `vRest=position; vRestN=normal; float L=furLen(position);
          vec3 comb=vec3(0.,-.55,-1.); comb-=normal*dot(comb,normal);
          vec3 transformed=position+normal*L*uH+comb*L*uH*uH*.75;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          uniform float uH; varying vec3 vRest; varying vec3 vRestN;
          float h1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 fq=vRest*56.; vec3 fi=floor(fq); float fr=h1(fi);
          if(uH>0.){ vec3 fj=vec3(h1(fi+3.1),h1(fi+7.7),h1(fi+5.3))*.5-.25; float fd=length(fract(fq)-.5-fj); float fe=.64*(1.-uH/(.35+.65*fr)), fw=clamp(length(fwidth(fq))*.55,.02,1.2); float fa=fe>0.?clamp((fe-fd)/fw+.5,0.,1.):0.; if(fa<.06) discard; diffuseColor.a=fa; }
          diffuseColor.rgb*=mix(.55,1.5,uH)*(.75+.5*fr);
          vec3 ep=vec3(abs(vRest.x),vRest.yz); float inEar=smoothstep(.15,.45,vRestN.z)*smoothstep(1.74,1.82,ep.y)*smoothstep(.115,.05,abs(ep.x-mix(.225,.295,(ep.y-1.72)/.3))*(1.+1.6*max(0.,ep.y-1.76)/.25));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.048,.046),inEar*.85);`);
    };
    mat.customProgramCacheKey = () => 'fur' + (h > 0);
    return mat;
  };
  const skin = skinned(furMat(0)); skin.castShadow = skin.receiveShadow = true;
  const coat = []; for (let i = 1; i <= shells; i++) { const s = skinned(furMat(i / shells)); s.receiveShadow = true; coat.push(s); }

  // ---- face: eyes, nose, whiskers, all riding on the head bone
  const face = new T.Group(); face.matrixAutoUpdate = false; root.add(face);
  const eyeU = { open: { value: 1 }, slit: { value: .3 }, gaze: { value: new T.Vector2() }, lit: { value: 1 } };
  const eyeM = new T.ShaderMaterial({ uniforms: eyeU, vertexShader: 'varying vec2 p;varying vec3 n;void main(){p=position.xy;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p;varying vec3 n;uniform float open,slit,lit;uniform vec2 gaze;
      void main(){ float x=p.x,y=p.y; float a=1.-x*x*.9; float up=mix(-.34,.98,open)*a, lo=mix(-.42,-.98,open)*a;
        if(open<.12){ if(abs(y+.36*a)>.085) discard; gl_FragColor=vec4(vec3(.085,.06,.055)*lit,1.); }
        else { if(y>up||y<lo) discard; vec2 q=p-gaze*.3; float r=length(q);
          vec3 c=mix(vec3(.93,.86,.42),vec3(.42,.60,.22),smoothstep(.12,.85,r)); c*=1.-.75*smoothstep(.72,1.,length(p)); c*=.86+.14*sin(atan(q.y,q.x)*34.);
          float pu=length(vec2(q.x/max(slit,.05),q.y/.74)); c=mix(vec3(.004),c,smoothstep(.9,1.08,pu));
          c*=1.-.45*smoothstep(up-.38,up,y);
          c*=lit; c+=vec3(1.)*smoothstep(.17,.1,length(p-vec2(-.26,.36)))*min(1.,lit); c+=.25*smoothstep(.09,.04,length(p-vec2(.3,-.28)))*min(1.,lit);
          gl_FragColor=vec4(c,1.); }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const eyes = [1, -1].map(s => { const e = new T.Mesh(new T.SphereGeometry(1, 28, 20), eyeM); e.scale.set(.104, .108, .06); e.position.set(s * .163, 1.562, 1.238); e.rotation.set(-.2, s * .3, 0); face.add(e); return e; });
  const nose = new T.Mesh(new T.SphereGeometry(1, 20, 14), new T.MeshPhysicalMaterial({ color: 0x8a3b36, roughness: .35, clearcoat: .5 })); nose.scale.set(.042, .028, .024); nose.position.set(0, 1.462, 1.352); face.add(nose);
  const wm = new T.MeshBasicMaterial({ color: 0xcfc4b8, transparent: true, opacity: .55 }); const whisk = [];
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) {
    const c = new T.QuadraticBezierCurve3(V(s * .09, 1.415 - i * .02, 1.3), V(s * .28, 1.45 - i * .035, 1.36), V(s * (.52 - i * .03), 1.45 - i * .085, 1.24 - i * .02));
    const w = new T.Mesh(new T.TubeGeometry(c, 12, .0034, 4), wm); face.add(w); whisk.push(w);
  }

  // ---- bone math
  const X = V(1, 0, 0), Y = V(0, 1, 0), t1 = V(), t2 = V(), t3 = V(), mB = new T.Matrix4(), mS = new T.Matrix4();
  const basis = (out, a, dir, side, k = 1) => { // z along the bone, x to the cat's left
    t1.copy(side).addScaledVector(dir, -side.dot(dir)); if (t1.lengthSq() < 1e-6) t1.set(0, 0, 1).addScaledVector(dir, -dir.z); t1.normalize(); t2.crossVectors(dir, t1);
    return out.set(t1.x, t2.x, dir.x * k, a.x, t1.y, t2.y, dir.y * k, a.y, t1.z, t2.z, dir.z * k, a.z, 0, 0, 0, 1);
  };
  const rest = names.map(b => { const a = V(...meta.rest[b][0]), e = V(...meta.rest[b][1]), d = e.clone().sub(a), len = d.length(); d.normalize(); const mt = basis(new T.Matrix4(), a, d, X); return { a, e, len, mt, inv: mt.clone().invert() }; });
  const R = b => rest[id[b]];
  const place = (b, a, e, side) => { const r = R(b); t3.copy(e).sub(a); const len = t3.length() || 1e-4; t3.divideScalar(len); basis(mB, a, t3, side, clamp(len / r.len, .7, 1.25)); bones[id[b]].matrixWorld.multiplyMatrices(mB, r.inv); };
  const joint = { // where legs and neck hang from, in their parent bone
    neck: R('neck').a, fuL: R('fuL').a, fuR: R('fuR').a, huL: R('huL').a, huR: R('huR').a };
  const from = (parent, p, out) => out.copy(p).applyMatrix4(bones[id[parent]].matrixWorld);
  const knee = (a, c, l1, l2, pole, out) => { // two-bone IK
    t1.copy(c).sub(a); let d = t1.length(); const reach = l1 + l2; if (d > reach * .999) { return out.copy(a).addScaledVector(t1, l1 / reach); }
    d = max(d, abs(l1 - l2) + .01); t1.normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = sqrt(max(0, l1 * l1 - x * x));
    t2.copy(pole).addScaledVector(t1, -pole.dot(t1)).normalize(); return out.copy(a).addScaledVector(t1, x).addScaledVector(t2, h);
  };
  const L = { fu: R('fuL').len, fl: R('flL').len, hu: R('huL').len, hl: R('hlL').len, hm: R('hmL').len };
  const P = [V(), V(), V(), V()], A = V(), B = V(), C = V(), D = V(), E = V(), sideH = V(), sideC = V(), fwdH = V(), fwdC = V(), pole = V(), eul = new T.Euler(), rh = new T.Matrix4();
  const dirOf = (p, w, out) => out.set(sin(w) * cos(p), sin(p), cos(w) * cos(p));

  const S = { // everything that moves
    x: .85, z: 1.7, yaw: -.12, scale: 1.12, pose: { ...POSES.sit }, to: POSES.sit, rate: 6, phase: 0, speed: 0, fwd: 0, turn: 0,
    feet: LEGS.map(() => ({ p: V(), from: V(), t: 1, dur: .2, free: null, pitch: 0 })), tail: Array.from({ length: 9 }, () => ({ a: 0, w: 0 })),
    headW: 0, headP: 0, blink: 0, nextBlink: 2, open: 1, breath: 0, wag: .5, tailSide: 1, neckEnd: V(), headAt: V(),
  };
  const toWorld = (v, out) => out.set(S.x + S.scale * (v.x * cos(S.yaw) + v.z * sin(S.yaw)), S.scale * v.y, S.z + S.scale * (-v.x * sin(S.yaw) + v.z * cos(S.yaw)));
  const toLocal = (v, out) => { const x = (v.x - S.x) / S.scale, z = (v.z - S.z) / S.scale; return out.set(x * cos(S.yaw) - z * sin(S.yaw), v.y / S.scale, x * sin(S.yaw) + z * cos(S.yaw)); };
  const footHome = (i, p, out) => { const s = i % 2 ? -1 : 1; return i < 2 ? out.set(s * p.fx + p.cx * .6, 0, p.fz) : out.set(s * p.bx + p.hx * .6, 0, p.bz); };

  const solve = (time) => {
    const p = S.pose, br = sin(S.breath) * .008, walk = S.speed > .02 ? 1 : 0, ph = S.phase * 2 * PI;
    const bob = walk * sin(2 * ph) * .014;
    P[0].set(p.hx, p.hy + br + bob, p.hz); P[3].set(p.cx + walk * sin(ph) * .012, p.cy + br * 1.4 - bob, p.cz);
    const span = .55 * 1.14 + .5 * P[0].distanceTo(P[3]);
    dirOf(p.hp, p.hw + walk * sin(ph) * .06 - S.turn * .10, fwdH); dirOf(p.cp, p.cw - walk * sin(ph) * .05 + S.turn * .14, fwdC);
    for (const [i, t] of [[1, .325], [2, .675]]) { const a = t * t * t, b = t * t; P[i].copy(P[0]).multiplyScalar(2 * a - 3 * b + 1).addScaledVector(fwdH, (a - 2 * b + t) * span).addScaledVector(P[3], -2 * a + 3 * b).addScaledVector(fwdC, (a - b) * span); }
    sideH.set(cos(p.hw), 0, -sin(p.hw)); sideC.set(cos(p.cw), 0, -sin(p.cw)); A.copy(sideH).add(sideC).normalize();
    place('pelvis', P[0], P[1], sideH); place('spine', P[1], P[2], A); place('chest', P[2], P[3], sideC);
    // legs
    for (let i = 0; i < 4; i++) {
      const f = S.feet[i], front = i < 2, k = i % 2 ? 'R' : 'L'; toLocal(f.p, D);
      if (front) {
        from('chest', joint['fu' + k], A); const cp = cos(f.pitch), sp = sin(f.pitch);
        E.copy(D).add(t3.set(0, .10 + .03 * cp - .05 * sp * .0, -.05)); pole.copy(fwdC).multiplyScalar(-1).addScaledVector(sideC, k === 'L' ? .12 : -.12); pole.y -= .15;
        knee(A, E, L.fu, L.fl, pole, C); const cc = C.clone(); place('fu' + k, A, cc, sideC); place('fl' + k, cc, E, sideC);
        B.copy(E).add(t3.set(0, -.045 * cp, -.045 * sp * -1 * 0)); C.copy(B).add(t3.set(0, -.01 * cp - .1 * sp, .1 * cp - .01 * sp)); place('fp' + k, B, C, sideC);
      } else {
        from('pelvis', joint['hu' + k], A); const hk = mix(.464, 1.42, p.hock) + f.pitch * .6;
        E.copy(D).add(t3.set(0, .10, -.08)); B.copy(E).add(t3.set(0, cos(hk) * L.hm, -sin(hk) * L.hm));
        pole.copy(fwdH); pole.y = max(pole.y, .15) * .6; pole.addScaledVector(sideH, (k === 'L' ? 1 : -1) * mix(.1, .42, p.hock)).normalize();
        if (p.hock > .5) pole.z = max(pole.z, .35);
        knee(A, B, L.hu, L.hl, pole, C); const cc = C.clone(), hh = B.clone(); place('hu' + k, A, cc, sideH); place('hl' + k, cc, hh, sideH); place('hm' + k, hh, E, sideH);
        A.copy(D).add(t3.set(0, .082, -.06)); C.copy(D).add(t3.set(0, .075, .06)); place('hp' + k, A, C, sideH);
      }
    }
    // neck and head
    from('chest', joint.neck, A); dirOf(p.nk + S.headP * .25 * p.look, p.nw + S.headW * .35 * p.look, B); B.multiplyScalar(R('neck').len).add(A); S.neckEnd.copy(B);
    const nw = p.nw + S.headW * .35 * p.look; place('neck', A, B, E.set(cos(nw), 0, -sin(nw)));
    eul.set(-(mix(p.hd, S.headP, p.look)), mix(p.hy2, S.headW, p.look), p.roll, 'YXZ'); rh.makeRotationFromEuler(eul); rh.setPosition(B);
    const hm = bones[id.head].matrixWorld; hm.multiplyMatrices(rh, mS.makeTranslation(0, -1.36, -.76)); face.matrix.copy(hm); face.matrixWorldNeedsUpdate = true;
    S.headAt.set(0, 1.52, .95).applyMatrix4(hm);
    for (const [k, s] of [['L', 1], ['R', -1]]) { const tw = max(0, sin(time * 1.7 + s * 2) - .985) * 14; eul.set(-p.ear * .5 + tw * .25, s * p.ear * .9, -s * p.ear * .55, 'XYZ'); mS.makeRotationFromEuler(eul); mS.setPosition(s * .215, 1.72, .86); mB.makeTranslation(-s * .215, -1.72, -.86); bones[id['e' + k]].matrixWorld.multiplyMatrices(hm, mS.multiply(mB)); }
    // tail
    from('pelvis', A.set(0, .97, -.78), B); const back = atan2(-fwdH.x, -fwdH.z); const g = .072;
    for (let i = 0; i < 9; i++) {
      const q = S.tail[i], a = q.a, w = back + q.w; C.set(sin(w) * cos(a), sin(a), cos(w) * cos(a)).multiplyScalar(.19).add(B);
      if (C.y < g) { C.y = g; t3.copy(C).sub(B); const flat = hypot(t3.x, t3.z) || 1e-3, want = sqrt(max(.002, .19 * .19 - t3.y * t3.y)); C.x = B.x + t3.x / flat * want; C.z = B.z + t3.z / flat * want; }
      E.set(-cos(w), 0, sin(w)); place('t' + i, B, C, E); B.copy(C);
    }
    root.position.set(S.x, 0, S.z); root.rotation.y = S.yaw; root.scale.setScalar(S.scale);
    eyeU.open.value = clamp(S.open, 0, 1); eyeU.gaze.value.set(clamp(S.gazeW || 0, -1, 1), clamp(S.gazeP || 0, -1, 1));
  };

  const wrap = (p, i) => (p.ts * min(1, (i + 1) / 2) + p.tw * i) * (p.look ? S.tailSide : 1);
  const setPose = (name, rate = 6, extra) => { S.to = extra ? { ...POSES[name], ...extra } : POSES[name]; S.rate = rate; S.name = name; };
  const snap = (name) => { setPose(name); Object.assign(S.pose, S.to); S.feet.forEach((f, i) => { toWorld(footHome(i, S.pose, A), f.p); f.t = 1; }); S.tail.forEach((q, i) => { q.a = S.to.tp + S.to.tc * i; q.w = wrap(S.to, i); }); };
  const OFF = [.25, .75, 0, .5]; // front left, front right, back left, back right

  // moves the body toward the current pose, feet, tail and eyes; the brain decides what to do
  const move = (dt, time, look) => {
    const p = S.pose, k = 1 - exp(-dt * S.rate); for (const q in S.to) p[q] = mix(p[q], S.to[q], k);
    S.breath += dt * (S.name === 'sleep' ? 1.7 : 2.6);
    const v = S.speed / S.scale, run = clamp((v - 1.3) / 1, 0, 1), stride = mix(.62, 1.0, run), duty = mix(.68, .52, run), swing = 1 - duty;
    if (S.speed > .02) {
      S.phase = fract(S.phase + dt * v / stride);
      for (let i = 0; i < 4; i++) {
        const f = S.feet[i], u = fract(S.phase - mix(OFF[i], [.5, 0, 0, .5][i], run));
        if (u < swing) {
          const w = u / swing; if (f.last === undefined || w < f.last || !f.air) { f.from.copy(f.p); f.from.y = 0; f.air = true; } f.last = w;
          footHome(i, p, A); { const go = S.fwd / S.speed; A.z += go * stride * (duty * .5 + swing - u); } toWorld(A, B); const e = ease(w);
          f.p.lerpVectors(f.from, B, e); f.p.y = sin(PI * w) * mix(.13, .2, run) * S.scale; f.pitch = sin(PI * min(1, w * 1.3)) * .9 * (1 - w); f.t = 1;
        } else { f.p.y = 0; f.pitch *= exp(-dt * 20); f.air = false; }
      }
    } else for (let i = 0; i < 4; i++) {
      const f = S.feet[i]; f.air = false; f.last = undefined; footHome(i, S.to, A); toWorld(A, B);
      if (f.free) { toWorld(f.free, B); f.p.lerp(B, 1 - exp(-dt * (f.quick || 16))); f.pitch = mix(f.pitch, f.tip || 0, 1 - exp(-dt * 14)); f.t = 1; continue; }
      if (f.t >= 1 && (hypot(f.p.x - B.x, f.p.z - B.z) > .05 || f.p.y > .02)) { const o2 = S.feet[i ^ 1]; if (o2.t >= 1 || o2.t > .5) { f.from.copy(f.p); f.t = 0; f.dur = .24; } }
      if (f.t < 1) { f.t = min(1, f.t + dt / f.dur); const e = ease(f.t); const y0 = f.from.y; f.p.lerpVectors(f.from, B, e); f.p.y = y0 * (1 - e) + sin(PI * f.t) * .07; }
      f.pitch *= exp(-dt * 14);
    }
    // tail follows late, tip last
    for (let i = 0; i < 9; i++) {
      const q = S.tail[i], sw = S.wag * (.02 + .028 * i), a = S.to.tp + S.to.tc * i + sin(time * 1.1 - i * .5) * sw * .5, w = wrap(S.to, i) + sin(time * (S.wagRate || 1.5) - i * .55) * sw * (S.to.tw ? .6 : 1.6) - S.turn * .09 * i;
      const r = 1 - exp(-dt * (7 - i * .45)); q.a = mix(q.a, a, r); q.w = mix(q.w, w, r);
    }
    // head and eyes
    let wantW = 0, wantP = 0, lost = 0;
    if (look) { toLocal(look, A).sub(S.headAt); let w = atan2(A.x, A.z), pi = atan2(A.y, hypot(A.x, A.z)); if (abs(w) > 2.2) { lost = 1; w *= .3; pi = 0; } wantW = clamp(w, -1.2, 1.2); wantP = clamp(pi, -.75, .6); S.gazeW = lost ? 0 : clamp((w - S.headW) * 1.4, -1, 1); S.gazeP = lost ? 0 : clamp((pi - S.headP) * 1.4, -1, 1); }
    const hr = 1 - exp(-dt * 6.5); S.headW = mix(S.headW, wantW, hr); S.headP = mix(S.headP, wantP, hr);
    S.nextBlink -= dt; if (S.nextBlink < 0) { S.blink = 1; S.nextBlink = 1.8 + random() * 4.5; } S.blink = max(0, S.blink - dt * 6);
    const b = S.blink > 0 ? abs(S.blink - .5) * 2 : 1; S.open = min(S.pose.eye, b);
    const d = eyeU.slit; d.value = mix(d.value, S.wide ? .62 : .24, 1 - exp(-dt * 5));
    solve(time);
  };

  snap('sit'); solve(0);
  return { root, S, move, solve, setPose, snap, toWorld, toLocal, coat, skin, eyes, eyeU, face };
}
