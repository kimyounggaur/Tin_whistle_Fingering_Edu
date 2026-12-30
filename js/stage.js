// 손을 보여 주는 무대. 카메라를 직접 계산하므로 그림(img/)과 3D(scene3d.js)가 같은 자리에 겹친다.
// 3D 파일을 받는 동안과 3D를 열 수 없는 기기에서는 그림을, 준비되면 3D를 보여 준다.
//
// 자리는 관 좌표로 적는다(mm). [관을 따라 입 쪽 끝에서 아래로, 앞, 연주자의 오른쪽]
const RAD = Math.PI / 180, S = Math.SQRT1_2;
const toW = ([x, y, z]) => [-z, S * (y - x), S * (y + x)]; // 관 좌표 → 45도로 든 자세의 좌표
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const n = Math.hypot(...a); return a.map((v) => v / n); }, mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (t) => t * t * (3 - 2 * t);
export const HOLE = [146.5, 166.2, 189.3, 212.3, 230.8, 255.8].map((x) => [x, 6.4, 0]);

// 보는 방향. az 방위(0 앞, 90 연주자의 오른쪽, 180 뒤), el 높이(+ 관 끝 쪽), at 바라보는 곳, up 1이면 관을 화면에 똑바로 세운다
// span 그림 한 장이 담은 너비(mm), pic 그림의 가운데. near 꼭 보여야 하는 자리, far 화면이 길 때 담을 자리 [왼쪽, 오른쪽, 아래, 위](mm)
export const VIEW = {
  front: { name: "앞", az: -8, el: 27, at: [201, 4, 0], up: 0, span: 256, pic: [4, 19], near: [-100, 114, -99, 72], far: [-104, 122, -114, 172], tag: { left: [78, 58], right: [-42, 15] } },
  left: { name: "왼손", az: 38, el: 20, at: [168, 6, 0], up: 1, span: 136, pic: [16, -4], near: [-48, 66, -68, 56], far: [-50, 72, -84, 78] },
  right: { name: "오른손", az: -44, el: 22, at: [234, 6, 0], up: 1, span: 136, pic: [-16, -4], near: [-60, 50, -68, 60], far: [-66, 50, -84, 78] },
  eye: { name: "내 눈", az: 180, el: -52, at: [196, 0, 0], up: 0, span: 0, dist: 904, near: [-106, 106, -88, 84], far: [-106, 106, -110, 110] },
  back: { name: "엄지", az: 180, el: -8, at: [201, -8, 0], up: 0, span: 272, pic: [-4, 39], near: [-106, 100, -78, 82], far: [-112, 106, -104, 206], tag: { left: [-82, 58], right: [82, 14] } },
};
for (const v of Object.values(VIEW)) v.dist ??= v.span * 1.25 / 2 / Math.tan(6 * RAD);

export class Stage {
  constructor(box, { calm = false } = {}) {
    Object.assign(this, { box, calm, view: "front", code: "111111", inset: [0, 0, 0, 0], zoom: 1, three: null, slow: false, fly: null, need: false, spin: null, onView() {}, onDraw() {} });
    this.cam = { ...VIEW.front }; this.pic = null; this.picKey = ""; this.last = 0; this.running = false;
    new ResizeObserver(() => this.redraw()).observe(box); this.#drag(); this.#picture();
  }

  /** 운지를 바꾼다. now가 참이면 움직임 없이 바로 바꾼다 */
  set(code, now = false) { this.code = code; if (this.three) this.three.rig.play(code, { now: now || this.calm }); else this.#picture(); this.redraw(); }

  /** 보는 방향을 바꾼다 */
  look(name, now = false) {
    if (!VIEW[name] || (!this.three && !VIEW[name].span)) return false;
    const to = VIEW[name]; this.view = name; this.spin = null; this.onView(name);
    if (!this.three || now || this.calm) { this.cam = { ...to }; this.zoom = 1; this.fly = null; if (!this.three) this.#picture(); } else {
      const a = { ...this.cam }; a.az = to.az - (((to.az - a.az + 180) % 360 + 360) % 360 - 180); this.fly = { t: 0, a, b: to, z: this.zoom }; // 가까운 쪽으로 돈다
    }
    this.redraw(); return true;
  }

  /** 3D를 연다. 받은 정도를 onProgress(0~1)로 알린다. 못 열면 오류를 던지고 그림을 그대로 쓴다 */
  async open(url, onProgress = () => {}) {
    const test = document.createElement("canvas").getContext("webgl2"); if (!test) throw new Error("webgl2"); test.getExtension("WEBGL_lose_context")?.loseContext();
    const [{ Scene3D }, data] = await Promise.all([import("./scene3d.js"), download(url, onProgress)]);
    const three = await Scene3D.open(data); three.rig.play(this.code, { now: true }); three.canvas.className = "three"; this.box.prepend(three.canvas); this.three = three; this.need = true; this.#paint();
    three.canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (this.three === three) this.close(); });
    requestAnimationFrame(() => { this.box.dataset.on = "3d"; setTimeout(() => { if (this.three) { this.pic?.remove(); this.pic = null; this.picKey = ""; } }, 500); });
    return three;
  }

  /** 3D를 닫고 그림으로 돌아간다 */
  close() { if (!this.three) return; const t = this.three; this.three = null; this.box.dataset.on = "pic"; t.dispose(); if (!VIEW[this.view]?.span) this.look("front", true); else { this.cam = { ...VIEW[this.view] }; this.zoom = 1; this.#picture(); this.redraw(); } }

  redraw() { this.need = true; if (!this.running) { this.running = true; this.last = performance.now(); requestAnimationFrame((t) => this.#tick(t)); } }

  #tick(now) {
    const dt = clamp((now - this.last) / 1000, 0, 0.1); this.last = now; let go = false;
    if (this.fly) {
      const f = this.fly, t = f.t = Math.min(1, f.t + dt / 0.6), e = ease(t), c = this.cam; for (const k of ["az", "el", "up", "dist"]) c[k] = mix(f.a[k], f.b[k], e); c.at = f.a.at.map((v, i) => mix(v, f.b.at[i], e)); c.near = f.a.near.map((v, i) => mix(v, f.b.near[i], e)); c.far = f.a.far.map((v, i) => mix(v, f.b.far[i], e)); this.zoom = mix(f.z, 1, e);
      if (t >= 1) { this.cam = { ...f.b }; this.zoom = 1; this.fly = null; } go = this.need = true;
    }
    if (this.spin) { const s = this.spin; this.cam.az += s[0] * dt; this.cam.el = clamp(this.cam.el + s[1] * dt, -72, 72); s[0] *= Math.exp(-6 * dt); s[1] *= Math.exp(-6 * dt); if (Math.hypot(...s) < 4) this.spin = null; go = this.need = true; }
    if (this.three?.rig.update(dt * (this.slow ? 0.16 : 1))) go = this.need = true;
    if (this.need) { this.need = false; this.#paint(); }
    if (go || this.need) requestAnimationFrame((t) => this.#tick(t)); else this.running = false;
  }

  // 화면에 담을 자리를 정한다. s는 1mm의 크기(px), (ox, oy)는 바라보는 곳이 놓이는 자리(px)
  #frame() {
    const w = this.box.clientWidth, h = this.box.clientHeight, [t, r, b, l] = this.inset, W = Math.max(40, w - l - r), H = Math.max(40, h - t - b), { near: n, far: f } = this.cam, A = W / H;
    const nh = n[3] - n[2], tall = Math.max(nh, (n[1] - n[0]) / A), k = clamp((tall - nh) / Math.max(1, f[3] - f[2] - nh), 0, 1), s = H / tall * this.zoom, cx = mix((n[0] + n[1]) / 2, (f[0] + f[1]) / 2, k), cy = mix((n[2] + n[3]) / 2, (f[2] + f[3]) / 2, k);
    return { w, h, s, ox: l + W / 2 - cx * s, oy: t + H / 2 + cy * s };
  }

  #basis() {
    const c = this.cam, a = c.az * RAD, e = c.el * RAD, z = unit(toW([Math.sin(e), Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a)])), up = unit([0, mix(1, S, c.up), mix(0, -S, c.up)]), x = unit(cross(up, z)), y = cross(z, x), t = toW(c.at);
    return { x, y, z, t, dist: c.dist, eye: t.map((v, i) => v + z[i] * c.dist) };
  }

  /** 관 좌표의 한 점이 놓이는 화면 자리(px)와, 그 점의 앞면이 보이는 정도 */
  spot(p) { const { g, f } = this, q = toW(p).map((v, i) => v - g.eye[i]), d = -dot(q, g.z); return [f.ox + dot(q, g.x) / d * g.dist * f.s, f.oy - dot(q, g.y) / d * g.dist * f.s, dot(toW([0, 1, 0]), g.z)]; }
  /** 바라보는 면 위의 자리(mm)를 화면 자리(px)로 */
  flat([x, y]) { return [this.f.ox + x * this.f.s, this.f.oy - y * this.f.s]; }

  #paint() {
    this.f = this.#frame(); this.g = this.#basis(); if (!this.f.w || !this.f.h) return;
    if (this.three) this.three.render(this.g, this.f); else if (this.pic) this.#lay(this.pic);
    this.onDraw();
  }

  // 그림 한 장을 3D와 같은 자리에 놓는다
  #lay(im) {
    const v = VIEW[im.dataset.view], { s, ox, oy } = this.f, w = v.span * s, x = ox + (v.pic[0] - v.span / 2) * s, end = this.f.w - x; im.style.width = `${w}px`; im.style.transform = `translate(${x}px,${oy - (v.pic[1] + v.span * 0.625) * s}px)`;
    im.style.maskImage = im.style.webkitMaskImage = end < w ? `linear-gradient(90deg,#000 ${end - 26}px,transparent ${end}px)` : ""; // 구멍 지도 옆에서 팔이 잘려 보이지 않게 3D 화면(.three)처럼 끝을 흐린다
  }
  async #picture() {
    const view = VIEW[this.view]?.span ? this.view : "front", key = `${view}/${this.code}`; if (key === this.picKey) return; this.picKey = key;
    const im = new Image(); im.alt = ""; im.className = "pic"; im.draggable = false; im.dataset.view = view; im.src = `img/${key}.webp`; try { await im.decode(); } catch { return; } if (this.picKey !== key || this.three) return;
    const old = this.pic; this.pic = im; this.box.append(im); this.f = this.#frame(); this.#lay(im); if (old) { if (this.calm || old.dataset.view !== view) old.remove(); else { im.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 130 }).finished.then(() => old.remove(), () => old.remove()); } }
  }

  // 끌면 돌아가고, 두 손가락이나 휠로 커진다(3D일 때만)
  #drag() {
    const at = new Map(); let gap = 0, v = [0, 0], tm = 0; const b = this.box, span = () => { const [p, q] = [...at.values()]; return Math.hypot(p[0] - q[0], p[1] - q[1]); };
    b.addEventListener("pointerdown", (e) => { if (!this.three || e.target.closest("button")) return; at.set(e.pointerId, [e.clientX, e.clientY]); b.setPointerCapture(e.pointerId); this.fly = this.spin = null; v = [0, 0]; if (at.size === 2) gap = span(); });
    b.addEventListener("pointermove", (e) => {
      const p = at.get(e.pointerId); if (!p || !this.three) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; if (at.size === 1 && this.view && Math.hypot(dx, dy) < 5) return; at.set(e.pointerId, [e.clientX, e.clientY]);
      if (at.size === 2) { const n = span(); this.zoom = clamp(this.zoom * n / gap, 0.6, 3.2); gap = n; } else if (at.size === 1) { const k = 0.42, dt = Math.max(1, e.timeStamp - tm) / 1000; this.cam.az += dx * k; this.cam.el = clamp(this.cam.el - dy * k, -72, 72); v = [mix(v[0], dx * k / dt, 0.5), mix(v[1], -dy * k / dt, 0.5)]; }
      tm = e.timeStamp; if (this.view) { this.view = ""; this.onView(""); } this.redraw();
    });
    const end = (e) => { if (!at.delete(e.pointerId)) return; if (!at.size && !this.calm && e.timeStamp - tm < 60 && Math.hypot(...v) > 30) { this.spin = v.map((s) => clamp(s, -260, 260)); this.redraw(); } };
    b.addEventListener("pointerup", end); b.addEventListener("pointercancel", end);
    b.addEventListener("wheel", (e) => { if (!this.three) return; e.preventDefault(); this.zoom = clamp(this.zoom * Math.exp(-e.deltaY * 0.0014), 0.6, 3.2); if (this.view) { this.view = ""; this.onView(""); } this.redraw(); }, { passive: false });
  }
}

// 3D 파일을 받는다. 확장자가 .txt면 base64로 적은 파일이다
async function download(url, onProgress) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`); const text = url.endsWith(".txt"), all = text ? 3.9e6 : 2.92e6, parts = [], rd = r.body.getReader(), td = new TextDecoder(); let n = 0, t = "";
  for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (text) t += td.decode(value, { stream: true }); else parts.push(value); onProgress(Math.min(0.99, n / all)); }
  if (!text) return new Blob(parts).arrayBuffer(); const s = atob(t), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b.buffer;
}
