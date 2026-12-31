// 곡 연습: 곡 판의 화면과 박자. 곡은 songs.js, 계산은 score.js, 소리는 voice.js에 있다.
//
// 박은 소리판(AudioContext)의 시계에 맞춘다. 소리는 조금 앞까지 미리 예약하고, 손과 글은 같은 시계를 읽어 따라간다.
// 화면 타이머로 음을 하나씩 내면 3D를 그리느라 화면이 바쁠 때 박이 밀린다. 손은 소리보다 먼저 움직이기 시작해 소리가 날 때 자리를 잡는다.
import { nameOf, moved, steps, BREATH } from "./notes.js";
import { SONGS } from "./songs.js";
import { readSong, hardSpots, change, pairKey } from "./score.js";
import { pretty, say } from "./signs.js";

const $ = (id) => document.getElementById(id), press = (el, on) => el.setAttribute("aria-pressed", String(on));
const SPEEDS = [0.5, 0.7, 1], percent = (v) => `${Math.round(v * 100)}%`;
const LISTEN = 0, SINGLE = 1, HARD = 2, ALONG = 3, GO = ["듣기", "다음 음", "되풀이", "시작"]; // 네 걸음과 큰 단추의 글
const START = 0.2, AHEAD = 0.25, TICK = 20; // 누른 뒤 첫 박까지(초), 미리 예약하는 범위(초), 살피는 간격(밀리초)
const GUIDE = 0.45, TRAVEL = 0.14, SLOW = 0.16, ONE = 1.1, PAIR = 2; // 길잡이 가락의 크기, 손가락이 움직이는 시간(초), 느리게의 배수, 한 음 듣기(초), 어려운 곳의 한 음(박)

const ye = (n) => { const w = nameOf(n), c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c < 11172 && c % 28 ? "이에요" : "예요"); }; // '♯'으로 끝나면 '샤프'로 읽는다

/** 노란 칸에 적을 다음 음 안내. body는 좋은 것부터 적은 후보이고 화면에 들어가는 첫 문장을 쓴다. code는 다음 음의 운지 */
export function preview(note, next) {
  if (!next) return { head: "마지막 음이에요.", body: ["끝까지 왔어요."], code: null };
  const { holes, blow } = change(note, next), more = next.breath > note.breath ? "더 세게 불어요." : next.breath ? "바람을 조금 줄여요." : "살짝 불어요.", move = steps(note.code, next.code), count = `손가락 ${holes}개를 바꿔요.`;
  const body = !holes ? [`손은 그대로, ${blow ? more : `${BREATH[next.breath]}.`}`] : blow ? [`${move} ${more}`, `${count} ${more}`, more] : [move, count];
  return { head: `다음은 ${ye(next)}.`, body, code: next.code };
}

export class Practice {
  on = false; playing = false; step = LISTEN; at = 0; spot = 0; side = 0; loop = false; countin = true; speeds = [0.7, 1, 0.5, 0.5];
  #run = 0; #timer = 0; #line = ""; #counting = false;

  /** 앱의 부품을 받는다. pick 음 고르기, voice 소리, stage 무대, store 저장, note 지금 음, tell 알림, warm 그림 미리 받기 */
  constructor(parts) {
    Object.assign(this, parts);
    $("song-pick").innerHTML = SONGS.map((s) => `<option value="${s.id}">${s.title}</option>`).join("");
    $("origins").textContent = `원곡: ${SONGS.map((s) => `${s.title} - ${s.origin}`).join(", ")}`;
    $("song").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) this.#click(b); });
    $("song-pick").addEventListener("change", (e) => { this.#load(e.target.value); this.#show(); });
  }

  /* 열고 닫기 */
  open() {
    const { song, step } = this.store.get(); this.on = true; $("app").classList.add("song"); $("regs").hidden = $("keys").hidden = true; $("song").hidden = false;
    this.step = [0, 1, 2, 3].includes(step) ? step : LISTEN; this.#load(SONGS.some((s) => s.id === song) ? song : SONGS[0].id); this.#show(); ($("go").disabled ? $("song-close") : $("go")).focus({ preventScroll: true });
  }
  close() {
    if (!this.on) return; this.stop(); this.voice.cut(); this.on = false; $("app").classList.remove("song"); $("song").hidden = true; $("regs").hidden = $("keys").hidden = false;
    this.pick(this.note()); $("songs").focus({ preventScroll: true });
  }
  #load(id) {
    this.stop(); this.song = SONGS.find((s) => s.id === id); this.read = readSong(this.song); this.spots = hardSpots(this.read); this.at = this.spot = this.side = 0; this.#line = ""; $("song-pick").value = id; this.#save();
    if (!this.stage.three) this.warm([...new Set(this.read.notes.map((n) => n.note.code))].map((c) => `img/${this.stage.view || "front"}/${c}.webp`));
  }
  #save() { this.store.set({ song: this.song.id, step: this.step }); }

  /* 지금 음 */
  get #pair() { const p = this.spots[this.spot]; return p ? [p.a, p.b] : null; }
  get #inPair() { return this.step === HARD && Boolean(this.#pair); }
  /** 지금 자리의 음을 화면에 보인다. next를 주지 않으면 곡의 다음 음을 알려 준다 */
  #show(next) {
    const p = this.#inPair && this.#pair, now = p ? p[this.side] : this.read.notes[this.at].note; if (next === undefined) next = p ? p[1 - this.side] : this.read.notes[this.at + 1]?.note;
    this.pick(now, { ahead: preview(now, next) }); this.#strip(); this.#buttons();
  }
  #sound() { const n = this.note(); this.voice.play(n.freq, n.breath, ONE); }
  /** 앞뒤 음으로 간다. 끝에서는 처음으로 돈다 */
  #move(d) { this.stop(); if (this.#inPair) this.side = 1 - this.side; else { const n = this.read.notes.length; this.at = (this.at + d + n) % n; } this.#show(); this.#sound(); }

  /* 계이름 줄 */
  #strip() {
    const el = $("strip"), { notes, lines } = this.read, hard = this.step === HARD, line = notes[this.at].line, key = hard ? "hard" : `line${line}`;
    if (key !== this.#line) {
      this.#line = key; el.className = hard ? "pairs" : ""; el.setAttribute("aria-label", hard ? "먼저 연습할 곳" : "지금 줄의 계이름");
      if (hard) el.innerHTML = this.spots.map((p, i) => `<li><button data-spot="${i}" aria-label="${say(nameOf(p.a))}, ${say(nameOf(p.b))}. 손가락 ${p.holes}개${p.blow ? ", 세기" : ""}"><b><i>${this.#cell(p.a)}</i> · <i>${this.#cell(p.b)}</i></b><small>손가락 ${p.holes}개${p.blow ? ", 세기" : ""}</small></button></li>`).join("") || "<li class=\"none\">이 곡은 크게 바뀌는 곳이 없어요.</li>";
      else {
        const keys = this.spots.map((p) => p.key), [from, to] = lines[line];
        el.innerHTML = notes.slice(from, to).map(({ note, dur, bar }, k) => { const i = from + k, before = notes[i - 1], mark = before && keys.includes(pairKey(before.note, note)), wall = k && before.bar !== bar; return `<li style="flex-grow:${dur}" class="${wall ? "wall " : ""}${mark ? "hard" : ""}"><button data-i="${i}" aria-label="${say(nameOf(note))}${mark ? ", 손가락이 많이 바뀌는 곳" : ""}">${this.#cell(note)}</button></li>`; }).join("");
      }
    }
    for (const b of el.querySelectorAll("button")) {
      if (hard) { const on = Number(b.dataset.spot) === this.spot; press(b, on); b.querySelectorAll("i").forEach((x, k) => x.classList.toggle("now", on && k === this.side)); continue; }
      const i = Number(b.dataset.i); if (i === this.at) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); b.classList.toggle("past", i < this.at);
    }
    $("line-no").textContent = `${line + 1}/${lines.length}줄`; $("line-prev").disabled = line === 0; $("line-next").disabled = line === lines.length - 1;
  }
  #cell(n) { return `<span${n.pre ? ' class="up"' : ""}>${pretty(n.sol)}</span>`; } // 높은 음은 계이름 위에 점을 찍는다

  /* 단추 */
  #buttons() {
    const s = this.step, go = $("go"), icon = this.playing ? "#i-stop" : s === SINGLE ? "#i-next" : "#i-play"; document.querySelectorAll("#steps button").forEach((b) => press(b, Number(b.dataset.step) === s));
    go.querySelector("span").textContent = this.playing ? "멈추기" : GO[s]; go.querySelector("use").setAttribute("href", icon); go.disabled = s === HARD && !this.spots.length; go.classList.toggle("playing", this.playing);
    $("back").hidden = $("again").hidden = s !== SINGLE; $("speed").hidden = s === SINGLE; $("loop").hidden = s !== LISTEN && s !== ALONG; $("countin").hidden = s !== ALONG; $("line").hidden = s === HARD;
    $("speed").textContent = `빠르기 ${percent(this.speeds[s])}`; press($("loop"), this.loop); press($("countin"), this.countin); $("how").setAttribute("aria-live", this.playing ? "off" : "polite");
  }
  #click(b) {
    const d = b.dataset;
    if (d.i) { this.stop(); this.at = Number(d.i); this.#show(); this.#sound(); }
    else if (d.spot) { this.stop(); this.spot = Number(d.spot); this.side = 0; this.#show(); }
    else if (d.step) { this.stop(); this.step = Number(d.step); this.side = 0; this.#save(); this.#show(); }
    else if (b.id === "go") this.#go(); else if (b.id === "back") this.#move(-1); else if (b.id === "again") { this.stop(); this.#sound(); }
    else if (b.id === "line-prev" || b.id === "line-next") { this.stop(); this.at = this.read.lines[this.read.notes[this.at].line + (b.id === "line-next" ? 1 : -1)][0]; this.#show(); }
    else if (b.id === "speed") { this.speeds[this.step] = SPEEDS[(SPEEDS.indexOf(this.speeds[this.step]) + 1) % SPEEDS.length]; this.#again(); }
    else if (b.id === "loop") { this.loop = !this.loop; this.#again(); } else if (b.id === "countin") { this.countin = !this.countin; this.#buttons(); }
    else if (b.id === "song-close") this.close();
  }
  #go() { if (this.playing) this.stop(); else if (this.step === SINGLE) this.#move(1); else if (!$("go").disabled) this.play(); }
  #again() { if (this.playing) this.play({ on: true, count: this.#counting }); else this.#buttons(); } // 재생 중에 빠르기나 줄 반복을 바꾸면 지금 음부터 잇는다. 예비 박을 세던 중이면 새 빠르기로 다시 센다

  /** 컴퓨터 단축키 */
  key(e) {
    if (e.ctrlKey || e.altKey || e.shiftKey || e.target === $("song-pick")) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); this.#move(e.key === "ArrowRight" ? 1 : -1); }
    else if (e.code === "Space" && !e.target.closest?.("button,a")) { e.preventDefault(); if (!e.repeat) this.#go(); } else if (e.key === "Escape") this.stop();
  }

  /* 재생 */
  /** 연주할 음의 목록. i 곡에서의 번호(어려운 곳에서는 짝의 몇째), beat 처음부터의 박, dur 길이(박) */
  #plan(on) {
    if (this.#inPair) return { list: this.#pair.map((note, i) => ({ i, note, beat: i * PAIR, dur: PAIR })), round: true };
    const { notes, lines } = this.read; let from = this.at, to = notes.length; if (this.loop) [from, to] = lines[notes[this.at].line]; else if (!on && from === to - 1) from = 0;
    return { list: notes.slice(from, to).map((n, k) => ({ ...n, i: from + k, beat: n.beat - notes[from].beat })), round: this.loop };
  }
  /** 재생한다. on이면 재생하던 것을 이어서, count면 예비 박을 센다 */
  async play({ on = false, count = this.step === ALONG && this.countin } = {}) {
    this.stop(false); this.voice.cut(); const run = ++this.#run, { voice, song } = this, step = this.step; this.playing = true; this.#buttons();
    const heard = await voice.wake(); if (run !== this.#run) return; // 기다리는 동안 멈췄다
    const clock = heard ? () => voice.time : () => performance.now() / 1000, late = heard ? voice.delay : 0, spb = 60 / (song.bpm * this.speeds[step]), { list, round } = this.#plan(on), last = list.at(-1), total = last.beat + last.dur, beats = count ? song.beats : 0, zero = clock() + START + beats * spb;
    const item = (k) => (round || k < list.length ? { ...list[k % list.length], when: zero + (Math.floor(k / list.length) * total + list[k % list.length].beat) * spb } : null);
    const place = (k) => { const x = item(k); if (this.#inPair) this.side = x.i; else this.at = x.i; return x; };
    const travel = () => (this.stage.three?.rig.seconds ?? TRAVEL) / (this.stage.slow ? SLOW : 1), lead = (k) => (k ? Math.min(travel(), item(k - 1).dur * spb * 0.6) : travel());
    let click = 0, sound = 0, hand = 0, shown = 0;
    if (count) { this.#counting = true; const { note } = place(0); this.pick(note, { ahead: { head: "곧 시작해요.", body: [`첫 음은 ${ye(note)}.`], code: null } }); this.#strip(); }
    const tick = () => {
      if (heard && !voice.live) { this.stop(); return; } // 전화가 오는 등 기기가 소리를 멈췄다
      const now = clock();
      for (; click < beats && zero - (beats - click) * spb < now + AHEAD; click++) if (heard) voice.click(zero - (beats - click) * spb, click === 0);
      for (let x; (x = item(sound)) && x.when < now + AHEAD; sound++) { const len = x.dur * spb, end = x.when + len - Math.min(0.08, len * 0.18); if (heard && end > now + 0.05) voice.note(x.note.freq, x.note.breath, Math.max(x.when, now), end, step === ALONG ? GUIDE : 1); }
      if (count) { const b = now - late < zero ? Math.floor((now - late - zero) / spb) + beats + 1 : 0; if (b !== shown) { shown = b; this.#beat(b); } if (b === 0 && now - late >= zero) this.#counting = false; }
      let go = -1; for (let x; (x = item(hand)) && now >= x.when + late - lead(hand); hand++) go = hand; // 화면이 잠깐 멈췄다 오면 지난 음은 건너뛰고 지금 음만 보인다
      if (go >= 0) { this.#counting = false; place(go); this.#show(item(go + 1)?.note ?? null); }
      if (!round && now >= zero + total * spb + late) this.#finish(step);
    };
    tick(); if (run === this.#run && this.playing) this.#timer = setInterval(tick, TICK);
  }
  #beat(n) { const b = $("beat"); b.hidden = !(n > 0); if (n > 0) b.innerHTML = `<b>${n}</b>`; } // 새로 넣어야 숫자마다 커지는 움직임이 다시 나온다
  #finish(step) {
    this.stop(); if (step !== ALONG) return; const next = SPEEDS[SPEEDS.indexOf(this.speeds[ALONG]) + 1]; this.tell(next ? `끝까지 했어요. 다음에는 ${percent(next)}로 해 봐요.` : "제 빠르기로 끝까지 했어요.", 5);
  }
  /** 멈춘다. 예약한 소리도 지운다. 지금 음은 그대로 둔다 */
  stop(tidy = true) {
    this.#run++; clearInterval(this.#timer); if (!this.playing) return; const counting = this.#counting; this.playing = this.#counting = false; this.voice.hush(); this.#beat(0); if (!tidy) return; if (counting) this.#show(); else this.#buttons();
  }
}
