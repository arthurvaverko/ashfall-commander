const C1 = '#8fe9ff';
const C1M = 'rgba(143,233,255,0.62)';
const C1D = 'rgba(143,233,255,0.22)';
const C2 = '#ffb347';
const CR = '#ff4d3d';
const FONT = '"Rajdhani","Inter","Segoe UI",ui-monospace,Menlo,monospace';

function txt(g, s, x, y, size, color = C1, align = 'left', weight = 600) {
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = align;
  g.fillStyle = color;
  g.fillText(s, x, y);
}

function panel(g, x, y, w, h, accent = C1D) {
  g.fillStyle = 'rgba(4,10,16,0.52)';
  g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(143,233,255,0.16)';
  g.lineWidth = 1;
  g.strokeRect(x + 0.5, y + 0.5, w, h);
  // Crisp left accent bar
  g.fillStyle = accent;
  g.fillRect(x, y, 3, h);
}

function bar(g, x, y, w, h, f, color) {
  g.fillStyle = 'rgba(255,255,255,0.08)';
  g.fillRect(x, y, w, h);
  g.fillStyle = color;
  g.fillRect(x, y, Math.max(0, w * Math.min(1, Math.max(0, f))), h);
}

export function drawHUD(g, S) {
  const { w, h } = S;
  const u = Math.min(w / 1920, h / 1080) * 1.15;
  const cx = w / 2, cy = h / 2;

  g.clearRect(0, 0, w, h);
  g.save();

  // ---- Subtle 1st-person visor/canopy edges (clean & unobtrusive; hidden in 3rd-person)
  if (!S.thirdPerson) drawFrame(g, w, h, S);

  // ---- Threat Vision tactical tint & scanlines
  if (S.threatVision) {
    g.save();
    const vg = g.createRadialGradient(cx, cy, h * 0.25, cx, cy, h * 0.85);
    vg.addColorStop(0, 'rgba(0,40,60,0.04)');
    vg.addColorStop(1, 'rgba(0,30,45,0.34)');
    g.fillStyle = vg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(100,220,255,0.03)';
    for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 1);
    g.restore();
  }

  // ---- Enemy / Destructible Target Tactical HUD Brackets
  drawTargetBrackets(g, w, h, u, S);

  // ---- In-world 3D Objective Waypoint Marker
  if (S.obj && S.obj.screen) {
    const [ox, oy] = [S.obj.screen[0] * w, S.obj.screen[1] * h];
    const sz = 11 * u;
    g.save();
    g.strokeStyle = S.obj.color || C1;
    g.lineWidth = 2 * u;
    g.translate(ox, oy);
    g.rotate(Math.PI / 4);
    g.strokeRect(-sz, -sz, sz * 2, sz * 2);
    g.fillStyle = S.obj.color || C1;
    g.fillRect(-3 * u, -3 * u, 6 * u, 6 * u);
    g.restore();
    txt(g, `${Math.round(S.obj.dist)}m`, ox, oy + 28 * u, 16 * u, S.obj.color || C1, 'center', 700);
  }

  // ---- In-world 3D Custom Target Waypoint (set via M Area Map)
  if (S.customMarker && S.customMarker.screen) {
    const [mx, my] = [S.customMarker.screen[0] * w, S.customMarker.screen[1] * h];
    const pulse = 1 + 0.14 * Math.sin(S.time * 6);
    const sz = 13 * u * pulse;
    g.save();
    g.strokeStyle = '#ff66e8';
    g.lineWidth = 2.2 * u;
    g.translate(mx, my);
    g.rotate(Math.PI / 4);
    g.strokeRect(-sz, -sz, sz * 2, sz * 2);
    g.fillStyle = '#ff66e8';
    g.fillRect(-3.5 * u, -3.5 * u, 7 * u, 7 * u);
    g.restore();
    txt(g, 'TARGET', mx, my - 22 * u, 13 * u, '#ff88ee', 'center', 700);
    txt(g, `${Math.round(S.customMarker.dist)}m`, mx, my + 30 * u, 16 * u, '#ff88ee', 'center', 700);
  }

  // ---- Minimal Top Compass Tape
  const tw = 440 * u;
  g.save();
  g.beginPath(); g.rect(cx - tw / 2, 14 * u, tw, 42 * u); g.clip();
  const head = S.heading, span = 100;
  for (let d = Math.floor(head - span / 2); d <= head + span / 2; d++) {
    if (d % 5) continue;
    const x = cx + ((d - head) / span) * tw;
    const b = ((d % 360) + 360) % 360;
    g.strokeStyle = b % 15 === 0 ? C1M : C1D;
    g.lineWidth = 1.2 * u;
    g.beginPath(); g.moveTo(x, 16 * u); g.lineTo(x, (b % 15 ? 23 : 29) * u); g.stroke();
    if (b % 30 === 0) {
      const card = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[b];
      txt(g, card || String(b).padStart(3, '0'), x, 48 * u, (card ? 19 : 14) * u, card ? C2 : C1M, 'center');
    }
  }
  g.restore();
  g.fillStyle = C2;
  g.beginPath(); g.moveTo(cx, 58 * u); g.lineTo(cx - 5 * u, 66 * u); g.lineTo(cx + 5 * u, 66 * u); g.fill();

  // ---- Center Reticle (Tank / Suit Hip / Suit Red-Dot Zoom)
  if (!S.areaMap) drawReticle(g, w, h, cx, cy, u, S);

  // ---- Hit Confirmation Marker
  if (S.hitMarker > 0) {
    g.save();
    g.strokeStyle = `rgba(255,90,70,${Math.min(1, S.hitMarker * 4)})`;
    g.lineWidth = 2.2 * u;
    const s1 = 7 * u, s2 = 16 * u;
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      g.beginPath(); g.moveTo(cx + dx * s1, cy + dy * s1); g.lineTo(cx + dx * s2, cy + dy * s2); g.stroke();
    }
    g.restore();
  }

  // ---- LEFT SIDE: Objective Card (flashes when new or waypoint set, then fades out cleanly)
  const activeObj = S.customMarker ? {
    step: 'NAV',
    title: `CUSTOM TARGET  (${Math.round(S.customMarker.dist)}m)`,
    hint: 'Follow magenta nav-diamond · [M] Area Map to move/clear',
    sub: S.obj ? `Mission: ${S.obj.title}` : 'Free exploration active',
    color: '#ff66e8',
  } : S.obj;

  if (activeObj && S.objAlpha > 0.01) {
    g.save();
    g.globalAlpha = S.objAlpha;
    const ox = 28 * u, oy = 84 * u, ow = 435 * u, oh = 94 * u;
    panel(g, ox, oy, ow, oh, activeObj.color || C1);
    // Bright flash pulse when a new objective or waypoint arrives
    if (S.objFlash > 0) {
      const f = Math.sin(S.objFlash * 16) * 0.5 + 0.5;
      g.fillStyle = `rgba(160, 240, 255, ${(0.24 * f * Math.min(1, S.objFlash)).toFixed(3)})`;
      g.fillRect(ox, oy, ow, oh);
      g.strokeStyle = activeObj.color || C1;
      g.lineWidth = 2 * u;
      g.strokeRect(ox + 1, oy + 1, ow - 2, oh - 2);
    }
    txt(g, `OBJECTIVE  ${activeObj.step}`, ox + 14 * u, oy + 22 * u, 13 * u, activeObj.color || C1, 'left', 700);
    txt(g, activeObj.title, ox + 14 * u, oy + 44 * u, 20 * u, '#eef9ff', 'left', 700);
    txt(g, activeObj.hint, ox + 14 * u, oy + 65 * u, 14 * u, C2, 'left', 600);
    txt(g, activeObj.sub, ox + 14 * u, oy + 83 * u, 13 * u, C1M, 'left', 500);
    g.restore();
  }

  // ---- LEFT BOTTOM: Compact Vehicle / Suit Telemetry
  const lx = 28 * u, ly = h - 148 * u, lw = 285 * u, lh = 120 * u;
  panel(g, lx, ly, lw, lh, S.mode === 'tank' ? C1 : C2);
  txt(g, S.mode === 'tank' ? 'WARDEN MK-II' : 'EVA BATTLE SUIT', lx + 14 * u, ly + 23 * u, 16 * u, S.mode === 'tank' ? C1 : C2, 'left', 700);
  txt(g, S.thirdPerson ? '3RD PERSON' : '1ST PERSON', lx + lw - 12 * u, ly + 23 * u, 12 * u, C1M, 'right', 600);

  txt(g, `${Math.round(S.speed * 3.6)} km/h`, lx + 14 * u, ly + 49 * u, 21 * u, '#eef9ff', 'left', 700);
  txt(g, `${S.agl.toFixed(1)}m AGL`, lx + lw - 12 * u, ly + 49 * u, 15 * u, C1M, 'right', 600);

  txt(g, 'JETS', lx + 14 * u, ly + 74 * u, 12 * u, C1M);
  bar(g, lx + 56 * u, ly + 65 * u, lw - 70 * u, 10 * u, S.jet, S.jet < 0.2 ? CR : C1);

  if (S.mode === 'tank') {
    txt(g, 'O₂', lx + 14 * u, ly + 102 * u, 12 * u, C1M);
    txt(g, 'RECYCLER ∞', lx + lw - 12 * u, ly + 102 * u, 13 * u, C1, 'right', 600);
  } else {
    const low = S.o2 < 0.25;
    const oCol = low ? (Math.floor(S.time * 4) % 2 ? CR : C2) : '#6ef5a8';
    txt(g, 'O₂', lx + 14 * u, ly + 102 * u, 12 * u, oCol);
    bar(g, lx + 56 * u, ly + 93 * u, lw - 115 * u, 10 * u, S.o2, oCol);
    txt(g, `${Math.round(S.o2 * 100)}%`, lx + lw - 12 * u, ly + 102 * u, 13 * u, oCol, 'right', 700);
  }

  // ---- RIGHT TOP: Auto-Fading Keybind Reference ([H] recalls anytime)
  const kx = w - 248 * u, ky = 84 * u, kw = 220 * u;
  const binds = S.mode === 'tank'
    ? [['WASD', 'Thrust / Strafe'], ['MOUSE', 'Steer & Aim'], ['LMB', 'Twin Cannons'], ['SPACE', 'Jump Jets'], ['M', 'Area Map'], ['V', '1st / 3rd View'], ['F', 'Bail Out (EVA)'], ['T', 'Threat Vision']]
    : [['WASD', 'Move · Shift Run'], ['RMB', 'IR Visor Zoom'], ['LMB', 'Pulse Laser'], ['SPACE', 'Hop / Suit Jets'], ['E', 'Mine Crystals'], ['M', 'Area Map'], ['V', '1st / 3rd View'], ['F', 'Enter Tank']];
  if (S.controlsAlpha > 0.01) {
    g.save();
    g.globalAlpha = S.controlsAlpha;
    const kh = 24 * u + binds.length * 20 * u;
    panel(g, kx, ky, kw, kh, C1D);
    txt(g, 'CONTROLS  [H]', kx + 12 * u, ky + 18 * u, 12 * u, C1M, 'left', 700);
    binds.forEach(([k, v], i) => {
      const y = ky + 38 * u + i * 20 * u;
      txt(g, k, kx + 12 * u, y, 13 * u, C2, 'left', 700);
      txt(g, v, kx + kw - 10 * u, y, 13 * u, 'rgba(220,242,255,0.82)', 'right', 500);
    });
    g.restore();
  }

  // ---- RIGHT BOTTOM: Compact Radar + Weapon & Lumenite
  const rx = w - 298 * u, ry = h - 124 * u, rw = 270 * u, rh = 96 * u;
  panel(g, rx, ry, rw, rh, S.mode === 'tank' ? C2 : C1);
  if (S.mode === 'tank') {
    txt(g, 'TWIN 120MM RAIL CANNONS', rx + 14 * u, ry + 22 * u, 14 * u, C2, 'left', 700);
    txt(g, String(S.ammo), rx + rw - 14 * u, ry + 48 * u, 28 * u, '#eef9ff', 'right', 700);
    txt(g, S.reload > 0 ? 'LOADING' : 'READY', rx + 14 * u, ry + 46 * u, 13 * u, S.reload > 0 ? C2 : C1);
    bar(g, rx + 14 * u, ry + 56 * u, rw - 28 * u, 6 * u, 1 - S.reload, S.reload > 0 ? C2 : C1);
  } else {
    txt(g, 'PULSE LASER CARBINE', rx + 14 * u, ry + 22 * u, 14 * u, C1, 'left', 700);
    txt(g, S.ads ? 'IR VISOR ZOOM' : (S.mining ? 'MINING BEAM' : 'READY'), rx + 14 * u, ry + 45 * u, 13 * u, S.ads ? CR : C2);
    bar(g, rx + 14 * u, ry + 55 * u, rw - 28 * u, 6 * u, S.laserEnergy, S.laserEnergy < 0.25 ? CR : C1);
  }
  txt(g, 'LUMENITE', rx + 14 * u, ry + 82 * u, 13 * u, C1M);
  txt(g, `${Math.floor(S.lumen)} u`, rx + rw - 14 * u, ry + 83 * u, 20 * u, '#7ff0ff', 'right', 700);

  // Battlezone-style 3D Terrain Sim-Grid Radar above weapon panel
  if (S.radar3d) {
    const radRx = 128 * u, radRy = 68 * u;
    const rcx = w - 28 * u - radRx - 8 * u;
    const rcy = ry - 20 * u - radRy;
    drawRadar3D(g, rcx, rcy, radRx, radRy, u, S);
  }

  // ---- Contextual Prompt & Status Toasts (bottom-center, non-intrusive)
  if (S.prompt && !S.areaMap) {
    txt(g, S.prompt, cx, h - 108 * u, 18 * u, C2, 'center', 700);
  }
  S.msgs.forEach((m, i) => {
    txt(g, m.text, cx, h - 70 * u + i * 22 * u, 16 * u, m.color || C1, 'center', 600);
  });

  // ---- Full Tactical Area Map Overlay ([M])
  if (S.areaMap) {
    drawAreaMap(g, w, h, u, S);
  }

  // ---- Click to start overlay (only before pointer lock)
  if (!S.locked) {
    g.fillStyle = 'rgba(0,4,10,0.42)';
    g.fillRect(0, 0, w, h);
    txt(g, 'ASHFALL COMMANDER', cx, cy - 18 * u, 52 * u, '#eef9ff', 'center', 700);
    txt(g, 'CLICK TO DEPLOY', cx, cy + 28 * u, 20 * u, C2, 'center', 700);
  }

  if (S.fade > 0) {
    g.fillStyle = `rgba(0,0,0,${S.fade})`;
    g.fillRect(0, 0, w, h);
  }
  g.restore();
}

function drawReticle(g, w, h, cx, cy, u, S) {
  if (S.mode === 'foot' && S.ads) {
    // --- Precision Red Dot Reflex Sight Overlay
    const r = 64 * u;
    g.save();
    g.strokeStyle = 'rgba(255,70,60,0.42)';
    g.lineWidth = 1.6 * u;
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    // Subtle corner ticks
    for (let a = 0; a < 4; a++) {
      const ang = a * Math.PI / 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(ang) * (r - 8 * u), cy + Math.sin(ang) * (r - 8 * u));
      g.lineTo(cx + Math.cos(ang) * (r + 6 * u), cy + Math.sin(ang) * (r + 6 * u));
      g.stroke();
    }
    // Glowing red dot center
    g.shadowColor = 'rgba(255,40,30,0.95)';
    g.shadowBlur = 12 * u;
    g.fillStyle = '#ff3322';
    g.beginPath(); g.arc(cx, cy, 3.4 * u, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffcccc';
    g.beginPath(); g.arc(cx, cy, 1.4 * u, 0, Math.PI * 2); g.fill();
    g.restore();
    return;
  }

  // Standard clean reticle (BZ1-inspired crisp segmented emerald reticle on foot, cyan in tank)
  g.save();
  if (S.mode === 'foot') {
    const r = 13 * u;
    g.strokeStyle = '#48ff78';
    g.lineWidth = 1.8 * u;
    for (let i = 0; i < 4; i++) {
      const a0 = i * Math.PI / 2 + 0.28, a1 = (i + 1) * Math.PI / 2 - 0.28;
      g.beginPath(); g.arc(cx, cy, r, a0, a1); g.stroke();
    }
    g.beginPath();
    g.moveTo(cx - 5 * u, cy); g.lineTo(cx + 5 * u, cy);
    g.moveTo(cx, cy - 5 * u); g.lineTo(cx, cy + 5 * u);
    g.stroke();
    g.restore();
    return;
  }
  g.strokeStyle = C1;
  g.lineWidth = 1.6 * u;
  const r = 16 * u;
  const gap = 6 * u;
  g.beginPath();
  g.moveTo(cx - r, cy); g.lineTo(cx - gap, cy);
  g.moveTo(cx + r, cy); g.lineTo(cx + gap, cy);
  g.moveTo(cx, cy - r); g.lineTo(cx, cy - gap);
  g.moveTo(cx, cy + r); g.lineTo(cx, cy + gap);
  g.stroke();
  g.fillStyle = C1;
  g.beginPath(); g.arc(cx, cy, 1.8 * u, 0, Math.PI * 2); g.fill();

  // Ballistic impact pip for Tank Cannon
  if (S.mode === 'tank' && S.traj) {
    g.fillStyle = 'rgba(255,179,71,0.5)';
    for (const p of S.traj.dots) {
      g.beginPath(); g.arc(p[0] * w, p[1] * h, 1.8 * u, 0, Math.PI * 2); g.fill();
    }
    if (S.traj.pip) {
      const px = S.traj.pip[0] * w, py = S.traj.pip[1] * h;
      g.strokeStyle = C2; g.lineWidth = 1.8 * u;
      g.beginPath(); g.arc(px, py, 9 * u, 0, Math.PI * 2); g.stroke();
      txt(g, `${Math.round(S.traj.range)}m`, px + 14 * u, py + 5 * u, 14 * u, C2, 'left', 700);
    }
  }
  g.restore();
}

function drawTargetBrackets(g, w, h, u, S) {
  if (!S.targets || !S.targets.length) return;
  const enhanced = S.threatVision || (S.mode === 'foot' && S.ads);
  for (const t of S.targets) {
    if (!t.screen) continue;
    // Show brackets within 280m normally, or 600m when Threat Vision / Red Dot Zoom is active
    if (t.dist > (enhanced ? 600 : 280)) continue;
    const x = t.screen[0] * w, y = t.screen[1] * h;
    const sz = Math.max(14 * u, Math.min(34 * u, (1600 / Math.max(20, t.dist)) * u));
    const isHostile = t.kind === 'drone';
    const col = isHostile ? CR : C2;

    g.save();
    g.strokeStyle = col;
    g.lineWidth = (enhanced ? 2.0 : 1.4) * u;
    const c = sz * 0.38;
    // Four tactical corner brackets
    g.beginPath();
    g.moveTo(x - sz, y - sz + c); g.lineTo(x - sz, y - sz); g.lineTo(x - sz + c, y - sz);
    g.moveTo(x + sz - c, y - sz); g.lineTo(x + sz, y - sz); g.lineTo(x + sz, y - sz + c);
    g.moveTo(x - sz, y + sz - c); g.lineTo(x - sz, y + sz); g.lineTo(x - sz + c, y + sz);
    g.moveTo(x + sz - c, y + sz); g.lineTo(x + sz, y + sz); g.lineTo(x + sz, y + sz - c);
    g.stroke();

    // Diamond lock center in Threat Vision / Zoom
    if (enhanced) {
      g.fillStyle = col;
      g.beginPath(); g.arc(x, y, 2.5 * u, 0, Math.PI * 2); g.fill();
      txt(g, t.label, x, y - sz - 12 * u, 12 * u, col, 'center', 700);
      txt(g, `${Math.round(t.dist)}m`, x, y + sz + 15 * u, 12 * u, col, 'center', 600);
    }
    // Health bar above bracket when damaged or in Threat Vision
    if (t.hp < t.maxHp || enhanced) {
      const bw = sz * 2;
      bar(g, x - bw / 2, y - sz - 7 * u, bw, 3.5 * u, t.hp / t.maxHp, col);
    }
    g.restore();
  }
}

function drawFrame(g, w, h, S) {
  g.save();
  if (S.mode === 'tank') {
    // Sleek minimal cockpit corner framing (keeps the view wide open)
    const gr = g.createRadialGradient(w / 2, h / 2, h * 0.48, w / 2, h / 2, h * 0.95);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(0,4,10,0.55)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  } else {
    // Subtle Halo-style EVA helmet visor curvature
    const gr = g.createRadialGradient(w / 2, h / 2, h * 0.44, w / 2, h / 2, h * 0.92);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(0.82, 'rgba(0,0,0,0.28)');
    gr.addColorStop(1, 'rgba(0,0,0,0.78)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    if (S.o2 < 0.25) {
      const p = 0.14 + 0.1 * Math.sin(S.time * 6);
      const rg = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.9);
      rg.addColorStop(0, 'rgba(255,0,0,0)');
      rg.addColorStop(1, `rgba(255,30,10,${p + (0.25 - S.o2)})`);
      g.fillStyle = rg;
      g.fillRect(0, 0, w, h);
    }
  }
  g.restore();
}

// Preallocated buffers for 3D terrain sim-grid radar (zero per-frame allocations)
const RAD_N = 20;
const RAD_V = RAD_N + 1;
const radSX = new Float32Array(RAD_V * RAD_V);
const radSY = new Float32Array(RAD_V * RAD_V);
const radDH = new Float32Array(RAD_V * RAD_V);
const radIn = new Uint8Array(RAD_V * RAD_V);

/**
 * Battlezone-style 3D Terrain Sim-Grid Radar:
 * Tilted dark elliptical dish, live 3D wireframe terrain heightfield rotated to heading,
 * white FOV cone rays, orbiting N/E/S/W badges, and 3D-elevated unit/target/crystal blips.
 */
function drawRadar3D(g, rcx, rcy, rx, ry, u, S) {
  const { cx, cz, cy, yaw, heightAt } = S.radar3d;
  const range = S.radarRange;
  const elevK = 0.56 * u;
  const sinY = Math.sin(yaw), cosY = Math.cos(yaw);

  g.save();

  // 1. Dark tilted elliptical radar base dish
  g.fillStyle = 'rgba(2, 9, 7, 0.86)';
  g.beginPath();
  g.ellipse(rcx, rcy, rx * 1.03, ry * 1.04, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(40, 210, 105, 0.35)';
  g.lineWidth = 1.4 * u;
  g.stroke();

  // 2. Sample & project live 21x21 terrain heightfield in heading-up space
  for (let iz = 0; iz <= RAD_N; iz++) {
    const nz = (iz / RAD_N) * 2 - 1;       // -1 (back) .. +1 (forward)
    const fDist = nz * range;
    for (let ix = 0; ix <= RAD_N; ix++) {
      const nx = (ix / RAD_N) * 2 - 1;     // -1 (left) .. +1 (right)
      const k = iz * RAD_V + ix;
      const r2 = nx * nx + nz * nz;
      if (r2 > 1.04) { radIn[k] = 0; continue; }
      radIn[k] = 1;
      const rDist = nx * range;            // right = -left = (-cosY, sinY)
      const wx = cx + fDist * sinY - rDist * cosY;
      const wz = cz + fDist * cosY + rDist * sinY;
      const dh = Math.max(-35, Math.min(85, heightAt(wx, wz) - cy));
      radDH[k] = dh;
      // Subtle perspective foreshortening (back of dish slightly narrower than front)
      const persp = 1 - nz * 0.14;
      radSX[k] = rcx + nx * rx * persp;
      radSY[k] = rcy - nz * ry * persp - dh * elevK;
    }
  }

  // 3. Draw Battlezone phosphor-green 3D wireframe terrain grid
  g.lineWidth = 0.9 * u;
  for (let iz = 0; iz <= RAD_N; iz++) {
    for (let ix = 0; ix <= RAD_N; ix++) {
      const k = iz * RAD_V + ix;
      if (!radIn[k]) continue;
      // Brightness scales subtly with terrain elevation (ridges glow brighter)
      const hNorm = Math.max(0, Math.min(1, (radDH[k] + 15) / 65));
      const alpha = 0.28 + hNorm * 0.48;
      g.strokeStyle = `rgba(34, ${Math.round(180 + hNorm * 75)}, ${Math.round(80 + hNorm * 55)}, ${alpha.toFixed(2)})`;
      if (ix < RAD_N && radIn[k + 1]) {
        g.beginPath();
        g.moveTo(radSX[k], radSY[k]);
        g.lineTo(radSX[k + 1], radSY[k + 1]);
        g.stroke();
      }
      if (iz < RAD_N && radIn[k + RAD_V]) {
        g.beginPath();
        g.moveTo(radSX[k], radSY[k]);
        g.lineTo(radSX[k + RAD_V], radSY[k + RAD_V]);
        g.stroke();
      }
    }
  }

  // 4. White FOV view-cone rays from center player dot
  const fovHalf = 0.64; // ~37 deg half-angle
  g.strokeStyle = 'rgba(235, 250, 245, 0.72)';
  g.lineWidth = 1.2 * u;
  for (const s of [-1, 1]) {
    const nx = Math.sin(s * fovHalf);
    const nz = Math.cos(fovHalf);
    const persp = 1 - nz * 0.14;
    g.beginPath();
    g.moveTo(rcx, rcy);
    g.lineTo(rcx + nx * rx * persp, rcy - nz * ry * persp);
    g.stroke();
  }

  // 5. 3D-elevated blips on the sim-grid (with vertical altitude stems for airborne units)
  for (const b of S.blips) {
    let nx = -b.l / range; // right is -left
    let nz = b.f / range;  // forward is +f
    const d = Math.hypot(nx, nz);
    let edge = false;
    if (d > 1) { nx /= d; nz /= d; edge = true; }
    const persp = 1 - nz * 0.14;
    const sx = rcx + nx * rx * persp;
    const dhY = edge ? 0 : Math.max(-35, Math.min(85, b.y || 0));
    const dhG = edge ? 0 : Math.max(-35, Math.min(85, b.gy || 0));
    const sy = rcy - nz * ry * persp - dhY * elevK;
    const syG = rcy - nz * ry * persp - dhG * elevK;

    // Vertical drop-stalk for hovering drones
    if (!edge && Math.abs(dhY - dhG) > 2.5) {
      g.strokeStyle = 'rgba(255,255,255,0.45)';
      g.lineWidth = 1 * u;
      g.beginPath(); g.moveTo(sx, syG); g.lineTo(sx, sy); g.stroke();
    }

    g.fillStyle = b.color;
    g.globalAlpha = edge ? 0.55 : 1;
    const sz = (b.size || 4.5) * u;
    if (b.shape === 'circle') {
      g.beginPath(); g.arc(sx, sy, sz * 0.65, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 0.8 * u; g.stroke();
    } else if (b.shape === 'diamond') {
      g.save(); g.translate(sx, sy); g.rotate(Math.PI / 4);
      g.fillRect(-sz * 0.55, -sz * 0.55, sz * 1.1, sz * 1.1);
      g.restore();
    } else {
      g.fillRect(sx - sz * 0.55, sy - sz * 0.55, sz * 1.1, sz * 1.1);
    }
    g.globalAlpha = 1;
  }

  // Center bright white player dot
  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(rcx, rcy, 3.6 * u, 0, Math.PI * 2); g.fill();

  // 6. Orbiting Cardinal N / E / S / W badges on the tilted dish rim
  // World North = (0, -1), East = (1, 0), South = (0, 1), West = (-1, 0)
  const cards = [
    ['N', 0, -1],
    ['E', 1, 0],
    ['S', 0, 1],
    ['W', -1, 0],
  ];
  for (const [label, dx, dz] of cards) {
    const f = dx * sinY + dz * cosY;
    const l = dx * cosY - dz * sinY;
    const nx = -l, nz = f;
    const bx = rcx + nx * rx * 1.04;
    const by = rcy - nz * ry * 1.04;
    g.fillStyle = '#eef6f2';
    g.beginPath(); g.arc(bx, by, 9 * u, 0, Math.PI * 2); g.fill();
    txt(g, label, bx, by + 4.5 * u, 12 * u, '#07140f', 'center', 800);
  }

  g.restore();
}

/**
 * Interactive Tactical Area Map ([M]):
 * Shaded topographical map of the entire 3.6km x 3.6km sector.
 * Left-click anywhere to place a Target Waypoint; right-click to clear; [M] or click outside to close.
 */
function drawAreaMap(g, w, h, u, S) {
  const m = S.areaMap;
  const { x, y, s } = m.box;
  const toScreen = (wx, wz) => [
    x + ((wx + m.half) / m.world) * s,
    y + ((wz + m.half) / m.world) * s,
  ];

  g.save();
  // Dark tactical backdrop
  g.fillStyle = 'rgba(2, 6, 12, 0.78)';
  g.fillRect(0, 0, w, h);

  // Outer tactical frame
  const pad = 16 * u;
  g.fillStyle = 'rgba(4, 12, 18, 0.92)';
  g.fillRect(x - pad, y - 46 * u, s + pad * 2, s + 98 * u);
  g.strokeStyle = 'rgba(110, 230, 255, 0.42)';
  g.lineWidth = 1.5 * u;
  g.strokeRect(x - pad + 0.5, y - 46 * u + 0.5, s + pad * 2, s + 98 * u);

  // Header
  txt(g, 'SECTOR TACTICAL MAP  —  VESTA PRIME (3.6 KM)', x, y - 20 * u, 18 * u, '#dff8ff', 'left', 700);
  txt(g, '[M] / [ESC]  CLOSE', x + s, y - 20 * u, 13 * u, C2, 'right', 700);

  // Pre-rendered shaded topographical map
  g.drawImage(m.canvas, x, y, s, s);
  g.strokeStyle = 'rgba(110, 230, 255, 0.5)';
  g.strokeRect(x + 0.5, y + 0.5, s, s);

  // Cardinal indicators around map edges
  txt(g, 'N', x + s / 2, y + 16 * u, 14 * u, C2, 'center', 700);
  txt(g, 'S', x + s / 2, y + s - 8 * u, 14 * u, C1M, 'center', 700);
  txt(g, 'W', x + 12 * u, y + s / 2 + 5 * u, 14 * u, C1M, 'center', 700);
  txt(g, 'E', x + s - 12 * u, y + s / 2 + 5 * u, 14 * u, C1M, 'center', 700);

  // Ark Ashfall wreck
  {
    const [ax, ay] = toScreen(m.ark.x, m.ark.z);
    g.fillStyle = '#dce6ef';
    g.fillRect(ax - 6 * u, ay - 3 * u, 12 * u, 6 * u);
    txt(g, 'ARK ASHFALL', ax, ay - 8 * u, 11 * u, '#dce6ef', 'center', 700);
  }

  // Lumenite deposits
  for (const d of m.deposits) {
    if (d.amount <= 0) continue;
    const [dx, dy] = toScreen(d.x, d.z);
    g.save();
    g.translate(dx, dy); g.rotate(Math.PI / 4);
    g.fillStyle = '#55f5ff';
    g.fillRect(-3.5 * u, -3.5 * u, 7 * u, 7 * u);
    g.restore();
  }

  // Destructible targets & Recon Drones
  for (const t of m.targets) {
    if (!t.alive) continue;
    const [tx, ty] = toScreen(t.pos.x, t.pos.z);
    if (t.kind === 'drone') {
      g.fillStyle = CR;
      g.beginPath(); g.arc(tx, ty, 4 * u, 0, Math.PI * 2); g.fill();
    } else {
      g.fillStyle = '#3dff70';
      g.fillRect(tx - 3.5 * u, ty - 3.5 * u, 7 * u, 7 * u);
    }
  }

  // Tank position when on foot
  if (S.mode === 'foot') {
    const [tx, ty] = toScreen(m.tank.x, m.tank.z);
    g.fillStyle = C2;
    g.fillRect(tx - 5 * u, ty - 5 * u, 10 * u, 10 * u);
    txt(g, 'WARDEN', tx, ty + 16 * u, 11 * u, C2, 'center', 700);
  }

  // Mission objective marker
  if (m.objPos) {
    const [ox, oy] = toScreen(m.objPos.x, m.objPos.z);
    g.strokeStyle = C1; g.lineWidth = 2 * u;
    g.save(); g.translate(ox, oy); g.rotate(Math.PI / 4);
    g.strokeRect(-7 * u, -7 * u, 14 * u, 14 * u);
    g.restore();
  }

  // Custom user Target Waypoint + dashed route line from player
  const [px, py] = toScreen(m.player.x, m.player.z);
  if (m.customTarget) {
    const [cx2, cy2] = toScreen(m.customTarget.x, m.customTarget.z);
    g.save();
    g.strokeStyle = 'rgba(255, 102, 232, 0.72)';
    g.setLineDash([6 * u, 5 * u]);
    g.lineWidth = 1.6 * u;
    g.beginPath(); g.moveTo(px, py); g.lineTo(cx2, cy2); g.stroke();
    g.setLineDash([]);
    g.strokeStyle = '#ff66e8'; g.lineWidth = 2.2 * u;
    g.translate(cx2, cy2); g.rotate(Math.PI / 4);
    g.strokeRect(-8 * u, -8 * u, 16 * u, 16 * u);
    g.fillStyle = '#ff66e8'; g.fillRect(-3 * u, -3 * u, 6 * u, 6 * u);
    g.restore();
    txt(g, 'TARGET', cx2, cy2 - 14 * u, 12 * u, '#ff88ee', 'center', 700);
  }

  // Player arrow & view cone
  const fx = Math.sin(m.player.yaw), fz = Math.cos(m.player.yaw);
  const ang = Math.atan2(fz, fx);
  g.save();
  g.translate(px, py);
  g.rotate(ang);
  g.fillStyle = 'rgba(255,255,255,0.14)';
  g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 38 * u, -0.52, 0.52); g.closePath(); g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.moveTo(9 * u, 0); g.lineTo(-6 * u, -5.5 * u); g.lineTo(-3 * u, 0); g.lineTo(-6 * u, 5.5 * u); g.closePath(); g.fill();
  g.restore();

  // Footer instructions & legend (two clean centered rows)
  txt(g, 'LEFT-CLICK MAP: SET TARGET WAYPOINT   ·   RIGHT-CLICK: CLEAR WAYPOINT', x + s / 2, y + s + 20 * u, 13 * u, C2, 'center', 700);
  txt(g, 'CYAN: LUMENITE  ·  RED: DRONES  ·  GREEN: PYLONS  ·  MAGENTA: TARGET', x + s / 2, y + s + 38 * u, 11.5 * u, C1M, 'center', 600);

  g.restore();
}


