// 앱용 GLB를 여는 3D 장면 (three.js r170). 손가락은 whistle-rig.js, 살결은 whistle-skin.js가 맡고, 카메라는 stage.js가 정해 준다.
import * as THREE from "three";
import { GLTFLoader } from "../vendor/GLTFLoader.js";
import { MeshoptDecoder } from "../vendor/meshopt_decoder.module.js";
import { WhistleRig } from "./whistle-rig.js";
import { dressWhistle } from "./whistle-skin.js";

const U = 0.01; // 장면의 1 = 100mm

// 살과 황동에 비치는 방. 위는 밝고 아래로 갈수록 어둡다. bounce: 바닥에서 되비치는 빛을 더한 방(황동관의 아래쪽이 새까맣게 보이지 않게 한다)
function studio(renderer, bounce) {
  const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer), c = document.createElement("canvas"); c.width = 4; c.height = 256;
  const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 0, 256); for (const [p, v] of [[0, "#f8f5f1"], [0.25, "#e1dbd6"], [0.45, "#bbb3ac"], [0.6, "#908781"], [1, "#978c83"]]) g.addColorStop(p, v);
  x.fillStyle = g; x.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 32), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide })));
  const panel = (w, h, color, k, at) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide })); p.position.set(...at); p.lookAt(0, 0, 0); s.add(p); };
  panel(7, 6, 0xfff4e8, 4.4, [-6, 7, 6]); panel(3, 7, 0xeef2f8, 2.0, [9, 3, 2]); panel(9, 3, 0xffffff, 1.8, [1, 8, -6]);
  if (bounce) { panel(5, 9, 0xfff3df, 2.2, [-4.5, -7, 7]); panel(2.2, 9, 0xffffff, 1.6, [5, -6, 7]); panel(16, 6, 0xe2d6c0, 0.9, [0, -10, 3]); }
  const e = pm.fromScene(s, 0.02).texture; pm.dispose(); return e;
}

export class Scene3D {
  static async open(data) {
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data, ""), s = new Scene3D(gltf);
    await s.renderer.compileAsync(s.scene, s.camera); return s; // 처음 그릴 때 화면이 멈칫하지 않도록 미리 준비한다
  }

  constructor(gltf) {
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" }); this.canvas = r.domElement; this.sharp = 2;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.02;
    dressWhistle(gltf); this.rig = new WhistleRig(gltf); this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(12, 1, 0.5, 90); this.camera.matrixAutoUpdate = false;
    const model = new THREE.Group(); model.scale.setScalar(10); model.add(gltf.scene); this.scene.add(model); this.metal = [];
    this.scene.environment = studio(r); this.scene.environmentIntensity = 1.9; const room = studio(r, true); for (const n of ["TinWhistle_Tube", "TinWhistle_Head"]) gltf.scene.getObjectByName(n).traverse((o) => { if (o.isMesh) { o.material.envMap = room; o.material.envMapIntensity = o.material.name === "BrassInside" ? 0.12 : 1.1; this.metal.push(o.material); } });
    const k = this.key = new THREE.DirectionalLight(0xfff1e2, 2.2), m = this.rim = new THREE.DirectionalLight(0xe9eff8, 1); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.radius = 5; k.shadow.bias = -0.0006; k.shadow.normalBias = 0.016; k.shadow.intensity = 0.45; Object.assign(k.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 1, far: 18 }); this.scene.add(k, k.target, m, m.target);
  }

  /** 느린 기기에서 점의 수와 그림자를 줄인다 */
  lighten() { this.sharp = 1.25; this.key.shadow.mapSize.set(1024, 1024); this.key.shadow.map?.dispose(); this.key.shadow.map = null; this.size = ""; }

  render(g, f) {
    const r = this.renderer, c = this.camera, V = (a) => new THREE.Vector3(...a), k = `${f.w}x${f.h}`; if (this.size !== k) { this.size = k; r.setPixelRatio(Math.min(this.sharp, devicePixelRatio)); r.setSize(f.w, f.h, false); }
    const x = V(g.x), y = V(g.y), z = V(g.z), t = V(g.t).multiplyScalar(U); c.aspect = f.w / f.h; c.fov = 2 * Math.atan(f.h / f.s / 2 / g.dist) * 180 / Math.PI; c.setViewOffset(f.w, f.h, f.w / 2 - f.ox, f.h / 2 - f.oy, f.w, f.h); c.matrix.makeBasis(x, y, z).setPosition(V(g.eye).multiplyScalar(U)); c.updateMatrixWorld(true);
    // 빛과 비치는 방은 보는 사람을 따라 돈다. 어느 쪽에서 보아도 왼쪽 위에서 빛이 온다
    const front = z.y * Math.SQRT1_2 + z.z * Math.SQRT1_2, side = -3.4 * Math.max(-1, Math.min(1, 2.5 * front)), near = Math.min(3.4, Math.max(1.3, f.h / f.s * U * 1.02)), turn = Math.atan2(z.x, z.z), C = this.key.shadow.camera;
    if (Math.abs(C.right - near) > 0.02) { C.left = C.bottom = -near; C.right = C.top = near; C.updateProjectionMatrix(); this.key.shadow.normalBias = 0.016 * near / 3.4; }
    this.scene.environmentRotation.y = turn; for (const m of this.metal) m.envMapRotation.y = turn;
    this.key.target.position.copy(t); this.key.position.copy(t).addScaledVector(x, side).addScaledVector(y, 5).addScaledVector(z, 4.4); this.rim.target.position.copy(t); this.rim.position.copy(t).addScaledVector(x, side < 0 ? 5 : -5).addScaledVector(y, 2).addScaledVector(z, -3); r.render(this.scene, c);
  }

  /** 한 장을 그리는 데 걸리는 시간(ms) */
  speed(g, f) { const gl = this.renderer.getContext(), px = new Uint8Array(4), t = performance.now(); for (let i = 0; i < 3; i++) { this.render(g, f); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t) / 3; }

  dispose() { this.canvas.remove(); this.renderer.dispose(); this.renderer.forceContextLoss(); }
}
