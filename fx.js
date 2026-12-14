// ハヤトの3Dエフェクト（霧・結晶のかけら・登場演出）スマホ版
import * as THREE from 'three';
import { RoomEnvironment } from './lib/RoomEnvironment.js';

const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true });
renderer.setPixelRatio(1); // スマホは軽くするため解像度を下げる
renderer.setClearColor(0x000000, 0);
renderer.autoClear = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

// ---------- 霧（シェーダーで描く） ----------
const mistScene = new THREE.Scene();
const mistCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const mistUniforms = {
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(1, 1) },
  uColA: { value: new THREE.Color(0x1a5cff) },
  uColB: { value: new THREE.Color(0x9fe6ff) },
  uAmt: { value: 0 },
  uLevel: { value: 0 }
};
const mistMat = new THREE.ShaderMaterial({
  uniforms: mistUniforms,
  transparent: true,
  depthWrite: false,
  depthTest: false,
  premultipliedAlpha: true,
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime, uAmt, uLevel;
    uniform vec2 uRes;
    uniform vec3 uColA, uColB;
    float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
    float noise(vec2 p){
      vec2 i = floor(p), f = fract(p);
      vec2 u = f*f*f*(f*(f*6.0-15.0)+10.0);
      return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
    }
    float fbm(vec2 p){
      float v = 0.0, a = 0.5;
      mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
      for (int i = 0; i < 5; i++){ v += a*noise(p); p = r*p*2.02 + 3.1; a *= 0.5; }
      return v;
    }
    void main(){
      float t = uTime;
      vec2 asp = vec2(uRes.x/uRes.y, 1.0);
      vec2 cc = (vUv - 0.5)*asp;
      float rr = length(cc);
      float ang = t*0.045 + rr*0.35;            // ゆっくり渦を巻いて回る
      cc = mat2(cos(ang), -sin(ang), sin(ang), cos(ang))*cc;
      vec2 p = cc*2.2 + 4.0;
      vec2 q = vec2(fbm(p + vec2(0.0, t*0.02)), fbm(p + vec2(5.2, 1.3) - t*0.015));
      vec2 w = vec2(fbm(p + 3.0*q + vec2(1.7, 9.2) + t*0.012), fbm(p + 3.0*q + vec2(8.3, 2.8) - t*0.01));
      float r = fbm(p + 2.6*w);
      // 画面のふちほど濃く、真ん中は透明
      vec2 c = (vUv - 0.5)*2.0;
      float e = length(c*vec2(0.92, 1.0));
            float edge = smoothstep(0.62 - uLevel*0.16, 1.18, e + (r - 0.5)*0.6);
      float dens = edge*smoothstep(0.22, 0.72, r)*(0.95 + uLevel*0.9);
      float glow = pow(smoothstep(0.55, 0.95, r), 2.0);
      vec3 col = mix(uColA*0.45, uColA*1.25, smoothstep(0.3, 0.75, r));
      col = mix(col, uColB, glow*0.95 + uLevel*0.2);
      // 細い横線（ゆらぐ）
      float y = vUv.y*uRes.y + sin(vUv.x*5.0 + t*0.6)*3.0;
      float line = smoothstep(0.9, 1.0, 1.0 - abs(fract(y/26.0) - 0.5)*2.0);
      float a = clamp(dens*0.9 + edge*line*0.10, 0.0, 0.93)*uAmt;
      col += uColB*glow*edge*0.25;
      gl_FragColor = vec4(col*a, a);
    }`
});
mistScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mistMat));

// ---------- 結晶のかけら（3D） ----------
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
camera.position.set(0, 0, 10);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const keyLight = new THREE.DirectionalLight(0x9fe6ff, 2.2);
keyLight.position.set(-4, 6, 8);
scene.add(keyLight);
const rimLight = new THREE.PointLight(0x1a5cff, 40, 30);
rimLight.position.set(5, -3, 4);
scene.add(rimLight);

function shardGeometry(seed) {
  let s = seed;
  const rnd = () => { s = (s*16807) % 2147483647; return s/2147483647; };
  const g = new THREE.IcosahedronGeometry(1, 0);
  const pos = g.attributes.position;
  const moved = new Map();
  for (let i = 0; i < pos.count; i++) {
    const key = [pos.getX(i), pos.getY(i), pos.getZ(i)].map(v => v.toFixed(3)).join(',');
    if (!moved.has(key)) moved.set(key, 0.55 + rnd()*0.7);
    const k = moved.get(key);
    pos.setXYZ(i, pos.getX(i)*k, pos.getY(i)*k, pos.getZ(i)*k);
  }
  g.scale(0.55 + rnd()*0.3, 1.1 + rnd()*0.9, 0.45 + rnd()*0.3);
  g.computeVertexNormals();
  return g;
}
const shardMat = new THREE.MeshPhysicalMaterial({
  color: 0xa9c4e6, metalness: 0.55, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.1,
  envMapIntensity: 0.7, emissive: new THREE.Color(0x1a5cff), emissiveIntensity: 0.45,
  transparent: true, opacity: 0, flatShading: true
});

const VARIANTS = 4, PER = 14;  // スマホ用にかけらを減らす
const shards = [];
const meshes = [];
let seed = 7;
const rnd = () => { seed = (seed*16807) % 2147483647; return seed/2147483647; };
for (let v = 0; v < VARIANTS; v++) {
  const mesh = new THREE.InstancedMesh(shardGeometry(1000 + v*97), shardMat, PER);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);
  meshes.push(mesh);
  for (let i = 0; i < PER; i++) {
    shards.push({
      mesh, idx: i, theta: rnd()*Math.PI*2, rad: 0.8 + rnd()*0.55, z: -5 + rnd()*7,
      size: 0.035 + Math.pow(rnd(), 2.6)*0.2,
      rot: new THREE.Euler(rnd()*6.3, rnd()*6.3, rnd()*6.3),
      spin: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(1.2),
      phase: rnd()*6.3, freq: 0.3 + rnd()*0.6, amp: 0.08 + rnd()*0.2,
      start: new THREE.Vector3((rnd()*2 - 1)*9, (rnd()*2 - 1)*5, -2 + rnd()*4)
    });
  }
}

// ---------- 状態 ----------
const COLORS = {
  hayato: [new THREE.Color(0x2a74ff), new THREE.Color(0xb5ecff)],
  user: [new THREE.Color(0x0fbf62), new THREE.Color(0xa6ffd0)],
  idle: [new THREE.Color(0x2a74ff), new THREE.Color(0xb5ecff)]
};
let mode = 'idle', speaking = false;
let amt = 0, level = 0;

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w/h;
  camera.updateProjectionMatrix();
  mistUniforms.uRes.value.set(w, h);
}
window.addEventListener('resize', resize);
resize();

// 画面上の点（顔の位置）を3D空間の点に変換
function screenToWorld(px, py, z) {
  const v = new THREE.Vector3((px/window.innerWidth)*2 - 1, -(py/window.innerHeight)*2 + 1, 0.5).unproject(camera);
  const dir = v.sub(camera.position).normalize();
  return camera.position.clone().add(dir.multiplyScalar((z - camera.position.z)/dir.z));
}
function faceTarget() {
  const el = document.getElementById('face');
  const r = el ? el.getBoundingClientRect() : { left: window.innerWidth - 90, top: 80, width: 0, height: 0 };
  return screenToWorld(r.left + r.width/2, r.top + r.height/2, 0);
}

const INTRO = 3.2;  // 登場演出の長さ（秒）
let faceShown = false;
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), home = new THREE.Vector3();
const timer = new THREE.Timer();
const ease = (x) => x < 0.5 ? 4*x*x*x : 1 - Math.pow(-2*x + 2, 3)/2;

function frame() {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05);
  const t = timer.getElapsed();
  const intro = Math.min(t/INTRO, 1);

  // 霧の濃さと色
  let targetAmt = mode === 'idle' ? 0.35 : 1;  // スマホ版は待機中もうっすら霧を出す
  let targetLevel = 0;
  if (intro < 1) { targetAmt = Math.max(targetAmt, intro < 0.45 ? intro/0.45*0.6 : (1 - intro)/0.55*1.0); targetLevel = Math.max(targetLevel, intro > 0.43 && intro < 0.6 ? 0.8 : 0); }
  amt += (targetAmt - amt)*Math.min(1, dt*2.2);
  level += (targetLevel - level)*Math.min(1, dt*(targetLevel > level ? 12 : 4));
  const [ca, cb] = COLORS[mode] || COLORS.idle;
  mistUniforms.uColA.value.lerp(ca, Math.min(1, dt*3));
  mistUniforms.uColB.value.lerp(cb, Math.min(1, dt*3));
  shardMat.emissive.lerp(ca, Math.min(1, dt*3));
  rimLight.color.lerp(ca, Math.min(1, dt*3));
  mistUniforms.uTime.value = t;
  mistUniforms.uAmt.value = amt;
  mistUniforms.uLevel.value = level;

  // かけらの動き
  const face = faceTarget();
  const gather = intro < 0.45 ? ease(intro/0.45) : 1;
  const burst = intro < 0.45 ? 0 : ease(Math.min(1, (intro - 0.45)/0.5));
  shardMat.opacity = Math.min(1, intro < 1 ? Math.max(amt, 1 - intro*0.6) : amt);
  const halfH = (z) => Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*(camera.position.z - z);
  for (const s of shards) {
    const hh = halfH(s.z), hw = hh*camera.aspect;
    const th = s.theta + t*0.045;               // 霧と同じ向きにゆっくり回る
    home.set(Math.cos(th)*s.rad*hw, Math.sin(th)*s.rad*hh, s.z);
    home.x += Math.sin(t*s.freq + s.phase)*s.amp;
    home.y += Math.cos(t*s.freq*0.8 + s.phase)*s.amp*1.4;
    if (intro < 1) {
      if (intro < 0.45) p3.copy(s.start).lerp(face, gather);
      else p3.copy(face).lerp(home, burst);
    } else p3.copy(home);
    const sp = 0.5;
    s.rot.x += s.spin.x*dt*sp; s.rot.y += s.spin.y*dt*sp; s.rot.z += s.spin.z*dt*sp;
    q4.setFromEuler(s.rot);
    const sc = s.size*(intro < 0.45 ? 0.6 + 0.4*(1 - gather) : 1)*(0.4 + 0.6*Math.max(amt, intro < 1 ? 1 : 0));
    s3.setScalar(sc);
    m4.compose(p3, q4, s3);
    s.mesh.setMatrixAt(s.idx, m4);
  }
  for (const m of meshes) m.instanceMatrix.needsUpdate = true;

  if (!faceShown && intro >= 0.45) { faceShown = true; document.body.classList.add('appeared'); }

  renderer.clear();
  renderer.render(mistScene, mistCam);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.hayatoFx = {
  setMode: (m) => { mode = m === 'think' ? 'idle' : m; },
  setSpeaking: (v) => { speaking = v; }
};
if (window.__pendingMode) window.hayatoFx.setMode(window.__pendingMode);
