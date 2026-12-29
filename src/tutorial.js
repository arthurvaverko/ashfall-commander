import * as THREE from 'three';
import { mesh, glowColor, makePanelTexture } from './models.js';
import { heightAt } from './terrain.js';
import { rel, PLATEAU } from './world.js';

/**
 * In-world onboarding scenario + destructible targets & hostile recon drones.
 * Designed like a real opening training range right outside the Ark Ashfall wreck.
 */
export function buildScenario(scene) {
  const tex = makePanelTexture([96, 86, 82], '#ff4d2e');
  const armorMat = new THREE.MeshStandardMaterial({ map: tex, metalness: 0.65, roughness: 0.42 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1d24, metalness: 0.85, roughness: 0.35 });
  const redGlow = new THREE.MeshBasicMaterial({ color: glowColor(1.45, 0.22, 0.16) });
  const amberGlow = new THREE.MeshBasicMaterial({ color: glowColor(1.25, 0.72, 0.18) });
  const cyanGlow = new THREE.MeshBasicMaterial({ color: glowColor(0.22, 1.05, 1.4) });

  const targets = [];   // destructible objects & hostile drones
  const debris = [];    // flying chunks from destroyed targets

  // --- Helper: holographic waypoint gate / beacon
  function makeGate(x, z, radius = 9, colorMat = cyanGlow) {
    const g = new THREE.Group();
    const y = heightAt(x, z);
    g.position.set(x, y, z);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.16, 10, 48), colorMat);
    ring.position.y = radius * 0.65;
    g.add(ring);
    // Side pylons
    for (const s of [-1, 1]) {
      g.add(mesh(new THREE.BoxGeometry(0.9, 4.5, 0.9), darkMat, s * (radius + 0.5), 2.25, 0));
      g.add(mesh(new THREE.BoxGeometry(0.35, 3.4, 0.35), colorMat, s * (radius + 0.5), 2.5, 0.4, false));
    }
    scene.add(g);
    return { group: g, ring, pos: new THREE.Vector3(x, y + radius * 0.5, z), radius };
  }

  // --- Helper: destructible armored munition pylon / target crate
  function addCrate(x, z, groupTag, label = 'MUNITION PYLON') {
    const g = new THREE.Group();
    const y = heightAt(x, z);
    g.position.set(x, y, z);
    g.add(mesh(new THREE.BoxGeometry(3.2, 3.2, 3.2), armorMat, 0, 1.6, 0));
    g.add(mesh(new THREE.BoxGeometry(3.5, 0.45, 3.5), darkMat, 0, 0.25, 0));
    g.add(mesh(new THREE.BoxGeometry(3.5, 0.45, 3.5), darkMat, 0, 3.0, 0));
    // Glowing volatile core strips
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 2.4, 12), amberGlow);
    core.position.y = 1.6;
    g.add(core);
    for (const s of [-1, 1]) {
      g.add(mesh(new THREE.BoxGeometry(0.25, 2.2, 3.35), amberGlow, s * 1.55, 1.6, 0, false));
    }
    scene.add(g);
    targets.push({
      id: targets.length,
      kind: 'crate',
      groupTag,
      label,
      mesh: g,
      pos: new THREE.Vector3(x, y + 1.6, z),
      baseY: y + 1.6,
      radius: 2.8,
      hp: 80,
      maxHp: 80,
      alive: true,
      hitFlash: 0,
      phase: Math.random() * 6.28,
    });
  }

  // --- Helper: hostile hovering Recon Target Drone (for laser carbine + threat HUD)
  function addDrone(x, z, hoverH, groupTag, label = 'RECON DRONE') {
    const g = new THREE.Group();
    const y = heightAt(x, z) + hoverH;
    g.position.set(x, y, z);
    // Armored octagonal core
    g.add(mesh(new THREE.OctahedronGeometry(1.15, 1), darkMat, 0, 0, 0));
    // Outer gyro ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.14, 10, 28), armorMat);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    // Glowing red hostile sensor eye
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.52, 14, 10), redGlow);
    g.add(eye);
    // Stabilizer fins
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      g.add(mesh(new THREE.BoxGeometry(0.2, 0.85, 0.7), armorMat, Math.cos(a) * 1.45, 0, Math.sin(a) * 1.45, false));
    }
    scene.add(g);
    targets.push({
      id: targets.length,
      kind: 'drone',
      groupTag,
      label,
      mesh: g,
      ring,
      pos: new THREE.Vector3(x, y, z),
      basePos: new THREE.Vector3(x, y, z),
      radius: 2.1,
      hp: 60,
      maxHp: 60,
      alive: true,
      hitFlash: 0,
      phase: Math.random() * 6.28,
      orbitR: 5 + Math.random() * 4,
    });
  }

  // === Scenario Layout (all aligned cleanly ahead of spawn) ===
  // 1. Movement / Strafe Gate 55m ahead
  const pGate1 = rel(58, 0);
  const gate1 = makeGate(pGate1.x, pGate1.z, 9.5, cyanGlow);
  gate1.group.rotation.y = Math.atan2(pGate1.x, pGate1.z);

  // 2. Live-Fire Cannon Range: 3 destructible munition pylons 125m ahead
  for (const s of [-22, 0, 22]) {
    const p = rel(128, s);
    addCrate(p.x, p.z, 'range', 'TARGET PYLON');
  }

  // 3. Jump-Jet Plateau Beacon on top of PLATEAU
  const gateMesa = makeGate(PLATEAU.x, PLATEAU.z, 8.5, amberGlow);
  gateMesa.group.visible = false;

  // 4. Hostile Recon Drones hovering near the Mesa & ridge for EVA Laser Carbine + Red Dot + Threat HUD
  const droneCoords = [
    { x: PLATEAU.x + 28, z: PLATEAU.z + 18, h: 7 },
    { x: PLATEAU.x - 26, z: PLATEAU.z + 26, h: 9 },
    { x: PLATEAU.x + 6, z: PLATEAU.z - 32, h: 8 },
  ];
  droneCoords.forEach((dc, idx) => addDrone(dc.x, dc.z, dc.h, 'eva_drones', `RECON DRONE 0${idx + 1}`));

  // 5. Extra free-roam destructibles & drones scattered in the nearby valley
  const extraCrates = [rel(260, 85), rel(290, -115), rel(-110, 140), rel(180, 140)];
  extraCrates.forEach((p) => addCrate(p.x, p.z, 'roam', 'SALVAGE CACHE'));
  const extraDrones = [rel(310, 40), rel(340, -60), rel(-140, 180), rel(160, 210)];
  extraDrones.forEach((p, idx) => addDrone(p.x, p.z, 11, 'roam', `HOSTILE SCOUT 0${idx + 1}`));

  // --- Debris chunk geometry/material for explosions
  const chunkGeo = new THREE.DodecahedronGeometry(0.55, 0);
  const chunkMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, metalness: 0.7, roughness: 0.45 });

  function spawnDebris(pos, count = 16) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(chunkGeo, chunkMat);
      m.position.copy(pos);
      m.scale.set(0.5 + Math.random() * 1.1, 0.4 + Math.random() * 0.9, 0.5 + Math.random() * 1.1);
      scene.add(m);
      const a = Math.random() * 6.283, sp = 6 + Math.random() * 20;
      debris.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(a) * sp, 5 + Math.random() * 14, Math.sin(a) * sp),
        rot: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8),
        life: 3.5 + Math.random() * 2.5,
      });
    }
  }

  // --- Tutorial State Machine
  const tut = {
    step: 0, // 0: move gate, 1: cannon range, 2: jump mesa, 3: bail out EVA, 4: laser drones, 5: mine lumenite, 6: done
    done: false,
    stepTimer: 0,
    usedCamera: false,
    usedZoom: false,
    minedStart: 0,
  };

  function damageTarget(t, dmg, onDestroy) {
    if (!t.alive) return false;
    t.hp -= dmg;
    t.hitFlash = 0.16;
    if (t.hp <= 0) {
      t.alive = false;
      scene.remove(t.mesh);
      spawnDebris(t.pos, t.kind === 'crate' ? 18 : 12);
      onDestroy?.(t);
      return true;
    }
    return false;
  }

  function update(dt, time, state) {
    // Animate gates
    gate1.ring.rotation.z = time * 0.6;
    gateMesa.ring.rotation.z = -time * 0.8;

    // Animate drones & hit flashes
    for (const t of targets) {
      if (!t.alive) continue;
      if (t.kind === 'drone') {
        const ang = time * 0.55 + t.phase;
        t.pos.set(
          t.basePos.x + Math.cos(ang) * t.orbitR,
          t.basePos.y + Math.sin(time * 1.8 + t.phase) * 1.4,
          t.basePos.z + Math.sin(ang) * t.orbitR
        );
        t.mesh.position.copy(t.pos);
        t.mesh.rotation.y = time * 1.2 + t.phase;
        if (t.ring) t.ring.rotation.z = time * 3.0;
      }
      if (t.hitFlash > 0) {
        t.hitFlash -= dt;
        t.mesh.scale.setScalar(1 + t.hitFlash * 0.6);
      } else {
        t.mesh.scale.setScalar(1);
      }
    }

    // Update debris chunks (lunar gravity, bounce)
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i];
      d.life -= dt;
      if (d.life <= 0) { scene.remove(d.mesh); debris.splice(i, 1); continue; }
      d.vel.y -= 3.72 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.rotation.x += d.rot.x * dt;
      d.mesh.rotation.y += d.rot.y * dt;
      const gy = heightAt(d.mesh.position.x, d.mesh.position.z) + 0.3;
      if (d.mesh.position.y < gy) {
        d.mesh.position.y = gy;
        d.vel.y = Math.abs(d.vel.y) * 0.3;
        d.vel.x *= 0.65; d.vel.z *= 0.65;
      }
      if (d.life < 0.8) d.mesh.scale.multiplyScalar(0.95);
    }

    // Advance tutorial steps
    if (tut.done) return;
    tut.stepTimer += dt;
    const refPos = state.mode === 'tank' ? state.tankPos : state.footPos;

    if (tut.step === 0) {
      gate1.group.visible = true;
      if (refPos.distanceTo(gate1.pos) < 16) {
        gate1.group.visible = false;
        tut.step = 1; tut.stepTimer = 0;
        state.toast('THRUSTERS NOMINAL — TEST 120MM CANNON ON TARGET PYLONS', '#8fe9ff');
      }
    } else if (tut.step === 1) {
      const left = targets.filter((t) => t.groupTag === 'range' && t.alive).length;
      if (left === 0) {
        gateMesa.group.visible = true;
        tut.step = 2; tut.stepTimer = 0;
        state.toast('TARGETS DESTROYED — BOOST ONTO THE MESA WITH JUMP JETS', '#ffb347');
      }
    } else if (tut.step === 2) {
      if (refPos.distanceTo(gateMesa.pos) < 22 && refPos.y > heightAt(PLATEAU.x, PLATEAU.z) - 2) {
        gateMesa.group.visible = false;
        tut.step = 3; tut.stepTimer = 0;
        state.toast('MESA SECURED — SLOW DOWN & PRESS [F] TO DEPLOY IN BATTLE SUIT', '#8fe9ff');
      }
    } else if (tut.step === 3) {
      if (state.mode === 'foot') {
        tut.step = 4; tut.stepTimer = 0;
        state.toast('EVA ACTIVE — HOLD [RMB] FOR RED DOT & DESTROY RECON DRONES', '#ff6b57');
      }
    } else if (tut.step === 4) {
      const left = targets.filter((t) => t.groupTag === 'eva_drones' && t.alive).length;
      if (left === 0) {
        tut.step = 5; tut.stepTimer = 0; tut.minedStart = state.lumen;
        state.toast('DRONES CLEARED — EXTRACT LUMENITE CRYSTALS & RETURN TO TANK', '#7ff0ff');
      }
    } else if (tut.step === 5) {
      if (state.lumen >= tut.minedStart + 10) {
        tut.step = 6; tut.done = true;
        state.toast('ALL SYSTEMS VERIFIED — SECTOR OPEN FOR EXPLORATION', '#8fe9ff', 6000);
      }
    }
  }

  function getObjective(deposits, refPos) {
    if (tut.done) return null;
    if (tut.step === 0) {
      return {
        step: '01 / 06',
        title: 'HOVER & STRAFE',
        hint: 'WASD to thrust & strafe · Mouse steers hull',
        sub: 'Drive through the cyan nav-gate ahead · [V] toggles 3rd-person',
        pos: gate1.pos,
        color: '#6ff0ff',
      };
    }
    if (tut.step === 1) {
      const alive = targets.filter((t) => t.groupTag === 'range' && t.alive);
      return {
        step: '02 / 06',
        title: `CANNON RANGE (${3 - alive.length}/3)`,
        hint: 'Aim with Mouse · [LMB] fires 120mm ballistic shell',
        sub: 'Destroy all 3 armored target pylons ahead',
        pos: alive[0]?.pos || null,
        color: '#ffb347',
      };
    }
    if (tut.step === 2) {
      return {
        step: '03 / 06',
        title: 'JUMP-JET ASCENT',
        hint: 'Hold [SPACE] to fire vertical jump jets',
        sub: 'Boost onto the elevated mesa beacon · Jets recharge automatically',
        pos: gateMesa.pos,
        color: '#ffb347',
      };
    }
    if (tut.step === 3) {
      return {
        step: '04 / 06',
        title: 'EVA DEPLOYMENT',
        hint: 'Slow down and press [F] to bail out in Battle Suit',
        sub: 'Press [V] anytime for 3rd-person Halo-style view',
        pos: null,
        color: '#6ff0ff',
      };
    }
    if (tut.step === 4) {
      const alive = targets.filter((t) => t.groupTag === 'eva_drones' && t.alive);
      return {
        step: '05 / 06',
        title: `LASER CARBINE (${3 - alive.length}/3)`,
        hint: 'Hold [RMB] for Red Dot Zoom · [LMB] fires Pulse Laser',
        sub: 'Press [T] for Threat Vision · Neutralize the Recon Drones',
        pos: alive[0]?.pos || null,
        color: '#ff5a4a',
      };
    }
    if (tut.step === 5) {
      let best = null, bd = Infinity;
      for (const d of deposits) {
        if (d.amount <= 0) continue;
        const dist = Math.hypot(d.x - refPos.x, d.z - refPos.z);
        if (dist < bd) { bd = dist; best = d; }
      }
      return {
        step: '06 / 06',
        title: 'LUMENITE HARVEST',
        hint: 'Hold [E] near crystals (or shoot them) to extract Lumenite',
        sub: 'Watch Suit O₂ · Press [F] beside the Warden to re-enter & refill',
        pos: best ? new THREE.Vector3(best.x, best.y + 3, best.z) : null,
        color: '#7ff0ff',
      };
    }
    return null;
  }

  return { targets, update, damageTarget, getObjective, tut };
}
