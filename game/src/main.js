// NOVA DRIFT — main loop and screen state machine.
// Title -> play -> wave-clear -> play ... -> game over -> (instant rematch).
// The game exposes window.__game for playtests and window.__shotReady for
// screenshot staging: ?shot=<start|play|boss|end>&seed=<n> stages a scene
// deterministically from the seeded RNG.
import { CANVAS, STEP } from './config.js';
import { mulberry32, seededFromQuery } from './random.js';
import { liveInput, scriptedInput } from './input.js';
import { Sfx } from './audio.js';
import {
  createGame,
  EVENT_BOMB, EVENT_BOSS, EVENT_COIN, EVENT_HIT, EVENT_KILL,
  EVENT_OVER, EVENT_POWER, EVENT_WAVE,
  PHASE_OVER, PHASE_PLAY, PHASE_TITLE, PHASE_WAVE_CLEAR,
} from './world.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const rng = mulberry32(seededFromQuery());
const api = createGame(rng);
const game = api.game;
const sfx = new Sfx();

// Load the saved best score (guarded: the game plays fine without storage).
try {
  const saved = Number(localStorage.getItem('nova-drift-best'));
  if (Number.isFinite(saved) && saved > 0) game.best = saved;
} catch { /* storage unavailable: best starts at 0 */ }

function saveBest() {
  try { localStorage.setItem('nova-drift-best', String(game.best)); } catch { /* ignore */ }
}

// Buttons are canvas-space rectangles; clicks are mapped from the page.
const BUTTONS = {
  title: [
    { id: 'start', label: '▶  LAUNCH RUN', sub: 'or press ENTER', x: 330, y: 330, w: 300, h: 64 },
    { id: 'how', label: 'HOW TO FLY', sub: 'controls & scoring', x: 330, y: 408, w: 300, h: 64 },
  ],
  over: [
    { id: 'again', label: '↻  FLY AGAIN', sub: 'or press R', x: 330, y: 330, w: 300, h: 64 },
    { id: 'title', label: 'TITLE SCREEN', sub: 'or press T', x: 330, y: 408, w: 300, h: 64 },
  ],
};

let screen = PHASE_TITLE;
let paused = false;
let showHow = false;
let time = 0;
let last = performance.now();
let acc = 0;

const input = liveInput();

// Attract mode: a few drones drift behind the title screen.
function seedAttract() {
  api.reset();
  const kinds = ['drone', 'weaver', 'dart'];
  const colors = ['#ff5d8f', '#b06bff', '#ffb347'];
  for (let i = 0; i < 5; i++) {
    const e = {
      active: true, type: kinds[i % 3],
      x: 80 + rng() * 800, y: 90 + rng() * 260,
      vx: 0, vy: 20 + rng() * 20,
      radius: 15, hp: 1, maxHp: 1, score: 100,
      color: colors[i % 3], shape: kinds[i % 3],
      shootTimer: 99, t: rng() * 6, baseX: 0, entered: true,
    };
    e.baseX = e.x;
    game.enemies.push(e);
  }
}
seedAttract();

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function startRun() {
  sfx.ensure();
  api.startRun();
  screen = PHASE_PLAY;
  paused = false;
  showHow = false;
  announce(`Wave 1. Score 0. ${game.lives} lives.`);
}

function toTitle() {
  api.reset();
  seedAttract();
  screen = PHASE_TITLE;
  paused = false;
  showHow = false;
}

function handleEvents(events) {
  if (events & EVENT_KILL) sfx.enemyDown();
  if (events & EVENT_COIN) sfx.coin();
  if (events & EVENT_POWER) sfx.power();
  if (events & EVENT_HIT) sfx.hit();
  if (events & EVENT_BOMB) sfx.bomb();
  if (events & EVENT_WAVE) {
    sfx.wave();
    announce(`Wave ${game.wave} clear. Score ${game.score}.`);
  }
  if (events & EVENT_BOSS) {
    sfx.boss();
    announce('Warning: the Void Maw approaches.');
  }
  if (events & EVENT_OVER) {
    sfx.over();
    screen = PHASE_OVER;
    saveBest();
    announce(`Game over. Final score ${game.finalScore}. Wave ${game.wave}.`);
  }
}

function clickButton(mx, my) {
  const list = screen === PHASE_TITLE ? BUTTONS.title : screen === PHASE_OVER ? BUTTONS.over : [];
  for (const b of list) {
    if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) return b.id;
  }
  return null;
}

canvas.addEventListener('pointerdown', (e) => {
  sfx.ensure();
  const rect = canvas.getBoundingClientRect();
  const mx = ((e.clientX - rect.left) / rect.width) * CANVAS.width;
  const my = ((e.clientY - rect.top) / rect.height) * CANVAS.height;
  const hit = clickButton(mx, my);
  if (hit === 'start' || hit === 'again') startRun();
  else if (hit === 'how') showHow = !showHow;
  else if (hit === 'title') toTitle();
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Enter' && (screen === PHASE_TITLE || screen === PHASE_OVER)) { startRun(); return; }
  if (e.code === 'KeyR' && screen === PHASE_OVER) { startRun(); return; }
  if (e.code === 'KeyT' && screen === PHASE_OVER) { toTitle(); return; }
  if (e.code === 'KeyH' && screen === PHASE_TITLE) { showHow = !showHow; return; }
  if (e.code === 'KeyP' && screen === PHASE_PLAY) { paused = !paused; return; }
  if (e.code === 'KeyM') { sfx.toggleMute(); return; }
  if (e.code === 'KeyR' && screen === PHASE_PLAY) { startRun(); return; }
  if (e.code === 'Escape' && screen === PHASE_PLAY) { paused = true; }
});

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  time += dt;
  if (!paused && screen === PHASE_PLAY) {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      const events = api.step(STEP, input);
      if (events) handleEvents(events);
      if (screen !== PHASE_PLAY) break;
    }
  } else if (!paused && screen === PHASE_TITLE) {
    // Attract drones drift; the starfield scrolls.
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      api.step(STEP, scriptedInput());
      for (const e of game.enemies) {
        if (!e.active) continue;
        e.y += e.vy * STEP;
        e.x = e.baseX + Math.sin(e.t + time) * 40;
        if (e.y > CANVAS.height + 30) {
          e.y = -30;
          e.baseX = 80 + rng() * 800;
        }
      }
    }
  } else if (screen === PHASE_OVER) {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      api.step(STEP, scriptedInput());
    }
  }
  const buttons = screen === PHASE_TITLE ? BUTTONS.title : screen === PHASE_OVER ? BUTTONS.over : [];
  draw(ctx, game, api.stars, time, paused && screen === PHASE_PLAY ? 'paused' : screen, buttons);
  if (showHow && screen === PHASE_TITLE) drawHow();
}

function drawHow() {
  ctx.save();
  ctx.fillStyle = 'rgba(4,8,20,0.88)';
  ctx.fillRect(90, 300, 780, 190);
  ctx.strokeStyle = '#37e6ff';
  ctx.lineWidth = 2;
  ctx.strokeRect(90, 300, 780, 190);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eafcff';
  ctx.font = 'bold 18px "Courier New", monospace';
  ctx.fillText('HOW TO FLY', 120, 330);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = '15px "Courier New", monospace';
  const lines = [
    'Move: WASD or arrow keys. Fire: hold SPACE (auto-aim is off — aim with your ship).',
    'Bomb: X clears every drone on screen (bosses take 20 damage). You start with 2.',
    'Kills chain a combo: 4 kills raise your multiplier, up to x8. Getting hit resets it.',
    'Salvage gems are worth 25 x multiplier. Drones sometimes drop power-ups:',
    'TRIPLE SHOT, RAPID FIRE, SHIELD, MAGNET, +1 BOMB. Every 5th wave the Void Maw arrives.',
    'Wave-clear bonus: 100 x wave number. Three lives — make them count, pilot.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 120, 360 + i * 20));
  ctx.restore();
}

// Screenshot staging: ?shot=start|play|boss|end stages a deterministic scene
// from the seeded RNG, then signals readiness.
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
if (shotName) {
  const staged = stageShot(shotName, api);
  screen = staged.screen;
  if (screen === PHASE_OVER) saveBest();
  window.__shotReady = true;
}

window.__game = {
  game,
  api,
  startRun,
  toTitle,
  get screen() { return screen; },
  get paused() { return paused; },
};

requestAnimationFrame(frame);
