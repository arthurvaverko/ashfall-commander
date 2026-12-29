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
 * Generates a tileable RGB tangent-space Normal Map from a canvas's luminance heightfield
 * using a 3x3 Sobel filter. Lets sunlight catch every individual pebble, crater rim, and cliff stratum!
 */
function heightCanvasToNormalTex(srcCanvas, strength = 2.6) {
  const S = srcCanvas.width;
  const src = srcCanvas.getContext('2d').getImageData(0, 0, S, S).data;
  const outC = mkCanvas(S);
  const outG = outC.getContext('2d');
  const outImg = outG.createImageData(S, S);
  const dst = outImg.data;

  const hAt = (x, y) => {
    const wx = ((x % S) + S) % S;
    const wy = ((y % S) + S) % S;
    const k = (wy * S + wx) * 4;
    return (src[k] * 0.299 + src[k + 1] * 0.587 + src[k + 2] * 0.114) / 255;
  };

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const tl = hAt(x - 1, y - 1), t = hAt(x, y - 1), tr = hAt(x + 1, y - 1);
      const l = hAt(x - 1, y), r = hAt(x + 1, y);
      const bl = hAt(x - 1, y + 1), b = hAt(x, y + 1), br = hAt(x + 1, y + 1);
      const gx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const gy = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -gx * strength;
      let ny = -gy * strength;
      let nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv; ny *= inv; nz *= inv;
      const k = (y * S + x) * 4;
      dst[k] = ((nx * 0.5 + 0.5) * 255) | 0;
      dst[k + 1] = ((ny * 0.5 + 0.5) * 255) | 0;
      dst[k + 2] = ((nz * 0.5 + 0.5) * 255) | 0;
      dst[k + 3] = 255;
    }
  }
  outG.putImageData(outImg, 0, 0);
  return finalizeTex(outC, false); // linear normal map!
}

/**
 * Generates 4 distinct tileable AAA procedural PBR terrain texture sets (Albedo + Tangent-Space Normal Maps):
 * 1. flat / flatN:   Fine lunar regolith dust with soft micro-craters & subtle ejecta ripples
 * 2. slope / slopeN: Craggy mountain scree / talus gravel & angular fractured stones
 * 3. cliff / cliffN: Stratified layered basalt cliff rock with sharp horizontal geological strata & cracks
 * 4. basin / basinN: Dark obsidian canyon floor & crystalline frosted regolith veins
 */
export function makeTerrainTextures() {
  const S = 512;

  // --- 1. FLAT PLAINS: fine dusty lunar regolith + micro-craters
  const flatC = mkCanvas(S);
  {
    const g = flatC.getContext('2d'), rnd = mulberry32(101);
    g.fillStyle = '#a8aeb8'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 420; i++) {
      const x = rnd() * S, y = rnd() * S, r = 12 + rnd() * 38, v = 135 + (rnd() * 65) | 0;
      wrapDraw(S, (ox, oy) => {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        gr.addColorStop(0, `rgba(${v},${v + 3},${v + 8},0.28)`);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      });
    }
    for (let i = 0; i < 9000; i++) {
      const x = rnd() * S, y = rnd() * S, r = 0.6 + rnd() * 1.7, v = 100 + (rnd() * 120) | 0;
      g.fillStyle = `rgba(${v},${v + 2},${v + 5},${0.28 + rnd() * 0.32})`;
      g.fillRect(x, y, r, r);
    }
    for (let i = 0; i < 95; i++) {
      const x = rnd() * S, y = rnd() * S, r = 3 + rnd() * 10;
      wrapDraw(S, (ox, oy) => {
        g.strokeStyle = 'rgba(225,232,242,0.42)'; g.lineWidth = 1.6;
        g.beginPath(); g.arc(x + ox, y + oy, r, 0, 7); g.stroke();
        g.fillStyle = 'rgba(35,42,52,0.28)';
        g.beginPath(); g.arc(x + ox + r * 0.14, y + oy + r * 0.14, r * 0.84, 0, 7); g.fill();
      });
    }
  }
  const flat = finalizeTex(flatC, true);
  const flatN = heightCanvasToNormalTex(flatC, 2.2);

  // --- 2. MOUNTAIN SLOPES: angular scree, talus rock fragments, gritty gravel
  const slopeC = mkCanvas(S);
  {
    const g = slopeC.getContext('2d'), rnd = mulberry32(202);
    g.fillStyle = '#7e838c'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 1650; i++) {
      const x = rnd() * S, y = rnd() * S;
      const rw = 3 + rnd() * 11, rh = 2 + rnd() * 8;
      const ang = rnd() * Math.PI;
      const v = 68 + (rnd() * 120) | 0;
      const warm = rnd() < 0.35 ? 10 : 0;
      wrapDraw(S, (ox, oy) => {
        g.save();
        g.translate(x + ox, y + oy); g.rotate(ang);
        g.fillStyle = `rgba(${v + warm},${v},${v - warm * 0.4 + 4},0.58)`;
        g.beginPath();
        g.moveTo(-rw * 0.5, -rh * 0.4);
        g.lineTo(rw * 0.45, -rh * 0.5);
        g.lineTo(rw * 0.5, rh * 0.4);
        g.lineTo(-rw * 0.4, rh * 0.5);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(16,18,22,0.42)'; g.lineWidth = 0.9; g.stroke();
        g.restore();
      });
    }
    for (let i = 0; i < 190; i++) {
      const x = rnd() * S, y = rnd() * S, len = 18 + rnd() * 55;
      g.strokeStyle = rnd() < 0.5 ? 'rgba(18,20,24,0.28)' : 'rgba(210,218,228,0.22)';
      g.lineWidth = 1 + rnd() * 2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 14, y + len); g.stroke();
    }
  }
  const slope = finalizeTex(slopeC, true);
  const slopeN = heightCanvasToNormalTex(slopeC, 3.2);

  // --- 3. CLIFFS & CANYON WALLS: dramatic horizontal geological strata, fractured basalt ledges
  const cliffC = mkCanvas(S);
  {
    const g = cliffC.getContext('2d'), rnd = mulberry32(303);
    g.fillStyle = '#5c616a'; g.fillRect(0, 0, S, S);
    let y = 0;
    while (y < S) {
      const bh = 6 + rnd() * 22;
      const v = 56 + (rnd() * 96) | 0;
      const tint = rnd() < 0.3 ? 12 : -4;
      g.fillStyle = `rgb(${v + tint},${v},${v - tint + 6})`;
      g.fillRect(0, y, S, bh + 1);
      g.fillStyle = 'rgba(10,12,16,0.74)';
      g.fillRect(0, y, S, 1.8 + rnd() * 2.0);
      g.fillStyle = 'rgba(220,228,240,0.34)';
      g.fillRect(0, y + 2.4, S, 1.5);
      y += bh;
    }
    for (let i = 0; i < 150; i++) {
      let sx = rnd() * S, sy = rnd() * S;
      g.strokeStyle = rnd() < 0.65 ? 'rgba(10,12,16,0.58)' : 'rgba(200,210,224,0.25)';
      g.lineWidth = 1.2 + rnd() * 2.2;
      g.beginPath(); g.moveTo(sx, sy);
      for (let k = 0; k < 6; k++) { sx += 14 + rnd() * 22; sy += (rnd() - 0.5) * 6; g.lineTo(sx, sy); }
      g.stroke();
    }
    for (let i = 0; i < 95; i++) {
      let sx = rnd() * S, sy = rnd() * S;
      g.strokeStyle = 'rgba(10,12,16,0.48)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(sx, sy);
      for (let k = 0; k < 5; k++) { sx += (rnd() - 0.5) * 8; sy += 10 + rnd() * 18; g.lineTo(sx, sy); }
      g.stroke();
    }
  }
  const cliff = finalizeTex(cliffC, true);
  const cliffN = heightCanvasToNormalTex(cliffC, 4.0);

  // --- 4. CANYON BASINS & FROSTED ICE-VEIN REGOLITH
  const basinC = mkCanvas(S);
  {
    const g = basinC.getContext('2d'), rnd = mulberry32(404);
    g.fillStyle = '#4e5868'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 360; i++) {
      const x = rnd() * S, y = rnd() * S, r = 10 + rnd() * 34;
      const icy = rnd() < 0.35;
      wrapDraw(S, (ox, oy) => {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        gr.addColorStop(0, icy ? 'rgba(185,215,238,0.36)' : 'rgba(32,38,48,0.38)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      });
    }
    for (let i = 0; i < 120; i++) {
      let sx = rnd() * S, sy = rnd() * S;
      g.strokeStyle = 'rgba(175,222,250,0.34)'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(sx, sy);
      for (let k = 0; k < 6; k++) { sx += (rnd() - 0.5) * 28; sy += (rnd() - 0.5) * 28; g.lineTo(sx, sy); }
      g.stroke();
    }
  }
  const basin = finalizeTex(basinC, true);
  const basinN = heightCanvasToNormalTex(basinC, 2.5);

  return { flat, flatN, slope, slopeN, cliff, cliffN, basin, basinN };
}
