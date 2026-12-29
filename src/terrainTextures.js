import * as THREE from 'three';
import { mulberry32 } from './noise.js';

function mkCanvas(size) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  return c;
}

function finalizeTex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function wrapDraw(S, fn) {
  for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) fn(ox, oy);
}

/**
 * Generates 4 distinct tileable AAA procedural terrain textures for tri-planar biome/slope splatting:
 * 1. flat:  Fine lunar regolith dust with soft micro-craters & subtle ejecta ripples
 * 2. slope: Craggy mountain scree / talus gravel & angular fractured stones
 * 3. cliff: Stratified layered basalt cliff rock with sharp horizontal geological strata & cracks
 * 4. basin: Dark obsidian canyon floor & crystalline frosted regolith veins
 */
export function makeTerrainTextures() {
  const S = 512;

  // --- 1. FLAT PLAINS: fine dusty lunar regolith + soft micro-craters + subtle wind/ejecta streaks
  const flat = (() => {
    const c = mkCanvas(S), g = c.getContext('2d'), rnd = mulberry32(101);
    g.fillStyle = '#a8aeb8'; g.fillRect(0, 0, S, S);
    // Soft broad dust mottling
    for (let i = 0; i < 420; i++) {
      const x = rnd() * S, y = rnd() * S, r = 12 + rnd() * 38, v = 135 + (rnd() * 65) | 0;
      wrapDraw(S, (ox, oy) => {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        gr.addColorStop(0, `rgba(${v},${v + 3},${v + 8},0.26)`);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      });
    }
    // Fine dusty sand grain
    for (let i = 0; i < 8500; i++) {
      const x = rnd() * S, y = rnd() * S, r = 0.6 + rnd() * 1.6, v = 105 + (rnd() * 110) | 0;
      g.fillStyle = `rgba(${v},${v + 2},${v + 5},${0.25 + rnd() * 0.3})`;
      g.fillRect(x, y, r, r);
    }
    // Subtle micro-craters (smaller & softer so they never tile visibly)
    for (let i = 0; i < 95; i++) {
      const x = rnd() * S, y = rnd() * S, r = 3 + rnd() * 10;
      wrapDraw(S, (ox, oy) => {
        g.strokeStyle = 'rgba(225,232,242,0.38)'; g.lineWidth = 1.4;
        g.beginPath(); g.arc(x + ox, y + oy, r, 0, 7); g.stroke();
        g.fillStyle = 'rgba(35,42,52,0.24)';
        g.beginPath(); g.arc(x + ox + r * 0.14, y + oy + r * 0.14, r * 0.84, 0, 7); g.fill();
      });
    }
    return finalizeTex(c, true);
  })();

  // --- 2. MOUNTAIN SLOPES: angular scree, talus rock fragments, gritty gravel
  const slope = (() => {
    const c = mkCanvas(S), g = c.getContext('2d'), rnd = mulberry32(202);
    g.fillStyle = '#7e838c'; g.fillRect(0, 0, S, S);
    // Coarse gravel & angular scree facets
    for (let i = 0; i < 1600; i++) {
      const x = rnd() * S, y = rnd() * S;
      const rw = 3 + rnd() * 11, rh = 2 + rnd() * 8;
      const ang = rnd() * Math.PI;
      const v = 72 + (rnd() * 115) | 0;
      const warm = rnd() < 0.35 ? 10 : 0;
      wrapDraw(S, (ox, oy) => {
        g.save();
        g.translate(x + ox, y + oy); g.rotate(ang);
        g.fillStyle = `rgba(${v + warm},${v},${v - warm * 0.4 + 4},0.55)`;
        g.beginPath();
        g.moveTo(-rw * 0.5, -rh * 0.4);
        g.lineTo(rw * 0.45, -rh * 0.5);
        g.lineTo(rw * 0.5, rh * 0.4);
        g.lineTo(-rw * 0.4, rh * 0.5);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(18,20,24,0.35)'; g.lineWidth = 0.8; g.stroke();
        g.restore();
      });
    }
    // Down-slope erosion streaks
    for (let i = 0; i < 180; i++) {
      const x = rnd() * S, y = rnd() * S, len = 18 + rnd() * 55;
      g.strokeStyle = rnd() < 0.5 ? 'rgba(20,22,26,0.22)' : 'rgba(205,212,222,0.18)';
      g.lineWidth = 1 + rnd() * 2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 14, y + len); g.stroke();
    }
    return finalizeTex(c, true);
  })();

  // --- 3. CLIFFS & CANYON WALLS: dramatic horizontal geological strata, fractured basalt ledges & cracks
  const cliff = (() => {
    const c = mkCanvas(S), g = c.getContext('2d'), rnd = mulberry32(303);
    g.fillStyle = '#5c616a'; g.fillRect(0, 0, S, S);
    // Horizontal sedimentary / basalt strata bands (tile cleanly in X and Y)
    let y = 0;
    while (y < S) {
      const bh = 6 + rnd() * 22;
      const v = 58 + (rnd() * 92) | 0;
      const tint = rnd() < 0.3 ? 12 : -4;
      g.fillStyle = `rgb(${v + tint},${v},${v - tint + 6})`;
      g.fillRect(0, y, S, bh + 1);
      // Dark crevice line between strata
      g.fillStyle = 'rgba(12,14,18,0.68)';
      g.fillRect(0, y, S, 1.5 + rnd() * 1.8);
      // Bright sunlit lip just below each crevice
      g.fillStyle = 'rgba(215,222,235,0.28)';
      g.fillRect(0, y + 2.2, S, 1.4);
      y += bh;
    }
    // Wavy horizontal rock ledges & fractures
    for (let i = 0; i < 140; i++) {
      let sx = rnd() * S, sy = rnd() * S;
      g.strokeStyle = rnd() < 0.65 ? 'rgba(10,12,16,0.52)' : 'rgba(195,205,218,0.22)';
      g.lineWidth = 1 + rnd() * 2.2;
      g.beginPath(); g.moveTo(sx, sy);
      for (let k = 0; k < 6; k++) { sx += 14 + rnd() * 22; sy += (rnd() - 0.5) * 6; g.lineTo(sx, sy); }
      g.stroke();
    }
    // Vertical fracture joints (columnar basalt feel)
    for (let i = 0; i < 90; i++) {
      let sx = rnd() * S, sy = rnd() * S;
      g.strokeStyle = 'rgba(10,12,16,0.42)'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(sx, sy);
      for (let k = 0; k < 5; k++) { sx += (rnd() - 0.5) * 8; sy += 10 + rnd() * 18; g.lineTo(sx, sy); }
      g.stroke();
    }
    return finalizeTex(c, true);
  })();

  // --- 4. CANYON BASINS & FROSTED ICE-VEIN REGOLITH: dark basalt floor with pale mineral/ice streaks
  const basin = (() => {
    const c = mkCanvas(S), g = c.getContext('2d'), rnd = mulberry32(404);
    g.fillStyle = '#4e5868'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 360; i++) {
      const x = rnd() * S, y = rnd() * S, r = 10 + rnd() * 34;
      const icy = rnd() < 0.35;
      wrapDraw(S, (ox, oy) => {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        gr.addColorStop(0, icy ? 'rgba(185,215,238,0.34)' : 'rgba(32,38,48,0.36)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      });
    }
    // Crystalline frost/mineral vein cracks
    for (let i = 0; i < 110; i++) {
      let sx = rnd() * S, sy = rnd() * S;
      g.strokeStyle = 'rgba(175,222,250,0.28)'; g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(sx, sy);
      for (let k = 0; k < 6; k++) { sx += (rnd() - 0.5) * 28; sy += (rnd() - 0.5) * 28; g.lineTo(sx, sy); }
      g.stroke();
    }
    return finalizeTex(c, true);
  })();

  return { flat, slope, cliff, basin };
}
