const C1 = '#8fe9ff', C1D = 'rgba(143,233,255,0.28)', C2 = '#ffb347', CR = '#ff5a4a';
const FONT = '"Rajdhani","Share Tech Mono",ui-monospace,Menlo,Consolas,monospace';

function txt(g, s, x, y, size, color = C1, align = 'left') {
  g.font = `600 ${size}px ${FONT}`; g.textAlign = align; g.fillStyle = color; g.fillText(s, x, y);
}
function bar(g, x, y, w, h, f, color, back = 'rgba(0,0,0,0.45)') {
  g.fillStyle = back; g.fillRect(x, y, w, h);
  g.fillStyle = color; g.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * f), h - 4);
  g.strokeStyle = C1D; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w, h);
}

export function drawHUD(g, S) {
  const { w, h } = S, u = h / 1080;
  g.clearRect(0, 0, w, h);
  g.save();
  g.shadowColor = 'rgba(80,200,255,0.7)'; g.shadowBlur = 6 * u;

  frame(g, w, h, S);

  // ---- compass tape
  const cx = w / 2, tw = 560 * u;
  g.save(); g.beginPath(); g.rect(cx - tw / 2, 18 * u, tw, 54 * u); g.clip();
  const head = S.heading, span = 110;
  for (let d = Math.floor(head - span / 2); d <= head + span / 2; d++) {
    if (d % 5) continue;
    const x = cx + ((d - head) / span) * tw, b = ((d % 360) + 360) % 360;
    g.strokeStyle = C1; g.lineWidth = 1.4 * u;
    g.beginPath(); g.moveTo(x, 20 * u); g.lineTo(x, (b % 15 ? 30 : 38) * u); g.stroke();
    if (b % 15 === 0) {
      const card = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[b];
      txt(g, card || String(b).padStart(3, '0'), x, 62 * u, (card ? 26 : 18) * u, card ? C2 : C1, 'center');
    }
  }
  g.restore();
  g.fillStyle = C2; g.beginPath(); g.moveTo(cx, 76 * u); g.lineTo(cx - 8 * u, 90 * u); g.lineTo(cx + 8 * u, 90 * u); g.fill();
  txt(g, String(Math.round(head) % 360).padStart(3, '0') + '°', cx, 118 * u, 24 * u, C1, 'center');

  // ---- crosshair
  g.strokeStyle = C1; g.lineWidth = 2 * u;
  const r = (S.mode === 'tank' ? 20 : 12) * u;
  g.beginPath();
  g.moveTo(cx - r * 2.2, h / 2); g.lineTo(cx - r * 0.7, h / 2); g.moveTo(cx + r * 2.2, h / 2); g.lineTo(cx + r * 0.7, h / 2);
  g.moveTo(cx, h / 2 - r * 2.2); g.lineTo(cx, h / 2 - r * 0.7); g.moveTo(cx, h / 2 + r * 2.2); g.lineTo(cx, h / 2 + r * 0.7);
  g.stroke();
  g.beginPath(); g.arc(cx, h / 2, 2.2 * u, 0, 7); g.fillStyle = C1; g.fill();

  // ---- ballistic solution (tank)
  if (S.mode === 'tank' && S.traj) {
    g.fillStyle = 'rgba(255,179,71,0.6)';
    for (const p of S.traj.dots) { g.beginPath(); g.arc(p[0] * w, p[1] * h, 2.4 * u, 0, 7); g.fill(); }
    if (S.traj.pip) {
      const [px, py] = [S.traj.pip[0] * w, S.traj.pip[1] * h];
      g.strokeStyle = C2; g.lineWidth = 2.2 * u;
      g.beginPath(); g.rect(px - 11 * u, py - 11 * u, 22 * u, 22 * u); g.stroke();
      g.beginPath(); g.moveTo(px - 17 * u, py); g.lineTo(px - 11 * u, py); g.moveTo(px + 17 * u, py); g.lineTo(px + 11 * u, py); g.stroke();
      txt(g, `${Math.round(S.traj.range)} m   T+${S.traj.tof.toFixed(1)}s`, px + 20 * u, py + 6 * u, 20 * u, C2);
    }
  }

  // ---- prompts / mining
  if (S.prompt) txt(g, S.prompt, cx, h * 0.68, 26 * u, C2, 'center');
  S.msgs.forEach((m, i) => txt(g, m.text, cx, h * 0.76 + i * 30 * u, 24 * u, m.color || C1, 'center'));

  // ---- left panel: vehicle / suit
  const px = 56 * u, py = h - 250 * u;
  g.fillStyle = 'rgba(0,12,18,0.45)'; g.fillRect(px - 16 * u, py - 30 * u, 420 * u, 240 * u);
  g.strokeStyle = C1D; g.strokeRect(px - 16 * u, py - 30 * u, 420 * u, 240 * u);
  txt(g, S.mode === 'tank' ? 'WARDEN  MK-I  HOVER TANK' : 'EVA  SUIT  TELEMETRY', px, py - 4 * u, 22 * u, C2);
  txt(g, 'SPEED', px, py + 38 * u, 18 * u, C1D.replace('0.28', '0.9')); txt(g, `${(S.speed * 3.6).toFixed(0)} km/h`, px + 380 * u, py + 38 * u, 26 * u, C1, 'right');
  txt(g, 'ALTITUDE', px, py + 70 * u, 18 * u, C1D.replace('0.28', '0.9')); txt(g, `${S.agl.toFixed(1)} m AGL`, px + 380 * u, py + 70 * u, 26 * u, C1, 'right');
  txt(g, 'GRAVITY', px, py + 102 * u, 18 * u, C1D.replace('0.28', '0.9')); txt(g, `${S.grav.toFixed(2)} m/s²`, px + 380 * u, py + 102 * u, 26 * u, C1, 'right');
  txt(g, 'JET PRESSURE', px, py + 138 * u, 18 * u, C1D.replace('0.28', '0.9'));
  bar(g, px, py + 146 * u, 380 * u, 16 * u, S.jet, S.jet < 0.2 ? CR : C1);
  if (S.mode === 'tank') {
    txt(g, 'LIFE SUPPORT', px, py + 188 * u, 18 * u, C1D.replace('0.28', '0.9')); txt(g, 'O₂ RECYCLER  NOMINAL  ∞', px + 380 * u, py + 188 * u, 20 * u, C1, 'right');
  } else {
    const low = S.o2 < 0.25, col = low ? (Math.floor(S.time * 4) % 2 ? CR : C2) : C1;
    txt(g, 'SUIT O₂', px, py + 188 * u, 18 * u, C1D.replace('0.28', '0.9'));
    txt(g, `${Math.round(S.o2 * 100)}%   ${Math.max(0, Math.round(S.o2Sec / 60 * 10) / 10)} min`, px + 380 * u, py + 188 * u, 22 * u, col, 'right');
    bar(g, px, py + 196 * u, 380 * u, 12 * u, S.o2, col);
  }

  // ---- right panel: weapon + cargo
  const rx = w - 56 * u - 380 * u, ry = h - 150 * u;
  g.fillStyle = 'rgba(0,12,18,0.45)'; g.fillRect(rx - 16 * u, ry - 30 * u, 412 * u, 160 * u);
  g.strokeStyle = C1D; g.strokeRect(rx - 16 * u, ry - 30 * u, 412 * u, 160 * u);
  if (S.mode === 'tank') {
    txt(g, '120mm  AP-HE  CANNON', rx, ry - 4 * u, 22 * u, C2);
    txt(g, 'ROUNDS', rx, ry + 38 * u, 18 * u, C1D.replace('0.28', '0.9')); txt(g, String(S.ammo), rx + 380 * u, ry + 38 * u, 30 * u, C1, 'right');
    txt(g, S.reload > 0 ? 'LOADING' : 'READY', rx, ry + 76 * u, 18 * u, S.reload > 0 ? C2 : C1);
    bar(g, rx, ry + 84 * u, 380 * u, 12 * u, 1 - S.reload, S.reload > 0 ? C2 : C1);
  } else {
    txt(g, 'MINING  BEAM', rx, ry - 4 * u, 22 * u, C2);
    txt(g, S.mining ? 'EXTRACTING...' : 'STANDBY', rx, ry + 38 * u, 22 * u, S.mining ? C2 : C1);
  }
  txt(g, 'LUMENITE', rx, ry + 118 * u, 20 * u, '#7ff0ff'); txt(g, `${Math.floor(S.lumen)} u`, rx + 380 * u, ry + 118 * u, 30 * u, '#7ff0ff', 'right');

  // ---- radar
  const rr = 108 * u, rcx = w - 56 * u - rr - 150 * u, rcy = h - 150 * u - 60 * u - rr;
  g.fillStyle = 'rgba(0,14,20,0.5)'; g.beginPath(); g.arc(rcx, rcy, rr, 0, 7); g.fill();
  g.strokeStyle = C1D; g.lineWidth = 1.5 * u;
  for (const k of [0.33, 0.66, 1]) { g.beginPath(); g.arc(rcx, rcy, rr * k, 0, 7); g.stroke(); }
  g.beginPath(); g.moveTo(rcx - rr, rcy); g.lineTo(rcx + rr, rcy); g.moveTo(rcx, rcy - rr); g.lineTo(rcx, rcy + rr); g.stroke();
  for (const b of S.blips) {
    const d = Math.hypot(b.f, b.l) / S.radarRange;
    let bx = -b.l / S.radarRange * rr, by = -b.f / S.radarRange * rr;
    let edge = false; if (d > 1) { bx /= d; by /= d; edge = true; }
    g.fillStyle = b.color; g.globalAlpha = edge ? 0.55 : 1;
    g.save(); g.translate(rcx + bx, rcy + by); g.rotate(Math.PI / 4);
    const s = (b.size || 5) * u; g.fillRect(-s, -s, s * 2, s * 2); g.restore(); g.globalAlpha = 1;
  }
  g.fillStyle = C1; g.beginPath(); g.moveTo(rcx, rcy - 9 * u); g.lineTo(rcx - 6 * u, rcy + 7 * u); g.lineTo(rcx + 6 * u, rcy + 7 * u); g.fill();
  txt(g, `RADAR  ${S.radarRange} m`, rcx, rcy + rr + 22 * u, 16 * u, C1D.replace('0.28', '0.9'), 'center');

  g.restore();

  // ---- unlocked / help
  if (S.help) {
    const lines = S.mode === 'tank'
      ? ['W/S  THROTTLE      A/D  TURN      Q/E  STRAFE', 'MOUSE  AIM TURRET      LMB  FIRE      SPACE (HOLD)  JUMP JETS', 'F  BAIL OUT      H  HIDE HELP']
      : ['WASD  WALK      SHIFT  RUN      SPACE  HOP / JETS', 'MOUSE  LOOK      HOLD LMB  MINE LUMENITE (aim at crystals)', 'F  ENTER TANK (stand beside it)      H  HIDE HELP'];
    g.fillStyle = 'rgba(0,12,18,0.55)'; g.fillRect(cx - 420 * u, 150 * u, 840 * u, 108 * u);
    lines.forEach((l, i) => txt(g, l, cx, 182 * u + i * 30 * u, 21 * u, C1, 'center'));
  }
  if (!S.locked) {
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, w, h);
    txt(g, 'ASHFALL COMMANDER', cx, h * 0.42, 64 * u, '#dff6ff', 'center');
    txt(g, 'CLICK TO TAKE COMMAND', cx, h * 0.42 + 56 * u, 26 * u, C2, 'center');
  }
  if (S.fade > 0) { g.fillStyle = `rgba(0,0,0,${S.fade})`; g.fillRect(0, 0, w, h); }
}

/** Cockpit canopy (tank) or helmet visor (EVA). */
function frame(g, w, h, S) {
  g.save(); g.shadowBlur = 0;
  if (S.mode === 'tank') {
    const L = w * 0.035, T = h * 0.05, B = h * 0.13;
    g.fillStyle = 'rgba(6,8,10,0.94)';
    g.beginPath();
    g.rect(0, 0, w, h);
    g.moveTo(L + w * 0.03, T); g.lineTo(w - L - w * 0.03, T); g.lineTo(w - L, T + h * 0.05); g.lineTo(w - L, h - B - h * 0.04);
    g.lineTo(w - L - w * 0.06, h - B); g.lineTo(L + w * 0.06, h - B); g.lineTo(L, h - B - h * 0.04); g.lineTo(L, T + h * 0.05); g.closePath();
    g.fill('evenodd');
    g.strokeStyle = 'rgba(120,200,230,0.22)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(L + w * 0.03, T); g.lineTo(w - L - w * 0.03, T); g.lineTo(w - L, T + h * 0.05); g.lineTo(w - L, h - B - h * 0.04);
    g.lineTo(w - L - w * 0.06, h - B); g.lineTo(L + w * 0.06, h - B); g.lineTo(L, h - B - h * 0.04); g.lineTo(L, T + h * 0.05); g.closePath(); g.stroke();
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0.35)'); gr.addColorStop(0.2, 'rgba(0,0,0,0)'); gr.addColorStop(0.8, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.5)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  } else {
    const gr = g.createRadialGradient(w / 2, h / 2, h * 0.38, w / 2, h / 2, h * 0.95);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.75, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0.92)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(200,230,255,0.10)'; g.lineWidth = 3;
    g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.46, h * 0.47, 0, Math.PI * 1.08, Math.PI * 1.32); g.stroke();
    g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.45, h * 0.46, 0, Math.PI * 1.65, Math.PI * 1.8); g.stroke();
    if (S.o2 < 0.25) {
      const p = 0.12 + 0.1 * Math.sin(S.time * 6);
      const rg = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.9);
      rg.addColorStop(0, 'rgba(255,0,0,0)'); rg.addColorStop(1, `rgba(255,30,10,${p + (0.25 - S.o2)})`);
      g.fillStyle = rg; g.fillRect(0, 0, w, h);
    }
  }
  g.restore();
}
