// 틴휘슬(D조) 25음의 운지와 화면에 쓰는 글
//
// 운지는 data/fingerings.json(「틴휘슬 D조 운지표」)을 그대로 옮긴 것이다. 고칠 때는 두 파일을 함께 고친다. tests/check.mjs가 서로 같은지 확인한다.
// code   여섯 자리 = 1번(입 쪽)부터 6번 구멍까지. 1 막음, 0 엶, h 반만 막음
// note   악보에 적는 음, sounds 실제로 나는 음(한 옥타브 위), freq 실제 소리의 높이(Hz)
// breath 부는 세기: 0 살짝, 1 조금 더 세게, 2 더 세게.  main  D장조 음계의 음(큰 건반)
export const NOTES = [
  { id: 1, pre: "", sol: "레", note: "D4", sounds: "D5", code: "111111", breath: 0, freq: 587.33, main: true },
  { id: 2, pre: "", sol: "레♯", note: "D♯4", sounds: "D♯5", code: "11111h", breath: 0, freq: 622.25, main: false },
  { id: 3, pre: "", sol: "미", note: "E4", sounds: "E5", code: "111110", breath: 0, freq: 659.26, main: true },
  { id: 4, pre: "", sol: "파", note: "F4", sounds: "F5", code: "1111h0", breath: 0, freq: 698.46, main: false },
  { id: 5, pre: "", sol: "파♯", note: "F♯4", sounds: "F♯5", code: "111100", breath: 0, freq: 739.99, main: true },
  { id: 6, pre: "", sol: "솔", note: "G4", sounds: "G5", code: "111000", breath: 0, freq: 783.99, main: true },
  { id: 7, pre: "", sol: "솔♯", note: "G♯4", sounds: "G♯5", code: "11h000", breath: 0, freq: 830.61, main: false },
  { id: 8, pre: "", sol: "라", note: "A4", sounds: "A5", code: "110000", breath: 0, freq: 880.0, main: true },
  { id: 9, pre: "", sol: "라♯", note: "A♯4", sounds: "A♯5", code: "1h0000", breath: 0, freq: 932.33, main: false, alt: { name: "교차 운지", code: "101111" } },
  { id: 10, pre: "", sol: "시", note: "B4", sounds: "B5", code: "100000", breath: 0, freq: 987.77, main: true },
  { id: 11, pre: "", sol: "도", note: "C5", sounds: "C6", code: "011000", breath: 0, freq: 1046.5, main: false, alt: { name: "반만 막기", code: "h00000" } },
  { id: 12, pre: "", sol: "도♯", note: "C♯5", sounds: "C♯6", code: "000000", breath: 0, freq: 1108.73, main: true },
  { id: 13, pre: "높은", sol: "레", note: "D5", sounds: "D6", code: "011111", breath: 1, freq: 1174.66, main: true, alt: { name: "모두 막기", code: "111111" } },
  { id: 14, pre: "높은", sol: "레♯", note: "D♯5", sounds: "D♯6", code: "11111h", breath: 1, freq: 1244.51, main: false },
  { id: 15, pre: "높은", sol: "미", note: "E5", sounds: "E6", code: "111110", breath: 1, freq: 1318.51, main: true },
  { id: 16, pre: "높은", sol: "파", note: "F5", sounds: "F6", code: "1111h0", breath: 1, freq: 1396.91, main: false },
  { id: 17, pre: "높은", sol: "파♯", note: "F♯5", sounds: "F♯6", code: "111100", breath: 1, freq: 1479.98, main: true },
  { id: 18, pre: "높은", sol: "솔", note: "G5", sounds: "G6", code: "111000", breath: 1, freq: 1567.98, main: true },
  { id: 19, pre: "높은", sol: "솔♯", note: "G♯5", sounds: "G♯6", code: "11h000", breath: 1, freq: 1661.22, main: false },
  { id: 20, pre: "높은", sol: "라", note: "A5", sounds: "A6", code: "110000", breath: 1, freq: 1760.0, main: true },
  { id: 21, pre: "높은", sol: "라♯", note: "A♯5", sounds: "A♯6", code: "1h0000", breath: 1, freq: 1864.66, main: false },
  { id: 22, pre: "높은", sol: "시", note: "B5", sounds: "B6", code: "100000", breath: 1, freq: 1975.53, main: true },
  { id: 23, pre: "높은", sol: "도", note: "C6", sounds: "C7", code: "h00000", breath: 1, freq: 2093.0, main: false, alt: { name: "교차 운지", code: "010111" } },
  { id: 24, pre: "높은", sol: "도♯", note: "C♯6", sounds: "C♯7", code: "000000", breath: 1, freq: 2217.46, main: true },
  { id: 25, pre: "더 높은", sol: "레", note: "D6", sounds: "D7", code: "011111", breath: 2, freq: 2349.32, main: true },
];
export const LOW = NOTES.slice(0, 13), HIGH = NOTES.slice(12); // 낮은 음 레~높은 레, 높은 음 높은 레~더 높은 레
export const nameOf = (n) => (n.pre ? `${n.pre} ` : "") + n.sol;

export const FINGER = ["왼손 검지", "왼손 중지", "왼손 약지", "오른손 검지", "오른손 중지", "오른손 약지"];
export const BREATH = ["살짝 불어요", "조금 더 세게 불어요", "더 세게 불어요"];

// 이 운지는 어떻게 잡나
export const HOW = {
  111111: "여섯 구멍을 모두 막아요.",
  "11111h": "5번까지 막고, 6번은 반만 막아요.",
  111110: "1번부터 5번까지 막아요.",
  "1111h0": "4번까지 막고, 5번은 반만 막아요.",
  111100: "1번부터 4번까지 막아요.",
  111000: "왼손 세 구멍만 막아요.",
  "11h000": "2번까지 막고, 3번은 반만 막아요.",
  110000: "1번과 2번만 막아요.",
  "1h0000": "1번을 막고, 2번은 반만 막아요.",
  100000: "1번만 막아요.",
  "011000": "2번과 3번만 막아요.",
  "000000": "여섯 구멍을 모두 열어요.",
  "011111": "1번만 열고, 나머지는 모두 막아요.",
  101111: "2번만 열고, 나머지는 모두 막아요.",
  h00000: "1번을 반만 막고, 나머지는 모두 열어요.",
  "010111": "1번과 3번을 열고, 나머지는 막아요.",
};

// 앞의 음에서 어느 손가락을 움직이나. 구멍마다 off 떼기, on 막기, half 반만, ""(그대로)
export const moved = (a, b) => [...b].map((c, i) => (a[i] === c ? "" : c === "0" ? "off" : c === "1" ? "on" : "half"));

const last = (w) => (w.charCodeAt(w.length - 1) - 0xac00) % 28; // 마지막 글자의 받침
const eul = (w) => w + (last(w) ? "을" : "를"), ro = (w) => w + (last(w) ? "으로" : "로");
const part = (list) => (list.length === 3 ? "세 손가락" : list.map((i) => FINGER[i].slice(-2)).join("와 "));

/** 앞의 운지 a에서 이 운지 b로 갈 때 움직이는 손가락을 한 문장으로 적는다. 달라진 구멍이 없으면 빈 글 */
export function steps(a, b) {
  const pick = (f) => [0, 1, 2, 3, 4, 5].filter((i) => a[i] !== b[i] && f(a[i], b[i])); let said = ""; // 같은 손을 이어서 말할 때는 '왼손', '오른손'을 되풀이하지 않는다
  const who = (list) => (list.length === 6 ? "여섯 손가락" : ["왼손", "오른손"].map((h, k) => { const l = list.filter((i) => (i > 2) === Boolean(k)); if (!l.length) return ""; const t = said === h ? part(l) : `${h} ${part(l)}`; said = h; return t; }).filter(Boolean).reduce((x, y) => ((x + y).includes("와") ? `${x}, ${y}` : `${x}${last(x) ? "과" : "와"} ${y}`)));
  const acts = [
    [pick((x, y) => y === "0"), eul, "떼고", "떼요"],
    [pick((x, y) => x === "1" && y === "h"), eul, "반만 떼고", "반만 떼요"],
    [pick((x, y) => x === "0" && y === "h"), ro, "반만 막고", "반만 막아요"],
    [pick((x, y) => y === "1"), ro, "막고", "막아요"],
  ].filter(([l]) => l.length);
  return acts.map(([l, josa, and, end], i) => `${josa(who(l))} ${i < acts.length - 1 ? `${and},` : `${end}.`}`).join(" ");
}

/** 안내 글의 둘째 줄에 쓸 문장을 좋은 것부터 준다. 화면에 들어가는 첫 문장을 쓴다. tell이 참이면 부는 세기를 꼭 적는다 */
export function hints(from, code, breath, tell) {
  const now = `${BREATH[breath]}.`, move = steps(from.code, code), blow = from.breath < breath ? "더 세게 불어요." : from.breath > breath ? (breath ? "바람을 조금 줄여요." : "살짝 불어요.") : now;
  if (!move) return [from.breath === breath ? now : `손은 그대로 두고, ${from.breath === 2 ? "바람을 조금 줄여요." : now}`]; return tell || from.breath !== breath ? [`${move} ${blow}`, now] : [move, now];
}
