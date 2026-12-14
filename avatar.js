// 画面中央のハヤト（VRMの3Dキャラ）スマホ版
import * as THREE from 'three';
import { GLTFLoader } from './lib/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from './lib/three-vrm.module.min.js';

const box = document.getElementById('face');
const W = box.clientWidth || 300, H = box.clientHeight || 300;  // 箱の大きさに合わせる

const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(W, H);
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.domElement.style.cssText = 'width:100%;height:100%;display:block';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(22, W / H, 0.05, 20);
scene.add(new THREE.AmbientLight(0xffffff, 0.6));
const key = new THREE.DirectionalLight(0xffffff, 1.3);
key.position.set(0.6, 1.2, 1.5);
scene.add(key);
const rim = new THREE.DirectionalLight(0x5ee0f0, 0.4);
rim.position.set(-1.2, 0.8, -1.0);
scene.add(rim);

let vrm = null;
let mode = 'idle', speaking = false;
const clock = new THREE.Timer();
let nextBlink = 2, blinkT = -1;

const loader = new GLTFLoader();
loader.register((parser) => new VRMLoaderPlugin(parser));
loader.load('./model.vrm', (gltf) => {
  vrm = gltf.userData.vrm;
  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  VRMUtils.combineSkeletons(gltf.scene);
  vrm.scene.traverse((o) => { o.frustumCulled = false; });
  // VRM0.x は後ろ向きなので前に向ける
  VRMUtils.rotateVRM0(vrm);
  scene.add(vrm.scene);
  // 腕を下ろす（Tポーズをやめる）
  const h = vrm.humanoid;
  const L = h.getNormalizedBoneNode('leftUpperArm'), R = h.getNormalizedBoneNode('rightUpperArm');
  if (L) L.rotation.z = -1.2;
  if (R) R.rotation.z = 1.2;
  // 顔が映るようにカメラを合わせる
  const head = h.getRawBoneNode('head') || h.getNormalizedBoneNode('head');
  const p = new THREE.Vector3();
  vrm.scene.updateMatrixWorld(true);
  head.getWorldPosition(p);
  camera.position.set(p.x, p.y - 0.06, p.z + 1.45);  // 胸から上が入るよう少し引く
  camera.lookAt(p.x, p.y - 0.08, p.z);
  // 絵の顔を隠して3Dに差し替え
  box.innerHTML = '';
  box.appendChild(renderer.domElement);
  box.classList.add('vrm');
  if (vrm.lookAt) vrm.lookAt.target = camera;
}, undefined, () => { /* model.vrm が無い時は何もしない */ });

const expr = (name, v) => { if (vrm && vrm.expressionManager) vrm.expressionManager.setValue(name, v); };

function frame() {
  requestAnimationFrame(frame);
  if (!vrm) return;
  clock.update();
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.getElapsed();
  const h = vrm.humanoid;

  // 呼吸とゆれ
  const spine = h.getNormalizedBoneNode('spine');
  const neck = h.getNormalizedBoneNode('neck');
  const headB = h.getNormalizedBoneNode('head');
  if (spine) spine.rotation.x = Math.sin(t * 1.6) * 0.015;
  let hx = Math.sin(t * 0.7) * 0.03, hy = Math.sin(t * 0.45) * 0.05, hz = Math.sin(t * 0.6) * 0.02;
  if (mode === 'think') { hx = -0.18; hy = 0.25; hz = 0.08; }         // 考え中：少し上を見る
  if (mode === 'user') { hx += 0.05 + Math.sin(t * 3) * 0.02; }      // 聞いている：軽くうなずく
  if (headB) {
    headB.rotation.x += (hx - headB.rotation.x) * Math.min(1, dt * 4);
    headB.rotation.y += (hy - headB.rotation.y) * Math.min(1, dt * 4);
    headB.rotation.z += (hz - headB.rotation.z) * Math.min(1, dt * 4);
  }
  if (neck) neck.rotation.y = Math.sin(t * 0.3) * 0.03;

  // まばたき
  if (t > nextBlink && blinkT < 0) blinkT = 0;
  if (blinkT >= 0) {
    blinkT += dt;
    const b = blinkT < 0.07 ? blinkT / 0.07 : Math.max(0, 1 - (blinkT - 0.07) / 0.1);
    expr('blink', b);
    if (blinkT > 0.17) { blinkT = -1; nextBlink = t + 2 + Math.random() * 4; expr('blink', 0); }
  }

  // 口パク（話している間）
  let aa = 0, oh = 0;
  if (speaking) {
    aa = Math.max(0, Math.sin(t * 14) * 0.5 + Math.sin(t * 9.3 + 1) * 0.4) * 0.9;
    oh = Math.max(0, Math.sin(t * 7.1 + 2)) * 0.3;
  }
  expr('aa', aa);
  expr('oh', oh);
  // 表情
  expr('happy', mode === 'user' ? 0.25 : 0);
  expr('relaxed', mode === 'idle' ? 0.15 : 0);

  vrm.update(dt);
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);

window.hayatoAvatar = {
  setMode: (m) => { mode = m; },
  setSpeaking: (v) => { speaking = v; }
};
