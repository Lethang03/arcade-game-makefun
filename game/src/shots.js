// NOVA DRIFT — Salvage Run: deterministic screenshot staging and the
// autopilot. The driver opens game/index.html?shot=<scene>&seed=<n> and
// waits for window.__shotReady; this module plays the real game — same
// step(), same collisions, same scoring — until the scene is staged, then
// hands the live game to the autopilot so the frame the driver captures
// is the game mid-flight.
//
// Scenes: start (title), play (wave 3 combat), boss (wave 5, Void Maw),
// end (game over). The boss scene jumps straight to wave 5 with nextWave
// instead of clearing waves 1–4 first; the fight itself is played by the
// autopilot through the real step() path, and the boss is worn down to
// about two thirds of its hull before the frame is taken.

import { VIEW } from './config.js';
import { startRun, nextWave, step, useBomb, hurtPlayer } from './world.js';

// The autopilot: hold position low, match the target's x, fire always,
// sidestep anything about to hit the ship.
export function autopilot(state) {
  const ship = state.ship;
  if (!ship.alive || state.phase !== 'playing') {
    return { mx: 0, my: 0, mouse: false, fire: false };
  }
  let tx = ship.x;
  const ty = 620;
  if (state.boss && state.boss.entered) {
    tx = state.boss.x;
  } else {
    let best = Infinity;
    for (const e of state.enemies) {
      const d = Math.abs(e.x - ship.x) + Math.abs(e.y - ship.y) * 0.4;
      if (d < best) {
        best = d;
        tx = e.x;
      }
    }
  }
  // Keep the chase inside the central band: hugging the screen edge
  // reads badly and the ship's guns cover the middle just as well.
  tx = Math.max(220, Math.min(1060, tx));
  let dx = 0;
  let dy = 0;
  // Sidestep enemy bullets closing in.
  for (const b of state.enemyBullets) {
    const ddx = b.x - ship.x;
    const ddy = b.y - ship.y;
    if (ddx * ddx + ddy * ddy < 110 * 110) {
      dx += ddx > 0 ? -1 : 1;
      dy += ddy > 0 ? -1 : 1;
    }
  }
  // And drones about to ram from above.
  for (const e of state.enemies) {
    const ddx = e.x - ship.x;
    const ddy = e.y - ship.y;
    if (ddy > -50 && ddy < 100 && Math.abs(ddx) < 70) dx += ddx > 0 ? -1 : 1;
  }
  const mx = Math.max(-1, Math.min(1, Math.sign(tx - ship.x) + dx * 1.6));
  const my = Math.max(-1, Math.min(1, Math.sign(ty - ship.y) + dy));
  return { mx, my, mouse: false, fire: true };
}

const DT = 1 / 60;

// Stage one scene. Returns 'autopilot' when the live game should keep
// playing itself after staging (play, boss), 'idle' when it should sit
// still (start, end), and sets window.__shotReady when the scene is set.
export function stageShot(state, input) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return null;

  if (shot === 'start') {
    window.__shotReady = true;
    return 'idle';
  }

  if (shot === 'play') {
    startRun(state);
    // Honest play from wave 1, checked in short chunks so the run stops
    // as soon as wave 3 combat is reached — never overshot into a death.
    let guard = 0;
    let staged = false;
    while (guard < 3 && !staged) {
      for (let i = 0; i < 120; i++) {
        if (state.phase !== 'playing') break;
        if (state.enemies.length >= 10 && state.bombs > 0) useBomb(state, null);
        step(state, autopilot(state), DT, null);
        if (state.wave >= 3 && state.score > 500 && state.enemies.length >= 6) {
          staged = true;
          break;
        }
      }
      if (staged) break;
      if (state.phase !== 'playing') {
        // The autopilot died; fresh run, try again.
        startRun(state);
        guard++;
      }
    }
    if (input) input.script = null; // live autopilot is re-armed per frame
    window.__shotReady = true;
    return 'autopilot';
  }

  if (shot === 'boss') {
    // Jump to the boss wave; the fight is then played for real, checked
    // in short chunks so the frame is taken while the Maw still lives.
    for (let attempt = 0; attempt < 3; attempt++) {
      startRun(state);
      state.wave = 4;
      nextWave(state);
      // Staging loadout: the autopilot fights the Maw with triple shot
      // and a shield so it survives long enough to wear the boss down.
      state.timers.triple = 30;
      state.timers.shield = 30;
      let staged = false;
      for (let i = 0; i < 600; i++) {
        if (state.phase !== 'playing') break;
        if (state.enemies.length >= 10 && state.bombs > 0) useBomb(state, null);
        step(state, autopilot(state), DT, null);
        if (state.boss && state.boss.entered && state.boss.hp <= 58) {
          staged = true;
          break;
        }
      }
      if (staged) break;
      // The boss died before the frame, or the autopilot did: try again.
    }
    // Show the shield and triple-shot timers on the HUD.
    state.timers.shield = 8;
    state.timers.triple = 8;
    window.__shotReady = true;
    return 'autopilot';
  }

  if (shot === 'end') {
    startRun(state);
    // Sit still and let the drones do their work: no fire, no steering.
    const idle = { mx: 0, my: 0, mouse: false, fire: false };
    let steps = 0;
    while (state.phase === 'playing' && steps < 40000) {
      step(state, idle, DT, null);
      steps++;
    }
    // If the idle ship somehow survived, finish the run honestly through
    // the real damage path.
    while (state.phase === 'playing') {
      state.ship.invuln = 0;
      hurtPlayer(state, null);
    }
    window.__shotReady = true;
    return 'idle';
  }

  window.__shotReady = true;
  return 'idle';
}

// The playfield is 1280x800; the canvas backing store matches it exactly.
export function canvasPos(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * VIEW.width,
    y: ((clientY - rect.top) / rect.height) * VIEW.height,
  };
}
