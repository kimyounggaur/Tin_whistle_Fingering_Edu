// 휘슬 종류 화면: 12종을 나란히 세워 두고, 하나를 누르면 크게 본다. 자리와 카메라는 kinds-stage.js, 치수와 글은 kinds-data.js에 있다.
// 주소: #kinds 나란히, #kinds/Brass_C 하나
import { KINDS, GROUPS, HEAD, INSIDE, scaleOf } from "./kinds-data.js";
import { KindStage, VIEW, lay, picture } from "./kinds-stage.js";
import { LOW } from "./notes.js";
import { pretty, say } from "./signs.js";

const $ = (id) => document.getElementById(id), press = (el, on) => el.setAttribute("aria-pressed", String(on)), by = (id) => KINDS.find((k) => k.id === id);
const CODES = LOW.filter((n) => n.main).map((n) => n.code), EDGE = 2 * 0.8; // 음계 여덟 음의 운지는 어느 휘슬이나 같다. EDGE: 무리 사이를 휘슬 사이보다 얼마나 더 벌리나(두 곳)
const mm = (v, about) => `${about ? "약 " : ""}${Math.round(v)}mm`, svg = (tag, a, text = "") => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${typeof v === "number" ? v.toFixed(1) : v}"`).join(" ")}>${text}</${tag}>`;

export class KindsScreen {
  /** voice 소리(voice.js), calm 움직임 줄이기, want 3D를 받아도 되는지 알려 주는 함수 */
  constructor({ voice, calm, want }) {
    Object.assign(this, { voice, calm, want, kind: null, view: "front", nickel: false, run: null, step: -1, shown: false, line: {} });
    $("k-list").innerHTML = KINDS.map((k, i) => `<button data-kind="${k.id}" aria-label="${say(k.name)}, 가장 낮은 음 ${say(k.sol)}, 전체 길이 ${mm(k.len, k.calc.includes("l"))}. 크게 보기"><b>${pretty(k.tag)}</b><span>${i ? "" : "<small>가장 낮은 음 </small>"}${pretty(k.sol)}, ${i ? "" : "<small>길이 </small>"}${Math.round(k.len)}mm</span></button>`).join("") + GROUPS.map((g) => `<p>${g.name}</p>`).join("");
    $("k-dock").innerHTML = GROUPS.map((g) => `<div role="group" aria-label="${g.name}"><p>${g.name}</p>${g.ids.map((id) => `<button class="kk" data-kind="${id}" aria-label="${say(by(id).name)}" aria-pressed="false">${pretty(by(id).key)}</button>`).join("")}</div>`).join("");
    $("k-looks").innerHTML = Object.entries(VIEW).map(([v, q]) => `<button data-look="${v}" aria-pressed="false">${q.name}</button>`).join("");
    for (const k of KINDS) { const im = new Image(); im.alt = ""; im.draggable = false; im.decoding = "async"; im.src = picture(k, "front"); im.className = "one"; $("k-pics").append(im); this.line[k.id] = { im, tag: $("k-list").querySelector(`[data-kind="${k.id}"]`) }; }
    const s = this.stage = new KindStage($("k-view"), $("k-pics"), { calm }); s.url = (k) => document.documentElement.dataset.kinds.replace("*", k.id); s.onView = (v) => this.#looked(v); s.onDraw = () => this.#over(); s.onLoad = (v, e) => this.#loading(v, e);
    $("kinds").addEventListener("click", (e) => this.#click(e)); addEventListener("keydown", (e) => this.#key(e)); document.addEventListener("visibilitychange", () => { if (document.hidden && this.run) this.play(false); }); new ResizeObserver(() => this.#fit()).observe($("k-field")); new ResizeObserver(() => { if (this.shown && this.kind && !this.flying) this.stage.resize(); }).observe($("k-view"));
  }

  /** 주소에 맞는 모습을 보인다 */
  show(hash) { const was = this.shown; this.shown = true; this.stage.want = !this.weak && this.want(); const k = by(hash.split("/")[1]); if (k) this.#one(k, was); else this.#all(was); }
  /** 다른 화면으로 떠난다. 3D를 닫아 휴대폰의 메모리를 비운다 */
  hide() { if (!this.shown) return; this.shown = false; this.play(false); this.stage.leave(); this.stage.three?.dispose(); this.stage.three = null; this.kind = null; this.view = "front"; $("k-field").dataset.show = ""; }

  /* 나란히 보기 */
  #all(was) {
    const from = was && this.kind; this.play(false); this.kind = null; this.view = "front"; const field = $("k-field"); if (from) { const at = this.stage.at(this.stage.aim("front", from)), lie = this.stage.lie; this.stage.leave(); field.dataset.show = "all"; this.#fit(); this.#fly(from, at, lie, true); this.line[from.id].tag.focus({ preventScroll: true }); } else { this.stage.leave(); field.dataset.show = "all"; this.#fit(); }
    document.title = "휘슬 종류 | 틴휘슬 운지법 배우기";
  }
  /** 12종의 자리를 정한다. 세로로 긴 화면에서는 관 끝을 맞춰 세우고, 가로로 긴 화면에서는 취구를 맞춰 눕힌다. 크기의 비율은 실제와 같다 */
  #fit() {
    if (!this.shown) return; const field = $("k-field"), W = field.clientWidth, H = field.clientHeight - parseFloat(getComputedStyle(field).paddingBottom); if (!W || !(H > 0)) return; const up = this.up = W < H * 1.15; field.dataset.dir = up ? "up" : "lie"; const top = $("k-say").offsetTop + $("k-say").offsetHeight, css = getComputedStyle(field), px = (n) => parseFloat(css.getPropertyValue(n)) || 0, side = px("--side"), sum = KINDS.reduce((a, k) => a + k.wide, 0), longest = KINDS[0].len, notes = [...$("k-list").querySelectorAll("p")]; let q = 0;
    const each = (fn) => GROUPS.forEach((g, i) => { if (i) q += this.edge; const start = q; g.ids.forEach((id) => fn(by(id), this.line[id])); notes[i].style.cssText = ""; this.mark(notes[i], start, q); });
    if (up) {
      const foot = H - px("--foot"), head = px("--head"), s = Math.min((foot - top - head) / longest, (W - side * 2 - 11 * 6) / sum), gap = Math.min(px("--gap"), (W - side * 2 - sum * s) / (11 + EDGE)); this.edge = gap * EDGE / 2; q = (W - sum * s - gap * (11 + EDGE)) / 2;
      this.mark = (p, a, b) => { p.style.cssText = `left:${a}px;top:${foot + 8}px;width:${b - gap - a}px`; };
      const word = KINDS.filter((k) => /[가-힣]/.test(k.tag)), tall = word.some((k) => { const t = this.line[k.id].tag; t.className = ""; return t.firstChild.offsetWidth > k.wide * s + gap - 4; }); // 재료 이름이 하나라도 넘치면 넷 모두 세로로 쓴다
      each((k, l) => { const w = k.wide * s, y = foot - k.len * s, room = w + gap; l.at = { u: q + w / 2, v: y, f: 0, s }; l.tag.className = tall && word.includes(k) ? "tall" : ""; const h = l.tag.firstChild.offsetHeight; l.tag.style.cssText = `left:${q - gap / 2}px;top:${y - h - 7}px;width:${room}px;height:${foot - y + h + 11}px;--up:${Math.max(0, y - h - 7 - top)}px`; q += w + gap; }); // --up: 짧은 휘슬 위의 빈 곳을 눌러도 골라지게 한다
    } else {
      const end = H - px("--foot"), name = px("--name"), tail = px("--tail"), row = (end - top) / (12 + EDGE * 0.4), s = Math.min(row * 0.86 / 25.4, (W - side * 2 - name - tail) / longest), x = Math.max(side, (W - name - longest * s - tail) / 2); this.edge = row * EDGE * 0.2; q = top;
      this.mark = (p, a) => { p.style.cssText = `left:${x}px;top:${a}px;height:${row}px`; };
      each((k, l) => { l.at = { u: x + name, v: q + row / 2, f: 0, s }; l.tag.className = "row"; l.tag.style.cssText = `left:${x + name - px("--word")}px;top:${q}px;width:${px("--word") + longest * s + tail}px;height:${row}px;--end:${px("--word") + k.len * s + 12}px`; q += row; });
    }
    for (const k of KINDS) if (!this.flying || this.flying !== k.id) lay(this.line[k.id].im, k, "front", !up, this.line[k.id].at);
  }
  /** 고른 휘슬의 그림이 두 자리 사이를 움직인다. 돌아오는 약속은 다 움직인 뒤에 끝난다 */
  async #fly(k, at, lie, back = false) {
    const im = this.line[k.id].im, home = () => lay(im, k, "front", !this.up, this.line[k.id].at), away = () => lay(im, k, "front", lie, at); if (this.calm || lie === this.up) { home(); return; } // 세운 것과 눕힌 것 사이는 움직이지 않고 바로 바꾼다
    this.flying = k.id; im.classList.add("fly"); (back ? away : home)(); const a = im.style.transform; (back ? home : away)(); const b = im.style.transform, run = im.animate([{ transform: a }, { transform: b }], { duration: 520, easing: "cubic-bezier(.35,0,.15,1)" }); try { await run.finished; } catch { /* 도중에 다른 휘슬을 골랐다 */ } if (this.flying === k.id) this.flying = null; im.classList.remove("fly");
  }

  /* 하나만 크게 보기 */
  #one(k, was) {
    const first = !this.kind; this.play(false); this.kind = k; const field = $("k-field"), im = this.line[k.id].im; if (!field.dataset.dir) this.#fit(); field.dataset.show = "one"; this.#write(); for (const b of $("k-dock").querySelectorAll("button")) press(b, b.dataset.kind === k.id); document.title = `${k.name} | 틴휘슬 운지법 배우기`;
    if (first && was) { this.view = "front"; this.stage.frame(k); const go = this.#fly(k, this.stage.at(this.stage.aim("front", k)), this.stage.lie); im.classList.add("stay"); this.stage.show(k, "front", go).then(() => requestAnimationFrame(() => im.classList.remove("stay"))); $("k-name").focus({ preventScroll: true }); } else { this.stage.show(k, this.view); if (first) $("k-name").focus({ preventScroll: true }); }
  }
  #write() {
    const k = this.kind, cut = this.view === "cut", head = this.view === "head", [title, text] = head ? HEAD[k.head] : [k.title, k.text], how = $("k-how"), low = this.step < 0 ? { sol: k.sol, note: k.note } : scaleOf(k)[this.step];
    $("k-name").innerHTML = pretty(k.name); $("k-low").innerHTML = `<span>${this.step < 0 ? "가장 낮은 음" : "지금 나는 음"}</span> <b>${pretty(low.sol)}</b> <i>${pretty(low.note)}</i>`;
    const html = cut ? `<b>${INSIDE[0]}</b><dl>${INSIDE[1].map(([n, a, b]) => `<div><dt><i>${n}</i>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>` : `<b>${title}</b><span>${text}</span>`; if (how.dataset.was !== html) how.innerHTML = how.dataset.was = html; // 음계를 듣는 동안 같은 글을 화면 읽기 프로그램이 되풀이해 읽지 않게 한다
    $("k-facts").textContent = `${{ front: "앞에서 본 모습", side: "옆에서 본 모습", back: "뒤에서 본 모습", head: "머리를 크게 본 모습", cut: "머리를 반으로 자른 모습" }[this.view]}. 전체 길이 ${mm(k.len, k.calc.includes("l"))}, 1번부터 6번 구멍까지 ${mm(k.span, k.calc.includes("h"))}`; $("k-plate").hidden = k.head !== "brass"; for (const b of $("k-plate").querySelectorAll("button")) press(b, (b.dataset.plate === "1") === this.nickel);
    const from = cut || head ? "머리 모양은 새로 그린 어림이에요." : k.calc === "lh" ? "길이와 구멍 자리는 계산한 값이에요." : k.calc ? "구멍 자리는 계산한 값이에요." : k.id === "Brass_D" ? "치수는 실제 악기를 잰 값이에요." : "치수는 제조사와 연주자가 알린 값이에요."; $("k-cap").textContent = (this.stage.on === "3d" ? "끌면 돌아가요. " : "") + from;
  }
  #looked(v) { $("k-one").dataset.look = v || this.view; for (const b of $("k-looks").children) press(b, b.dataset.look === v); if (v) { this.view = v; if (this.kind) this.#write(); } }

  /* 휘슬 위의 표시: 앞, 옆, 뒤에서는 길이, 속에서는 바람길과 창과 날, 음계를 들을 때는 막은 구멍 */
  #over() {
    const s = this.stage, k = s.kind, o = $("k-over"); if (!k) return; const { lie, F } = s, wide = F.w >= 300, about = (c) => (lie || wide) && k.calc.includes(c), g = wide ? 0 : F.w < 150 ? 3 : 2; // 좁은 칸에서는 '약'을 빼고 설명 아래의 작은 글로 알린다
    o.setAttribute("viewBox", `0 0 ${F.w} ${F.h}`); let h = ""; const still = !s.fly && !s.moved;
    if (still && ["front", "side", "back"].includes(s.view)) {
      const line = (a, b, far, label, value, before) => { // 관과 나란한 치수선. before면 왼쪽(위)
        const p = s.spot([a, 0, 0]), q = s.spot([b, 0, 0]), d = (before ? -1 : 1) * far, t = 4; if (lie) { const y = p[1] + d, m = (p[0] + q[0]) / 2; h += svg("path", { d: `M${p[0].toFixed(1)} ${(y - t).toFixed(1)}v${2 * t}M${q[0].toFixed(1)} ${(y - t).toFixed(1)}v${2 * t}M${p[0].toFixed(1)} ${y.toFixed(1)}H${q[0].toFixed(1)}` }) + svg("text", { x: m, y: before ? y - 11 : y + 25, "text-anchor": "middle" }, `<tspan>${label}</tspan> <tspan class="v">${value}</tspan>`); }
        else { const x = p[0] + d, m = (p[1] + q[1]) / 2, tx = x + (before ? g - 7 : 7 - g), end = before ? "end" : "start"; h += svg("path", { d: `M${(x - t).toFixed(1)} ${p[1].toFixed(1)}h${2 * t}M${(x - t).toFixed(1)} ${q[1].toFixed(1)}h${2 * t}M${x.toFixed(1)} ${p[1].toFixed(1)}V${q[1].toFixed(1)}` }) + label.split("|").map((w, i, a) => svg("text", { x: tx, y: m + (i - a.length / 2) * (wide ? 21 : 17) + (wide ? 5 : 4), "text-anchor": end }, w)).join("") + svg("text", { x: tx, y: m + label.split("|").length / 2 * (wide ? 21 : 17) + (wide ? 5 : 4), "text-anchor": end, class: "v" }, value); } };
      const r = k.wide / 2 * s.cam.s + (wide ? 16 : 8); line(0, k.len, r, lie ? "전체 길이" : "전체|길이", mm(k.len, about("l")), true); if (this.step < 0) line(k.holes[0][0], k.holes[5][0], k.tube / 2 * s.cam.s + (wide ? 20 : 10), lie ? "1번부터 6번 구멍까지" : "1번부터|6번까지", mm(k.span, about("h")), false);
    }
    if (still && s.view === "cut") k.parts.forEach(([x, y], i) => { const [px, py] = s.spot([x, y, 0]), r = wide ? 13 : 11, d = (wide ? 30 : 24), out = [(lie ? 0 : 1) * d, (lie ? -1 : 0) * d], shift = [[0, 0], lie ? [-14, 0] : [0, -10], lie ? [16, 0] : [0, 12]][i], qx = px + out[0] + shift[0] + (lie ? 0 : 6), qy = py + out[1] + shift[1] - (lie ? 6 : 0); h += svg("path", { d: `M${px.toFixed(1)} ${py.toFixed(1)}L${qx.toFixed(1)} ${qy.toFixed(1)}` }) + svg("circle", { cx: px, cy: py, r: 2.6, class: "p" }) + svg("circle", { cx: qx, cy: qy, r, class: "m" }) + svg("text", { x: qx, y: qy + (wide ? 5.5 : 4.8), "text-anchor": "middle", class: "k" }, "가나다"[i]); });
    if (this.step >= 0) { const c = CODES[this.step]; k.holes.forEach(([x, d], i) => { const [px, py, front] = s.spot([x, k.tube / 2, 0]); if (front < 0.4) return; h += svg("circle", { cx: px, cy: py, r: Math.max(d / 2 * s.cam.s + 2.5, wide ? 9 : 7), class: c[i] === "1" ? "shut" : "open" }); }); }
    o.innerHTML = h; // 휘슬이 칸의 가장자리를 넘어가면 그쪽 끝을 흐린다
    const f = $("k-field"), a = s.spot([0, 0, 0]), z = s.spot([k.len, 0, 0]); f.classList.toggle("fade", lie && z[0] > F.w - 2); f.classList.toggle("fade-top", !lie && a[1] < 0); f.style.setProperty("--fx", `${F.x + F.w}px`);
  }

  /* 3D 받기 */
  #loading(v, err) {
    const p = $("k-load"); if (typeof v === "number") return; clearTimeout(this.wait); const say = (t, sec) => { p.textContent = t; p.hidden = !t; if (sec) this.wait = setTimeout(() => { p.hidden = true; }, sec * 1000); };
    if (v === "start") { this.wait = setTimeout(() => say("3D를 불러오는 중이에요"), 600); } else if (v === "done") { say(""); if (this.kind) this.#write(); this.#hint(); if (!this.timed) { this.timed = true; setTimeout(() => this.#speed(), 700); } }
    else if (v === "fail") { console.warn(err); if (err.message === "webgl2") { this.weak = true; this.stage.close(); say("이 기기에서는 3D 대신 그림으로 보여 드려요", 5); } else say("3D를 받지 못해 그림으로 보여 드려요", 5); } else if (v === "closed") say("");
  }
  #hint() { if (this.hinted || this.calm || this.view !== "front") return; this.hinted = true; this.stage.wave(); } // 처음 3D가 나오면 휘슬이 살짝 돌았다 돌아온다. 돌려 볼 수 있다는 뜻이다
  async #speed() { // 느린 기기에서는 점의 수를 줄이고, 그래도 느리면 그림으로 바꾼다
    const s = this.stage; if (s.on !== "3d" || !s.three?.last) { this.timed = false; return; } let ms = s.three.speed(); if (ms > 40) { s.three.lighten(); s.redraw(); await new Promise((ok) => setTimeout(ok, 60)); if (s.on !== "3d") return; ms = s.three.speed(); } if (ms > 180 && this.want() !== "sure") { this.weak = true; s.close(); this.#say("이 기기에서는 3D가 느려서 그림으로 보여 드려요"); }
  }
  #say(t) { const p = $("k-load"); p.textContent = t; p.hidden = false; clearTimeout(this.wait); this.wait = setTimeout(() => { p.hidden = true; }, 6000); }

  /** 이 휘슬의 음계를 들려준다. 가장 낮은 음에서 한 옥타브 위까지 올라갔다가 내려온다 */
  play(on) {
    clearTimeout(this.run); this.run = null; const b = $("k-play"), was = this.step >= 0; press(b, on); b.querySelector("use").setAttribute("href", on ? "#i-stop" : "#i-play"); b.querySelector("span").textContent = on ? "멈추기" : "음계 듣기"; this.step = -1; if (!on) { if (was) { this.voice.cut(); if (this.kind) this.#write(); this.stage.redraw(); } return; }
    const notes = scaleOf(this.kind), list = [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1, 0]; let i = 0; if (this.view !== "front" || this.stage.moved) this.stage.look("front");
    const next = () => { if (i >= list.length) { this.play(false); return; } this.step = list[i++]; this.voice.play(notes[this.step].freq, this.step === 7 ? 1 : 0, 0.52); this.#write(); this.stage.redraw(); this.run = setTimeout(next, 640); }; next();
  }

  go(id) { const to = id ? `#kinds/${id}` : "#kinds"; if (this.kind && id) { try { history.replaceState(null, "", to); } catch { location.hash = to; return; } this.show(to); } else location.hash = to; } // 하나에서 다른 하나로 갈 때는 자취를 남기지 않는다. 뒤로 가면 나란히 보기가 나온다
  #click(e) {
    const b = e.target.closest("button"); if (!b) return; const d = b.dataset; if (d.kind) this.go(d.kind); else if (d.look) { if (d.look !== "front") this.play(false); this.stage.look(d.look); } else if (d.plate) { this.nickel = d.plate === "1"; this.#write(); this.stage.plate(this.nickel); } else if (b.id === "k-all") this.go(""); else if (b.id === "k-play") this.play(!this.run);
  }
  #key(e) {
    if (!this.shown || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return; const i = KINDS.indexOf(this.kind), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (d) { e.preventDefault(); if (this.kind) { if (e.key.endsWith("t")) this.go(KINDS[(i + d + 12) % 12].id); } else { const at = KINDS.findIndex((k) => this.line[k.id].tag === document.activeElement); this.line[KINDS[at < 0 ? (d > 0 ? 0 : 11) : (at + d + 12) % 12].id].tag.focus(); } }
    else if (e.key === "Escape") { e.preventDefault(); if (this.run) this.play(false); else if (this.kind) this.go(""); else location.hash = ""; } else if (e.code === "Space" && this.kind && !e.target.closest?.("button,a")) { e.preventDefault(); this.play(!this.run); }
  }
}
