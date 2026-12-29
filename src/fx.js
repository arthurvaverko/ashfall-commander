import * as THREE from 'three';

function makeDustCloudTexture(size = 128) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  // Multi-lobe billowing organic regolith dust puff with soft directional shading
  const lobes = [
    [0.50, 0.50, 0.42, 0.45],
    [0.37, 0.44, 0.30, 0.35],
    [0.64, 0.46, 0.28, 0.35],
    [0.48, 0.35, 0.28, 0.32],
    [0.54, 0.62, 0.29, 0.28],
    [0.34, 0.58, 0.24, 0.25],
    [0.66, 0.58, 0.22, 0.25],
  ];
  for (const [lx, ly, lr, la] of lobes) {
    const cx = lx * size, cy = ly * size, r = lr * size;
    const gr = g.createRadialGradient(cx, cy - r * 0.15, r * 0.05, cx, cy, r);
    gr.addColorStop(0, `rgba(255,255,255,${la})`);
    gr.addColorStop(0.55, `rgba(220,226,236,${la * 0.55})`);
    gr.addColorStop(1, 'rgba(180,190,205,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const VERT = `
attribute float aSize;
attribute float aRot;
attribute vec4 aColor;
uniform float uScale;
varying vec4 vColor;
varying float vRot;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = clamp(aSize * uScale / max(-mv.z, 0.1), 0.0, 280.0);
  gl_Position = projectionMatrix * mv;
  vColor = aColor;
  vRot = aRot;
}`;

const FRAG_DUST = `
uniform sampler2D uTex;
varying vec4 vColor;
varying float vRot;
void main(){
  vec2 p = gl_PointCoord - 0.5;
  float s = sin(vRot), c = cos(vRot);
  vec2 ruv = vec2(p.x * c - p.y * s, p.x * s + p.y * c) + 0.5;
  vec4 tex = texture2D(uTex, ruv);
  float a = tex.a * vColor.a;
  if (a < 0.01) discard;
  // Subtle sunlit top / shadowed underside shading on every dust plume
  float shade = mix(0.76, 1.18, clamp(1.0 - gl_PointCoord.y, 0.0, 1.0));
  gl_FragColor = vec4(vColor.rgb * tex.rgb * shade, a);
}`;

const FRAG_SPARK = `
varying vec4 vColor;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float core = smoothstep(0.5, 0.02, d);
  float hot = smoothstep(0.22, 0.0, d);
  if (core < 0.01) discard;
  vec3 col = vColor.rgb * core + vec3(1.0, 0.95, 0.85) * hot * 0.6;
  gl_FragColor = vec4(col, vColor.a * core);
}`;

let dustTex = null;

/** CPU particle pool: volumetric rotated dust plumes + incandescent sparks. */
export class Particles {
  constructor(scene, max, { additive = false, gravity = 3.72, bounce = true } = {}) {
    this.max = max; this.i = 0; this.gravity = gravity; this.bounce = bounce;
    this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max); this.life0 = new Float32Array(max);
    this.size0 = new Float32Array(max); this.col0 = new Float32Array(max * 4);
    this.rot = new Float32Array(max); this.spin = new Float32Array(max);
    this.aSize = new Float32Array(max); this.aColor = new Float32Array(max * 4);

    const g = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.sizeAttr = new THREE.BufferAttribute(this.aSize, 1).setUsage(THREE.DynamicDrawUsage);
    this.rotAttr = new THREE.BufferAttribute(this.rot, 1).setUsage(THREE.DynamicDrawUsage);
    this.colAttr = new THREE.BufferAttribute(this.aColor, 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.posAttr);
    g.setAttribute('aSize', this.sizeAttr);
    g.setAttribute('aRot', this.rotAttr);
    g.setAttribute('aColor', this.colAttr);

    if (!additive && !dustTex) dustTex = makeDustCloudTexture(128);
    this.uniforms = additive ? { uScale: { value: 800 } } : { uScale: { value: 800 }, uTex: { value: dustTex } };
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: additive ? FRAG_SPARK : FRAG_DUST,
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    }));
    this.additive = additive;
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  emit(x, y, z, vx, vy, vz, life, size, r, g, b, a) {
    const i = this.i; this.i = (i + 1) % this.max;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.life[i] = this.life0[i] = life;
    this.size0[i] = size;
    this.rot[i] = Math.random() * 6.283;
    this.spin[i] = (Math.random() - 0.5) * 1.4;
    this.col0.set([r, g, b, a], i * 4);
  }

  update(dt, heightAt) {
    const { pos, vel, life, life0, size0, col0, rot, spin, aSize, aColor } = this;
    for (let i = 0; i < this.max; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      if (life[i] <= 0) { aSize[i] = 0; continue; }
      const k = i * 3;
      // Dust plumes gently decelerate horizontally & billow outward while settling under gravity
      if (!this.additive) {
        const drag = Math.max(0, 1 - 0.65 * dt);
        vel[k] *= drag; vel[k + 2] *= drag;
        vel[k + 1] -= this.gravity * 0.42 * dt;
      } else {
        vel[k + 1] -= this.gravity * dt;
      }
      pos[k] += vel[k] * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += vel[k + 2] * dt;
      rot[i] += spin[i] * dt;
      if (this.bounce) {
        const gy = heightAt(pos[k], pos[k + 2]);
        if (pos[k + 1] < gy + (this.additive ? 0.02 : 0.25)) {
          pos[k + 1] = gy + (this.additive ? 0.02 : 0.25);
          vel[k + 1] = Math.abs(vel[k + 1]) * (this.additive ? 0.2 : 0.08);
          vel[k] *= 0.65; vel[k + 2] *= 0.65;
        }
      }
      const t = life[i] / life0[i]; // 1 -> 0
      const age = 1 - t;
      const fade = Math.min(1, t * 2.2) * Math.min(1, age * 9 + 0.12);
      aSize[i] = size0[i] * (this.additive ? 0.35 + 0.65 * t : 0.85 + age * 2.2);
      aColor[i * 4] = col0[i * 4]; aColor[i * 4 + 1] = col0[i * 4 + 1]; aColor[i * 4 + 2] = col0[i * 4 + 2];
      aColor[i * 4 + 3] = col0[i * 4 + 3] * fade;
    }
    this.posAttr.needsUpdate = true;
    this.sizeAttr.needsUpdate = true;
    this.rotAttr.needsUpdate = true;
    this.colAttr.needsUpdate = true;
  }
}
