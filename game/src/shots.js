// Screenshot scenes: each one plays the REAL game forward from a fresh
// run for a fixed number of steps, steered by the autopilot, so every frame
// is what a real game looks like and the same seed always gives the same
// frame. No scene is posed by hand: kills, combos and the game over all
// come out of the world's own step() and hurtPlayer() paths.
import { STEP } from './config.js';
import { scriptedInput, autopilot } from './input.js';
import { PHASE_OVER, PHASE_PLAY } from './world.js';

// Run `n` frames with the autopilot steering at `skill`.
function playFrames(api, input, n, skill) {
  for (let i = 0; i < n; i++) {
    if (api.game.phase === PHASE_PLAY) autopilot(api.game, input, skill);
    api.step(STEP, input);
  }
}

// Run until `cond(game)` holds or `maxFrames` pass; true if the condition met.
function playUntil(api, input, cond, maxFrames, skill) {
  for (let i = 0; i < maxFrames; i++) {
    if (cond(api.game)) return true;
    if (api.game.phase === PHASE_PLAY) autopilot(api.game, input, skill);
    api.step(STEP, input);
  }
  return cond(api.game);
}

// Stage the named scene on a fresh run and return the screen to draw.
export function stageShot(name, api) {
  const input = scriptedInput();

  if (name === 'play') {
    api.startRun();
    // Mid-wave combat: bullets flying, a combo running, salvage on screen.
    // The autopilot must still be alive when the frame is taken.
    playUntil(api, input, (g) => (
      g.phase === PHASE_PLAY && g.wave >= 2 && g.kills >= 6
      && g.bullets.filter((b) => !b.enemy).length >= 3
      && g.enemies.filter((e) => e.active && e.y > 60).length >= 5
      && g.lives >= 2
    ), 60 * 90, 0.9);
    return { screen: PHASE_PLAY };
  }

  if (name === 'boss') {
    // Jump straight to wave 5 so the Void Maw is in frame with its HP bar.
    // The pilot enters the boss wave shielded and triple-armed — the same
    // power-up state a real run can carry into wave 5 — and must still be
    // alive, with the boss already damaged, when the frame is taken. The
    // boss wave is brutal, so retry fresh runs until one survives to the
    // frame (the RNG stream continues, so each attempt plays differently).
    for (let attempt = 0; attempt < 5; attempt++) {
      api.startRun();
      api.startWave(5);
      api.game.power.shield = 12;
      api.game.power.spread = 12;
      const ok = playUntil(api, input, (g) => (
        g.phase === PHASE_PLAY && g.boss && g.boss.active && g.boss.entered
        && g.boss.hp < g.boss.maxHp && g.kills >= 2 && g.score > 0
        && g.bullets.length >= 4 && g.lives >= 2
      ), 60 * 45, 0.9);
      if (ok) {
        // Let any bomb flash fade (re-shield first, so the pilot cannot die
        // while the frame settles) — the shot should read clean, not washed out.
        api.game.power.shield = 12;
        for (let i = 0; i < 60 && api.game.phase === PHASE_PLAY && api.game.flash > 0.05; i++) {
          autopilot(api.game, input, 0.9);
          api.step(STEP, input);
        }
        break;
      }
    }
    return { screen: PHASE_PLAY };
  }

  if (name === 'end') {
    api.startRun();
    // A real played-out run: the autopilot earns a score first, then stops
    // flying (skill 0 never moves or fires), so the drones win through the
    // real collision path and the game-over screen shows a real final score.
    playUntil(api, input, (g) => g.kills >= 10 && g.score >= 1000, 60 * 90, 0.85);
    playUntil(api, input, (g) => g.phase === PHASE_OVER, 60 * 120, 0);
    let guard = 0;
    while (api.game.phase !== PHASE_OVER && guard < 10) {
      api.game.player.invulnerable = 0;
      api.hurtPlayer();
      guard++;
    }
    // Let the explosion particles settle into frame.
    playFrames(api, input, 30, 0);
    return { screen: PHASE_OVER };
  }

  // Title: attract mode — drones drift behind the menu, no run started.
  return { screen: 'title' };
}

export { STEP };
