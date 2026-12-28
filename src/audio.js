/** All sound is synthesised and "interior only": engine hum through the hull, suit breathing, jets,
 *  gun thump and ground-borne rumble. There is no atmosphere, so nothing travels through air. */
export class Sound {
  constructor() { this.ctx = null; this.phase = 0; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const ctx = (this.ctx = new C());
    this.master = ctx.createGain(); this.master.gain.value = 0.8; this.master.connect(ctx.destination);

    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;
    const noise = () => { const s = ctx.createBufferSource(); s.buffer = nb; s.loop = true; s.start(); return s; };

    // hover engine
    this.o1 = ctx.createOscillator(); this.o1.type = 'sawtooth'; this.o1.frequency.value = 40;
    this.o2 = ctx.createOscillator(); this.o2.type = 'square'; this.o2.frequency.value = 61;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 240; this.engineLP = lp;
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0;
    this.o1.connect(lp); this.o2.connect(lp); lp.connect(this.engineGain); this.engineGain.connect(this.master);
    this.o1.start(); this.o2.start();

    // jets
    const jf = ctx.createBiquadFilter(); jf.type = 'bandpass'; jf.frequency.value = 650; jf.Q.value = 0.6;
    this.jetGain = ctx.createGain(); this.jetGain.gain.value = 0;
    noise().connect(jf); jf.connect(this.jetGain); this.jetGain.connect(this.master);

    // suit breathing
    const bf = ctx.createBiquadFilter(); bf.type = 'lowpass'; bf.frequency.value = 900;
    this.breathGain = ctx.createGain(); this.breathGain.gain.value = 0;
    noise().connect(bf); bf.connect(this.breathGain); this.breathGain.connect(this.master);

    // suit electronics hum
    const hum = ctx.createOscillator(); hum.frequency.value = 118; const hg = ctx.createGain(); hg.gain.value = 0.0035;
    hum.connect(hg); hg.connect(this.master); hum.start();
  }

  update(dt, S) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, tank = S.mode === 'tank';
    this.o1.frequency.setTargetAtTime(38 + S.speed * 1.1, t, 0.1);
    this.o2.frequency.setTargetAtTime(58 + S.speed * 1.5, t, 0.1);
    this.engineLP.frequency.setTargetAtTime(200 + S.speed * 7, t, 0.1);
    this.engineGain.gain.setTargetAtTime(tank ? 0.13 + Math.min(S.speed, 35) * 0.002 : 0.012, t, 0.15);
    this.jetGain.gain.setTargetAtTime(S.jet ? (tank ? 0.1 : 0.05) : 0, t, 0.05);
    const stress = S.o2 < 0.2 ? 2.4 : S.running ? 1.7 : 1;
    this.phase += dt * 1.9 * stress;
    const b = Math.max(0, Math.sin(this.phase * Math.PI));
    this.breathGain.gain.setTargetAtTime(tank ? 0 : 0.075 * (0.15 + b * b), t, 0.05);
  }

  _burst(vol, f0, f1, dur, noiseMix = 0.7) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(vol * noiseMix, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + dur);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f0 * 0.18, t); o.frequency.exponentialRampToValueAtTime(28, t + dur);
    const og = ctx.createGain(); og.gain.setValueAtTime(vol, t); og.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(og); og.connect(this.master); o.start(t); o.stop(t + dur);
  }

  fire() { this._burst(0.55, 900, 60, 0.55); }
  laser() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(1450, t); o.frequency.exponentialRampToValueAtTime(220, t + 0.14);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 1.4;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    o.connect(f); f.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.16);
  }
  hitConfirm() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(1800, t); o.frequency.exponentialRampToValueAtTime(2400, t + 0.05);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.07);
  }
  impact(distance) { const v = 0.6 / (1 + distance / 70); if (v > 0.02) setTimeout(() => this._burst(v, 380, 40, 1.1, 0.9), Math.min(distance * 2, 1500)); }
  click() { this._burst(0.08, 3000, 400, 0.08, 1); }
}
