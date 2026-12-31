// 틴휘슬 소리. 녹음이 아니라 만들어 낸 연습음이다. 높이는 실제 악기와 같다(악보보다 한 옥타브 위).
const noise = new WeakMap(); // 소리판(AudioContext)마다 바람 소리 한 토막
function wind(ctx) { let b = noise.get(ctx); if (!b) { b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noise.set(ctx, b); } return b; }

/** 한 음을 낸다. freq 높이(Hz), breath 부는 세기(0~2), t 시작하는 때(초). 돌려준 함수에 때를 넣으면 그때 멎는다 */
export function tone(ctx, out, freq, breath, t) {
  const g = ctx.createGain(), peak = 0.3 * (587 / freq) ** 0.55, parts = [[1, 1], [2, [0.17, 0.09, 0.05][breath]], [3, [0.05, 0.02, 0.01][breath]]], src = [];
  g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.035); g.gain.setTargetAtTime(peak * 0.86, t + 0.06, 0.12); g.connect(out);
  const lfo = ctx.createOscillator(), depth = ctx.createGain(); lfo.frequency.value = 5.1; depth.gain.setValueAtTime(0, t + 0.4); depth.gain.linearRampToValueAtTime(5, t + 0.9); lfo.connect(depth); src.push(lfo); // 길게 불면 조금 떨린다(±5센트)
  for (const [k, level] of parts) { const o = ctx.createOscillator(), a = ctx.createGain(); o.frequency.value = freq * k; o.detune.setValueAtTime(-34, t); o.detune.linearRampToValueAtTime(0, t + 0.045); depth.connect(o.detune); a.gain.value = level; o.connect(a).connect(g); src.push(o); }
  const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), a = ctx.createGain(); n.buffer = wind(ctx); n.loop = true; f.type = "bandpass"; f.frequency.value = freq * 1.4; f.Q.value = 0.9; a.gain.setValueAtTime(0.16, t); a.gain.setTargetAtTime(0.035, t + 0.02, 0.03); n.connect(f).connect(a).connect(g); src.push(n);
  for (const s of src) s.start(t);
  return (at) => { if (at <= t) { g.disconnect(); for (const s of src) s.stop(t); return; } const end = Math.max(at, t + 0.06); g.gain.cancelScheduledValues(end); g.gain.setTargetAtTime(0, end, 0.028); for (const s of src) s.stop(end + 0.3); src[1].onended = () => g.disconnect(); }; // 아직 나지 않은 소리는 지우고, 막 나기 시작한 소리는 다 커진 뒤에 멎는다. 그래야 툭 소리가 나지 않는다
}

export class Voice {
  muted = false; #ctx = null; #out = null; #off = null; #from = 0; #held = false;
  #ready() {
    if (!this.#ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; const c = this.#ctx = new C({ latencyHint: "interactive" }), k = c.createDynamicsCompressor(); k.threshold.value = -10; k.ratio.value = 6; this.#out = c.createGain(); this.#out.gain.value = 0.9; this.#out.connect(k).connect(c.destination); }
    if (this.#ctx.state !== "running") this.#ctx.resume().catch(() => {}); return this.#ctx;
  }
  get live() { return this.#ctx?.state === "running"; }
  /** 소리를 시작한다. end()를 부를 때까지 이어진다. 앞의 소리는 멈춘다 */
  start(freq, breath) { this.cut(); if (this.muted) return; const c = this.#ready(); if (!c) return; this.#from = c.currentTime; this.#off = tone(c, this.#out, freq, breath, c.currentTime + 0.005); this.#held = true; }
  /** 이어지던 소리를 맺는다. 짧게 눌러도 least초는 들린다 */
  end(least = 0.6) { if (!this.#held) return; this.#held = false; this.#off(Math.max(this.#ctx.currentTime, this.#from + least)); }
  /** 정한 길이만큼 낸다 */
  play(freq, breath, sec = 0.9) { this.start(freq, breath); this.end(sec); }
  /* 때를 정해 예약하기. 곡 연습에서 쓴다 */
  #plan = []; #levels = new Map(); // 예약한 소리들과, 작게 낼 때 거치는 자리
  /** 소리판을 깨운다. 사람이 단추를 누른 그 자리에서 불러야 휴대폰이 소리를 허락한다. 소리를 낼 수 있으면 참 */
  async wake() { if (this.muted) return false; const c = this.#ready(); if (!c) return false; if (!this.live) await Promise.race([c.resume().catch(() => {}), new Promise((ok) => setTimeout(ok, 400))]); return this.live; }
  /** 소리판의 지금 시각(초) */
  get time() { return this.#ctx?.currentTime ?? 0; }
  /** 예약한 소리가 귀에 닿기까지 늦는 시간(초) */
  get delay() { return Math.min(0.25, this.#ctx?.outputLatency || this.#ctx?.baseLatency || 0); }
  #keep(off, end) { const now = this.time; this.#plan = this.#plan.filter((p) => p.end + 0.4 > now); this.#plan.push({ off, end }); }
  /** at부터 end까지 한 음을 예약한다. level은 크기 */
  note(freq, breath, at, end, level = 1) {
    const c = this.#ctx; let g = this.#levels.get(level); if (!g) { g = c.createGain(); g.gain.value = level; g.connect(this.#out); this.#levels.set(level, g); }
    const off = tone(c, g, freq, breath, at); off(end); this.#keep(off, end);
  }
  /** 예비 박의 딱 소리를 예약한다. strong은 첫 박 */
  click(at, strong) {
    const c = this.#ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.value = strong ? 1800 : 1300; g.gain.value = 0; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(strong ? 0.4 : 0.28, at + 0.002); g.gain.exponentialRampToValueAtTime(0.001, at + 0.08);
    o.connect(g).connect(this.#out); o.onended = () => g.disconnect(); o.start(at); o.stop(at + 0.09); this.#keep((t) => { g.disconnect(); o.stop(t); }, at + 0.09);
  }
  /** 예약한 소리를 모두 멈춘다 */
  hush() { const now = this.time; for (const p of this.#plan) if (p.end + 0.3 > now) p.off(now); this.#plan = []; }
  /** 바로 멈춘다 */
  cut() { this.#held = false; if (this.#off) { this.#off(this.#ctx.currentTime); this.#off = null; } }
}
