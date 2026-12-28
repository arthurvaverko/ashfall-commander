import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { buildTerrain, heightAt, normalAt, findDeposits, bakeTerrain, HALF } from './terrain.js';
import { buildTank, buildDeposit, buildRocks, buildProps, buildArk, buildSky, makeDetailTexture, makeRadialTexture, lumeniteMat } from './models.js';
import { Particles } from './fx.js';
import { drawHUD } from './hud.js';
import { Sound } from './audio.js';
import { clamp } from './noise.js';

/* ================================================================ constants */
const GRAV = 1.62;               // lunar gravity, m/s^2
const HOVER = 3.2;               // tank hover height, m
const MUZZLE_SPEED = 85;         // m/s
const RELOAD = 1.6;              // s
const O2_SECONDS = 360;          // 6 minutes of suit air
const SUN_AZ = 2.35, SUN_EL = 0.27;
const NOLOCK = new URLSearchParams(location.search).has('nolock'); // debug: run without pointer lock

const V3 = THREE.Vector3;
const sunDir = new V3(Math.cos(SUN_EL) * Math.sin(SUN_AZ), Math.sin(SUN_EL), Math.cos(SUN_EL) * Math.cos(SUN_AZ));
const START_YAW = SUN_AZ - 0.55;
const planetDir = new V3(Math.sin(START_YAW - 0.75) * Math.cos(0.38), Math.sin(0.38), Math.cos(START_YAW - 0.75) * Math.cos(0.38));

/* ================================================================ renderer / scene */
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.35, 30000);
scene.add(camera);

// --- lighting: a single hard sun, a faint blue earthshine fill, no atmosphere to scatter anything
const sun = new THREE.DirectionalLight(0xfff0dc, 5.2);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
const SH = 230;
Object.assign(sun.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 10, far: 1800 });
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.5;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0x6d86c0, 0x2a2e36, 0.32));

// --- image based lighting: black sky, hot sun, dim blue planet, grey regolith bounce
{
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ color: 0x010203, side: THREE.BackSide })));
  const s = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(60, 54, 44) }));
  s.position.copy(sunDir).multiplyScalar(40); env.add(s);
  const p = new THREE.Mesh(new THREE.SphereGeometry(10, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.9, 1.1, 1.6) }));
  p.position.copy(planetDir).multiplyScalar(40); env.add(p);
  const gnd = new THREE.Mesh(new THREE.CircleGeometry(60, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.22, 0.24, 0.28), side: THREE.DoubleSide }));
  gnd.rotation.x = -Math.PI / 2; gnd.position.y = -3; env.add(gnd);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(env, 0.02).texture;
  scene.environmentIntensity = 0.55;
}

// --- sky (follows the camera so it sits at infinity)
const sky = buildSky(sunDir, planetDir);
scene.add(sky.group);

// --- world
const detailTex = makeDetailTexture();
bakeTerrain();
const terrain = buildTerrain(detailTex);
scene.add(terrain);
const rocks = buildRocks(5200); scene.add(rocks);
scene.add(buildProps());
const ark = buildArk(); scene.add(ark.group);

const deposits = findDeposits(14);
deposits.forEach((d, i) => {
  d.group = buildDeposit(i + 1); d.group.position.set(d.x, d.y, d.z);
  d.group.rotation.y = i; scene.add(d.group);
  d.lights = d.group.children.filter((c) => c.isPointLight);
});

// --- the Warden
const tank = buildTank();
scene.add(tank.root);

// --- FX
const dust = new Particles(scene, 7000, { additive: false });
const sparks = new Particles(scene, 3500, { additive: true });
const flashLight = new THREE.PointLight(0xffc890, 0, 260, 1.4); scene.add(flashLight);
const flashTex = makeRadialTexture([[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(255,210,150,0.8)'], [0.6, 'rgba(255,120,40,0.18)'], [1, 'rgba(0,0,0,0)']], 128);
const flashes = [];
const scorchTex = makeRadialTexture([[0, 'rgba(0,0,0,0.85)'], [0.55, 'rgba(0,0,0,0.5)'], [0.8, 'rgba(10,10,12,0.15)'], [1, 'rgba(0,0,0,0)']], 128);
const scorchMat = new THREE.MeshBasicMaterial({ map: scorchTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
const scorchGeo = new THREE.CircleGeometry(1, 20);
const scorches = []; let scorchI = 0;

const shellGeo = new THREE.CapsuleGeometry(0.12, 0.7, 4, 8); shellGeo.rotateX(Math.PI / 2);
const shellMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(4, 2.2, 0.8) });
const shells = [];

const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6).rotateX(Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.5, 2.6, 3.4), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
beam.visible = false; scene.add(beam);

// --- post processing
const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.62, 0.7, 0.95);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uAspect: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime; uniform float uAspect; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; float r2 = dot(c,c);
      vec2 off = c * r2 * 0.012;
      vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      col = mix(vec3(dot(col, vec3(0.299,0.587,0.114))), col, 0.92);          // slight desaturation
      col *= vec3(0.97, 1.0, 1.04);                                           // cool shadows
      col = (col - 0.5) * 1.06 + 0.5;                                          // contrast
      col *= 1.0 - smoothstep(0.18, 0.62, r2) * 0.45;                          // vignette
      col += (hash(vUv * 1024.0 + fract(uTime)) - 0.5) * 0.028;               // film grain
      gl_FragColor = vec4(col, 1.0);
    }`,
});
composer.addPass(grade);

/* ================================================================ HUD canvas, audio, input */
const hud = document.getElementById('hud');
const hg = hud.getContext('2d');
const sound = new Sound();
const keys = new Set();
let mouseDown = false, locked = false, helpOn = true, time = 0;
let aimYaw = START_YAW, aimPitch = 0.03;
let pointerWanted = false;

function resize() {
  const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(dpr); renderer.setSize(w, h); composer.setPixelRatio(dpr); composer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  hud.width = w * dpr; hud.height = h * dpr; hg.setTransform(dpr, 0, 0, dpr, 0, 0);
  const sc = (h * dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  dust.uniforms.uScale.value = sc; sparks.uniforms.uScale.value = sc;
  sky.stars.material.uniforms.uPx.value = dpr;
}
addEventListener('resize', resize);

document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === renderer.domElement; });
addEventListener('mousedown', (e) => {
  if (!locked && !NOLOCK) { renderer.domElement.requestPointerLock?.(); sound.init(); return; }
  sound.init(); if (e.button === 0) mouseDown = true;
});
addEventListener('mouseup', (e) => { if (e.button === 0) mouseDown = false; });
addEventListener('mousemove', (e) => {
  if (!locked && !NOLOCK) return;
  aimYaw -= e.movementX * 0.0021;
  aimPitch = clamp(aimPitch - e.movementY * 0.0021, -1.2, 1.2);
});
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'KeyF') toggleVehicle();
  if (e.code === 'KeyH') helpOn = !helpOn;
  if (e.code === 'Space') e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
const key = (c) => keys.has(c) ? 1 : 0;

/* ================================================================ game state */
const game = { mode: 'tank', lumen: 0, msgs: [], fade: 0, respawn: 0, shake: 0, suffocate: 0 };
const T = {
  pos: new V3(0, 0, 0), vel: new V3(), yaw: START_YAW, yawRate: 0, up: new V3(0, 1, 0), quat: new THREE.Quaternion(),
  jet: 1, jetDelay: 0, ammo: 60, reload: 0, recoil: 0, f: 1, jetting: false, speed: 0, dustAcc: 0,
};
T.pos.y = heightAt(0, 0) + HOVER;
const P = { pos: new V3(), vel: new V3(), grounded: true, jet: 1, jetDelay: 0, o2: 1, jetting: false, running: false, mining: false };

function toast(text, color, ms = 3600) { game.msgs.push({ text, color, t: ms / 1000 }); if (game.msgs.length > 3) game.msgs.shift(); }
toast('ASHFALL ARK DOWN — LUMENITE SIGNATURES DETECTED. FIND THE CRYSTALS.', '#8fe9ff', 7000);

const _n = new V3(), _f = new V3(), _l = new V3(), _a = new V3(), _u = new V3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
const WORLD_UP = new V3(0, 1, 0);

/* ================================================================ vehicle switching */
function leftOf(yaw, out) { return out.set(Math.cos(yaw), 0, -Math.sin(yaw)); }

function bailOut() {
  game.mode = 'foot';
  leftOf(T.yaw, _l);
  P.pos.copy(T.pos).addScaledVector(_l, 5.2);
  P.pos.y = heightAt(P.pos.x, P.pos.z) + 0.05;
  P.vel.set(T.vel.x * 0.4, 2.6, T.vel.z * 0.4); P.grounded = false;
  P.o2 = Math.max(P.o2, 0.99); P.jet = 1;
  toast('HATCH OPEN — EVA. SUIT AIR LIMITED.', '#ffb347');
}
function enterTank() {
  game.mode = 'tank'; P.mining = false; beam.visible = false;
  toast('SEALED. RECYCLER ONLINE.', '#8fe9ff');
}
function toggleVehicle() {
  if (game.mode === 'tank') { if (T.speed < 12) bailOut(); else toast('TOO FAST TO BAIL OUT', '#ff5a4a'); }
  else if (P.pos.distanceTo(T.pos) < 11) enterTank();
}

/* ================================================================ physics */
function stepTank(dt, c) {
  const { pos, vel } = T;
  const gh = heightAt(pos.x, pos.z);
  normalAt(pos.x, pos.z, _n, 4);
  const dn = (pos.y - gh) * _n.y;
  const H = HOVER + 0.07 * Math.sin(time * 1.7);
  const f = clamp((2 * H - dn) / H, 0, 1);
  T.f = f;

  _f.set(Math.sin(T.yaw), 0, Math.cos(T.yaw)); _f.addScaledVector(T.up, -_f.dot(T.up)).normalize();
  _l.crossVectors(T.up, _f);

  _a.set(0, -GRAV, 0);
  if (f > 0) {
    const vn = vel.dot(_n);
    const k = Math.min(60, f * (GRAV + 18 * Math.max(H - dn, 0) - 3.4 * vn));
    _a.addScaledVector(_n, k);
  }
  const ctrl = 0.1 + 0.9 * f;
  _a.addScaledVector(_f, c.throttle * (c.throttle > 0 ? 21 : 13) * ctrl);
  _a.addScaledVector(_l, c.strafe * 11 * ctrl);
  const vf = vel.dot(_f), vl = vel.dot(_l);
  _a.addScaledVector(_f, -vf * (0.6 * f + 0.01));
  _a.addScaledVector(_l, -vl * (2.4 * f + 0.01));

  T.jetting = false;
  if (c.jet && T.jet > 0.01) {
    _u.copy(WORLD_UP).lerp(_n, 0.2).normalize();
    _a.addScaledVector(_u, 8.4); T.jet = Math.max(0, T.jet - 0.3 * dt); T.jetDelay = 0.9; T.jetting = true;
  } else {
    T.jetDelay -= dt;
    if (T.jetDelay <= 0) T.jet = Math.min(1, T.jet + (f > 0.5 ? 0.24 : 0.06) * dt);
  }

  vel.addScaledVector(_a, dt); pos.addScaledVector(vel, dt);

  // hard floor
  const gh2 = heightAt(pos.x, pos.z), minY = gh2 + 1.0;
  if (pos.y < minY) { pos.y = minY; if (vel.y < 0) { if (vel.y < -9) game.shake = Math.max(game.shake, 0.5); vel.y *= -0.1; } }
  const lim = HALF - 30;
  if (Math.abs(pos.x) > lim) { pos.x = clamp(pos.x, -lim, lim); vel.x = 0; }
  if (Math.abs(pos.z) > lim) { pos.z = clamp(pos.z, -lim, lim); vel.z = 0; }

  T.yawRate += (c.turn * 1.2 - T.yawRate) * Math.min(1, 4 * dt) * (0.35 + 0.65 * f);
  T.yaw += T.yawRate * dt;

  const target = f > 0.25 ? _n : WORLD_UP;
  T.up.lerp(target, 1 - Math.exp(-(f > 0.25 ? 5 : 1.3) * dt)).normalize();
  _f.set(Math.sin(T.yaw), 0, Math.cos(T.yaw)); _f.addScaledVector(T.up, -_f.dot(T.up)).normalize();
  _l.crossVectors(T.up, _f);
  _m.makeBasis(_l, T.up, _f); T.quat.setFromRotationMatrix(_m);
  T.speed = Math.hypot(vel.x, vel.z);

  // kicked-up regolith: ballistic dust arcs, no billowing without air
  const rate = (f > 0.4 ? T.speed * 5 : 0) + (T.jetting ? 140 : 0);
  T.dustAcc += rate * dt;
  while (T.dustAcc >= 1) {
    T.dustAcc -= 1;
    const a = Math.random() * 6.283, r = 1 + Math.random() * 2.2;
    const x = pos.x + Math.cos(a) * r, z = pos.z + Math.sin(a) * r;
    const sp = 2 + Math.random() * (T.jetting ? 12 : 6);
    dust.emit(x, heightAt(x, z) + 0.1, z, Math.cos(a) * sp + vel.x * 0.4, 1.5 + Math.random() * 4.5, Math.sin(a) * sp + vel.z * 0.4, 2.5 + Math.random() * 3, 0.5 + Math.random() * 0.9, 0.42, 0.46, 0.53, 0.55);
  }
}

function stepFoot(dt) {
  const gh = heightAt(P.pos.x, P.pos.z);
  normalAt(P.pos.x, P.pos.z, _n, 1.5);
  P.running = !!(keys.has('ShiftLeft') || keys.has('ShiftRight')) && P.grounded;
  const speed = P.running ? 5.2 : 2.7;
  _f.set(Math.sin(aimYaw), 0, Math.cos(aimYaw)); leftOf(aimYaw, _l);
  const kz = key('KeyW') - key('KeyS'), kx = key('KeyA') - key('KeyD');
  _a.set(0, 0, 0).addScaledVector(_f, kz).addScaledVector(_l, kx);
  if (_a.lengthSq() > 1) _a.normalize();
  _a.multiplyScalar(speed);
  const steep = _n.y < 0.62;
  const rate = P.grounded ? 9 : 0.9;
  P.vel.x += (_a.x - P.vel.x) * Math.min(1, rate * dt); P.vel.z += (_a.z - P.vel.z) * Math.min(1, rate * dt);
  if (P.grounded && steep) { P.vel.x += _n.x * 6 * dt; P.vel.z += _n.z * 6 * dt; }
  P.vel.y -= GRAV * dt;

  P.jetting = false;
  if (keys.has('Space')) {
    if (P.grounded) { P.vel.y = 3.6; P.grounded = false; }
    else if (P.jet > 0.01) { P.vel.y += 6.2 * dt; P.jet = Math.max(0, P.jet - 0.34 * dt); P.jetDelay = 0.9; P.jetting = true; }
  }
  if (!P.jetting) { P.jetDelay -= dt; if (P.jetDelay <= 0) P.jet = Math.min(1, P.jet + (P.grounded ? 0.3 : 0.05) * dt); }

  P.pos.addScaledVector(P.vel, dt);
  const g2 = heightAt(P.pos.x, P.pos.z);
  if (P.pos.y <= g2) { if (P.vel.y < -8) game.shake = Math.max(game.shake, 0.25); P.pos.y = g2; P.vel.y = Math.max(P.vel.y, 0); P.grounded = true; }
  else if (P.pos.y > g2 + 0.12) P.grounded = false;
  const lim = HALF - 30; P.pos.x = clamp(P.pos.x, -lim, lim); P.pos.z = clamp(P.pos.z, -lim, lim);

  // suit air
  const exert = P.running ? 1.8 : (Math.hypot(P.vel.x, P.vel.z) > 0.5 ? 1.25 : 1) * (P.jetting ? 1.4 : 1);
  P.o2 = Math.max(0, P.o2 - dt / O2_SECONDS * exert);
  if (P.o2 <= 0) {
    game.suffocate += dt;
    if (game.suffocate > 5 && !game.respawn) { game.respawn = 1; toast('SUIT FAILURE — RECOVERED BY TANK LINK', '#ff5a4a', 5000); }
  } else game.suffocate = 0;

  if (P.grounded && Math.hypot(P.vel.x, P.vel.z) > 1.2 && Math.random() < dt * 14) {
    dust.emit(P.pos.x, g2 + 0.05, P.pos.z, (Math.random() - 0.5) * 1.5, 0.8 + Math.random() * 1.2, (Math.random() - 0.5) * 1.5, 1.6, 0.18, 0.45, 0.49, 0.55, 0.4);
  }
  if (P.jetting) for (let i = 0; i < 3; i++) sparks.emit(P.pos.x, P.pos.y + 0.8, P.pos.z, (Math.random() - 0.5) * 2, -6 - Math.random() * 3, (Math.random() - 0.5) * 2, 0.5, 0.35, 0.6, 1.2, 2.2, 0.8);
}

/* ================================================================ weapons */
const _mz = new V3(), _dir = new V3();
function aimDir(out) {
  const cp = Math.cos(aimPitch);
  return out.set(Math.sin(aimYaw) * cp, Math.sin(aimPitch), Math.cos(aimYaw) * cp);
}

function fireShell() {
  if (T.reload > 0 || T.ammo <= 0) return;
  T.ammo--; T.reload = RELOAD; T.recoil = 1;
  tank.muzzle.getWorldPosition(_mz);
  aimDir(_dir);
  const mesh = new THREE.Mesh(shellGeo, shellMat);
  mesh.position.copy(_mz); scene.add(mesh);
  shells.push({ mesh, pos: _mz.clone(), vel: _dir.clone().multiplyScalar(MUZZLE_SPEED).add(T.vel), age: 0 });
  T.vel.addScaledVector(_dir, -1.2);
  game.shake = Math.max(game.shake, 0.35); sound.fire();
  for (let i = 0; i < 40; i++) {   // muzzle spray: fast, straight, no spread cloud
    const s = 10 + Math.random() * 30;
    sparks.emit(_mz.x, _mz.y, _mz.z, _dir.x * s + (Math.random() - 0.5) * 8, _dir.y * s + (Math.random() - 0.5) * 8, _dir.z * s + (Math.random() - 0.5) * 8, 0.35 + Math.random() * 0.4, 0.5, 2.5, 1.8, 0.9, 1);
  }
  addFlash(_mz, 5, 0.12, 4);
}

function addFlash(p, size, life, intensity = 2) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: new THREE.Color().setScalar(intensity) }));
  s.position.copy(p); s.scale.setScalar(size); scene.add(s);
  flashes.push({ s, life, life0: life, size });
}

function explode(p) {
  normalAt(p.x, p.z, _n, 2);
  const ref = game.mode === 'tank' ? T.pos : P.pos, dist = ref.distanceTo(p);
  addFlash(p, 40, 0.35, 3.5);
  flashLight.position.copy(p).addScaledVector(_n, 4); flashLight.userData.t = 0.6; flashLight.intensity = 9000;
  for (let i = 0; i < 220; i++) {
    const a = Math.random() * 6.283, e = Math.random() * 1.25, s = 6 + Math.random() * 38;
    sparks.emit(p.x, p.y + 0.5, p.z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s * 0.9 + 4, Math.sin(a) * Math.cos(e) * s, 0.7 + Math.random() * 1.6, 0.3 + Math.random() * 0.5, 2.6, 1.5 + Math.random() * 0.6, 0.6, 1);
  }
  for (let i = 0; i < 380; i++) {
    const a = Math.random() * 6.283, e = 0.15 + Math.random() * 1.2, s = 4 + Math.random() * 22;
    dust.emit(p.x, p.y + 0.3, p.z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s + 3, Math.sin(a) * Math.cos(e) * s, 3 + Math.random() * 6, 0.5 + Math.random() * 1.6, 0.46, 0.5, 0.57, 0.65);
  }
  // scorch decal
  let sc = scorches[scorchI];
  if (!sc) { sc = new THREE.Mesh(scorchGeo, scorchMat); sc.renderOrder = 2; scene.add(sc); scorches[scorchI] = sc; }
  scorchI = (scorchI + 1) % 64;
  const r = 4 + Math.random() * 3; sc.scale.setScalar(r);
  sc.position.copy(p).addScaledVector(_n, 0.12);
  sc.quaternion.setFromUnitVectors(new V3(0, 0, 1), _n);
  game.shake = Math.max(game.shake, clamp(1.2 - dist / 250, 0, 1));
  sound.impact(dist);
}

function stepShells(dt) {
  for (let i = shells.length - 1; i >= 0; i--) {
    const s = shells[i]; s.age += dt;
    const sub = 4, h = dt / sub; let hit = false;
    for (let k = 0; k < sub; k++) {
      const prev = s.pos.clone();
      s.vel.y -= GRAV * h; s.pos.addScaledVector(s.vel, h);
      const gy = heightAt(s.pos.x, s.pos.z);
      if (s.pos.y < gy) { const t = clamp((prev.y - heightAt(prev.x, prev.z)) / ((prev.y - heightAt(prev.x, prev.z)) - (s.pos.y - gy) + 1e-6), 0, 1); s.pos.lerpVectors(prev, s.pos, t); s.pos.y = heightAt(s.pos.x, s.pos.z); hit = true; break; }
      // trail: stationary embers left in the vacuum
      sparks.emit(s.pos.x, s.pos.y, s.pos.z, 0, 0, 0, 0.9, 0.42, 2.2, 1.2, 0.5, 0.9);
    }
    s.mesh.position.copy(s.pos);
    s.mesh.lookAt(s.pos.x + s.vel.x, s.pos.y + s.vel.y, s.pos.z + s.vel.z);
    if (hit || s.age > 120 || Math.abs(s.pos.x) > HALF + 100 || Math.abs(s.pos.z) > HALF + 100) {
      if (hit) explode(s.pos);
      scene.remove(s.mesh); shells.splice(i, 1);
    }
  }
}

/* ---- mining */
function stepMining(dt) {
  P.mining = false; beam.visible = false;
  if (game.mode !== 'foot' || !mouseDown) return;
  const org = camera.position;
  aimDir(_dir);
  let best = null, bt = 40;
  for (const d of deposits) {
    if (d.amount <= 0) continue;
    _a.set(d.x, d.y + 2.2, d.z).sub(org);
    const t = _a.dot(_dir); if (t < 0 || t > bt) continue;
    const closest = _a.addScaledVector(_dir, -t).length();
    if (closest < 3.4 * d.group.scale.x) { best = d; bt = t; }
  }
  if (!best) return;
  P.mining = true;
  const take = Math.min(best.amount, 7 * dt);
  best.amount -= take; game.lumen += take;
  const sc = 0.3 + 0.7 * (best.amount / best.max);
  best.group.scale.setScalar(sc);
  _a.copy(org).addScaledVector(_dir, bt);
  // beam from the right hand
  leftOf(aimYaw, _l);
  const hand = _u.copy(org).addScaledVector(_l, -0.28).addScaledVector(_dir, 0.6); hand.y -= 0.3;
  beam.visible = true; beam.position.copy(hand).add(_a).multiplyScalar(0.5); beam.lookAt(_a);
  beam.scale.set(1 + Math.random() * 0.6, 1 + Math.random() * 0.6, hand.distanceTo(_a));
  for (let i = 0; i < 3; i++) sparks.emit(_a.x, _a.y, _a.z, (Math.random() - 0.5) * 6, Math.random() * 6, (Math.random() - 0.5) * 6, 0.6, 0.25, 0.4, 1.8, 2.4, 1);
  if (best.amount <= 0) { scene.remove(best.group); toast('DEPOSIT DEPLETED', '#8fe9ff'); }
}

/* ================================================================ camera, lights */
let shakeT = 0;
function updateCamera(dt) {
  game.shake = Math.max(0, game.shake - dt * 1.6); shakeT += dt;
  if (game.mode === 'tank') {
    _u.copy(tank.camOffset).applyQuaternion(T.quat); camera.position.copy(T.pos).add(_u);
  } else camera.position.copy(P.pos).add(_u.set(0, 1.72, 0));
  camera.rotation.order = 'YXZ';
  const sh = game.shake * game.shake;
  camera.rotation.set(aimPitch + Math.sin(shakeT * 61) * 0.012 * sh, aimYaw + Math.PI + Math.sin(shakeT * 53) * 0.012 * sh, Math.sin(shakeT * 47) * 0.01 * sh);
  camera.position.x += Math.sin(shakeT * 71) * 0.06 * sh; camera.position.y += Math.sin(shakeT * 83) * 0.06 * sh;
}

function updateTankModel(dt) {
  tank.root.position.copy(T.pos); tank.root.quaternion.copy(T.quat);
  // turret tracks the world-space aim: yaw about world up, then barrel pitch
  _q.setFromAxisAngle(WORLD_UP, aimYaw);
  tank.turret.quaternion.copy(T.quat).invert().multiply(_q);
  tank.barrel.rotation.x = -aimPitch;
  T.recoil = Math.max(0, T.recoil - dt * 3.2);
  tank.gun.position.z = -T.recoil * 0.9;
  for (const f of tank.flames) { f.visible = T.jetting; f.scale.set(0.7 + Math.random() * 0.4, 0.8 + Math.random() * 0.5, 0.7 + Math.random() * 0.4); }
  const pulse = 0.55 + 0.25 * Math.sin(time * 6) + (T.jetting ? 0.4 : 0);
  tank.glows.forEach((g) => { g.material.opacity = pulse * (0.4 + 0.6 * T.f); });
  tank.underLight.intensity = 55 * (0.4 + 0.6 * T.f) + (T.jetting ? 140 : 0);
}

const _lightRef = new V3(), _right = new V3(), _up2 = new V3();
function updateSun() {
  const ref = game.mode === 'tank' ? T.pos : P.pos;
  // snap the shadow frustum to texel-sized steps so shadows don't shimmer
  _right.crossVectors(WORLD_UP, sunDir).normalize(); _up2.crossVectors(sunDir, _right).normalize();
  const texel = (SH * 2) / 4096;
  const px = Math.round(ref.dot(_right) / texel) * texel, py = Math.round(ref.dot(_up2) / texel) * texel;
  _lightRef.copy(_right).multiplyScalar(px).addScaledVector(_up2, py).addScaledVector(sunDir, ref.dot(sunDir));
  sun.target.position.copy(_lightRef); sun.position.copy(_lightRef).addScaledVector(sunDir, 900);
  sun.target.updateMatrixWorld();
  sky.group.position.copy(camera.position);
  sky.group.updateMatrixWorld();
}

/* ================================================================ HUD data */
const _p = new V3();
function project(v) { _p.copy(v).project(camera); return _p.z < 1 && Math.abs(_p.x) < 1.2 && Math.abs(_p.y) < 1.2 ? [(_p.x + 1) / 2, (1 - _p.y) / 2] : null; }

function trajectory() {
  tank.muzzle.getWorldPosition(_mz); aimDir(_dir);
  const pos = _mz.clone(), vel = _dir.clone().multiplyScalar(MUZZLE_SPEED).add(T.vel);
  const dots = []; let pip = null, range = 0, tof = 0, t = 0;
  const dt = 0.2;
  for (let i = 0; i < 700; i++) {
    const prev = pos.clone();
    vel.y -= GRAV * dt; pos.addScaledVector(vel, dt); t += dt;
    const gy = heightAt(pos.x, pos.z);
    if (pos.y < gy) { const a = prev.y - heightAt(prev.x, prev.z), b = a - (pos.y - gy), k = clamp(a / (b || 1), 0, 1); pos.lerpVectors(prev, pos, k); pos.y = heightAt(pos.x, pos.z); tof = t - dt + dt * k; pip = project(pos); range = pos.distanceTo(_mz); break; }
    if (i % 5 === 0 && i < 120) { const s = project(pos); if (s) dots.push(s); }
  }
  return { dots, pip, range, tof };
}

function hudState() {
  const w = innerWidth, h = innerHeight, tank_ = game.mode === 'tank';
  const ref = tank_ ? T.pos : P.pos;
  const fwdX = Math.sin(aimYaw), fwdZ = Math.cos(aimYaw);
  const heading = ((Math.atan2(fwdX, -fwdZ) * 180 / Math.PI) + 360) % 360;
  const blips = [];
  const s = Math.sin(aimYaw), c = Math.cos(aimYaw);
  const rel = (x, z) => ({ f: (x - ref.x) * s + (z - ref.z) * c, l: (x - ref.x) * c - (z - ref.z) * s });
  for (const d of deposits) if (d.amount > 0) blips.push({ ...rel(d.x, d.z), color: '#6ff0ff', size: 5 });
  blips.push({ ...rel(ark.group.position.x, ark.group.position.z), color: '#ff7a5a', size: 6 });
  if (!tank_) blips.push({ ...rel(T.pos.x, T.pos.z), color: '#ffb347', size: 6 });

  let prompt = '';
  if (!tank_ && P.pos.distanceTo(T.pos) < 11) prompt = '[F]  ENTER WARDEN';
  else if (!tank_ && !P.mining) {
    const near = deposits.some((d) => d.amount > 0 && Math.hypot(d.x - P.pos.x, d.z - P.pos.z) < 30);
    if (near) prompt = 'AIM AT CRYSTALS — HOLD LMB TO EXTRACT';
  }
  if (tank_ && T.speed < 12 && T.f > 0.5 && time > 20) prompt = '';
  const agl = (tank_ ? T.pos.y : P.pos.y) - heightAt(ref.x, ref.z);
  return {
    w, h, mode: game.mode, time, heading, speed: tank_ ? T.speed : Math.hypot(P.vel.x, P.vel.z), agl, grav: GRAV,
    jet: tank_ ? T.jet : P.jet, o2: P.o2, o2Sec: P.o2 * O2_SECONDS, ammo: T.ammo, reload: Math.max(0, T.reload / RELOAD),
    lumen: game.lumen, blips, radarRange: 500, prompt, msgs: game.msgs, mining: P.mining, fade: game.fade, locked: locked || NOLOCK,
    help: helpOn && time < 60 || helpOn && !(locked || NOLOCK), traj: tank_ ? trajectory() : null,
  };
}

/* ================================================================ main loop */
resize();
const clock = new THREE.Clock();
let fpsAcc = 0;

function frame() {
  requestAnimationFrame(frame);
  let dt = Math.min(clock.getDelta(), 0.05);
  const active = locked || NOLOCK;
  if (!active) dt = 0;
  time += dt;

  if (dt > 0) {
    const tankCtl = game.mode === 'tank'
      ? { throttle: key('KeyW') - key('KeyS'), turn: key('KeyA') - key('KeyD'), strafe: key('KeyQ') - key('KeyE'), jet: keys.has('Space') }
      : { throttle: 0, turn: 0, strafe: 0, jet: false };
    stepTank(dt / 2, tankCtl); stepTank(dt / 2, tankCtl);
    T.reload = Math.max(0, T.reload - dt);
    if (game.mode === 'tank') {
      P.o2 = Math.min(1, P.o2 + dt * 0.3); game.suffocate = 0;
      if (mouseDown) fireShell();
    } else {
      stepFoot(dt);
      stepMining(dt);
    }
    stepShells(dt);
    // respawn flow
    if (game.respawn) {
      game.fade = Math.min(1, game.fade + dt * 0.9);
      if (game.fade >= 1) { enterTank(); P.o2 = 1; game.respawn = 0; game.suffocate = 0; }
    } else game.fade = Math.max(0, game.fade - dt * 0.8);
    for (const m of game.msgs) m.t -= dt;
    game.msgs = game.msgs.filter((m) => m.t > 0);
    dust.update(dt, heightAt); sparks.update(dt, heightAt);
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i]; f.life -= dt; const t = Math.max(0, f.life / f.life0);
      f.s.material.opacity = t; f.s.scale.setScalar(f.size * (1.6 - t * 0.6));
      if (f.life <= 0) { scene.remove(f.s); f.s.material.dispose(); flashes.splice(i, 1); }
    }
    if (flashLight.userData.t > 0) { flashLight.userData.t -= dt; flashLight.intensity = 9000 * Math.max(0, flashLight.userData.t / 0.6) ** 2; } else flashLight.intensity = 0;
    // beacon + crystal pulse
    const blink = Math.sin(time * 2.2) > 0.75 ? 1 : 0;
    ark.beacon.visible = !!blink; ark.beaconLight.intensity = blink * 3000;
    lumeniteMat.emissiveIntensity = 1.5 + 0.35 * Math.sin(time * 1.6);
  }

  updateTankModel(dt); updateCamera(dt); updateSun();
  // only the few closest deposits keep their (expensive) point lights on
  const ref = camera.position;
  deposits.forEach((d) => { const near = Math.hypot(d.x - ref.x, d.z - ref.z) < 140 && d.amount > 0; d.lights.forEach((l) => (l.visible = near)); });

  grade.uniforms.uTime.value = time;
  composer.render();

  const S = hudState();
  drawHUD(hg, S);
  sound.update(dt, { mode: game.mode, speed: game.mode === 'tank' ? T.speed : 0, jet: game.mode === 'tank' ? T.jetting : P.jetting, o2: P.o2, running: P.running });

  fpsAcc += dt;
}
frame();

window.__ashfall = { T, P, game, deposits, tank, camera, renderer, scene, setAim: (y, p) => { aimYaw = y; aimPitch = p; }, bailOut, enterTank, fireShell, keys };
