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
  drawReticle(g, w, h, cx, cy, u, S);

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

  // ---- LEFT SIDE: In-World Tutorial Objective Card (clean, compact)
  if (S.obj) {
    const ox = 28 * u, oy = 84 * u, ow = 435 * u, oh = 94 * u;
    panel(g, ox, oy, ow, oh, S.obj.color || C1);
    txt(g, `OBJECTIVE  ${S.obj.step}`, ox + 14 * u, oy + 22 * u, 13 * u, S.obj.color || C1, 'left', 700);
    txt(g, S.obj.title, ox + 14 * u, oy + 44 * u, 20 * u, '#eef9ff', 'left', 700);
    txt(g, S.obj.hint, ox + 14 * u, oy + 65 * u, 14 * u, C2, 'left', 600);
    txt(g, S.obj.sub, ox + 14 * u, oy + 83 * u, 13 * u, C1M, 'left', 500);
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

  // ---- RIGHT TOP: Minimal Keybind Reference (quiet & clean)
  const kx = w - 248 * u, ky = 84 * u, kw = 220 * u;
  const binds = S.mode === 'tank'
    ? [['WASD', 'Thrust / Strafe'], ['MOUSE', 'Steer & Aim'], ['LMB', '120mm Cannon'], ['SPACE', 'Jump Jets'], ['V', '1st / 3rd View'], ['F', 'Bail Out (EVA)'], ['T', 'Threat Vision']]
    : [['WASD', 'Move · Shift Run'], ['RMB', 'Red Dot Zoom'], ['LMB', 'Pulse Laser'], ['SPACE', 'Hop / Suit Jets'], ['E', 'Mine Crystals'], ['V', '1st / 3rd View'], ['F', 'Enter Tank'], ['T', 'Threat Vision']];
  if (S.showHints) {
    const kh = 24 * u + binds.length * 20 * u;
    panel(g, kx, ky, kw, kh, C1D);
    txt(g, 'CONTROLS  [H]', kx + 12 * u, ky + 18 * u, 12 * u, C1M, 'left', 700);
    binds.forEach(([k, v], i) => {
      const y = ky + 38 * u + i * 20 * u;
      txt(g, k, kx + 12 * u, y, 13 * u, C2, 'left', 700);
      txt(g, v, kx + kw - 10 * u, y, 13 * u, 'rgba(220,242,255,0.82)', 'right', 500);
    });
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
    txt(g, S.ads ? 'RED DOT ZOOM' : (S.mining ? 'MINING BEAM' : 'READY'), rx + 14 * u, ry + 45 * u, 13 * u, S.ads ? CR : C2);
    bar(g, rx + 14 * u, ry + 55 * u, rw - 28 * u, 6 * u, S.laserEnergy, S.laserEnergy < 0.25 ? CR : C1);
  }
  txt(g, 'LUMENITE', rx + 14 * u, ry + 82 * u, 13 * u, C1M);
  txt(g, `${Math.floor(S.lumen)} u`, rx + rw - 14 * u, ry + 83 * u, 20 * u, '#7ff0ff', 'right', 700);

  // Compact circular radar above weapon panel
  const rr = 66 * u, rcx = w - 28 * u - rr, rcy = ry - 18 * u - rr;
  g.fillStyle = 'rgba(4,12,18,0.58)';
  g.beginPath(); g.arc(rcx, rcy, rr, 0, Math.PI * 2); g.fill();
  g.strokeStyle = C1D; g.lineWidth = 1.2 * u;
  g.beginPath(); g.arc(rcx, rcy, rr, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(rcx, rcy, rr * 0.5, 0, Math.PI * 2); g.stroke();
  for (const b of S.blips) {
    const d = Math.hypot(b.f, b.l) / S.radarRange;
    let bx = (-b.l / S.radarRange) * rr;
    let by = (-b.f / S.radarRange) * rr;
    let edge = false;
    if (d > 1) { bx /= d; by /= d; edge = true; }
    g.fillStyle = b.color;
    g.globalAlpha = edge ? 0.5 : 1;
    const sz = (b.size || 3.5) * u;
    g.fillRect(rcx + bx - sz / 2, rcy + by - sz / 2, sz, sz);
    g.globalAlpha = 1;
  }
  g.fillStyle = '#ffffff';
  g.beginPath(); g.moveTo(rcx, rcy - 6 * u); g.lineTo(rcx - 4 * u, rcy + 5 * u); g.lineTo(rcx + 4 * u, rcy + 5 * u); g.fill();

  // ---- Contextual Prompt & Status Toasts (bottom-center, non-intrusive)
  if (S.prompt) {
    txt(g, S.prompt, cx, h - 108 * u, 18 * u, C2, 'center', 700);
  }
  S.msgs.forEach((m, i) => {
    txt(g, m.text, cx, h - 70 * u + i * 22 * u, 16 * u, m.color || C1, 'center', 600);
  });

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

  // Standard clean reticle
  g.save();
  g.strokeStyle = S.mode === 'tank' ? C1 : 'rgba(210,245,255,0.85)';
  g.lineWidth = 1.6 * u;
  const r = (S.mode === 'tank' ? 16 : 9) * u;
  const gap = (S.mode === 'tank' ? 6 : 4) * u;
  g.beginPath();
  g.moveTo(cx - r, cy); g.lineTo(cx - gap, cy);
  g.moveTo(cx + r, cy); g.lineTo(cx + gap, cy);
  g.moveTo(cx, cy - r); g.lineTo(cx, cy - gap);
  g.moveTo(cx, cy + r); g.lineTo(cx, cy + gap);
  g.stroke();
  g.fillStyle = S.mode === 'tank' ? C1 : '#ff5544';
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
