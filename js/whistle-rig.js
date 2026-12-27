// 틴휘슬 양손 GLB의 손가락을 구멍 여섯 개로 움직이는 도우미 (three.js)
//
//   const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("TinWhistle_D_Hands_web.glb");
//   const rig = new WhistleRig(gltf);
//   rig.play("높은 솔");       // 계이름, 번호(1~25), 악보의 음이름("G5"), 여섯 자리 운지("11h000") 가운데 하나
//   rig.hole(3, "h");          // 구멍 하나만: "1" 막음, "0" 엶, "h" 반만 막음(4번에는 없음)
//   rig.update(dt);            // 화면을 그릴 때마다 부른다. dt는 초. 움직였으면 참을 돌려준다
//
import { Quaternion } from "three";

const ease = (u) => u * u * (3 - 2 * u), clamp = (x) => Math.min(1, Math.max(0, x)), HOLES = [1, 2, 3, 4, 5, 6];
const GOAL = { 1: [1, 0, 0], 0: [0, 1, 0], h: [0, 0, 1] }; // (막음, 엶, 반만 막음)의 무게

export class WhistleRig {
  constructor(gltf) {
    const data = gltf.scene.userData.tinwhistle, find = (name) => gltf.scene.getObjectByName(name), quat = (a) => new Quaternion(...a);
    this.notes = data.notes || []; // 25음: id, name, note(악보), sounds(실제 소리), fingering, breath, freq, midi, clip, alt(다른 운지)
    this.seconds = data.rig.seconds; // 손가락 하나가 다 움직이는 시간
    this.slide = data.rig.slide; // 막음과 반만 막음 사이를 오갈 때 손끝을 살짝 들어 옮기는 값(lift 드는 정도, start 옮기기 시작, ramp 오르내리는 동안)
    this.fingers = {};
    for (const [n, f] of Object.entries(data.rig.fingers)) {
      this.fingers[n] = { release: f.release_until, releaseHalf: f.release_until_half ?? f.release_until, half: false, joints: Object.entries(f.joints).map(([name, q]) => ({ node: find(name), q: Object.fromEntries(Object.entries(q).map(([k, v]) => [k, quat(v)])) })) };
      this.fingers[n].half = this.fingers[n].joints.every((j) => j.q.half);
    }
    this.meshes = []; gltf.scene.traverse((o) => { if (o.morphTargetDictionary) this.meshes.push(o); });
    // 구멍마다 지금의 무게(at), 떠난 자리(from), 갈 자리(to), 지나온 정도(t). 처음은 모두 막은 1번 레다
    this.state = {}; for (const n of HOLES) this.state[n] = { key: "1", at: [1, 0, 0], from: GOAL[1], to: GOAL[1], t: 1 };
    this.pose();
  }

  // 계이름("높은 파"), 번호, 악보의 음이름("F5"), 여섯 자리 운지로 음을 찾는다
  find(key) { return this.notes.find((n) => n.id === key || n.name === key || n.note === key || n.note.replace("♯", "#") === key || n.fingering === key); }

  // 지금 막고 있는(또는 막으러 가는) 모양. 예: "11h000"
  get fingering() { return HOLES.map((n) => this.state[n].key).join(""); }

  // 고른 음이나 운지로 손가락을 보낸다. now가 참이면 바로 바꾼다. alt가 참이면 그 음의 다른 운지를 쓴다
  play(key, { now = false, alt = false } = {}) {
    const note = /^[01h]{3}[01][01h]{2}$/.test(key) ? null : this.find(key), code = note ? (alt && note.alt ? note.alt.fingering : note.fingering) : key;
    if (!/^[01h]{3}[01][01h]{2}$/.test(code)) throw new Error(`틴휘슬 운지표에 없는 음입니다: ${key}`);
    [...code].forEach((c, i) => this.hole(i + 1, c, now)); return code;
  }

  // 구멍 하나만 막거나 연다
  hole(n, c, now = false) {
    c = String(c); if (!GOAL[c] || (c === "h" && !this.fingers[n]?.half)) throw new Error(`${n}번 구멍에 쓸 수 없는 값입니다: ${c}`);
    const s = this.state[n]; if (s.key !== c) { s.key = c; s.from = [...s.at]; s.to = GOAL[c]; s.t = 0; }
    if (now) { s.at = [...GOAL[c]]; s.from = s.to = GOAL[c]; s.t = 1; this.pose(); }
  }

  // 손가락을 든 정도를 직접 정한다(0 막음 ~ 1 엶). 천천히 살펴볼 때 쓴다
  lift(n, x) { const s = this.state[n]; s.at = [1 - x, x, 0]; s.from = s.to = s.at; s.t = 1; s.key = x < 0.5 ? "1" : "0"; this.pose(); }

  update(dt) {
    let moved = false;
    for (const n of HOLES) {
      const s = this.state[n]; if (s.t >= 1) continue; moved = true; s.t = Math.min(1, s.t + dt / this.seconds);
      // q = 막음과 반만 막음 사이를 오가는 움직임인가(1이면 그렇다). 그때는 손끝을 살짝 들고, 옆으로 옮긴 뒤, 내려놓는다
      const { lift, start, ramp } = this.slide, t = s.t, q = s.from[0] * s.to[2] + s.from[2] * s.to[0], e = ease(t) * (1 - q) + ease(clamp((t - start) / (1 - 2 * start))) * q, k = q * lift * ease(clamp(t / ramp)) * ease(clamp((1 - t) / ramp));
      s.at = s.from.map((a, i) => (a + (s.to[i] - a) * e) * (1 - k) + (i === 1 ? k : 0));
    }
    if (moved) this.pose();
    return moved;
  }

  // 지금의 무게를 뼈와 차이 모양에 넣는다
  pose() {
    const m = {};
    for (const n of HOLES) {
      const f = this.fingers[n]; if (!f) continue; const [c, o, h] = this.state[n].at;
      for (const { node, q } of f.joints) { let x = 0, y = 0, z = 0, w = 0; for (const [a, k] of [[q.closed, c], [q.open, o], [q.half, h]]) if (a && k) { x += a.x * k; y += a.y * k; z += a.z * k; w += a.w * k; } node.quaternion.set(x, y, z, w).normalize(); }
      // touch = 관에 닿아 있는 정도, part = 닿은 모양 가운데 반만 막은 모양의 몫
      const part = o < 1 ? h / Math.max(1 - o, 1e-9) : 0, touch = 1 - clamp(o / (f.release + (f.releaseHalf - f.release) * part));
      m[`release${n}`] = 1 - touch * (1 - part); m[`open${n}`] = o; m[`half${n}`] = h; m[`halfpress${n}`] = touch * part;
    }
    for (const o of this.meshes) for (const [name, i] of Object.entries(o.morphTargetDictionary)) if (name in m) o.morphTargetInfluences[i] = m[name];
  }
}
