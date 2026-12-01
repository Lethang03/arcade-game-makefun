// NOVA DRIFT — Salvage Run: the loop and the screen state machine.
// Title → how-to → play ⇄ pause → game over → instant rematch.
// The world owns the simulation; this file owns the frame, the keys, the
// clicks and the handoff to the screenshot staging.
//
// The playtest driver reads window.__game ({ game, screen, paused }) and
// window.__shotReady; those names are part of the contract.

import { VIEW } from './config.js';
import { makeRng } from './random.js';
import { createInput, steering, firing, wasPressed, clearPressed } from './input.js';
import { createAudio } from './audio.js';
import { createWorld, startRun, step, useBomb } from './world.js';
import { render, buttonsFor } from './render.js';
import { stageShot, autopilot, canvasPos } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isFinite(seedParam) ? seedParam : (Date.now() % 2147483647);

const BEST_KEY = 'nova-drift-best';
let best = 0;
try {
  best = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
} catch {
  best = 0;
}

let world = createWorld(makeRng(seed), best);
const input = createInput(canvas);
const audio = createAudio();

// The screenshot staging runs once, synchronously, before the first
// frame: it fast-forwards the real game to the requested scene.
const shotMode = stageShot(world, input);
let autoDrive = shotMode === 'autopilot';

// window.__game is the driver's window into the game: the live world,
// the current screen and the pause flag, always the current run's.
window.__game = {
  get game() { return world; },
  get screen() { return world.screen; },
  get paused() { return world.paused; },
};
if (!('__shotReady' in window)) window.__shotReady = false;

let hoverButton = null;
let lastScreen = world.screen;

function saveBest() {
  try {
    window.localStorage.setItem(BEST_KEY, String(world.best));
  } catch {
    // Private mode or no storage: the run still counts.
  }
}

function announce() {
  if (!statusEl) return;
  const s = world.screen;
  statusEl.textContent =
    s === 'title' ? 'NOVA DRIFT Salvage Run. Title screen. Press Enter to launch.'
    : s === 'howto' ? 'How to fly. Press Enter to go back.'
    : s === 'play' ? `Playing. Wave ${world.wave}, score ${world.score}.`
    : s === 'paused' ? 'Paused. Press P to resume.'
    : `Game over. Final score ${world.finalScore}. Press R to fly again.`;
}

function toTitle() {
  world = createWorld(makeRng((Date.now() % 2147483647) || 1), world.best);
  world.screen = 'title';
  world.phase = 'title';
  autoDrive = false;
  input.script = null;
  clearPressed(input);
  announce();
}

function launch() {
  audio.unlock();
  startRun(world);
  autoDrive = false;
  input.script = null;
  clearPressed(input);
  announce();
}

function hitButton(x, y) {
  for (const b of buttonsFor(world.screen)) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  }
  return null;
}

function onClick(clientX, clientY) {
  const pos = canvasPos(canvas, clientX, clientY);
  const button = hitButton(pos.x, pos.y);
  const screen = world.screen;
  if (screen === 'title') {
    if (button === 'howto') {
      world.screen = 'howto';
      announce();
      return;
    }
    launch();
    return;
  }
  if (screen === 'howto') {
    world.screen = 'title';
    announce();
    return;
  }
  if (screen === 'paused') {
    if (button === 'quit') {
      toTitle();
      return;
    }
    resume();
    return;
  }
  if (screen === 'over') {
    if (button === 'title') {
      toTitle();
      return;
    }
    launch();
    return;
  }
}

function pause() {
  world.paused = true;
  world.screen = 'paused';
  announce();
}

function resume() {
  world.paused = false;
  world.screen = 'play';
  clearPressed(input);
  announce();
}

canvas.addEventListener('click', (e) => {
  audio.unlock();
  onClick(e.clientX, e.clientY);
});
canvas.addEventListener('mousemove', (e) => {
  const pos = canvasPos(canvas, e.clientX, e.clientY);
  hoverButton = hitButton(pos.x, pos.y);
});
window.addEventListener('keydown', () => audio.unlock(), { once: false });

let last = performance.now();
let savedBest = world.best;

function frame(now) {
  const dt = Math.min(0.033, Math.max(0, (now - last) / 1000));
  last = now;

  const screen = world.screen;

  // --- screen keys ---
  if (screen === 'title') {
    if (wasPressed(input, 'Enter') || wasPressed(input, 'Space')) launch();
    else if (wasPressed(input, 'KeyH')) {
      world.screen = 'howto';
      announce();
    }
  } else if (screen === 'howto') {
    if (wasPressed(input, 'Enter') || wasPressed(input, 'Escape') || wasPressed(input, 'KeyH')) {
      world.screen = 'title';
      announce();
    }
  } else if (screen === 'play') {
    if (wasPressed(input, 'KeyP') || wasPressed(input, 'Escape')) {
      pause();
    } else if (wasPressed(input, 'KeyX')) {
      useBomb(world, audio);
    }
  } else if (screen === 'paused') {
    if (wasPressed(input, 'KeyP') || wasPressed(input, 'Escape') || wasPressed(input, 'Enter')) {
      resume();
    } else if (wasPressed(input, 'KeyQ')) {
      toTitle();
    }
  } else if (screen === 'over') {
    if (wasPressed(input, 'KeyR') || wasPressed(input, 'Enter') || wasPressed(input, 'Space')) {
      launch();
    } else if (wasPressed(input, 'KeyT')) {
      toTitle();
    }
  }

  // --- simulate ---
  if (world.screen === 'play' && !world.paused) {
    if (autoDrive) input.script = autopilot(world);
    const steer = steering(input);
    const frameInput = {
      mx: steer.mx,
      my: steer.my,
      mouse: steer.mouse,
      fire: firing(input),
    };
    step(world, frameInput, dt, audio);
    if (world.phase === 'over' && world.best !== savedBest) {
      savedBest = world.best;
      saveBest();
    }
  } else if (world.screen === 'title' || world.screen === 'howto') {
    // The title screen stays alive: attract drones drift, stars twinkle.
    step(world, null, dt, null);
  }

  if (world.screen !== lastScreen) {
    lastScreen = world.screen;
    announce();
  }

  render(ctx, world, hoverButton);
  requestAnimationFrame(frame);
}

announce();
requestAnimationFrame(frame);
