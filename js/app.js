// 틴휘슬 운지법 배우기: 건반, 구멍 지도, 오선, 안내 글, 단축키. 손은 stage.js, 소리는 voice.js, 음과 글은 notes.js, 곡 연습은 practice.js, 휘슬 종류 화면은 kinds.js에 있다.
import { NOTES, LOW, HIGH, HOW, FINGER, nameOf, moved, hints } from "./notes.js";
import { Stage, VIEW, HOLE } from "./stage.js";
import { Voice } from "./voice.js";
import { Practice } from "./practice.js";
import { pretty, say } from "./signs.js";

const $ = (id) => document.getElementById(id), press = (el, on) => el.setAttribute("aria-pressed", String(on)), calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
const STATE = { 1: "막음", 0: "엶", h: "반만 막음" }, MOVE = { off: "떼기", on: "막기", half: "반만" };
const store = { get: () => { try { return JSON.parse(localStorage.getItem("tin-whistle") || "{}"); } catch { return {}; } }, set(v) { try { localStorage.setItem("tin-whistle", JSON.stringify({ ...store.get(), ...v })); } catch { /* 저장할 수 없으면 이번에만 쓴다 */ } } };

const st = { note: NOTES[0], alt: false, reg: 0, slow: false, ahead: null }, code = () => (st.alt ? st.note.alt.code : st.note.code);
const voice = new Voice(); voice.muted = store.get().muted === true;
const stage = new Stage($("scene"), { calm });

/* 건반 */
const tab = (c) => `<span class="tab">${[...c].map((x) => `<i data-s="${x}"></i>`).join("")}</span>`;
function keys(list, reg) {
  let col = 1, num = 0, half = 0, big = "", small = "";
  for (const n of list) {
    const dup = reg === 0 && n.id === 13, label = `aria-label="${say(nameOf(n))}, 악보의 ${say(n.note)}" aria-pressed="false" data-id="${n.id}"`;
    if (n.main) { big += `<button class="k${dup ? " dup" : ""}" style="grid-area:2/${col}/auto/span 2" ${label}><small>${++num}</small><b>${pretty(n.sol)}</b>${tab(n.code)}</button>`; col += 2; }
    else small += `<button class="k half" style="grid-area:1/${col - 1}/auto/span 2" ${label}><small>${++half}</small><b>${pretty(n.sol)}</b></button>`;
  }
  return `<div class="set" data-r="${reg}">${small}${big}</div>`;
}
$("keys").innerHTML = keys(LOW, 0) + keys(HIGH, 1);
$("views").innerHTML = Object.entries(VIEW).map(([k, v]) => `<button data-v="${k}" aria-pressed="${k === "front"}">${v.name}</button>`).join("");
document.querySelector("#map ol").innerHTML = FINGER.map((f, i) => `<li class="${i < 3 ? "l" : "r"}"><span class="a"></span><i>${i + 1}</i><span class="b"></span></li>`).join("");

/* 오선: 한 칸 = 10, 맨 아랫줄(미)이 y = 0 */
function staff(n) {
  const at = "CDEFGAB".indexOf(n.note[0]) + (Number(n.note.at(-1)) - 4) * 7 - 2, y = -at * 5, sharp = n.note.includes("♯"), x = 118, down = at >= 4, over = []; for (let l = 10; l <= at; l += 2) over.push(-l * 5);
  $("staff").setAttribute("aria-label", `오선의 ${say(n.note)}`);
  $("staff").innerHTML = `<g transform="translate(0 78)">${[0, 1, 2, 3, 4].map((l) => `<line x1="4" x2="172" y1="${-l * 10}" y2="${-l * 10}"/>`).join("")}${over.map((v) => `<line x1="${x - 13}" x2="${x + 13}" y1="${v}" y2="${v}"/>`).join("")}<use class="g" href="#i-clef" x="12" y="-53.9" width="26.8" height="70.2"/><g class="n">${sharp ? `<use href="#i-sharp" x="${x - 23}" y="${y - 14}" width="10" height="28"/>` : ""}<ellipse cx="${x}" cy="${y}" rx="6.9" ry="4.7" transform="rotate(-22 ${x} ${y})"/><line x1="${down ? x - 5.6 : x + 5.6}" x2="${down ? x - 5.6 : x + 5.6}" y1="${y + (down ? 2 : -2)}" y2="${y + (down ? 34 : -34)}"/></g></g>`;
}

/* 화면에 지금 음을 적는다. from은 앞의 운지. 곡 연습 중(st.ahead)에는 구멍 지도와 노란 칸이 다음에 움직일 손가락을 알려 준다 */
function draw(from) {
  const n = st.note, c = code(), mv = from ? moved(from.code, c) : Array(6).fill(""), ahead = st.ahead, next = !ahead ? mv : ahead.code ? moved(c, ahead.code) : Array(6).fill(""), name = say(nameOf(n));
  $("name").innerHTML = `${n.pre ? `<small>${n.pre}</small>` : ""}<span>${pretty(n.sol)}</span><i>${pretty(n.note)}</i>`; $("pitch").innerHTML = pretty(`악보에는 ${n.note}, `) + pretty(`실제 소리는 ${n.sounds}`); staff(n);
  $("hear").querySelector("span").innerHTML = `${pretty(nameOf(n))} 소리 듣기`; $("hear").setAttribute("aria-label", `${name} 소리 듣기`);
  const how = $("how").children; how[0].innerHTML = ahead ? spoken(ahead.head) : HOW[c]; if (ahead) fit(how[1], ahead.body); else if (!from) how[1].textContent = "건반을 누르면 손가락이 움직여요."; else if (from.id !== n.id || from.code !== c || from.ahead) fit(how[1], hints(from, c, n.breath, n.id === 13 || n.id === 25));
  $("alt").hidden = !n.alt || Boolean(ahead); press($("alt"), st.alt); if (n.alt) $("alt").textContent = st.alt ? "기본 운지" : "다른 운지";
  document.querySelectorAll("#map li").forEach((li, i) => { li.dataset.s = c[i]; li.dataset.next = ahead ? next[i] : ""; const f = FINGER[i].slice(-2), m = next[i] ? `<em class="${next[i] === "off" ? "off" : "on"}">${MOVE[next[i]]}</em>` : "", [a, b] = [li.querySelector(".a"), li.querySelector(".b")]; (i < 3 ? b : a).innerHTML = `<span class="full">${FINGER[i].slice(0, -2)}</span>${f}`; (i < 3 ? a : b).innerHTML = m; });
  $("map").setAttribute("aria-label", `구멍 지도. ${[...c].map((x, i) => `${i + 1}번 ${STATE[x]}`).join(", ")}${ahead && next.some(Boolean) ? `. 다음에 ${next.map((m, i) => (m ? `${i + 1}번 ${MOVE[m]}` : "")).filter(Boolean).join(", ")}` : ""}`);
  document.querySelectorAll(".k").forEach((k) => press(k, Number(k.dataset.id) === n.id)); document.querySelectorAll(".set").forEach((s) => s.classList.toggle("now", Number(s.dataset.r) === st.reg)); document.querySelectorAll("#regs [data-r]").forEach((b) => press(b, Number(b.dataset.r) === st.reg));
  const h = c.indexOf("h"); $("big").dataset.on = h >= 0 ? "1" : ""; if (h >= 0) { $("big").querySelector("img").src = `img/half/${c}.webp`; $("big").querySelector("figcaption").textContent = `${h + 1}번 구멍`; } big();
  if (from) for (const [i, m] of mv.entries()) if (m) ring(i, m);
}
/* 준비한 문장 가운데 자리에 들어가는 첫 문장을 적는다. 줄 수가 바뀌어 무대의 크기가 흔들리지 않게 한다 */
function fit(el, list) { const line = parseFloat(getComputedStyle(el).lineHeight), max = parseInt(getComputedStyle(el).getPropertyValue("--lines"), 10) || 1; for (const t of list) { el.innerHTML = spoken(t); if (el.offsetHeight < line * (max + 0.5)) return; } }
const spoken = (t) => pretty(t).replaceAll('aria-hidden="true"', 'role="img" aria-label="샤프"'); // 문장 속의 올림표는 화면 읽기 프로그램이 읽게 한다
const big = () => { $("big").hidden = !($("big").dataset.on && stage.view === "front"); };
function ring(i, m) { if (calm) return; const [x, y, front] = stage.spot(HOLE[i]); if (front < 0.15) return; const r = document.createElement("span"); r.className = `ring ${m === "off" ? "off" : "on"}`; r.style.translate = `${x}px ${y}px`; r.onanimationend = () => r.remove(); $("scene").append(r); }

/** 음을 고른다. 소리는 부르는 쪽에서 낸다. ahead는 곡 연습에서 알려 줄 다음 음 안내(practice.js의 preview) */
function pick(n, { alt = false, reg = st.reg, now = false, ahead = null } = {}) {
  const from = { id: st.note.id, code: code(), breath: st.note.breath, ahead: st.ahead }; st.note = n; st.ahead = ahead; st.alt = alt && Boolean(n.alt); st.reg = n.id === 13 ? reg : n.id > 13 ? 1 : 0; stage.set(code(), now); draw(from);
}
const sound = (sec) => voice.play(st.note.freq, st.note.breath, sec), byId = (id) => NOTES[id - 1];

/* 음계 듣기: 지금 음역의 레에서 높은 레까지 올라갔다가 내려온다 */
let run = null;
function scale(on) {
  clearTimeout(run?.t); run = null; press($("scale"), on); $("scale").querySelector("use").setAttribute("href", on ? "#i-stop" : "#i-play"); $("scale").querySelector("span").textContent = on ? "멈추기" : "음계 듣기"; if (!on) return;
  const up = (st.reg ? HIGH : LOW).filter((n) => n.main), list = [...up, ...up.slice(0, -1).reverse()], reg = st.reg; let i = 0;
  const step = () => { if (i >= list.length) { scale(false); return; } const s = st.slow ? 1.9 : 0.95; pick(list[i++], { reg }); sound(s - 0.12); run = { t: setTimeout(step, s * 1000) }; }; step();
}
const stop = () => { if (run) scale(false); practice.stop(); };

/* 건반: 누르고 있으면 소리가 이어지고, 손가락을 밀면 옆 건반으로 넘어간다 */
let finger = null; const keyOf = (e) => document.elementFromPoint(e.clientX, e.clientY)?.closest(".k"), tap = (k) => pick(byId(Number(k.dataset.id)), { reg: Number(k.parentElement.dataset.r) });
$("keys").addEventListener("pointerdown", (e) => { const k = e.target.closest(".k"); if (!k || e.button > 0 || finger) return; stop(); finger = { id: e.pointerId, k }; tap(k); voice.start(st.note.freq, st.note.breath); });
$("keys").addEventListener("pointermove", (e) => { if (finger?.id !== e.pointerId) return; const k = keyOf(e); if (k && k !== finger.k) { finger.k = k; tap(k); voice.start(st.note.freq, st.note.breath); } });
const lift = (e) => { if (finger?.id !== e.pointerId) return; finger = null; if (!voice.live && !voice.muted) sound(0.8); else voice.end(); }; // 아이폰은 손을 뗄 때 비로소 소리를 허락한다
addEventListener("pointerup", lift); addEventListener("pointercancel", lift); $("keys").addEventListener("pointerdown", (e) => e.target.hasPointerCapture?.(e.pointerId) && e.target.releasePointerCapture(e.pointerId)); $("keys").addEventListener("contextmenu", (e) => e.preventDefault());

document.addEventListener("click", (e) => {
  const to = e.target.closest('a[href^="#"]'); if (to) { e.preventDefault(); location.hash = to.getAttribute("href"); return; }
  const b = e.target.closest("button"); if (!b || b.closest("#song")) return; const d = b.dataset;
  if (b.classList.contains("k")) { if (e.detail === 0) { stop(); tap(b); sound(); } } // 키보드로 눌렀을 때만. 손가락은 위에서 다룬다
  else if (d.v) { if (stage.look(d.v)) big(); }
  else if (d.r) { stop(); const r = Number(d.r); if (r !== st.reg) { const n = byId(clampId(st.note.id === 13 ? (r ? 25 : 1) : st.note.id + (r ? 12 : -12))); pick(n, { reg: r }); } sound(); }
  else if (b.id === "hear") { stop(); sound(1.4); } else if (b.id === "scale") scale(!run); else if (b.id === "songs") { stop(); voice.cut(); practice.open(); }
  else if (b.id === "alt") { stop(); pick(st.note, { alt: !st.alt }); sound(); }
  else if (b.id === "slow") { st.slow = stage.slow = !st.slow; press(b, st.slow); }
  else if (b.classList.contains("snd")) { practice.stop(); voice.muted = !voice.muted; if (voice.muted) voice.cut(); store.set({ muted: voice.muted }); mute(); }
  else if (b.id === "help") { practice.stop(); $("guide").showModal(); } else if (b.id === "close") $("guide").close();
  else if (d.m) { store.set({ mode: d.m }); if (d.m === "3d") open3D(true); else { stage.close(); pictures(); } }
});
const clampId = (i) => Math.min(25, Math.max(1, i)); $("guide").addEventListener("click", (e) => { if (e.target === $("guide")) $("guide").close(); });
function mute() { for (const b of document.querySelectorAll(".snd")) { press(b, !voice.muted); b.querySelector("use").setAttribute("href", voice.muted ? "#i-mute" : "#i-sound"); b.querySelector("span").textContent = voice.muted ? "소리 꺼짐" : "소리 켜짐"; } }

/* 단축키: 숫자는 자리(code)로 읽는다. Shift나 맥의 Option과 함께 누르면 다른 글자가 들어오기 때문이다 */
let held = "";
addEventListener("keydown", (e) => {
  if (away() || $("guide").open || e.isComposing || e.metaKey) return; if (practice.on) { practice.key(e); return; } if (e.key === "Alt") { e.preventDefault(); return; }
  const m = /^(?:Digit|Numpad)([1-8])$/.exec(e.code);
  if (m) {
    e.preventDefault(); if (e.repeat) return; const reg = e.ctrlKey ? 0 : e.shiftKey ? 1 : st.reg, L = reg ? HIGH : LOW, n = L.filter((x) => x.main !== e.altKey)[Number(m[1]) - 1]; if (!n) return;
    stop(); pick(n, { reg }); voice.start(n.freq, n.breath); held = e.code; return;
  }
  if (e.ctrlKey || e.altKey || e.shiftKey) return;
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); stop(); const d = e.key === "ArrowRight" ? 1 : -1; let i = st.note.id + d; while (byId(i) && !byId(i).main) i += d; if (byId(i)) { pick(byId(i), { reg: d > 0 && i === 13 ? 0 : d < 0 && i === 13 ? 1 : st.reg }); sound(); } }
  else if (e.code === "Space" && !e.target.closest?.("button,a")) { e.preventDefault(); stop(); sound(); } else if (e.key === "Escape") stop();
});
addEventListener("keyup", (e) => { if (e.key === "Alt" && !away()) e.preventDefault(); if (e.code === held) { held = ""; voice.end(); } });
addEventListener("blur", () => { held = ""; finger = null; voice.end(); }); document.addEventListener("visibilitychange", () => { if (document.hidden) { stop(); voice.cut(); } });

/* 무대 위의 글 */
stage.onView = (v) => { document.querySelectorAll("#views button").forEach((b) => press(b, b.dataset.v === v)); big(); };
stage.onDraw = () => {
  const t = VIEW[stage.view]?.tag, b = $("big"), wide = $("scene").clientWidth;
  document.querySelectorAll(".tag").forEach((el) => {
    el.hidden = !t || Boolean(stage.fly); if (el.hidden) return; const [x, y] = stage.flat(t[el.dataset.h]), w = el.offsetWidth, left = Math.min(Math.max(x - w / 2, 8), wide - w - 6), low = b.offsetTop + b.offsetHeight + 4;
    el.style.transform = `translate(${left}px,${!b.hidden && left < b.offsetLeft + b.offsetWidth + 6 ? Math.max(y, low) : y}px)`; // 반만 막은 구멍의 확대 그림과 겹치면 그 아래로 내린다
  });
};
const inset = () => { stage.inset[0] = parseFloat(getComputedStyle($("scene")).getPropertyValue("--top")) || 0; stage.redraw(); }; new ResizeObserver(inset).observe($("scene")); inset();

/* 3D: 화면이 다 뜬 뒤에 받는다. 받는 동안에는 그림으로 배울 수 있다 */
const warm = (list) => { for (const src of list) new Image().src = src; }, CODES = Object.keys(HOW); // 자주 쓸 그림을 미리 받아 둔다
const pictures = () => { mode("pic"); warm(CODES.map((c) => `img/front/${c}.webp`)); };
const mode = (m) => { document.querySelectorAll("#mode button").forEach((b) => press(b, b.dataset.m === m)); document.querySelectorAll("#views button").forEach((b) => { b.disabled = m !== "3d" && !VIEW[b.dataset.v].span; }); };
let opening = false;
const tell = (t, sec = 4) => { $("load").hidden = !t; $("load").querySelector("span").textContent = t; $("load").querySelector("progress").hidden = true; if (t) setTimeout(() => { if (!opening) $("load").hidden = true; }, sec * 1000); };
async function open3D(force = false) {
  if (stage.three || opening) return; opening = true; const bar = $("load").querySelector("progress"); $("load").hidden = false; $("load").querySelector("span").textContent = "3D 손을 불러오는 중이에요"; bar.hidden = false; bar.value = 0;
  try {
    const three = await stage.open(document.documentElement.dataset.model, (v) => { bar.value = v; }); opening = false; $("load").hidden = true; mode("3d"); await new Promise((ok) => setTimeout(ok, 700)); while (away()) await new Promise((ok) => addEventListener("hashchange", () => setTimeout(ok, 700), { once: true })); if (!stage.three) return;
    let ms = three.speed(stage.g, stage.f); if (ms > 40) { three.lighten(); stage.redraw(); await new Promise((ok) => setTimeout(ok, 60)); ms = three.speed(stage.g, stage.f); } if (ms > 180 && !force) { stage.close(); pictures(); tell("이 기기에서는 3D가 느려서 그림으로 보여 드려요", 6); }
  } catch (err) { console.warn(err); opening = false; pictures(); tell("이 기기에서는 3D 대신 그림으로 보여 드려요", 5); }
}
/* 곡 연습 */
const practice = new Practice({ pick, voice, stage, store, note: () => st.note, tell, warm });

mute(); mode("pic"); draw(null); document.documentElement.dataset.ready = "1";

/* 휘슬 종류 화면: 주소가 #kinds로 시작하면 그 화면을 보인다. 코드는 처음 열 때 받는다 */
let kinds = null, coming = null, begun = false; const away = () => document.documentElement.dataset.view === "kinds";
async function route() {
  const on = location.hash.startsWith("#kinds"), was = away(); document.documentElement.dataset.view = on ? "kinds" : "app"; if (on !== was) { stop(); voice.cut(); if ($("guide").open) $("guide").close(); }
  if (!on) { kinds?.hide(); document.title = "틴휘슬 운지법 배우기"; if (was) { stage.redraw(); $("to-kinds").focus({ preventScroll: true }); if (!begun) begin(); } return; }
  const want = () => { const { mode: m } = store.get(); return m === "3d" ? "sure" : m !== "pic" && !navigator.connection?.saveData; }; kinds = await (coming ??= import("./kinds.js").then((m) => new m.KindsScreen({ voice, calm, want }))); if (location.hash.startsWith("#kinds")) kinds.show(location.hash);
}
addEventListener("hashchange", route); if (away()) route();

function begin() {
  if (begun || away()) return; begun = true; // 휘슬 종류 화면부터 열었으면 운지 화면으로 올 때 받는다
  const { mode: want } = store.get(); warm(CODES.filter((c) => c.includes("h")).map((c) => `img/half/${c}.webp`));
  if (want === "pic") pictures(); else if (!navigator.connection?.saveData) open3D(want === "3d"); // 데이터를 아끼는 중이면 3D를 스스로 받지 않는다. 안내 창에서 켤 수 있다
}
const later = () => ("requestIdleCallback" in window ? requestIdleCallback(begin, { timeout: 1500 }) : setTimeout(begin, 300));
if (document.readyState === "complete") later(); else addEventListener("load", later, { once: true });
