// 운지 자료와 그림이 앱의 표와 맞는지 확인한다. 실행: node tests/check.mjs
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { NOTES, LOW, HIGH, HOW, BREATH, nameOf, steps, hints, moved } from "../js/notes.js";
import { KINDS, GROUPS, HEAD, scaleOf } from "../js/kinds-data.js";
import { SONGS } from "../js/songs.js";
import { readSong, hardSpots } from "../js/score.js";
import { preview } from "../js/practice.js";
import { MeshoptDecoder } from "../vendor/meshopt_decoder.module.js";

const at = (p) => new URL(`../${p}`, import.meta.url), bad = [], check = (ok, text) => { if (!ok) bad.push(text); };
const data = JSON.parse(readFileSync(at("data/fingerings.json"), "utf8")), B = { 살짝: 0, "조금 더 세게": 1, "더 세게": 2 }, CODE = /^[01h]{3}[01][01h]{2}$/;

// 1. 25음의 표가 운지 자료와 같다
check(NOTES.length === 25 && data.notes.length === 25, "음의 수가 25개가 아닙니다");
for (const [i, d] of data.notes.entries()) {
  const n = NOTES[i]; for (const [a, b, what] of [[n.id, d.id, "번호"], [nameOf(n), d.name, "이름"], [n.sol, d.sol, "계이름"], [n.note, d.note, "악보의 음"], [n.sounds, d.sounds, "실제 소리"], [n.code, d.fingering, "운지"], [n.breath, B[d.breath], "부는 세기"], [n.freq, d.freq, "높이"], [n.main, d.dmajor, "D장조"], [n.alt?.code, d.alt?.fingering, "다른 운지"]]) check(a === b, `${i + 1}번 ${d.name}: ${what}이(가) 다릅니다 (${a} / ${b})`);
  check(Math.abs(n.freq - 440 * 2 ** ((d.midi - 69) / 12)) < 0.01, `${d.name}: 높이가 평균율과 다릅니다`);
}
check(LOW.filter((n) => n.main).length === 8 && HIGH.filter((n) => n.main).length === 8, "음역마다 큰 건반이 8개여야 합니다");

// 2. 운지마다 안내 글과 그림이 있다
const codes = [...new Set(NOTES.flatMap((n) => [n.code, n.alt?.code]).filter(Boolean))];
check(codes.length === 16 && data.fingerings.length === 16 && data.fingerings.every((f) => codes.includes(f.fingering)), "운지는 16가지여야 합니다");
for (const c of codes) {
  check(CODE.test(c), `${c}: 쓸 수 없는 운지입니다`); check(HOW[c], `${c}: 안내 글이 없습니다`);
  for (const v of ["front", "left", "right", "back"]) check(existsSync(at(`img/${v}/${c}.webp`)), `img/${v}/${c}.webp 파일이 없습니다`);
  if (c.includes("h")) check(existsSync(at(`img/half/${c}.webp`)), `img/half/${c}.webp 파일이 없습니다`);
}
for (const v of ["front", "left", "right", "back"]) check(readdirSync(at(`img/${v}/`)).length === 16, `img/${v}에 쓰지 않는 파일이 있습니다`);

// 3. 어느 음에서 어느 음으로 가든 문장이 만들어진다
for (const a of codes) for (const b of codes) { const s = steps(a, b); check(a === b ? s === "" : /요\.$/.test(s) && moved(a, b).some(Boolean), `${a} → ${b}: 문장이 이상합니다 (${s})`); for (const x of [0, 1, 2]) for (const y of [0, 1, 2]) check(hints({ code: a, breath: x }, b, y, false).every((t) => /요\.$/.test(t)), `${a} → ${b}: 안내 문장이 이상합니다`); }
check(BREATH.length === 3, "부는 세기는 세 가지여야 합니다");

// 4. 휘슬 종류 화면의 표가 치수표와 같고, 종류마다 3D와 그림이 있다
const size = JSON.parse(readFileSync(at("data/kinds/whistles.json"), "utf8")).whistles, want = new Set(["whistles.json", "TinWhistle_cuts_web.glb"]), pics = new Set();
check(KINDS.length === 12 && size.length === 12 && GROUPS.flatMap((g) => g.ids).join() === KINDS.map((k) => k.id).join(), "휘슬은 12종이고 무리의 차례가 표와 같아야 합니다");
for (const k of KINDS) {
  const w = size.find((x) => x.id === k.id); if (!w) { bad.push(`${k.id}: 치수표에 없습니다`); continue; }
  for (const [a, b, what] of [[k.len, w.length, "전체 길이"], [k.note, w.lowest_note, "가장 낮은 음"], [k.freq, w.frequency_hz, "높이"], [k.span, w.hole_1_to_6, "구멍 사이"], [k.holes.join(";"), w.holes.map((h) => [h.x, h.diameter]).join(";"), "구멍"], [k.calc.includes("l"), w.source.length === "계산", "길이의 근거"], [k.calc.includes("h"), w.source.holes === "계산", "구멍 자리의 근거"]]) check(a === b, `${k.id}: ${what}이(가) 치수표와 다릅니다 (${a} / ${b})`);
  const s = scaleOf(k); check(s.length === 8 && s[0].note === k.note && s[0].sol === k.sol && Math.abs(s[7].freq / k.freq - 2) < 1e-9 && s[7].sol === k.sol, `${k.id}: 음계가 이상합니다`); check(HEAD[k.head]?.length === 2, `${k.id}: 머리 글이 없습니다`);
  want.add(`TinWhistle_${k.id}_web.glb`); for (const v of ["front", "side", "back", "head", "cut"]) for (const p of k.head === "brass" ? ["", "_Nickel"] : [""]) pics.add(`${k.id}${p}_${v}.webp`);
}
for (const [dir, set] of [["data/kinds/", want], ["img/kinds/", pics]]) { const has = readdirSync(at(dir)); for (const f of set) check(has.includes(f), `${dir}${f} 파일이 없습니다`); for (const f of has) check(set.has(f), `${dir}${f}는 쓰지 않는 파일입니다`); }

// 5. 양손 3D 파일에서 구멍을 여닫을 때 관과 손끝의 그늘이 바뀐다. 압축 도구가 이 값을 모두 0으로 만들면 손가락을 떼도 그늘이 남는다
await MeshoptDecoder.ready; const glb = readFileSync(at("data/TinWhistle_D_Hands_web.glb")), end = 20 + glb.readUInt32LE(12), G = JSON.parse(glb.subarray(20, end)), bin = glb.subarray(end + 8);
const alive = (i) => { const z = G.bufferViews[G.accessors[i]?.bufferView]?.extensions?.EXT_meshopt_compression; if (!z) return false; const out = new Uint8Array(z.count * z.byteStride), o = z.byteOffset ?? 0; MeshoptDecoder.decodeGltfBuffer(out, z.count, z.byteStride, bin.subarray(o, o + z.byteLength), z.mode, z.filter); return out.some(Boolean); };
const SHADE = { TinWhistle_TubeMesh: 11, L_SkinMesh: 12, R_SkinMesh: 10 };
for (const [name, count] of Object.entries(SHADE)) {
  const m = G.meshes.find((x) => x.name === name), t = m?.extras?.targetNames ?? []; check(t.length === count && t.every((x) => /^(open|half|release|halfpress)[1-6]$/.test(x)), `${name}: 구멍마다 바뀌는 모양의 이름이 다릅니다`);
  for (const [i, x] of t.entries()) check(m.primitives.every((p) => alive(p.targets[i].COLOR_0)), `${name}: ${x}의 그늘 값이 비어 있습니다`);
}
for (const n of ["Mouth", "Window", "Hole_1", "Hole_2", "Hole_3", "Hole_4", "Hole_5", "Hole_6", "Foot"]) check(G.nodes.some((x) => x.name === n), `양손 3D 파일에 ${n} 자리가 없습니다`);

// 6. 곡: 모든 음이 음 표에 있고, 마디마다 박이 맞고, 원곡이 적혀 있다
check(new Set(SONGS.map((s) => s.id)).size === SONGS.length, "곡의 id가 겹칩니다");
for (const s of SONGS) {
  check(/^[a-z]+$/.test(s.id) && s.title, `${s.title || s.id}: id나 이름이 이상합니다`); check(s.origin, `${s.title}: 원곡이 적혀 있지 않습니다`); check(s.bpm > 0, `${s.title}: 빠르기가 0보다 커야 합니다`);
  let read; try { read = readSong(s); } catch (e) { bad.push(e.message); continue; }
  read.bars.forEach((b, i) => check(b === s.beats, `${s.title}: ${i + 1}번째 마디의 박이 ${b}입니다 (${s.beats}이어야 합니다)`)); check(hardSpots(read).length <= 3, `${s.title}: 어려운 곳이 셋을 넘습니다`);
}
check(readSong({ title: "시험", lines: ["더높은레 높은도♯:0.5"] }).notes.map((n) => n.note.id).join() === "25,24", "더 높은 레를 곡에 적을 수 없습니다");
for (const a of NOTES) for (const b of [...NOTES, null]) { const p = preview(a, b); check(/요\.$/.test(p.head) && p.body.length && p.body.every((t) => /요\.$/.test(t)), `${nameOf(a)} → ${b ? nameOf(b) : "끝"}: 다음 음 안내가 이상합니다`); }

console.log(bad.length ? bad.join("\n") : `모두 맞습니다: 25음, 운지 16가지, 그림 69장, 휘슬 12종과 그림 90장, 양손 3D의 그늘 33가지, 곡 ${SONGS.length}개`); process.exitCode = bad.length ? 1 : 0;
