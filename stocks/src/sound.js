// Small wooden sounds, made on the spot.
let ac, on = true, out;
export const sound = {
  set(v) { on = v; }, get on() { return on; },
  wake() { if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); out = ac.createGain(); out.gain.value = .5; out.connect(ac.destination); } if (ac.state === 'suspended') ac.resume(); },
  play(n) { if (!on || !ac || ac.state !== 'running') return; const f = S[n]; if (f) f(ac.currentTime + .005); }
};
function tone(t, f, d, g, type = 'sine', f2) { const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .004); a.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(a).connect(out); o.start(t); o.stop(t + d + .02); }
function knock(t, f, g) { tone(t, f, .09, g, 'triangle', f * .6); tone(t, f * 2.7, .035, g * .4); }
const S = {
  tap: t => knock(t, 520, .3), hop: t => knock(t, 380 + Math.random() * 120, .16), block: t => knock(t, 170, .5), bead: t => knock(t, 900 + Math.random() * 500, .13),
  coin: t => { tone(t, 1890, .35, .1); tone(t + .05, 2520, .45, .09); }, yes: t => { knock(t, 520, .3); knock(t + .11, 780, .3); tone(t + .11, 1560, .4, .06); }, no: t => { knock(t, 240, .4); knock(t + .14, 190, .4); },
  done: t => [520, 650, 780, 1040].forEach((f, i) => { knock(t + i * .1, f, .3); }), splash: t => { const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); n.buffer = b; const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = .35; n.connect(f).connect(g).connect(out); n.start(t); }
};
