import * as THREE from 'three';

const VERT = `
attribute float aSize; attribute vec4 aColor; uniform float uScale; varying vec4 vColor;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = clamp(aSize * uScale / max(-mv.z, 0.1), 0.0, 220.0);
  gl_Position = projectionMatrix * mv;
  vColor = aColor;
}`;
const FRAG = `
varying vec4 vColor;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.12, d);
  if (a < 0.01) discard;
  gl_FragColor = vec4(vColor.rgb, vColor.a * a);
}`;

/** CPU particle pool. In a vacuum particles fly ballistic arcs: gravity only, no drag. */
export class Particles {
  constructor(scene, max, { additive = false, gravity = 1.62, bounce = true } = {}) {
    this.max = max; this.i = 0; this.gravity = gravity; this.bounce = bounce;
    this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max); this.life0 = new Float32Array(max);
    this.size0 = new Float32Array(max); this.col0 = new Float32Array(max * 4);
    this.aSize = new Float32Array(max); this.aColor = new Float32Array(max * 4);
    const g = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.sizeAttr = new THREE.BufferAttribute(this.aSize, 1).setUsage(THREE.DynamicDrawUsage);
    this.colAttr = new THREE.BufferAttribute(this.aColor, 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.posAttr); g.setAttribute('aSize', this.sizeAttr); g.setAttribute('aColor', this.colAttr);
    this.uniforms = { uScale: { value: 800 } };
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    }));
    this.additive = additive;
    this.points.frustumCulled = false; scene.add(this.points);
  }

  emit(x, y, z, vx, vy, vz, life, size, r, g, b, a) {
    const i = this.i; this.i = (i + 1) % this.max;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.life[i] = this.life0[i] = life; this.size0[i] = size;
    this.col0.set([r, g, b, a], i * 4);
  }

  update(dt, heightAt) {
    const { pos, vel, life, life0, size0, col0, aSize, aColor } = this;
    for (let i = 0; i < this.max; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      if (life[i] <= 0) { aSize[i] = 0; continue; }
      const k = i * 3;
      vel[k + 1] -= this.gravity * dt;
      pos[k] += vel[k] * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += vel[k + 2] * dt;
      if (this.bounce) {
        const gy = heightAt(pos[k], pos[k + 2]);
        if (pos[k + 1] < gy) {
          pos[k + 1] = gy + 0.02; vel[k + 1] = Math.abs(vel[k + 1]) * 0.18; vel[k] *= 0.55; vel[k + 2] *= 0.55;
        }
      }
      const t = life[i] / life0[i];
      const fade = Math.min(1, t * 2.5) * Math.min(1, (1 - t) * 12 + 0.15);
      aSize[i] = size0[i] * (this.additive ? 0.35 + 0.65 * t : 1 + (1 - t) * 0.6);
      aColor[i * 4] = col0[i * 4]; aColor[i * 4 + 1] = col0[i * 4 + 1]; aColor[i * 4 + 2] = col0[i * 4 + 2];
      aColor[i * 4 + 3] = col0[i * 4 + 3] * fade;
    }
    this.posAttr.needsUpdate = true; this.sizeAttr.needsUpdate = true; this.colAttr.needsUpdate = true;
  }
}
