// 휘슬 종류 화면의 무대. 카메라를 직접 계산하므로 그림(img/kinds/)과 3D(kinds-3d.js)가 같은 자리에 겹친다.
// 3D 파일을 받는 동안과 3D를 열 수 없는 기기에서는 그림을, 준비되면 3D를 보여 준다.
//
// 자리는 휘슬 좌표로 적는다(mm). [취구 끝에서 관 끝 쪽으로, 앞, 연주자의 왼쪽]
// 화면이 세로로 길면 휘슬을 세우고, 가로로 길면 취구를 왼쪽에 두고 눕힌다(lie).
const RAD = Math.PI / 180, Q = 4, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// 보는 방향. az 방위(0 앞, 90 연주자의 왼쪽, -90 오른쪽), el 높이(+ 취구 쪽), dist 카메라까지의 거리(mm). 앞, 옆, 뒤, 속은 멀리서 보아 원근이 거의 없다
export const VIEW = {
  front: { name: "앞", az: 0, el: 0, dist: 6000 }, side: { name: "옆", az: -90, el: 0, dist: 6000 }, back: { name: "뒤", az: 180, el: 0, dist: 6000 },
  head: { name: "머리", az: 28.648, el: 19.481, dist: 382.47 }, cut: { name: "속", az: -90, el: 0, dist: 6000 },
};
const plated = (k, nickel) => (nickel && k.head === "brass" ? "_Nickel" : "");
export const picture = (k, view, nickel) => `img/kinds/${k.id}${plated(k, nickel)}_${view}.webp`;

/** 그림을 놓는다. (u, v)는 취구 끝에서 f(mm)인 축 위의 점이 놓이는 화면 자리(px), s는 1mm의 크기(px). 눕힐 때 앞, 뒤, 머리는 뒤집어서 빛이 위에서 오게 한다(휘슬은 좌우가 같다) */
export function lay(img, k, view, lie, { u, v, f, s, room = 0 }) {
  const [w, h, x, y] = view === "head" ? [40.3125, 107.5, 20.156, f + 3.75] : view === "cut" ? [96, 30, f + 3, 15] : [32, (Math.round(k.len * 10) + 60) / 10, 16, f + 3];
  const turn = view === "cut" ? (lie ? 0 : 90) : lie ? -90 : 0, flip = lie && view !== "side" && view !== "cut" ? -1 : 1;
  const end = view === "head" ? 107.5 * s : view === "cut" ? 96 * s : 0, start = (lie ? u : v) - (view === "head" ? 53.75 : 48) * s; img.style.maskImage = img.style.webkitMaskImage = end && start + end < room - 2 ? `linear-gradient(${view === "head" ? 180 : 90}deg,#000 86%,transparent)` : ""; // 그림이 칸의 끝까지 닿지 않으면 끝을 흐린다
  Object.assign(img.style, { width: `${w * Q}px`, height: `${h * Q}px`, transform: `translate(${u.toFixed(2)}px,${v.toFixed(2)}px) rotate(${turn}deg) scale(${flip * s / Q},${s / Q}) translate(${-x * Q}px,${-y * Q}px)` });
}

export class KindStage {
  /** box 휘슬이 놓이는 칸, layer 그림을 놓는 곳(box를 품은 화면 전체와 같은 자리) */
  constructor(box, layer, { calm = false } = {}) {
    Object.assign(this, { box, layer, calm, kind: null, view: "front", moved: false, nickel: false, lie: false, F: { x: 0, y: 0, w: 1, h: 1 }, three: null, on: "pic", pic: null, key: "", turn: 0, fly: null, spin: null, need: false, running: false, last: 0, onDraw() {}, onView() {}, onLoad() {} });
    this.#drag();
  }

  /** 칸의 크기를 다시 재고 세울지 눕힐지 정한다 */
  frame(k = this.kind) {
    const b = this.box; this.F = { x: b.offsetLeft, y: b.offsetTop, w: Math.max(40, b.clientWidth), h: Math.max(40, b.clientHeight) }; const len = k?.len ?? 293.5, wide = k?.wide ?? 18, up = Math.min((this.F.h - 22) / len, this.F.w * 0.4 / wide), side = Math.min((this.F.w - 60) / len, this.F.h * 0.4 / wide);
    this.lie = side > up;
  }

  /** 정해진 방향에서 볼 때의 카메라. f 바라보는 축 위의 점(취구에서 mm), s 1mm의 크기(px), a 그 점이 놓이는 자리(취구 쪽 가장자리에서 px), b 가로지르는 자리(px) */
  aim(name, k = this.kind) {
    const { lie, F } = this, v = VIEW[name], A = lie ? F.w : F.h, B = lie ? F.h : F.w, m0 = lie ? 30 : 8, m1 = lie ? 30 : 14, base = { az: v.az * (lie && name === "head" ? -1 : 1), el: v.el, dist: v.dist, b: B / 2 };
    if (name === "head" || name === "cut") { const [at, lead] = name === "head" ? [50, 53.75] : [45, 48], end = k.end[name === "head" ? 0 : 1], side = name === "cut" && !lie ? Math.min(52, B * 0.3) : B * 0.16, s = Math.min((A - m0) / (end + lead - at), (B - side) / k.wide); return { ...base, f: at, s, a: m0 + lead * s, b: name === "cut" && !lie ? 8 + k.wide * s / 2 : base.b }; } // 속 보기는 오른쪽에 표시를 적을 자리를 남긴다
    const s = Math.min((A - m0 - m1) / k.len, B * 0.4 / k.wide); return { ...base, f: k.len / 2, s, a: m0 + (A - m0 - m1) / 2 };
  }
  /** 카메라가 바라보는 점의 화면 자리(화면 전체에서 잰 px) */
  at(cam) { const { F, lie } = this; return { u: F.x + (lie ? cam.a : cam.b), v: F.y + (lie ? cam.b : cam.a), f: cam.f, s: cam.s, room: lie ? F.x + F.w : F.y + F.h }; }

  /** 휘슬을 바꾼다. wait가 있으면 그 약속이 끝난 뒤에 보인다(나란히 선 그림이 날아오는 동안 기다린다) */
  async show(k, view = "front", wait = null) {
    const turn = ++this.turn; this.kind = k; this.onLoad("closed"); this.fly = this.spin = null; this.frame(); this.#set(view); this.cam = this.aim(view); if (wait) this.hide(); if (this.three?.has(k.id)) { if (wait) await wait; if (turn === this.turn) this.#solid(); return; }
    if (this.on === "3d") this.on = "old"; // 앞의 휘슬이 3D로 보이고 있다. 새 휘슬의 그림이 준비되면 바꾼다
    const put = this.#paper(turn, wait); if (this.want) this.load(k); await put;
  }
  hide() { this.box.dataset.on = this.on = "none"; this.pic?.remove(); this.pic = null; this.key = ""; }
  /** 화면을 떠난다. 받는 중이던 것도 버린다 */
  leave() { this.turn++; this.kind = null; this.fly = this.spin = null; this.hide(); }

  /** 보는 방향을 바꾼다 */
  look(view) {
    if (!this.kind) return; const was = this.view; this.#set(view); const to = this.aim(view); this.spin = null;
    if (this.on !== "3d" || this.calm) { this.cam = to; this.fly = null; if (this.on !== "3d") this.#paper(this.turn); } else { const a = { ...this.cam }; a.az = to.az - (((to.az - a.az + 180) % 360 + 360) % 360 - 180); this.fly = { t: 0, a, b: to }; } // 가까운 쪽으로 돈다
    if (this.on === "3d" && (was === "cut") !== (view === "cut")) this.three.cut(view === "cut"); this.redraw();
  }
  /** 살짝 돌았다가 제자리로 온다 */
  wave() { if (this.on === "3d" && !this.moved && !this.fly) { const c = this.cam; this.fly = { t: 0, a: { ...c }, b: { ...c }, wave: 34 }; this.redraw(); } }
  #set(view) { this.view = view; this.moved = false; this.onView(view); }

  /** 도금을 바꾼다 */
  async plate(on) { this.nickel = on; if (!this.kind) return; if (this.on === "3d") { await this.three.use(this.kind.id, on, this.view === "cut"); this.redraw(); } else this.#paper(this.turn); }

  /** 칸의 크기가 바뀌었을 때. 돌리거나 키워 둔 모습은 처음으로 돌아간다 */
  resize() { if (!this.kind) return; const lie = this.lie; this.frame(); this.fly = this.spin = null; if (this.moved && lie === this.lie && this.on === "3d") { const s = this.cam.s, to = this.aim(this.view || "front"); Object.assign(this.cam, { a: to.a, b: to.b, f: to.f, s: Math.max(s, to.s) }); } else { this.cam = this.aim(this.view || "front"); this.moved = false; this.onView(this.view); } if (this.pic) lay(this.pic, this.kind, this.pic.dataset.view, this.lie, this.at(this.aim(this.pic.dataset.view))); this.redraw(); }

  /** 이 휘슬의 3D를 받아 그림과 바꾼다. 못 열면 오류를 던지고 그림을 그대로 쓴다 */
  async load(k) {
    const turn = this.turn; this.onLoad("start");
    try {
      if (!this.three) { this.three = await (this.opening ??= import("./kinds-3d.js").then((m) => m.Kinds3D.open()).finally(() => { this.opening = null; })); if (!this.box.contains(this.three.canvas)) { this.three.canvas.className = "three"; this.box.prepend(this.three.canvas); this.three.canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (this.three?.canvas === e.target) this.close(); }); } }
      const three = this.three; await three.load(k, this.url(k), (v) => turn === this.turn && this.onLoad(v)); if (turn !== this.turn || this.three !== three) return; await this.settled; if (turn === this.turn) await this.#solid(); this.onLoad("done");
    } catch (e) { if (turn === this.turn) this.onLoad("fail", e); }
  }
  async #solid() { // 3D로 바꾼다
    const turn = this.turn, k = this.kind, fade = this.on === "pic"; await this.three.use(k.id, this.nickel, this.view === "cut"); if (turn !== this.turn) return; this.need = true; this.cam = this.aim(this.view); this.#paint(); this.on = "3d"; this.box.dataset.on = "3d"; const p = this.pic; this.pic = null; this.key = ""; if (p) (fade && !this.calm ? new Promise((ok) => setTimeout(ok, 420)) : Promise.resolve()).then(() => p.remove());
  }
  async #paper(turn, wait) { // 그림으로 보여 준다
    const k = this.kind, view = this.view, key = picture(k, view, this.nickel); if (this.key === key) { this.redraw(); return; } this.key = key; const im = new Image(); im.alt = ""; im.className = "pic"; im.draggable = false; im.dataset.view = view; im.src = key;
    this.settled = (async () => { try { await im.decode(); } catch { /* 그림이 없으면 빈 칸으로 둔다 */ } if (wait) await wait; if (turn !== this.turn || this.key !== key || this.on === "3d") return; const old = this.pic; this.pic = im; lay(im, k, view, this.lie, this.at(this.aim(view))); this.layer.append(im); old?.remove(); this.box.dataset.on = this.on = "pic"; this.redraw(); })(); await this.settled;
  }

  /** 3D를 닫고 그림으로 돌아간다 */
  close() { const t = this.three; this.three = null; this.want = false; t?.dispose(); if (!this.kind) return; this.on = "pic"; this.box.dataset.on = "pic"; this.key = ""; this.fly = this.spin = null; if (this.moved) this.#set(this.view || "front"); this.cam = this.aim(this.view); this.#paper(this.turn); this.onLoad("closed"); }

  redraw() { this.need = true; if (!this.running) { this.running = true; this.last = performance.now(); requestAnimationFrame((t) => this.#tick(t)); } }
  #tick(now) {
    const dt = clamp((now - this.last) / 1000, 0, 0.1); this.last = now; let go = false; if (!this.kind) { this.running = false; return; }
    if (this.fly?.wave) { const f = this.fly, t = f.t = Math.min(1, f.t + dt / 1.7); this.cam.az = f.a.az + f.wave * Math.sin(2 * Math.PI * ease(t)) * (1 - 0.35 * t); if (t >= 1) { this.cam = { ...f.b }; this.fly = null; } go = this.need = true; }
    else if (this.fly) { const { a, b } = this.fly, t = this.fly.t = Math.min(1, this.fly.t + dt / 0.62), e = ease(t), c = this.cam; for (const k of ["az", "el", "f", "a", "b"]) c[k] = mix(a[k], b[k], e); for (const k of ["s", "dist"]) c[k] = Math.exp(mix(Math.log(a[k]), Math.log(b[k]), e)); if (t >= 1) { this.cam = { ...b }; this.fly = null; } go = this.need = true; }
    if (this.spin) { const s = this.spin; this.cam.az += s[0] * dt; this.cam.el = clamp(this.cam.el + s[1] * dt, -78, 78); s[0] *= Math.exp(-5 * dt); s[1] *= Math.exp(-5 * dt); if (Math.hypot(...s) < 4) this.spin = null; go = this.need = true; }
    if (this.need) { this.need = false; this.#paint(); } if (go || this.need) requestAnimationFrame((t) => this.#tick(t)); else this.running = false;
  }

  // 화면의 가로(x), 세로(y), 보는 사람 쪽(z)이 휘슬의 어느 방향인지. 장면 좌표는 [연주자의 왼쪽, 취구 쪽, 앞]
  #basis() { const c = this.cam, a = c.az * RAD, e = c.el * RAD, z = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], x = [Math.cos(a), 0, -Math.sin(a)], y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]; return this.lie ? { x: y.map((v) => -v), y: x, z } : { x, y, z }; }
  #paint() {
    if (!this.kind) return; const c = this.cam, g = this.g = this.#basis(), { F, lie } = this; this.o = [lie ? c.a : c.b, lie ? c.b : c.a];
    if (this.three?.now && (this.on === "3d" || this.need)) this.three.render({ ...g, f: c.f, dist: c.dist, s: c.s, w: F.w, h: F.h, ox: this.o[0], oy: this.o[1], lie }); this.onDraw();
  }
  /** 휘슬 좌표의 한 점이 놓이는 칸 안의 자리(px)와, 앞면이 보는 사람을 향한 정도 */
  spot([x, front, left]) { const c = this.cam, g = this.g ?? this.#basis(), p = [left, c.f - x, front], k = c.dist / (c.dist - dot(p, g.z)) * c.s; return [this.o[0] + dot(p, g.x) * k, this.o[1] - dot(p, g.y) * k, g.z[2]]; }

  // 끌면 돌아가고, 두 손가락이나 휠로 커진다(3D일 때만). 커지는 중심은 손가락이 있는 곳이다
  #drag() {
    const b = this.box, pts = new Map(); let gap = 0, mid = 0, v = [0, 0], tm = 0, start = null; const rect = () => b.getBoundingClientRect(), along = (p) => { const r = rect(); return this.lie ? p[0] - r.left : p[1] - r.top; }, two = () => { const [p, q] = [...pts.values()]; return [Math.hypot(p[0] - q[0], p[1] - q[1]), (along(p) + along(q)) / 2]; };
    const free = () => { this.fly = this.spin = null; if (!this.moved) { this.moved = true; if (this.view !== "cut") this.onView(""); else this.onView("cut"); } };
    const zoom = (q, p, shift = 0) => { const c = this.cam, low = this.aim(this.view === "head" || this.view === "cut" ? this.view : "front").s * 0.75, s = clamp(c.s * q, Math.min(low, c.s), 26), k = s / c.s, A = this.lie ? this.F.w : this.F.h, t = Math.cos(c.el * RAD) * s; c.a = p + (c.a - p) * k + shift; c.s = s; c.a = clamp(c.a, A * 0.4 - (this.kind.len - c.f) * t, A * 0.6 + c.f * t); };
    b.addEventListener("pointerdown", (e) => { if (this.on !== "3d" || e.button > 0 || e.target.closest("button")) return; pts.set(e.pointerId, [e.clientX, e.clientY]); b.setPointerCapture(e.pointerId); this.spin = null; v = [0, 0]; start = [e.clientX, e.clientY]; if (pts.size === 2) [gap, mid] = two(); });
    b.addEventListener("pointermove", (e) => {
      const p = pts.get(e.pointerId); if (!p || this.on !== "3d") return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; if (pts.size === 1 && start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 5) return; start = null; pts.set(e.pointerId, [e.clientX, e.clientY]); free();
      if (pts.size === 2) { const [n, m] = two(); zoom(n / gap, m, m - mid); gap = n; mid = m; } else if (pts.size === 1) { const k = 0.42, dt = Math.max(1, e.timeStamp - tm) / 1000, [q, r] = this.lie ? [dy * k, dx * k] : [-dx * k, dy * k]; this.cam.az += q; this.cam.el = clamp(this.cam.el + r, -78, 78); v = [mix(v[0], q / dt, 0.5), mix(v[1], r / dt, 0.5)]; }
      tm = e.timeStamp; this.redraw();
    });
    const end = (e) => { if (!pts.delete(e.pointerId)) return; if (!pts.size && !this.calm && e.timeStamp - tm < 60 && Math.hypot(...v) > 30) { this.spin = v.map((s) => clamp(s, -300, 300)); this.redraw(); } };
    b.addEventListener("pointerup", end); b.addEventListener("pointercancel", end);
    b.addEventListener("wheel", (e) => { if (this.on !== "3d") return; e.preventDefault(); free(); zoom(Math.exp(-e.deltaY * 0.0014), along([e.clientX, e.clientY])); this.redraw(); }, { passive: false });
  }
}
