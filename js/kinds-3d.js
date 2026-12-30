// 휘슬 하나를 보여 주는 3D 장면 (three.js r170). 카메라는 kinds-stage.js가 정해 준다. 장면의 1 = 1mm
import * as THREE from "three";
import { GLTFLoader } from "../vendor/GLTFLoader.js";
import { MeshoptDecoder } from "../vendor/meshopt_decoder.module.js";

const KEEP = 4; // 열어 두는 휘슬의 수. 넘으면 가장 오래전에 본 것을 치운다(휴대폰의 메모리를 아낀다)
const GLOSS = /^(Mouthpiece_|BlackPlastic|IvoryPlastic|Wood|Boxwood|Cedar)/; // 플라스틱과 나무

// 비치는 방. 그림(img/kinds/)을 그릴 때 쓴 빛과 같은 식이다: 왼쪽에 넓은 빛, 오른쪽에 가는 빛, 앞은 은은하게, 뒤는 어둡게.
// 금속관의 가장자리가 어두워 밝은 바탕에서도 윤곽이 보인다. gloss면 플라스틱과 나무의 광택을 살리는 긴 조명을 더한다
function room(renderer, gloss) {
  const st = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, box = (p, a, b, s) => st(a - s, a + s, p) * (1 - st(b - s, b + s, p));
  const W = 512, H = 256, px = new Uint16Array(W * H * 4), one = THREE.DataUtils.toHalfFloat(1);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const el = ((j + 0.5) / H - 0.5) * 180, t = ((i + 0.5) / W - 0.5) * 360, az = ((90 - t + 180) % 360 + 360) % 360 - 180, a = Math.abs(az); // az 0이 보는 사람 쪽, +가 오른쪽
    let L = 0.5 - 0.37 * st(28, 118, a) + 1.55 * box(az, -82, -36, 5) * box(el, -74, 70, 14) * (0.62 + 0.38 * st(-82, -40, az)) + 1.35 * box(az, 50, 62, 3.5) * box(el, -70, 66, 12) + 0.42 * box(a, 110, 138, 9) + 1.3 * st(42, 72, el) + 0.2 * st(-40, -75, el);
    if (gloss) L += 13 * box(az, -52.8, -49.8, 0.6) * box(el, -34, 34, 5) + 6 * box(az, 76, 80, 0.8) * box(el, -40, 40, 6) + 5 * box(az, 127, 133, 1) * box(el, -38, 38, 6);
    const q = (j * W + i) * 4, v = THREE.DataUtils.toHalfFloat(L); px[q] = px[q + 1] = px[q + 2] = v; px[q + 3] = one;
  }
  const tex = new THREE.DataTexture(px, W, H, THREE.RGBAFormat, THREE.HalfFloatType); tex.mapping = THREE.EquirectangularReflectionMapping; tex.colorSpace = THREE.LinearSRGBColorSpace; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.wrapS = THREE.RepeatWrapping; tex.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(tex).texture; pm.dispose(); tex.dispose(); return env;
}

// 파일을 받는다. 확장자가 .txt면 base64로 적은 파일이다
async function download(url, onProgress = () => {}) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`); const all = Number(r.headers.get("content-length")) || 0, rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; if (all) onProgress(Math.min(1, n / all)); }
  const blob = new Blob(parts); if (!url.endsWith(".txt")) return blob.arrayBuffer(); const s = atob((await blob.text()).trim()), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b.buffer;
}
// 그늘. 파일의 꼭짓점 색은 틈새의 그늘이라서 플라스틱과 나무는 비치는 빛도 그만큼 줄여 창 속을 어둡게 한다.
// 반으로 자르면(USE_COLOR가 꺼진다) 꼭짓점의 그늘은 빼고 좁은 바람길만 어둡게 해서 잘 보이게 한다
function deepen(shader) {
  shader.uniforms.way = { value: this.userData.way }; const gloss = GLOSS.test(this.name) ? 1 : 0;
  shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWay;").replace("#include <project_vertex>", "#include <project_vertex>\n  vWay = (modelMatrix * vec4(transformed, 1.0)).xyz;");
  shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWay; uniform vec4 way; float shade = 1.0;").replace("#include <color_fragment>", `#include <color_fragment>
  #ifdef USE_COLOR
    if (${gloss} == 1) shade = clamp(vColor.g * 1.15 - 0.15, 0.0, 1.0);
  #else
    if (-vWay.y < way.x && abs(vWay.z - way.y) < way.z && abs(vWay.x) < way.w) { shade = 0.16; diffuseColor.rgb *= shade; }
  #endif`).replace("#include <aomap_fragment>", `#include <aomap_fragment>
  reflectedLight.indirectSpecular *= shade;
  #ifdef USE_CLEARCOAT
    clearcoatSpecularIndirect *= shade;
  #endif`);
}
// 황동 여섯 조의 도금을 바꾼다. 파일에 황동(Brass)과 니켈(Nickel) 두 벌의 재질이 들어 있다(KHR_materials_variants)
async function finish(gltf, name) {
  const i = gltf.userData.gltfExtensions.KHR_materials_variants.variants.findIndex((v) => v.name === name), jobs = [];
  gltf.scene.traverse((o) => { const m = o.isMesh && o.userData.gltfExtensions?.KHR_materials_variants?.mappings.find((q) => q.variants.includes(i)); if (m) jobs.push(gltf.parser.getDependency("material", m.material).then((mat) => { o.material = mat; gltf.parser.assignFinalMaterial(o); })); }); await Promise.all(jobs);
}
const parse = (data) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data, "");

export class Kinds3D {
  static async open() { const t = document.createElement("canvas").getContext("webgl2"); if (!t) throw new Error("webgl2"); t.getExtension("WEBGL_lose_context")?.loseContext(); return new Kinds3D(); }

  constructor() {
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" }); this.canvas = r.domElement; this.sharp = 2; r.toneMapping = THREE.NeutralToneMapping; r.localClippingEnabled = true;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(10, 1, 1, 9000); this.camera.matrixAutoUpdate = false; this.metal = room(r); this.shine = room(r, true); this.turn = new THREE.Euler();
    this.half = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0); this.kits = new Map(); this.now = null; this.cuts = null; this.dead = false; // half: 연주자의 왼쪽 반만 남긴다
  }

  has(id) { return Boolean(this.kits.get(id)?.gltf); }
  /** 휘슬 하나를 연다. 이미 열었으면 바로 끝난다 */
  load({ id, way }, url, onProgress) {
    let k = this.kits.get(id); if (!k) { k = { id, way: new THREE.Vector4(...way), plate: false, used: 0, mats: new Set() }; this.kits.set(id, k); k.job = this.#read(k, url, onProgress).catch((e) => { this.kits.delete(id); throw e; }); } return k.job;
  }
  async #read(k, url, onProgress) {
    const get = async (u, p) => parse(await download(u, p)), [gltf, cuts] = await Promise.all([get(url, onProgress), this.cuts ??= get(url.replace(`_${k.id}_`, "_cuts_")).catch((e) => { this.cuts = null; throw e; })]); if (this.dead) throw new Error("closed"); this.shelf = cuts.scene;
    const g = k.group = new THREE.Group(); g.scale.setScalar(1000); g.visible = false; const face = k.face = cuts.scene.getObjectByName(`Cut_${k.id}`); face.traverse((o) => { if (o.isMesh) this.#dress(o.material); }); face.visible = false; g.add(gltf.scene, face); this.scene.add(g); this.#collect(k, gltf);
    const tube = gltf.scene.getObjectByName(`${k.id}_Tube`); if (k.id !== "TinCone_D") tube?.traverse((o) => { const c = o.isMesh && !/Inside$/.test(o.material.name) && o.geometry.getAttribute("color"); if (c) { for (let i = 0; i < c.count; i++) { const v = 1 - (1 - c.getX(i)) * 0.4; c.setXYZ(i, v, v, v); } c.needsUpdate = true; } }); // 머리 바로 아래의 관이 지나치게 어둡지 않게 한다
    for (const on of [true, false]) { this.#slice(k, on); g.visible = true; const p = this.renderer.compileAsync(g, this.camera, this.scene); g.visible = this.now === k; await p; } k.gltf = gltf; // 처음 그릴 때 화면이 멈칫하지 않도록 미리 준비한다
  }
  #dress(m, way) { if (m.userData.dressed) return; m.userData.dressed = true; const gloss = GLOSS.test(m.name.replace("Cut_", "")); m.envMap = gloss ? this.shine : this.metal; if (way) { m.userData.way = way; m.onBeforeCompile = deepen; m.customProgramCacheKey = () => (gloss ? "gloss" : "metal"); } m.envMapRotation = this.turn; if (/^Mouthpiece_/.test(m.name)) m.color.multiplyScalar(0.86); m.userData.color = m.color.clone(); }
  #collect(k, gltf) { gltf.scene.traverse((o) => { if (o.isMesh) { this.#dress(o.material, k.way); k.mats.add(o.material); } }); }
  #slice(k, on) { // 반으로 자른 모습. 속이 보이므로 뒷면도 그리고, 겉의 재질은 어둡게 해서 자른 면과 구별한다
    k.face.visible = on; for (const m of k.mats) { m.clippingPlanes = on ? [this.half] : null; m.side = on ? THREE.DoubleSide : THREE.FrontSide; m.vertexColors = !on; const inside = /Inside$/.test(m.name); if (GLOSS.test(m.name)) { m.userData.coat ??= m.clearcoat ?? 0; m.specularIntensity = on ? 0.3 : 1; m.clearcoat = on ? 0 : m.userData.coat; } m.color.copy(m.userData.color).multiplyScalar(!on ? 1 : /^(Wood|Black)/.test(m.name) ? (inside ? 1.05 : 1.5) : /^Ivory/.test(m.name) ? (inside ? 1.25 : 0.62) : inside ? 1.6 : GLOSS.test(m.name) ? 0.42 : 0.62); m.needsUpdate = true; }
  }

  /** 이 휘슬을 보인다. nickel 니켈 도금, cut 반으로 자르기 */
  async use(id, nickel, cut) {
    const k = this.kits.get(id); if (!k?.gltf) return; k.used = performance.now(); if (id.startsWith("Brass") && k.plate !== nickel) { k.plate = nickel; await finish(k.gltf, nickel ? "Nickel" : "Brass"); this.#collect(k, k.gltf); k.cut = undefined; }
    if (this.now && this.now !== k) this.now.group.visible = false; this.now = k; k.group.visible = true; if (k.cut !== cut) { k.cut = cut; this.#slice(k, cut); } this.#tidy();
  }
  cut(on) { const k = this.now; if (k && k.cut !== on) { k.cut = on; this.#slice(k, on); } }
  #tidy() { // 오래 안 본 휘슬을 치운다
    const old = [...this.kits.values()].filter((k) => k.gltf && k !== this.now).sort((a, b) => b.used - a.used).slice(KEEP - 1);
    for (const k of old) { this.kits.delete(k.id); this.scene.remove(k.group); const seen = new Set(k.mats); this.shelf.add(k.face); // 자른 면은 모두 한 파일에 들어 있으므로 제자리에 돌려놓는다
       k.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); seen.add(o.material); } }); for (const m of seen) { for (const t of ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap"]) m[t]?.dispose(); m.dispose(); } }
  }

  /** 느린 기기에서 점의 수를 줄인다 */
  lighten() { this.sharp = 1.25; this.size = ""; }

  render(q) {
    this.last = q; const r = this.renderer, c = this.camera, V = (a) => new THREE.Vector3(...a), key = `${q.w}x${q.h}`; if (this.size !== key) { this.size = key; r.setPixelRatio(Math.min(this.sharp, devicePixelRatio || 1)); r.setSize(q.w, q.h, false); }
    c.fov = 2 * Math.atan(q.h / q.s / 2 / q.dist) * 180 / Math.PI; c.aspect = q.w / q.h; c.near = Math.max(20, q.dist - 700); c.far = q.dist + 700; c.setViewOffset(q.w, q.h, q.w / 2 - q.ox, q.h / 2 - q.oy, q.w, q.h);
    const x = V(q.x), y = V(q.y), z = V(q.z); c.matrix.makeBasis(x, y, z).setPosition(V([0, -q.f, 0]).addScaledVector(z, q.dist)); c.updateMatrixWorld(true);
    // 비치는 방은 보는 사람을 따라 돈다. 세운 휘슬은 왼쪽에서, 눕힌 휘슬은 위에서 빛이 온다
    const m = new THREE.Matrix4(), right = q.lie ? y.clone().negate() : x, up = q.lie ? x : y; m.set(right.x, right.y, right.z, 0, up.x, up.y, up.z, 0, z.x, z.y, z.z, 0, 0, 0, 0, 1); const e = new THREE.Euler().setFromRotationMatrix(m, "XYZ"); this.turn.set(-e.x, -e.y, -e.z, "XYZ"); r.render(this.scene, c);
  }

  /** 한 장을 그리는 데 걸리는 시간(ms) */
  speed() { const gl = this.renderer.getContext(), px = new Uint8Array(4), t = performance.now(); for (let i = 0; i < 3; i++) { this.render(this.last); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t) / 3; }

  dispose() { this.dead = true; this.now = null; this.canvas.remove(); this.renderer.dispose(); this.renderer.forceContextLoss(); }
}
