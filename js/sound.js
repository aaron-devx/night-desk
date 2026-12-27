// All sound is made here with Web Audio: a short music loop and a noise for each thing on the desk.
const { sin, exp, PI, random, min, max } = Math;

export function makeSound() {
  let ctx, out, fx, music, purr, purrGain, noise, on = true, started = false;
  try { on = localStorage.getItem('desk-sound') !== 'off'; } catch {}

  // ---- instruments, used both live and for the loop
  const noiseOf = (c, s = 1.5) => { const b = c.createBuffer(1, c.sampleRate * s, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = random() * 2 - 1; return b; };
  const env = (c, g, t, a, peak, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const tone = (c, to, f, t, { peak = .2, a = .002, d = .2, type = 'sine', slide } = {}) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d); env(c, g, t, a, peak, d); o.connect(g).connect(to); o.start(t); o.stop(t + a + d + .05); };
  const hiss = (c, to, buf, t, { f = 2000, q = 1, peak = .2, a = .002, d = .1, type = 'bandpass', slide } = {}) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (slide) fl.frequency.exponentialRampToValueAtTime(slide, t + a + d); env(c, g, t, a, peak, d); s.connect(fl).connect(g).connect(to); s.start(t, random() * .8); s.stop(t + a + d + .05); };
  const keys = (c, to, midi, t, len, vel) => { // soft electric piano
    const f = 440 * 2 ** ((midi - 69) / 12), o = c.createOscillator(), m = c.createOscillator(), mg = c.createGain(), b = c.createOscillator(), bg = c.createGain(), g = c.createGain();
    o.frequency.value = f; m.frequency.value = f; mg.gain.setValueAtTime(f * 1.1 * vel, t); mg.gain.exponentialRampToValueAtTime(f * .08, t + .9); m.connect(mg).connect(o.frequency);
    b.frequency.value = f * 7.01; bg.gain.setValueAtTime(.05 * vel, t); bg.gain.exponentialRampToValueAtTime(.0001, t + .28); b.connect(bg).connect(g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + .012); g.gain.exponentialRampToValueAtTime(vel * .32, t + len * .7); g.gain.linearRampToValueAtTime(0, t + len + .5);
    o.connect(g).connect(to); for (const x of [o, m, b]) { x.start(t); x.stop(t + len + .6); }
  };

  // ---- the loop: eight slow bars, rendered once, with the tail folded back so it never clicks
  const compose = async rate => {
    const beat = 60 / 74, bar = beat * 4, L = bar * 8, tail = 4, c = new OfflineAudioContext(2, Math.ceil((L + tail) * rate), rate);
    const room = c.createConvolver(), ir = c.createBuffer(2, rate * 2.2, rate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = (random() * 2 - 1) * exp(-i / rate * 3.2) * .5; } room.buffer = ir;
    const warm = c.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 1900; const dry = c.createGain(), wet = c.createGain(); wet.gain.value = .16; warm.connect(dry).connect(c.destination); warm.connect(room).connect(wet).connect(c.destination);
    const chords = [[41, 57, 60, 64, 67], [40, 55, 59, 62, 67], [38, 53, 57, 60, 64], [43, 53, 57, 59, 64], [45, 55, 60, 64, 71], [38, 53, 57, 60, 65], [43, 53, 57, 60, 64], [36, 55, 59, 62, 64]];
    const tune = [[0, 2.5, 72], [0, 3.5, 76], [1, 1, 74], [2, 2.5, 72], [2, 3, 69], [3, 1.5, 71], [4, 2.5, 76], [4, 3.5, 79], [5, 1, 77], [5, 2, 74], [6, 2.5, 72], [6, 3.25, 74], [7, 1, 71]];
    chords.forEach((ch, i) => {
      const t = i * bar; keys(c, warm, ch[0], t, beat * 2.6, .30); keys(c, warm, ch[0] + (i % 2 ? 7 : 12), t + beat * 2.5, beat * 1.3, .15);
      ch.slice(1).forEach((n, j) => { keys(c, warm, n, t + .018 * j + .01, beat * 2.2, .13); if (i % 2 === 0) keys(c, warm, n, t + beat * 2.5 + .02 * j, beat * 1.2, .075); });
    });
    tune.forEach(([b, q, n]) => keys(c, warm, n, b * bar + q * beat + .015, beat * 1.1, .10));
    const nb = noiseOf(c, 2); for (let i = 0; i < 90; i++) hiss(c, c.destination, nb, random() * L, { f: 2500 + random() * 4000, q: 3, peak: .004 + random() * .011, a: .0005, d: .006 }); // needle dust
    for (let i = 0; i < 32; i++) hiss(c, c.destination, nb, i * beat + (i % 2 ? beat * .02 : 0), { f: 6500, q: .7, peak: i % 2 ? .011 : .004, a: .012, d: .07, type: 'highpass' });
    const r = await c.startRendering(), n = Math.round(L * rate), b = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: rate });
    for (let k = 0; k < 2; k++) { const s = r.getChannelData(k), d = b.getChannelData(k); for (let i = 0; i < n; i++) d[i] = s[i] + (i + n < s.length ? s[i + n] : 0); }
    return b;
  };
  // A quiet purr: airy, with nothing below 100 Hz to thump a small speaker. Breathing out is a little
  // louder and slower than breathing in, and no two flutters are quite the same.
  const purrLoop = rate => {
    const out = 1.75, L = out + 1.45, n = Math.round(rate * L), fold = Math.round(rate * .12), raw = new Float32Array(n + fold);
    const lowK = 1 - exp(-2 * PI * 330 / rate), highK = 1 - exp(-2 * PI * 120 / rate); let ph = 0, wob = 0, a = 0, b = 0, h1 = 0, h2 = 0;
    for (let i = 0; i < n + fold; i++) {
      const t = i / rate % L, ex = t < out, u = ex ? t / out : (t - out) / (L - out), breath = (ex ? 1 : .62) * sin(PI * u) ** .8 * .86 + .14;
      wob += ((random() * 2 - 1) * 26 - wob) * .0009; ph += ((ex ? 24.5 : 27) + wob) / rate; const flutter = .30 + .70 * (.5 - .5 * Math.cos(2 * PI * ph)) ** 1.5;
      a += ((random() * 2 - 1) - a) * lowK; b += (a - b) * lowK; h1 += (b - h1) * highK; const x = b - h1; h2 += (x - h2) * highK; raw[i] = (x - h2) * flutter * breath;
    }
    const buf = new AudioBuffer({ numberOfChannels: 1, length: n, sampleRate: rate }), d = buf.getChannelData(0); let top = 0;
    for (let i = 0; i < n; i++) { const k = min(1, i / fold); d[i] = i < fold ? raw[i] * Math.sqrt(k) + raw[n + i] * Math.sqrt(1 - k) : raw[i]; top = max(top, Math.abs(d[i])); }
    for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] / top * 1.5) * .6; return buf;
  };

  const start = async () => {
    if (started) { ctx?.resume(); return; } started = true;
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ctx = new C(); out = ctx.createGain(); out.gain.value = on ? 1 : 0; const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; out.connect(lim).connect(ctx.destination); noise = noiseOf(ctx); ctx.resume();
    fx = ctx.createGain(); fx.gain.value = 1.9; fx.connect(out); purrGain = ctx.createGain(); purrGain.gain.value = 0; purr = ctx.createBufferSource(); purr.buffer = purrLoop(ctx.sampleRate); purr.loop = true; purr.connect(purrGain).connect(out); purr.start();
    document.addEventListener('visibilitychange', () => document.hidden ? ctx.suspend() : ctx.resume());
    const b = await compose(ctx.sampleRate); music = ctx.createGain(); music.gain.value = 0; const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(music).connect(out); s.start(); music.gain.linearRampToValueAtTime(.3, ctx.currentTime + 4);
  };
  const FX = {
    lamp: (c, o, n, t) => { hiss(c, o, n, t, { f: 3200, q: 2, peak: .5, d: .018 }); tone(c, o, 210, t, { peak: .22, d: .05, slide: 120 }); hiss(c, o, n, t + .055, { f: 2300, q: 2, peak: .3, d: .02 }); },
    paper: (c, o, n, t) => { for (let i = 0; i < 5; i++) hiss(c, o, n, t + i * .034 + random() * .02, { f: 2600 + random() * 2600, q: .8, peak: .10 + random() * .10, a: .012, d: .05 }); },
    page: (c, o, n, t) => { hiss(c, o, n, t, { f: 1200, slide: 4200, q: .7, peak: .22, a: .09, d: .16 }); hiss(c, o, n, t + .2, { f: 900, q: .8, peak: .22, d: .05 }); },
    case: (c, o, n, t) => { hiss(c, o, n, t, { f: 1700, q: 1.6, peak: .5, d: .025 }); for (const [f, p] of [[860, .16], [1430, .10], [2350, .06]]) tone(c, o, f * (1 + random() * .03), t, { peak: p, d: .055 }); hiss(c, o, n, t + .07, { f: 2300, q: 2, peak: .2, d: .02 }); },
    laptop: (c, o, n, t) => { tone(c, o, 130, t, { peak: .35, d: .09, slide: 70 }); hiss(c, o, n, t, { f: 2600, q: 1.5, peak: .22, d: .02 }); },
    phone: (c, o, n, t) => { for (const s of [0, .17]) { const os = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); os.type = 'square'; os.frequency.value = 158; f.type = 'lowpass'; f.frequency.value = 620; g.gain.setValueAtTime(0, t + s); g.gain.linearRampToValueAtTime(.10, t + s + .01); g.gain.setValueAtTime(.10, t + s + .10); g.gain.linearRampToValueAtTime(0, t + s + .12); os.connect(f).connect(g).connect(o); os.start(t + s); os.stop(t + s + .14); } },
    mug: (c, o, n, t) => { for (const [f, p, d] of [[1890, .13, .32], [3130, .07, .24], [4720, .035, .16]]) tone(c, o, f, t, { peak: p, d }); hiss(c, o, n, t, { f: 3800, q: 1, peak: .14, d: .012 }); },
    yarn: (c, o, n, t) => { hiss(c, o, n, t, { f: 340, q: .8, peak: .5, a: .004, d: .09, type: 'lowpass' }); tone(c, o, 150, t, { peak: .16, d: .06, slide: 90 }); },
    back: (c, o, n, t) => { hiss(c, o, n, t, { f: 700, q: 1, peak: .3, a: .004, d: .05 }); tone(c, o, 170, t + .01, { peak: .16, d: .06, slide: 100 }); },
    tick: (c, o, n, t) => { hiss(c, o, n, t, { f: 3600, q: 3, peak: .05, d: .012 }); },
  };
  return {
    start, FX, compose, purrLoop, noiseOf, get on() { return on; }, get ready() { return !!ctx; },
    play(k) { if (ctx && on && FX[k]) FX[k](ctx, fx, noise, ctx.currentTime + .005); },
    purr(v) { purrGain?.gain.setTargetAtTime(v * .16, ctx.currentTime, v ? .7 : .55); },
    toggle() { on = !on; try { localStorage.setItem('desk-sound', on ? 'on' : 'off'); } catch {} if (on) start(); out?.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, .08); return on; },
  };
}
