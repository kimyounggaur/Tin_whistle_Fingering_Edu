// 운지 자료와 그림이 앱의 표와 맞는지 확인한다. 실행: node tests/check.mjs
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { NOTES, LOW, HIGH, HOW, BREATH, nameOf, steps, hints, moved } from "../js/notes.js";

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

console.log(bad.length ? bad.join("\n") : "모두 맞습니다: 25음, 운지 16가지, 그림 69장"); process.exitCode = bad.length ? 1 : 0;
