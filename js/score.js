// 곡을 읽고 어려운 곳을 고르는 계산. 화면과 소리를 쓰지 않으므로 tests/check.mjs도 이 파일을 쓴다.
import { NOTES, nameOf, moved } from "./notes.js";

const BY = new Map(NOTES.map((n) => [nameOf(n).replaceAll(" ", ""), n])); // '더 높은 레'는 '더높은레'로 적는다

/** 곡의 글을 음으로 바꾼다. 음 표에 없는 이름이나 0 이하의 박이 있으면 오류를 낸다.
    notes { note, beat 곡 처음부터의 박, dur 길이(박), line, bar }, lines 줄마다 [처음, 끝 다음], bars 마디마다 박의 합, beats 곡 전체의 박 */
export function readSong(song) {
  const notes = [], lines = [], bars = []; let beat = 0;
  for (const [line, text] of song.lines.entries()) {
    const from = notes.length;
    for (const bar of text.split("|")) {
      let sum = 0;
      for (const word of bar.trim().split(/\s+/)) {
        const [name, len = "1", more] = word.split(":"), note = BY.get(name), dur = Number(len);
        if (!note || !(dur > 0) || !Number.isFinite(dur) || more !== undefined) throw new Error(`${song.title}: 읽을 수 없는 음입니다 (${word})`);
        notes.push({ note, beat, dur, line, bar: bars.length }); beat += dur; sum += dur;
      }
      bars.push(sum);
    }
    lines.push([from, notes.length]);
  }
  return { notes, lines, bars, beats: beat };
}

/** 두 음 사이에서 바뀌는 것. holes 구멍의 수, blow 부는 세기가 바뀌는지, score 어려운 정도 */
export function change(a, b) {
  const holes = moved(a.code, b.code).filter(Boolean).length, blow = a.breath !== b.breath; return { holes, blow, score: holes + (blow ? 2 : 0) };
}

export const pairKey = (a, b) => [a.id, b.id].sort((x, y) => x - y).join("-"); // 레→라와 라→레는 같은 짝이다

/** 먼저 연습할 두 음의 짝을 많아야 most개 고른다. 점수가 큰 것, 많이 나오는 것, 먼저 나오는 것 순이다 */
export function hardSpots(read, most = 3) {
  const found = new Map();
  read.notes.forEach(({ note: b }, i) => {
    if (!i) return; const a = read.notes[i - 1].note, c = change(a, b), key = pairKey(a, b); if (c.score < 2) return;
    const old = found.get(key); if (old) old.count++; else found.set(key, { key, a, b, ...c, count: 1, first: i });
  });
  return [...found.values()].sort((x, y) => y.score - x.score || y.count - x.count || x.first - y.first).slice(0, most);
}
