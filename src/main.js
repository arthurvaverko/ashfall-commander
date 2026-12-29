import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { SUN_AZ, SUN_EL, START_YAW } from './world.js';
import { buildTerrain, heightAt, normalAt, findDeposits, bakeTerrain, buildAreaMapCanvas, HALF, WORLD } from './terrain.js';
import { makeTerrainTextures } from './terrainTextures.js';
import { buildDeposit, buildRocks, buildSky, makeRadialTexture, lumeniteMat } from './models.js';
import { buildTank } from './tankMesh.js';
import { buildCockpit } from './cockpitMesh.js';
import { buildSuit, buildViewmodel } from './suitMesh.js';
import { buildProps, buildArk } from './propsMesh.js';
import { buildScenario } from './tutorial.js';
import { loadOptionalModels } from './assetLoader.js';
import { Particles } from './fx.js';
import { drawHUD } from './hud.js';
import { Sound } from './audio.js';
import { clamp, lerp } from './noise.js';

/* ================================================================ constants */
const GRAV = 3.72;               // low-g world (Mars-like), m/s^2
const HOVER = 3.2;               // tank hover height, m
const MUZZLE_SPEED = 108;        // m/s
const RELOAD = 0.72;             // s (alternating twin rail cannons)
const O2_SECONDS = 360;          // 6 minutes of suit air
const NOLOCK = new URLSearchParams(location.search).has('nolock');

const V3 = THREE.Vector3;
const sunDir = new V3(Math.cos(SUN_EL) * Math.sin(SUN_AZ), Math.sin(SUN_EL), Math.cos(SUN_EL) * Math.cos(SUN_AZ));
const planetDir = new V3(Math.sin(START_YAW - 0.75) * Math.cos(0.38), Math.sin(0.38), Math.cos(START_YAW - 0.75) * Math.cos(0.38));

/* ================================================================ renderer / scene */
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.94;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020408);
scene.fog = new THREE.FogExp2(0x0b1320, 0.00052);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.15, 30000);
scene.add(camera);

// --- lighting: razor-crisp dynamic shadow frustum around player + deep lunar shadow contrast
const sun = new THREE.DirectionalLight(0xfff1de, 3.25);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
const SH = 185;
Object.assign(sun.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 10, far: 1600 });
sun.shadow.bias = -0.00018;
sun.shadow.normalBias = 0.12;
sun.shadow.radius = 1.6;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0x6d89c8, 0x1d2129, 0.21));

// --- image-based lighting
{
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ color: 0x010203, side: THREE.BackSide })));
  const s = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(50, 46, 38) }));
  s.position.copy(sunDir).multiplyScalar(40); env.add(s);
  const p = new THREE.Mesh(new THREE.SphereGeometry(10, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.9, 1.1, 1.6) }));
  p.position.copy(planetDir).multiplyScalar(40); env.add(p);
  const gnd = new THREE.Mesh(new THREE.CircleGeometry(60, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.22, 0.24, 0.28), side: THREE.DoubleSide }));
  gnd.rotation.x = -Math.PI / 2; gnd.position.y = -3; env.add(gnd);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(env, 0.02).texture;
  scene.environmentIntensity = 0.28;
}

// --- sky & world
const sky = buildSky(sunDir, planetDir);
scene.add(sky.group);

const terrainTextures = makeTerrainTextures();
bakeTerrain();
const areaMapCanvas = buildAreaMapCanvas(512);
const terrain = buildTerrain(terrainTextures, sunDir);
scene.add(terrain);
scene.add(buildRocks(5200));
scene.add(buildProps());
const ark = buildArk(); scene.add(ark.group);

const deposits = findDeposits(14);
deposits.forEach((d, i) => {
  d.group = buildDeposit(i + 1); d.group.position.set(d.x, d.y, d.z);
  d.group.rotation.y = i; scene.add(d.group);
  d.lights = d.group.children.filter((c) => c.isPointLight);
});

// --- In-world Tutorial Scenario & Destructible Targets
const scenario = buildScenario(scene);

// --- Warden Mk-II Hover Tank & Halo-style EVA Battle Suit
const tank = buildTank();
scene.add(tank.root);

const cockpit = buildCockpit();
camera.add(cockpit.root);

const suit = buildSuit();
suit.root.visible = false;
scene.add(suit.root);

const viewmodel = buildViewmodel();
viewmodel.root.visible = false;
camera.add(viewmodel.root);
loadOptionalModels({ tank, suit, viewmodel });

// Live Picture-in-Picture Infrared / Thermal Scope Camera & RenderTarget (BZ1-inspired digital visor)
const scopeCam = new THREE.PerspectiveCamera(26, 0.175 / 0.148, 0.4, 15000);
const scopeRT = new THREE.WebGLRenderTarget(256, 256, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
viewmodel.visorMat.uniforms.tScope.value = scopeRT.texture;

// --- FX & Projectiles
const dust = new Particles(scene, 7000, { additive: false, gravity: GRAV });
const sparks = new Particles(scene, 3500, { additive: true, gravity: GRAV });
const flashLight = new THREE.PointLight(0xffc890, 0, 260, 1.4); scene.add(flashLight);
const flashTex = makeRadialTexture([[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(255,210,150,0.8)'], [0.6, 'rgba(255,120,40,0.18)'], [1, 'rgba(0,0,0,0)']], 128);
const flashes = [];
const scorchTex = makeRadialTexture([[0, 'rgba(0,0,0,0.85)'], [0.55, 'rgba(0,0,0,0.5)'], [0.8, 'rgba(10,10,12,0.15)'], [1, 'rgba(0,0,0,0)']], 128);
const scorchMat = new THREE.MeshBasicMaterial({ map: scorchTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
const scorchGeo = new THREE.CircleGeometry(1, 20);
const scorches = []; let scorchI = 0;

// Tank 120mm shells
const shellGeo = new THREE.CapsuleGeometry(0.13, 0.85, 4, 8); shellGeo.rotateX(Math.PI / 2);
const shellMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(4, 2.2, 0.8) });
const shells = [];

// Human Pulse Laser Carbine bolts
const laserGeo = new THREE.CylinderGeometry(0.032, 0.032, 2.6, 6); laserGeo.rotateX(Math.PI / 2);
const laserMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.6, 2.8, 4.2), blending: THREE.AdditiveBlending, transparent: true });
const lasers = [];

// Mining beam
const beam = new THREE.Mesh(
  new THREE.CylinderGeometry(0.035, 0.035, 1, 6).rotateX(Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.5, 2.6, 3.4), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })
);
beam.visible = false; scene.add(beam);

// --- post processing (MSAA + subtle bloom + ACES + film grade + SMAA edge anti-aliasing)
const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.22, 0.38, 1.45);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; float r2 = dot(c,c);
      vec2 off = c * r2 * 0.008;
      vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      col = mix(vec3(dot(col, vec3(0.299,0.587,0.114))), col, 0.94);
      col *= vec3(0.97, 1.0, 1.04);
      col = (col - 0.5) * 1.06 + 0.5;
      col *= 1.0 - smoothstep(0.2, 0.65, r2) * 0.36;
      col += (hash(vUv * 1024.0 + fract(uTime)) - 0.5) * 0.018;
      gl_FragColor = vec4(col, 1.0);
    }`,
});
composer.addPass(grade);
const smaa = new SMAAPass();
composer.addPass(smaa);

/* ================================================================ HUD, audio, input */
const hud = document.getElementById('hud');
const hg = hud.getContext('2d');
const sound = new Sound();
const keys = new Set();
let mouseDown = false, rightDown = false, locked = false, showHints = true, time = 0;
let aimYaw = START_YAW, aimPitch = 0.02;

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

function mapBox() {
  const s = Math.min(innerWidth * 0.72, innerHeight * 0.74, 680);
  return { x: (innerWidth - s) / 2, y: (innerHeight - s) / 2 + 12, s };
}

function toggleMap(force) {
  const next = force !== undefined ? force : !game.mapOpen;
  if (next === game.mapOpen) return;
  game.mapOpen = next;
  mouseDown = false; rightDown = false;
  sound.click();
  if (game.mapOpen) {
    document.exitPointerLock?.();
  } else if (!NOLOCK) {
    renderer.domElement.requestPointerLock?.();
  }
}

addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === renderer.domElement; });
addEventListener('mousedown', (e) => {
  if (game.mapOpen) {
    const { x, y, s } = mapBox();
    if (e.clientX >= x && e.clientX <= x + s && e.clientY >= y && e.clientY <= y + s) {
      if (e.button === 2) {
        game.customTarget = null;
        sound.click();
        toast('TARGET WAYPOINT CLEARED', '#8fe9ff', 2200);
      } else if (e.button === 0) {
        const u = (e.clientX - x) / s;
        const v = (e.clientY - y) / s;
        const wx = -HALF + u * WORLD;
        const wz = -HALF + v * WORLD;
        game.customTarget = new V3(wx, heightAt(wx, wz) + 4, wz);
        game.objFlash = 1.4;
        game.objTimer = 9.0;
        sound.hitConfirm();
        toast(`TARGET WAYPOINT SET  (${Math.round(wx)}, ${Math.round(wz)})`, '#ff66e8', 3000);
      }
    } else if (e.button === 0) {
      toggleMap(false);
    }
    return;
  }
  if (!locked && !NOLOCK) { renderer.domElement.requestPointerLock?.(); sound.init(); return; }
  sound.init();
  if (e.button === 0) mouseDown = true;
  if (e.button === 2) rightDown = true;
});
addEventListener('mouseup', (e) => {
  if (e.button === 0) mouseDown = false;
  if (e.button === 2) rightDown = false;
});
addEventListener('mousemove', (e) => {
  if (game.mapOpen) return;
  if (!locked && !NOLOCK) return;
  const sens = (game.mode === 'foot' && rightDown) ? 0.0011 : 0.0021;
  aimYaw -= e.movementX * sens;
  aimPitch = clamp(aimPitch - e.movementY * sens, -1.15, 1.15);
});
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'KeyM') { toggleMap(); return; }
  if (e.code === 'Escape' && game.mapOpen) { toggleMap(false); return; }
  if (game.mapOpen) return;
  keys.add(e.code);
  if (e.code === 'KeyF') toggleVehicle();
  if (e.code === 'KeyV') { game.thirdPerson = !game.thirdPerson; sound.click(); }
  if (e.code === 'KeyT') { game.threatVision = !game.threatVision; sound.click(); toast(game.threatVision ? 'THREAT VISION ONLINE' : 'THREAT VISION STANDBY', '#6ff0ff', 1800); }
  if (e.code === 'KeyH') {
    game.controlsTimer = game.controlsTimer > 0.5 ? 0 : 10.0;
    if (game.controlsTimer > 0) game.objTimer = Math.max(game.objTimer, 8.5);
  }
  if (e.code === 'Space') e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
const key = (c) => keys.has(c) ? 1 : 0;

/* ================================================================ game state */
const game = {
  mode: 'tank',
  thirdPerson: false,
  threatVision: false,
  mapOpen: false,
  customTarget: null,
  controlsTimer: 9.5,
  objTimer: 9.0,
  objFlash: 1.4,
  lastObjKey: '',
  adsBlend: 0,
  lumen: 0,
  msgs: [],
  fade: 0,
  respawn: 0,
  shake: 0,
  suffocate: 0,
  hitMarker: 0,
};

const T = {
  pos: new V3(0, 0, 0), vel: new V3(), yaw: START_YAW, up: new V3(0, 1, 0), quat: new THREE.Quaternion(),
  bankRoll: 0, bankPitch: 0,
  jet: 1, jetDelay: 0, ammo: 80, reload: 0, recoilL: 0, recoilR: 0, nextBarrel: 0, f: 1, jetting: false, speed: 0, dustAcc: 0,
  throttleInput: 0, strafeInput: 0,
};
T.pos.y = heightAt(0, 0) + HOVER;

const P = {
  pos: new V3(), vel: new V3(), yaw: START_YAW, grounded: true,
  jet: 1, jetDelay: 0, o2: 1, jetting: false, running: false, mining: false,
  laserCooldown: 0, laserEnergy: 1, recoil: 0, walkCycle: 0,
};

function toast(text, color, ms = 3600) {
  game.msgs.push({ text, color, t: ms / 1000 });
  if (game.msgs.length > 2) game.msgs.shift();
}
toast('WARDEN MK-II ONLINE — FOLLOW THE NAV-GATE AHEAD', '#8fe9ff', 5000);

const _n = new V3(), _f = new V3(), _l = new V3(), _a = new V3(), _u = new V3(), _m = new THREE.Matrix4();
const WORLD_UP = new V3(0, 1, 0);

function angleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function leftOf(yaw, out) { return out.set(Math.cos(yaw), 0, -Math.sin(yaw)); }

/* ================================================================ vehicle switching */
function bailOut() {
  game.mode = 'foot';
  leftOf(T.yaw, _l);
  P.pos.copy(T.pos).addScaledVector(_l, 5.4);
  P.pos.y = heightAt(P.pos.x, P.pos.z) + 0.05;
  P.vel.set(T.vel.x * 0.35, 2.4, T.vel.z * 0.35); P.grounded = false;
  P.yaw = aimYaw;
  P.o2 = Math.max(P.o2, 0.99); P.jet = 1;
  game.controlsTimer = 8.0;
  sound.click();
  toast('EVA DEPLOYED — BATTLE SUIT ONLINE · O₂ FINITE', '#ffb347', 3500);
}
function enterTank() {
  game.mode = 'tank'; P.mining = false; beam.visible = false; rightDown = false;
  game.controlsTimer = 6.0;
  sound.click();
  toast('WARDEN SEALED — O₂ RECYCLER ACTIVE', '#8fe9ff', 3000);
}
function toggleVehicle() {
  if (game.mode === 'tank') {
    if (T.speed < 14) bailOut();
    else toast('SLOW DOWN TO DEPLOY EVA', '#ff5a4a', 2000);
  } else if (P.pos.distanceTo(T.pos) < 12) {
    enterTank();
  }
}

/* ================================================================ physics */
function stepTank(dt, c) {
  const { pos, vel } = T;
  const gh = heightAt(pos.x, pos.z);
  normalAt(pos.x, pos.z, _n, 4);
  const dn = (pos.y - gh) * _n.y;
  const H = HOVER + 0.07 * Math.sin(time * 1.9);
  const f = clamp((2 * H - dn) / H, 0, 1);
  T.f = f;
  T.throttleInput = c.throttle;
  T.strafeInput = c.strafe;

  // Arcade spaceship steering: hull smoothly aligns directly to mouse aimYaw
  if (c.active) {
    const diff = angleDiff(T.yaw, aimYaw);
    T.yaw += diff * Math.min(1, 9.5 * dt);
  }

  _f.set(Math.sin(T.yaw), 0, Math.cos(T.yaw)); _f.addScaledVector(T.up, -_f.dot(T.up)).normalize();
  _l.crossVectors(T.up, _f);

  _a.set(0, -GRAV, 0);
  if (f > 0) {
    const vn = vel.dot(_n);
    const k = Math.min(64, f * (GRAV + 20 * Math.max(H - dn, 0) - 3.6 * vn));
    _a.addScaledVector(_n, k);
  }
  // Responsive arcade hover thrust & strafing
  const ctrl = 0.25 + 0.75 * f;
  _a.addScaledVector(_f, c.throttle * (c.throttle > 0 ? 28 : 19) * ctrl);
  _a.addScaledVector(_l, c.strafe * 22 * ctrl);
  const vf = vel.dot(_f), vl = vel.dot(_l);
  _a.addScaledVector(_f, -vf * (0.85 * f + 0.03));
  _a.addScaledVector(_l, -vl * (1.35 * f + 0.03));

  T.jetting = false;
  if (c.jet && T.jet > 0.01) {
    _u.copy(WORLD_UP).lerp(_n, 0.15).normalize();
    _a.addScaledVector(_u, 13.8);
    T.jet = Math.max(0, T.jet - 0.28 * dt);
    T.jetDelay = 0.85;
    T.jetting = true;
  } else {
    T.jetDelay -= dt;
    if (T.jetDelay <= 0) T.jet = Math.min(1, T.jet + (f > 0.5 ? 0.28 : 0.08) * dt);
  }

  vel.addScaledVector(_a, dt); pos.addScaledVector(vel, dt);

  // hard floor
  const gh2 = heightAt(pos.x, pos.z), minY = gh2 + 1.0;
  if (pos.y < minY) { pos.y = minY; if (vel.y < 0) { if (vel.y < -12) game.shake = Math.max(game.shake, 0.45); vel.y *= -0.1; } }
  const lim = HALF - 30;
  if (Math.abs(pos.x) > lim) { pos.x = clamp(pos.x, -lim, lim); vel.x = 0; }
  if (Math.abs(pos.z) > lim) { pos.z = clamp(pos.z, -lim, lim); vel.z = 0; }

  const target = f > 0.25 ? _n : WORLD_UP;
  T.up.lerp(target, 1 - Math.exp(-(f > 0.25 ? 5.5 : 1.5) * dt)).normalize();
  _f.set(Math.sin(T.yaw), 0, Math.cos(T.yaw)); _f.addScaledVector(T.up, -_f.dot(T.up)).normalize();
  _l.crossVectors(T.up, _f);
  _m.makeBasis(_l, T.up, _f); T.quat.setFromRotationMatrix(_m);
  T.speed = Math.hypot(vel.x, vel.z);

  // Smooth arcade banking/pitching feel on hull mesh
  T.bankRoll = lerp(T.bankRoll, -c.strafe * 0.16, Math.min(1, 7 * dt));
  T.bankPitch = lerp(T.bankPitch, c.throttle * 0.06, Math.min(1, 6 * dt));

  // realistic billowing regolith dust plumes from hover pads & jump jets
  const rate = (f > 0.35 ? 10 + T.speed * 6.5 : 0) + (T.jetting ? 110 : 0);
  T.dustAcc += rate * dt;
  while (T.dustAcc >= 1) {
    T.dustAcc -= 1;
    const a = Math.random() * 6.283, r = 1.6 + Math.random() * 2.4;
    const x = pos.x + Math.cos(a) * r, z = pos.z + Math.sin(a) * r;
    const sp = 2.5 + Math.random() * (T.jetting ? 12 : 5.5);
    dust.emit(
      x, heightAt(x, z) + 0.2, z,
      Math.cos(a) * sp + vel.x * 0.35, 0.8 + Math.random() * (T.jetting ? 4.5 : 1.8), Math.sin(a) * sp + vel.z * 0.35,
      2.2 + Math.random() * 2.4, 1.4 + Math.random() * 1.8,
      0.56, 0.60, 0.68, 0.34
    );
  }
}

function stepFoot(dt) {
  normalAt(P.pos.x, P.pos.z, _n, 1.5);
  P.running = !!(keys.has('ShiftLeft') || keys.has('ShiftRight')) && P.grounded && !rightDown;
  const speed = rightDown ? 2.1 : (P.running ? 6.2 : 3.3);
  _f.set(Math.sin(aimYaw), 0, Math.cos(aimYaw)); leftOf(aimYaw, _l);
  const kz = key('KeyW') - key('KeyS'), kx = key('KeyA') - key('KeyD');
  _a.set(0, 0, 0).addScaledVector(_f, kz).addScaledVector(_l, kx);
  if (_a.lengthSq() > 1) _a.normalize();
  _a.multiplyScalar(speed);
  const steep = _n.y < 0.62;
  const rate = P.grounded ? 10 : 1.8;
  P.vel.x += (_a.x - P.vel.x) * Math.min(1, rate * dt); P.vel.z += (_a.z - P.vel.z) * Math.min(1, rate * dt);
  if (P.grounded && steep) { P.vel.x += _n.x * 6 * dt; P.vel.z += _n.z * 6 * dt; }
  P.vel.y -= GRAV * dt;

  P.jetting = false;
  if (keys.has('Space')) {
    if (P.grounded) { P.vel.y = 5.6; P.grounded = false; }
    else if (P.jet > 0.01) { P.vel.y += 9.8 * dt; P.jet = Math.max(0, P.jet - 0.34 * dt); P.jetDelay = 0.85; P.jetting = true; }
  }
  if (!P.jetting) { P.jetDelay -= dt; if (P.jetDelay <= 0) P.jet = Math.min(1, P.jet + (P.grounded ? 0.32 : 0.06) * dt); }

  P.pos.addScaledVector(P.vel, dt);
  const g2 = heightAt(P.pos.x, P.pos.z);
  if (P.pos.y <= g2) { if (P.vel.y < -8) game.shake = Math.max(game.shake, 0.25); P.pos.y = g2; P.vel.y = Math.max(P.vel.y, 0); P.grounded = true; }
  else if (P.pos.y > g2 + 0.12) P.grounded = false;
  const lim = HALF - 30; P.pos.x = clamp(P.pos.x, -lim, lim); P.pos.z = clamp(P.pos.z, -lim, lim);
  P.yaw = aimYaw;

  // Walk animation phase
  const horiz = Math.hypot(P.vel.x, P.vel.z);
  if (P.grounded && horiz > 0.3) P.walkCycle += dt * (2.6 + horiz * 1.15);

  // Laser energy recharge
  P.laserCooldown = Math.max(0, P.laserCooldown - dt);
  P.laserEnergy = Math.min(1, P.laserEnergy + dt * 0.28);
  P.recoil = Math.max(0, P.recoil - dt * 6.5);

  // Suit O2
  const exert = P.running ? 1.7 : (horiz > 0.5 ? 1.2 : 1) * (P.jetting ? 1.35 : 1);
  P.o2 = Math.max(0, P.o2 - dt / O2_SECONDS * exert);
  if (P.o2 <= 0) {
    game.suffocate += dt;
    if (game.suffocate > 5 && !game.respawn) { game.respawn = 1; toast('SUIT O₂ DEPLETED — EMERGENCY RECOVERY', '#ff5a4a', 5000); }
  } else game.suffocate = 0;

  if (P.grounded && horiz > 1.2 && Math.random() < dt * 14) {
    dust.emit(P.pos.x, g2 + 0.05, P.pos.z, (Math.random() - 0.5) * 1.5, 0.8 + Math.random() * 1.2, (Math.random() - 0.5) * 1.5, 1.6, 0.18, 0.45, 0.49, 0.55, 0.4);
  }
  if (P.jetting) {
    for (let i = 0; i < 3; i++) sparks.emit(P.pos.x, P.pos.y + 0.9, P.pos.z, (Math.random() - 0.5) * 1.8, -6 - Math.random() * 3, (Math.random() - 0.5) * 1.8, 0.45, 0.3, 0.5, 1.4, 2.5, 0.8);
  }
}

/* ================================================================ weapons */
const _mz = new V3(), _dir = new V3();
function aimDir(out) {
  const cp = Math.cos(aimPitch);
  return out.set(Math.sin(aimYaw) * cp, Math.sin(aimPitch), Math.cos(aimYaw) * cp);
}

function fireShell() {
  if (T.reload > 0 || T.ammo <= 0) return;
  T.ammo--; T.reload = RELOAD;
  const isLeft = T.nextBarrel === 0;
  T.nextBarrel = 1 - T.nextBarrel;
  if (isLeft) T.recoilL = 1; else T.recoilR = 1;
  (isLeft ? tank.cannonL.muzzle : tank.cannonR.muzzle).getWorldPosition(_mz);
  aimDir(_dir);
  // Converge left/right cannon slightly toward crosshair aim point at 180m
  const converge = camera.position.clone().addScaledVector(_dir, 180).sub(_mz).normalize();
  const mesh = new THREE.Mesh(shellGeo, shellMat);
  mesh.position.copy(_mz); scene.add(mesh);
  shells.push({ mesh, pos: _mz.clone(), vel: converge.clone().multiplyScalar(MUZZLE_SPEED).add(T.vel), age: 0 });
  T.vel.addScaledVector(converge, -0.75);
  game.shake = Math.max(game.shake, 0.28); sound.fire();
  for (let i = 0; i < 36; i++) {
    const s = 10 + Math.random() * 30;
    sparks.emit(_mz.x, _mz.y, _mz.z, converge.x * s + (Math.random() - 0.5) * 8, converge.y * s + (Math.random() - 0.5) * 8, converge.z * s + (Math.random() - 0.5) * 8, 0.32 + Math.random() * 0.35, 0.48, 2.5, 1.8, 0.9, 1);
  }
  addFlash(_mz, 3.6, 0.1, 1.8);
}

function fireLaser() {
  if (P.laserCooldown > 0 || P.laserEnergy < 0.08) return;
  P.laserCooldown = 0.16;
  P.laserEnergy = Math.max(0, P.laserEnergy - 0.09);
  P.recoil = 1;
  game.shake = Math.max(game.shake, 0.08);
  sound.laser();

  // Compute exact aim point along camera ray so 1st-person & 3rd-person shots converge on the crosshair
  aimDir(_dir);
  const aimPoint = camera.position.clone().addScaledVector(_dir, 260);
  if (game.thirdPerson) {
    suit.muzzle3p.getWorldPosition(_mz);
  } else {
    viewmodel.muzzle.getWorldPosition(_mz);
  }
  const boltDir = aimPoint.sub(_mz).normalize();
  const mesh = new THREE.Mesh(laserGeo, laserMat);
  mesh.position.copy(_mz);
  mesh.lookAt(_mz.x + boltDir.x, _mz.y + boltDir.y, _mz.z + boltDir.z);
  scene.add(mesh);
  lasers.push({ mesh, pos: _mz.clone(), vel: boltDir.multiplyScalar(220), age: 0 });
  addFlash(_mz, 0.85, 0.05, 1.3);
}

function addFlash(p, size, life, intensity = 1.5) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: new THREE.Color().setScalar(intensity) }));
  s.position.copy(p); s.scale.setScalar(size); scene.add(s);
  flashes.push({ s, life, life0: life, size });
}

function explode(p, radius = 12, dmg = 110) {
  normalAt(p.x, p.z, _n, 2);
  const ref = game.mode === 'tank' ? T.pos : P.pos, dist = ref.distanceTo(p);
  addFlash(p, 28, 0.32, 1.75);
  flashLight.position.copy(p).addScaledVector(_n, 4); flashLight.userData.t = 0.5; flashLight.intensity = 3200;
  for (let i = 0; i < 200; i++) {
    const a = Math.random() * 6.283, e = Math.random() * 1.25, s = 6 + Math.random() * 38;
    sparks.emit(p.x, p.y + 0.5, p.z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s * 0.9 + 4, Math.sin(a) * Math.cos(e) * s, 0.7 + Math.random() * 1.5, 0.3 + Math.random() * 0.5, 2.6, 1.5 + Math.random() * 0.6, 0.6, 1);
  }
  for (let i = 0; i < 320; i++) {
    const a = Math.random() * 6.283, e = 0.15 + Math.random() * 1.2, s = 4 + Math.random() * 22;
    dust.emit(p.x, p.y + 0.3, p.z, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s + 3, Math.sin(a) * Math.cos(e) * s, 3 + Math.random() * 5.5, 0.5 + Math.random() * 1.5, 0.46, 0.5, 0.57, 0.6);
  }
  // Scorch mark on terrain
  if (Math.abs(p.y - heightAt(p.x, p.z)) < 4) {
    let sc = scorches[scorchI];
    if (!sc) { sc = new THREE.Mesh(scorchGeo, scorchMat); sc.renderOrder = 2; scene.add(sc); scorches[scorchI] = sc; }
    scorchI = (scorchI + 1) % 64;
    sc.scale.setScalar(4 + Math.random() * 2.5);
    sc.position.copy(p).addScaledVector(_n, 0.12);
    sc.quaternion.setFromUnitVectors(new V3(0, 0, 1), _n);
  }
  // Splash damage to destructible targets & drones
  if (dmg > 0) {
    for (const t of scenario.targets) {
      if (!t.alive) continue;
      const td = t.pos.distanceTo(p);
      if (td < radius + t.radius) {
        game.hitMarker = 0.28;
        sound.hitConfirm();
        scenario.damageTarget(t, dmg * (1 - td / (radius + t.radius + 4)), (dead) => {
          explode(dead.pos, 6, 0);
        });
      }
    }
  }
  game.shake = Math.max(game.shake, clamp(1.1 - dist / 240, 0, 1));
  sound.impact(dist);
}

function stepShells(dt) {
  for (let i = shells.length - 1; i >= 0; i--) {
    const s = shells[i]; s.age += dt;
    const sub = 4, h = dt / sub; let hit = false;
    for (let k = 0; k < sub; k++) {
      const prev = s.pos.clone();
      s.vel.y -= GRAV * h; s.pos.addScaledVector(s.vel, h);
      // Direct target collision
      for (const t of scenario.targets) {
        if (t.alive && s.pos.distanceTo(t.pos) < t.radius + 0.9) { hit = true; break; }
      }
      if (hit) break;
      const gy = heightAt(s.pos.x, s.pos.z);
      if (s.pos.y < gy) {
        const t = clamp((prev.y - heightAt(prev.x, prev.z)) / ((prev.y - heightAt(prev.x, prev.z)) - (s.pos.y - gy) + 1e-6), 0, 1);
        s.pos.lerpVectors(prev, s.pos, t); s.pos.y = heightAt(s.pos.x, s.pos.z);
        hit = true; break;
      }
      sparks.emit(s.pos.x, s.pos.y, s.pos.z, 0, 0, 0, 0.85, 0.4, 2.2, 1.2, 0.5, 0.9);
    }
    s.mesh.position.copy(s.pos);
    s.mesh.lookAt(s.pos.x + s.vel.x, s.pos.y + s.vel.y, s.pos.z + s.vel.z);
    if (hit || s.age > 120 || Math.abs(s.pos.x) > HALF + 100 || Math.abs(s.pos.z) > HALF + 100) {
      if (hit) explode(s.pos, 13, 110);
      scene.remove(s.mesh); shells.splice(i, 1);
    }
  }
}

function stepLasers(dt) {
  for (let i = lasers.length - 1; i >= 0; i--) {
    const b = lasers[i]; b.age += dt;
    const sub = 3, h = dt / sub; let hit = false;
    for (let k = 0; k < sub; k++) {
      b.pos.addScaledVector(b.vel, h);
      // Hit targets / drones
      for (const t of scenario.targets) {
        if (!t.alive) continue;
        if (b.pos.distanceTo(t.pos) < t.radius + 0.7) {
          hit = true;
          game.hitMarker = 0.25;
          sound.hitConfirm();
          for (let j = 0; j < 22; j++) {
            sparks.emit(b.pos.x, b.pos.y, b.pos.z, (Math.random() - 0.5) * 16, Math.random() * 12, (Math.random() - 0.5) * 16, 0.45, 0.3, 0.5, 2.2, 3.0, 1);
          }
          scenario.damageTarget(t, 32, (dead) => { explode(dead.pos, 6, 0); });
          break;
        }
      }
      if (hit) break;
      // Hit Lumenite crystals (fracture-harvesting with laser!)
      for (const d of deposits) {
        if (d.amount <= 0) continue;
        if (Math.hypot(b.pos.x - d.x, b.pos.z - d.z) < 3.6 && Math.abs(b.pos.y - (d.y + 2.2)) < 3.6) {
          hit = true;
          const take = Math.min(d.amount, 4);
          d.amount -= take; game.lumen += take;
          d.group.scale.setScalar(0.3 + 0.7 * (d.amount / d.max));
          for (let j = 0; j < 18; j++) sparks.emit(b.pos.x, b.pos.y, b.pos.z, (Math.random() - 0.5) * 10, Math.random() * 8, (Math.random() - 0.5) * 10, 0.5, 0.25, 0.4, 2.0, 2.8, 1);
          if (d.amount <= 0) { scene.remove(d.group); toast('DEPOSIT DEPLETED', '#8fe9ff'); }
          break;
        }
      }
      if (hit) break;
      // Terrain hit
      const gy = heightAt(b.pos.x, b.pos.z);
      if (b.pos.y < gy) {
        hit = true;
        for (let j = 0; j < 14; j++) sparks.emit(b.pos.x, gy + 0.1, b.pos.z, (Math.random() - 0.5) * 8, 2 + Math.random() * 6, (Math.random() - 0.5) * 8, 0.4, 0.22, 0.6, 2.2, 3.0, 1);
        break;
      }
    }
    b.mesh.position.copy(b.pos);
    if (hit || b.age > 2.2) {
      scene.remove(b.mesh); lasers.splice(i, 1);
    }
  }
}

/* ---- mining beam ([E] near crystals) */
function stepMining(dt) {
  P.mining = false; beam.visible = false;
  if (game.mode !== 'foot' || !keys.has('KeyE')) return;
  const org = camera.position;
  aimDir(_dir);
  let best = null, bt = 36;
  for (const d of deposits) {
    if (d.amount <= 0) continue;
    _a.set(d.x, d.y + 2.2, d.z).sub(org);
    const t = _a.dot(_dir); if (t < 0 || t > bt) continue;
    const closest = _a.addScaledVector(_dir, -t).length();
    if (closest < 4.0 * d.group.scale.x) { best = d; bt = t; }
  }
  if (!best) return;
  P.mining = true;
  const take = Math.min(best.amount, 9 * dt);
  best.amount -= take; game.lumen += take;
  best.group.scale.setScalar(0.3 + 0.7 * (best.amount / best.max));
  _a.copy(org).addScaledVector(_dir, bt);
  const hand = game.thirdPerson ? suit.muzzle3p.getWorldPosition(_u) : viewmodel.muzzle.getWorldPosition(_u);
  beam.visible = true; beam.position.copy(hand).add(_a).multiplyScalar(0.5); beam.lookAt(_a);
  beam.scale.set(1 + Math.random() * 0.5, 1 + Math.random() * 0.5, hand.distanceTo(_a));
  for (let i = 0; i < 3; i++) sparks.emit(_a.x, _a.y, _a.z, (Math.random() - 0.5) * 6, Math.random() * 6, (Math.random() - 0.5) * 6, 0.55, 0.25, 0.4, 1.8, 2.4, 1);
  if (best.amount <= 0) { scene.remove(best.group); toast('DEPOSIT DEPLETED', '#8fe9ff'); }
}

/* ================================================================ camera & models */
let shakeT = 0;
const cabPrevVel = new V3(), cabOff = new V3(), cabRot = new V3();
let cabPrevYaw = START_YAW;
function updateCamera(dt) {
  game.shake = Math.max(0, game.shake - dt * 1.8); shakeT += dt;
  const wantAds = game.mode === 'foot' && rightDown;
  game.adsBlend = lerp(game.adsBlend, wantAds ? 1 : 0, Math.min(1, 14 * dt));

  // Dynamic FOV: zooms smoothly for Red Dot Sight
  const targetFov = game.mode === 'foot' ? lerp(72, 38, game.adsBlend) : 72;
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov = targetFov;
    camera.updateProjectionMatrix();
  }

  aimDir(_dir);
  leftOf(aimYaw, _l);

  if (game.mode === 'tank') {
    if (!game.thirdPerson) {
      _u.copy(tank.camOffset).applyQuaternion(T.quat);
      camera.position.copy(T.pos).add(_u);
    } else {
      // Smooth 3rd-person chase camera behind the Warden hover tank
      const dist = 14.5, upOff = 5.4;
      camera.position.copy(T.pos).addScaledVector(_dir, -dist);
      camera.position.y += upOff;
      const minCamY = heightAt(camera.position.x, camera.position.z) + 1.6;
      if (camera.position.y < minCamY) camera.position.y = minCamY;
    }
  } else {
    if (!game.thirdPerson) {
      camera.position.copy(P.pos).add(_u.set(0, 1.72, 0));
    } else {
      // Over-the-right-shoulder Halo-style 3rd-person camera (tightens on Red Dot Zoom)
      const dist = lerp(4.2, 2.1, game.adsBlend);
      const shoulder = lerp(0.85, 0.62, game.adsBlend);
      const upOff = lerp(2.15, 1.85, game.adsBlend);
      camera.position.copy(P.pos)
        .addScaledVector(_dir, -dist)
        .addScaledVector(_l, -shoulder);
      camera.position.y += upOff;
      const minCamY = heightAt(camera.position.x, camera.position.z) + 0.7;
      if (camera.position.y < minCamY) camera.position.y = minCamY;
    }
  }

  camera.rotation.order = 'YXZ';
  const sh = game.shake * game.shake;
  camera.rotation.set(
    aimPitch + Math.sin(shakeT * 61) * 0.012 * sh,
    aimYaw + Math.PI + Math.sin(shakeT * 53) * 0.012 * sh,
    Math.sin(shakeT * 47) * 0.01 * sh
  );
  camera.position.x += Math.sin(shakeT * 71) * 0.05 * sh;
  camera.position.y += Math.sin(shakeT * 83) * 0.05 * sh;

  // Update 1st-person Laser Carbine viewmodel (Halo-style on right side, stays in frame on zoom)
  viewmodel.root.visible = game.mode === 'foot' && !game.thirdPerson;
  if (viewmodel.root.visible) {
    const bob = P.grounded ? Math.sin(P.walkCycle * 2) * 0.007 * Math.min(1, Math.hypot(P.vel.x, P.vel.z) / 3) * (1 - game.adsBlend * 0.75) : 0;
    const vx = lerp(0.35, 0.145, game.adsBlend);
    const vy = lerp(-0.22, -0.155, game.adsBlend) + bob;
    const vz = lerp(-0.50, -0.56, game.adsBlend) + P.recoil * 0.04;
    viewmodel.root.position.set(vx, vy, vz);
    viewmodel.root.rotation.set(P.recoil * 0.035, 0.04, 0);
  }

  // Update 3D Tank Cockpit Interior + Inertial G-Force Parallax (Battlezone 98 Redux feel!)
  cockpit.root.visible = game.mode === 'tank' && !game.thirdPerson;
  if (cockpit.root.visible) {
    // Track actual forward/lateral acceleration & yaw turn velocity for true pilot-in-seat inertia
    const invDt = dt > 0.0001 ? 1 / dt : 0;
    const dvx = (T.vel.x - cabPrevVel.x) * invDt;
    const dvy = (T.vel.y - cabPrevVel.y) * invDt;
    const dvz = (T.vel.z - cabPrevVel.z) * invDt;
    cabPrevVel.copy(T.vel);

    _f.set(Math.sin(T.yaw), 0, Math.cos(T.yaw));
    leftOf(T.yaw, _l);
    const accelFwd = clamp(dvx * _f.x + dvz * _f.z, -24, 24);
    const accelLeft = clamp(dvx * _l.x + dvz * _l.z, -24, 24);
    const yawRate = clamp(angleDiff(cabPrevYaw, aimYaw) * invDt, -4.5, 4.5);
    cabPrevYaw = aimYaw;

    // Target inertial offsets:
    // - Accelerating forward pushes pilot head back -> see more of bottom dash & upper struts until speed stabilizes!
    // - Strafing left or turning left shifts cockpit left -> see more of the RIGHT side of the cockpit!
    const tgtX = clamp(-accelLeft * 0.0038 - yawRate * 0.038 - T.strafeInput * 0.032, -0.14, 0.14);
    const tgtY = clamp(accelFwd * 0.0024 - dvy * 0.003 + T.throttleInput * 0.018, -0.08, 0.085);
    const tgtZ = clamp(-accelFwd * 0.0032 - T.throttleInput * 0.022, -0.09, 0.07);
    const tgtRoll = clamp(accelLeft * 0.0028 + yawRate * 0.03 + T.strafeInput * 0.035, -0.09, 0.09);
    const tgtYaw = clamp(yawRate * 0.045 + T.strafeInput * 0.025, -0.11, 0.11);
    const tgtPitch = clamp(-accelFwd * 0.0018 - dvy * 0.002, -0.055, 0.055);

    const k = Math.min(1, 7.5 * Math.max(dt, 0.016));
    cabOff.x = lerp(cabOff.x, tgtX, k);
    cabOff.y = lerp(cabOff.y, tgtY, k);
    cabOff.z = lerp(cabOff.z, tgtZ, k);
    cabRot.x = lerp(cabRot.x, tgtPitch, k);
    cabRot.y = lerp(cabRot.y, tgtYaw, k);
    cabRot.z = lerp(cabRot.z, tgtRoll, k);

    cockpit.rig.position.set(cabOff.x, cabOff.y, cabOff.z);
    cockpit.rig.rotation.set(cabRot.x, cabRot.y, cabRot.z);
  }
}

function updateModels(dt) {
  // --- Tank model
  tank.root.position.copy(T.pos);
  tank.root.quaternion.copy(T.quat);
  tank.body.rotation.set(T.bankPitch, 0, T.bankRoll);
  tank.canopyGroup.visible = !tank.hasGlb && (game.thirdPerson || game.mode !== 'tank');
  // Twin side-mounted rail cannons pitch smoothly with aimPitch + slight toe-in & independent recoil
  const pitch = -clamp(aimPitch, -0.45, 0.85);
  tank.cannonL.pivot.rotation.set(pitch, -0.02, 0);
  tank.cannonR.pivot.rotation.set(pitch, 0.02, 0);
  T.recoilL = Math.max(0, T.recoilL - dt * 4.2);
  T.recoilR = Math.max(0, T.recoilR - dt * 4.2);
  tank.cannonL.gun.position.z = -T.recoilL * 0.85;
  tank.cannonR.gun.position.z = -T.recoilR * 0.85;

  for (const f of tank.flames) {
    f.visible = T.jetting;
    f.scale.set(0.75 + Math.random() * 0.35, 0.85 + Math.random() * 0.5, 0.75 + Math.random() * 0.35);
  }
  const boosting = game.mode === 'tank' && T.throttleInput > 0.1;
  for (const bf of tank.boostFlames) {
    bf.visible = boosting;
    bf.scale.set(0.8 + Math.random() * 0.3, 0.8 + Math.random() * 0.3, 0.7 + Math.random() * 0.7);
  }
  const pulse = 0.55 + 0.25 * Math.sin(time * 6) + (T.jetting ? 0.4 : 0);
  tank.glows.forEach((g) => { g.material.opacity = pulse * (0.4 + 0.6 * T.f); });
  tank.turbines.forEach((tb) => { tb.rotation.y += dt * (8 + T.speed * 0.5); });
  tank.underLight.intensity = 55 * (0.4 + 0.6 * T.f) + (T.jetting ? 140 : 0);

  // --- Battle Suit model (visible when on foot in 3rd person)
  suit.root.visible = game.mode === 'foot' && game.thirdPerson;
  if (suit.root.visible) {
    suit.root.position.copy(P.pos);
    suit.root.rotation.y = P.yaw;
    const horiz = Math.hypot(P.vel.x, P.vel.z);
    if (suit.mixer && suit.actions) {
      const next = !P.grounded ? suit.actions.jump : horiz > 0.6 ? suit.actions.walk : suit.actions.idle;
      if (next !== suit.activeAction) {
        next.reset().fadeIn(0.18).play();
        if (suit.activeAction) suit.activeAction.fadeOut(0.18);
        suit.activeAction = next;
      }
      suit.mixer.update(dt);
    } else if (suit.hasGlb && suit.glbModel) {
      // Subtle stride bob & forward lean for unrigged static GLB until skeletal animation is added
      const moveAmt = Math.min(1, horiz / 5);
      const baseY = suit.glbBaseY ?? 0;
      suit.glbModel.position.y = baseY + (P.grounded ? Math.abs(Math.sin(P.walkCycle)) * 0.06 * moveAmt : 0.04);
      suit.glbModel.rotation.x = P.grounded ? moveAmt * 0.08 : -0.1;
    } else {
      const swing = P.grounded ? Math.sin(P.walkCycle) * Math.min(0.65, horiz * 0.14) : 0.25;
      suit.legL.rotation.x = swing;
      suit.legR.rotation.x = -swing;
      suit.armL.rotation.x = -swing * 0.5 - 0.35;
      suit.armR.rotation.x = -0.9 - aimPitch * 0.7;
      suit.gunPivot.rotation.x = -aimPitch;
      suit.head.rotation.x = -aimPitch * 0.6;
    }
    for (const fl of suit.flames) {
      fl.visible = P.jetting;
      fl.scale.set(0.8 + Math.random() * 0.3, 0.7 + Math.random() * 0.6, 0.8 + Math.random() * 0.3);
    }
  }
}

const _lightRef = new V3(), _right = new V3(), _up2 = new V3();
function updateSun() {
  const ref = game.mode === 'tank' ? T.pos : P.pos;
  _right.crossVectors(WORLD_UP, sunDir).normalize(); _up2.crossVectors(sunDir, _right).normalize();
  const texel = (SH * 2) / 4096;
  const px = Math.round(ref.dot(_right) / texel) * texel, py = Math.round(ref.dot(_up2) / texel) * texel;
  _lightRef.copy(_right).multiplyScalar(px).addScaledVector(_up2, py).addScaledVector(sunDir, ref.dot(sunDir));
  sun.target.position.copy(_lightRef); sun.position.copy(_lightRef).addScaledVector(sunDir, 900);
  sun.target.updateMatrixWorld();
  sky.group.position.copy(camera.position);
  sky.group.updateMatrixWorld();
}

/* ================================================================ HUD projection */
const _p = new V3(), _mz2 = new V3();
function project(v) {
  _p.copy(v).project(camera);
  return _p.z < 1 && Math.abs(_p.x) < 1.05 && Math.abs(_p.y) < 1.05 ? [(_p.x + 1) / 2, (1 - _p.y) / 2] : null;
}

function trajectory() {
  tank.cannonL.muzzle.getWorldPosition(_mz);
  tank.cannonR.muzzle.getWorldPosition(_mz2);
  _mz.add(_mz2).multiplyScalar(0.5);
  aimDir(_dir);
  const pos = _mz.clone(), vel = _dir.clone().multiplyScalar(MUZZLE_SPEED).add(T.vel);
  const dots = []; let pip = null, range = 0, tof = 0, t = 0;
  const dt = 0.2;
  for (let i = 0; i < 600; i++) {
    const prev = pos.clone();
    vel.y -= GRAV * dt; pos.addScaledVector(vel, dt); t += dt;
    const gy = heightAt(pos.x, pos.z);
    if (pos.y < gy) {
      const a = prev.y - heightAt(prev.x, prev.z), b = a - (pos.y - gy), k = clamp(a / (b || 1), 0, 1);
      pos.lerpVectors(prev, pos, k); pos.y = heightAt(pos.x, pos.z);
      tof = t - dt + dt * k; pip = project(pos); range = pos.distanceTo(_mz); break;
    }
    if (i % 5 === 0 && i < 100) { const s = project(pos); if (s) dots.push(s); }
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
  const cy = heightAt(ref.x, ref.z);
  const rel = (x, z, wy) => {
    const gy = heightAt(x, z);
    return {
      f: (x - ref.x) * s + (z - ref.z) * c,
      l: (x - ref.x) * c - (z - ref.z) * s,
      y: (wy !== undefined ? wy : gy) - cy,
      gy: gy - cy,
    };
  };
  for (const d of deposits) if (d.amount > 0) blips.push({ ...rel(d.x, d.z, d.y + 2), color: '#55f5ff', size: 4.2, shape: 'diamond' });
  for (const t of scenario.targets) if (t.alive) blips.push({ ...rel(t.pos.x, t.pos.z, t.pos.y), color: t.kind === 'drone' ? '#ff4438' : '#3dff70', size: 4.8, shape: t.kind === 'drone' ? 'circle' : 'square' });
  blips.push({ ...rel(ark.group.position.x, ark.group.position.z, ark.group.position.y), color: '#d8e4ec', size: 5.5, shape: 'square' });
  if (!tank_) blips.push({ ...rel(T.pos.x, T.pos.z, T.pos.y), color: '#ffb347', size: 5.5, shape: 'diamond' });
  if (game.customTarget) blips.push({ ...rel(game.customTarget.x, game.customTarget.z, game.customTarget.y), color: '#ff66e8', size: 6.2, shape: 'diamond' });

  // Project live enemy/destructible targets for tactical HUD brackets
  const hudTargets = [];
  for (const t of scenario.targets) {
    if (!t.alive) continue;
    const screen = project(t.pos);
    if (screen) hudTargets.push({ kind: t.kind, label: t.label, hp: t.hp, maxHp: t.maxHp, dist: ref.distanceTo(t.pos), screen });
  }

  // Objective & 3D waypoint projection (detects new objective to trigger flash + auto-fade!)
  const objRaw = scenario.getObjective(deposits, ref);
  let obj = null;
  if (objRaw) {
    const keyStr = `${objRaw.step}:${objRaw.title}`;
    if (keyStr !== game.lastObjKey) {
      game.lastObjKey = keyStr;
      game.objFlash = 1.4;
      game.objTimer = 9.0;
    }
    obj = {
      ...objRaw,
      dist: objRaw.pos ? ref.distanceTo(objRaw.pos) : 0,
      screen: objRaw.pos ? project(objRaw.pos) : null,
    };
  }

  // Custom target waypoint set via M Area Map
  let customMarker = null;
  if (game.customTarget) {
    customMarker = {
      pos: game.customTarget,
      dist: ref.distanceTo(game.customTarget),
      screen: project(game.customTarget),
    };
  }

  let prompt = '';
  if (!tank_ && P.pos.distanceTo(T.pos) < 12) prompt = '[F]  ENTER WARDEN MK-II';
  else if (!tank_ && !P.mining) {
    const near = deposits.some((d) => d.amount > 0 && Math.hypot(d.x - P.pos.x, d.z - P.pos.z) < 30);
    if (near) prompt = 'HOLD [E] TO MINE LUMENITE  (OR SHOOT CRYSTALS)';
  }

  const agl = (tank_ ? T.pos.y : P.pos.y) - cy;
  const controlsAlpha = clamp(game.controlsTimer / 1.8, 0, 1);
  const objAlpha = clamp(game.objTimer / 1.8, 0, 1);

  return {
    w, h, mode: game.mode, thirdPerson: game.thirdPerson, threatVision: game.threatVision,
    ads: game.mode === 'foot' && game.adsBlend > 0.45,
    time, heading, speed: tank_ ? T.speed : Math.hypot(P.vel.x, P.vel.z), agl,
    jet: tank_ ? T.jet : P.jet, o2: P.o2, ammo: T.ammo, reload: Math.max(0, T.reload / RELOAD),
    laserEnergy: P.laserEnergy, hitMarker: game.hitMarker,
    lumen: game.lumen, blips, radarRange: 420,
    radar3d: { cx: ref.x, cz: ref.z, cy, yaw: aimYaw, heightAt },
    prompt, msgs: game.msgs, mining: P.mining,
    fade: game.fade, locked: locked || NOLOCK || game.mapOpen,
    controlsAlpha, objAlpha, objFlash: game.objFlash,
    traj: tank_ ? trajectory() : null,
    targets: hudTargets,
    obj,
    customMarker,
    areaMap: game.mapOpen ? {
      canvas: areaMapCanvas,
      box: mapBox(),
      world: WORLD,
      half: HALF,
      player: { x: ref.x, z: ref.z, yaw: aimYaw },
      tank: { x: T.pos.x, z: T.pos.z },
      ark: { x: ark.group.position.x, z: ark.group.position.z },
      deposits,
      targets: scenario.targets,
      objPos: objRaw?.pos || null,
      customTarget: game.customTarget,
    } : null,
  };
}

/* ================================================================ main loop */
resize();
let lastNow = null;

function frame(now) {
  requestAnimationFrame(frame);
  if (lastNow === null) lastNow = now;
  let dt = clamp((now - lastNow) / 1000, 0, 0.05);
  lastNow = now;
  const active = (locked || NOLOCK) && !game.mapOpen;
  if (!active) dt = 0;
  time += dt;

  if (dt > 0) {
    game.hitMarker = Math.max(0, game.hitMarker - dt);
    game.controlsTimer = Math.max(0, game.controlsTimer - dt);
    game.objTimer = Math.max(0, game.objTimer - dt);
    game.objFlash = Math.max(0, game.objFlash - dt);

    // Clear custom waypoint automatically on arrival
    const refPos = game.mode === 'tank' ? T.pos : P.pos;
    if (game.customTarget && Math.hypot(refPos.x - game.customTarget.x, refPos.z - game.customTarget.z) < 22) {
      game.customTarget = null;
      sound.hitConfirm();
      toast('TARGET WAYPOINT REACHED', '#ff66e8', 3000);
    }

    const tankCtl = game.mode === 'tank'
      ? { active: true, throttle: key('KeyW') - key('KeyS'), strafe: key('KeyA') - key('KeyD'), jet: keys.has('Space') }
      : { active: false, throttle: 0, strafe: 0, jet: false };
    stepTank(dt / 2, tankCtl); stepTank(dt / 2, tankCtl);
    T.reload = Math.max(0, T.reload - dt);

    if (game.mode === 'tank') {
      P.o2 = Math.min(1, P.o2 + dt * 0.35); game.suffocate = 0;
      if (mouseDown) fireShell();
    } else {
      stepFoot(dt);
      if (mouseDown) fireLaser();
      stepMining(dt);
    }

    stepShells(dt);
    stepLasers(dt);
    scenario.update(dt, time, { mode: game.mode, tankPos: T.pos, footPos: P.pos, lumen: game.lumen, toast });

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
    if (flashLight.userData.t > 0) { flashLight.userData.t -= dt; flashLight.intensity = 8500 * Math.max(0, flashLight.userData.t / 0.55) ** 2; }
    else flashLight.intensity = 0;

    const blink = Math.sin(time * 2.2) > 0.75 ? 1 : 0;
    ark.beacon.visible = !!blink; ark.beaconLight.intensity = blink * 260;
    lumeniteMat.emissiveIntensity = 1.5 + 0.35 * Math.sin(time * 1.6);
  }

  updateModels(dt);
  updateCamera(dt);
  updateSun();

  const ref = camera.position;
  deposits.forEach((d) => {
    const near = Math.hypot(d.x - ref.x, d.z - ref.z) < 140 && d.amount > 0;
    d.lights.forEach((l) => (l.visible = near));
  });

  // Render live PiP Infrared/Thermal Visor when on foot in 1st-person
  if (viewmodel.root.visible) {
    scopeCam.position.copy(camera.position);
    scopeCam.quaternion.copy(camera.quaternion);
    scopeCam.fov = lerp(28, 15, game.adsBlend);
    scopeCam.updateProjectionMatrix();
    scopeCam.updateMatrixWorld();

    // Project enemy & target heat signatures into scope UV space
    let hc = 0;
    for (const t of scenario.targets) {
      if (!t.alive || hc >= 8) continue;
      _p.copy(t.pos).project(scopeCam);
      if (_p.z > -1 && _p.z < 1 && Math.abs(_p.x) < 1.1 && Math.abs(_p.y) < 1.1) {
        const dist = camera.position.distanceTo(t.pos);
        const rad = clamp(5.5 / Math.max(18, dist), 0.032, 0.14);
        viewmodel.heatArr[hc].set((_p.x + 1) * 0.5, (_p.y + 1) * 0.5, rad, t.kind === 'drone' ? 1.15 : 0.78);
        hc++;
      }
    }
    viewmodel.visorMat.uniforms.uHeatCount.value = hc;
    viewmodel.visorMat.uniforms.uTime.value = time;

    viewmodel.root.visible = false;
    renderer.setRenderTarget(scopeRT);
    renderer.render(scene, scopeCam);
    renderer.setRenderTarget(null);
    viewmodel.root.visible = true;
  }

  grade.uniforms.uTime.value = time;
  composer.render();

  drawHUD(hg, hudState());
  sound.update(dt, { mode: game.mode, speed: game.mode === 'tank' ? T.speed : 0, jet: game.mode === 'tank' ? T.jetting : P.jetting, o2: P.o2, running: P.running });
}
requestAnimationFrame(frame);

window.__ashfall = {
  T, P, game, deposits, scenario, tank, suit, camera, renderer, scene,
  setAim: (y, p) => { aimYaw = y; aimPitch = p; },
  setRightDown: (v) => { rightDown = v; },
  bailOut, enterTank, fireShell, fireLaser, toggleMap, keys,
};
