// NOVA DRIFT — Salvage Run: every pixel the game draws. The renderer only
// reads the world state; it never writes it. All art is drawn in code —
// neon shapes, glow and gradients, no image assets.

import { VIEW, SHIP, BOSS, DRONES } from './config.js';
import { powerLabel } from './world.js';

const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
const MONO = '"Consolas", "Courier New", monospace';

// The clickable buttons on each screen, in playfield coordinates. main.js
// reads the same table to route clicks, so the drawing and the hit test
// can never drift apart.
export function buttonsFor(screen) {
  const cx = VIEW.width / 2;
  if (screen === 'title') {
    return [
      { id: 'launch', label: 'LAUNCH RUN', x: cx - 190, y: 470, w: 380, h: 62 },
      { id: 'howto', label: 'HOW TO FLY', x: cx - 190, y: 548, w: 380, h: 52 },
    ];
  }
  if (screen === 'howto') {
    return [
      { id: 'back', label: 'BACK TO TITLE', x: cx - 190, y: 668, w: 380, h: 52 },
    ];
  }
  if (screen === 'paused') {
    return [
      { id: 'resume', label: 'RESUME', x: cx - 190, y: 430, w: 380, h: 58 },
      { id: 'quit', label: 'QUIT TO TITLE', x: cx - 190, y: 504, w: 380, h: 52 },
    ];
  }
  if (screen === 'over') {
    return [
      { id: 'again', label: 'FLY AGAIN  (R)', x: cx - 190, y: 560, w: 380, h: 58 },
      { id: 'title', label: 'TITLE SCREEN', x: cx - 190, y: 634, w: 380, h: 52 },
    ];
  }
  return [];
}

function neon(ctx, color, blur) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
}

function noGlow(ctx) {
  ctx.shadowBlur = 0;
}

function drawButton(ctx, b, hover) {
  ctx.save();
  ctx.strokeStyle = hover ? '#7df9ff' : '#2e6f8e';
  ctx.lineWidth = hover ? 3 : 2;
  ctx.fillStyle = hover ? 'rgba(125,249,255,0.14)' : 'rgba(10,25,45,0.72)';
  roundRect(ctx, b.x, b.y, b.w, b.h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = hover ? '#eafcff' : '#9fdcf0';
  ctx.font = `700 22px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStars(ctx, state) {
  for (const s of state.stars) {
    const a = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(state.time * 2 + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#cfe8ff';
    ctx.fillRect(s.x, s.y, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawNebula(ctx, state) {
  // Two slow-drifting colour washes behind the starfield.
  const t = state.time * 0.02;
  const blobs = [
    { x: 300 + Math.sin(t) * 60, y: 220, r: 340, c: 'rgba(80,40,160,0.20)' },
    { x: 980 + Math.cos(t * 0.8) * 70, y: 560, r: 380, c: 'rgba(10,90,110,0.18)' },
    { x: 640, y: 90, r: 260, c: 'rgba(160,30,90,0.10)' },
  ];
  for (const b of blobs) {
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    g.addColorStop(0, b.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }
}

function drawShip(ctx, state) {
  const s = state.ship;
  if (!s.alive) return;
  ctx.save();
  ctx.translate(s.x, s.y);
  // Engine flame, flickering.
  const flame = 14 + Math.sin(state.time * 40) * 5 + Math.hypot(s.vx, s.vy) * 0.02;
  const fg = ctx.createLinearGradient(0, 12, 0, 12 + flame);
  fg.addColorStop(0, 'rgba(255,190,80,0.95)');
  fg.addColorStop(1, 'rgba(255,80,40,0)');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(-6, 12);
  ctx.lineTo(0, 12 + flame);
  ctx.lineTo(6, 12);
  ctx.closePath();
  ctx.fill();
  // Blink while invulnerable after a hit.
  if (s.invuln > 0 && Math.floor(state.time * 14) % 2 === 0) ctx.globalAlpha = 0.35;
  neon(ctx, '#37e0ff', 16);
  ctx.fillStyle = '#0e4d64';
  ctx.strokeStyle = '#7df9ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(14, 12);
  ctx.lineTo(6, 6);
  ctx.lineTo(-6, 6);
  ctx.lineTo(-14, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  noGlow(ctx);
  // Cockpit.
  ctx.fillStyle = '#d9fbff';
  ctx.beginPath();
  ctx.arc(0, -6, 4, 0, Math.PI * 2);
  ctx.fill();
  // Wing lights.
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-14, 8, 3, 3);
  ctx.fillRect(11, 8, 3, 3);
  // Shield ring while the shield power-up holds.
  if (state.timers.shield > 0) {
    ctx.strokeStyle = `rgba(125,249,255,${0.5 + 0.3 * Math.sin(state.time * 6)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawDrone(ctx, e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  neon(ctx, e.glow, 14);
  ctx.fillStyle = e.color;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  if (e.kind === 'mite') {
    ctx.rotate(Math.sin(e.sway) * 0.3);
    ctx.beginPath();
    ctx.moveTo(0, -e.r);
    ctx.lineTo(e.r, e.r * 0.8);
    ctx.lineTo(-e.r, e.r * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (e.kind === 'weaver') {
    ctx.rotate(e.t * 2);
    ctx.beginPath();
    ctx.moveTo(0, -e.r);
    ctx.lineTo(e.r, 0);
    ctx.lineTo(0, e.r);
    ctx.lineTo(-e.r, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (e.kind === 'gunner') {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const px = Math.cos(a) * e.r;
      const py = Math.sin(a) * e.r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1a0b2e';
    ctx.beginPath();
    ctx.arc(0, 0, e.r * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = e.glow;
    ctx.beginPath();
    ctx.moveTo(0, e.r * 0.4);
    ctx.lineTo(0, e.r + 8);
    ctx.stroke();
  } else {
    // brute: a heavy octagon with a pulsing core.
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const px = Math.cos(a) * e.r;
      const py = Math.sin(a) * e.r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const pulse = 0.6 + 0.4 * Math.sin(e.t * 5);
    ctx.fillStyle = `rgba(255,255,255,${pulse})`;
    ctx.beginPath();
    ctx.arc(0, 0, e.r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  noGlow(ctx);
  // Health pips on anything tougher than one hit.
  if (e.maxHp > 1) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < e.maxHp; i++) {
      ctx.fillRect(-e.r + 2 + i * ((e.r * 2 - 4) / e.maxHp), -e.r - 10, (e.r * 2 - 4) / e.maxHp - 2, 3);
    }
    ctx.fillStyle = e.glow;
    for (let i = 0; i < e.hp; i++) {
      ctx.fillRect(-e.r + 2 + i * ((e.r * 2 - 4) / e.maxHp), -e.r - 10, (e.r * 2 - 4) / e.maxHp - 2, 3);
    }
  }
  ctx.restore();
}

function drawAttractDrone(ctx, d) {
  const def = DRONES[d.kind];
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.globalAlpha = 0.55;
  neon(ctx, def.glow, 10);
  ctx.fillStyle = def.color;
  ctx.beginPath();
  ctx.moveTo(0, -d.r);
  ctx.lineTo(d.r, d.r * 0.8);
  ctx.lineTo(-d.r, d.r * 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBoss(ctx, boss, state) {
  ctx.save();
  ctx.translate(boss.x, boss.y);
  const pulse = 1 + 0.05 * Math.sin(state.time * 3);
  ctx.scale(pulse, pulse);
  neon(ctx, BOSS.glow, 26);
  // The maw: a dark ring with rotating teeth.
  ctx.fillStyle = '#2a0618';
  ctx.strokeStyle = BOSS.color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, boss.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Teeth.
  ctx.fillStyle = '#ffd166';
  const teeth = 10;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2 + boss.t * 0.4;
    const x1 = Math.cos(a) * (boss.r - 4);
    const y1 = Math.sin(a) * (boss.r - 4);
    const x2 = Math.cos(a + 0.18) * (boss.r - 4);
    const y2 = Math.sin(a + 0.18) * (boss.r - 4);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(Math.cos(a + 0.09) * (boss.r - 22), Math.sin(a + 0.09) * (boss.r - 22));
    ctx.lineTo(x2, y2);
    ctx.closePath();
    ctx.fill();
  }
  // The eye.
  const eye = ctx.createRadialGradient(0, 0, 2, 0, 0, boss.r * 0.45);
  eye.addColorStop(0, '#ffffff');
  eye.addColorStop(0.4, '#ff5d8f');
  eye.addColorStop(1, 'rgba(120,0,40,0)');
  ctx.fillStyle = eye;
  ctx.beginPath();
  ctx.arc(0, 0, boss.r * 0.45, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);
  // Shield ring while it is still entering.
  if (!boss.entered) {
    ctx.strokeStyle = 'rgba(255,46,99,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, boss.r + 14, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBullets(ctx, state) {
  for (const b of state.bullets) {
    ctx.save();
    neon(ctx, '#7df9ff', 10);
    ctx.strokeStyle = '#bff6ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016);
    ctx.stroke();
    ctx.restore();
  }
  for (const b of state.enemyBullets) {
    ctx.save();
    neon(ctx, '#ff2e63', 12);
    ctx.fillStyle = '#ff8fb0';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawPickups(ctx, state) {
  for (const p of state.pickups) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.kind === 'gem') {
      neon(ctx, '#37e08b', 10);
      ctx.fillStyle = '#5cf2a6';
      ctx.rotate(Math.PI / 4);
      const s = p.r;
      ctx.fillRect(-s * 0.7, -s * 0.7, s * 1.4, s * 1.4);
      ctx.fillStyle = '#eafff3';
      ctx.fillRect(-s * 0.3, -s * 0.3, s * 0.6, s * 0.6);
    } else {
      neon(ctx, '#ffd166', 12);
      ctx.fillStyle = '#1c1405';
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.font = `700 13px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(powerGlyph(p.power), 0, 1);
    }
    ctx.restore();
  }
}

function powerGlyph(power) {
  switch (power) {
    case 'triple': return '3x';
    case 'rapid': return '>>';
    case 'shield': return 'S';
    case 'magnet': return 'M';
    case 'bomb': return 'B';
    default: return '?';
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.save();
    if (p.kind === 'spark') {
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    } else if (p.kind === 'ring') {
      ctx.globalAlpha = a;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, (1 - a) * 160 + 10, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'text') {
      ctx.globalAlpha = Math.min(1, a * 1.6);
      ctx.font = `700 ${p.size}px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.restore();
  }
}

function drawHud(ctx, state) {
  const pad = 18;
  // Score, top centre.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eafcff';
  ctx.font = `800 34px ${MONO}`;
  ctx.fillText(String(state.score).padStart(6, '0'), VIEW.width / 2, 40);
  ctx.fillStyle = '#6fa8c0';
  ctx.font = `600 13px ${MONO}`;
  ctx.fillText(`BEST ${Math.max(state.best, state.score)}`, VIEW.width / 2, 62);
  // Wave, top left.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = `800 24px ${MONO}`;
  ctx.fillText(`WAVE ${state.wave}`, pad, 38);
  ctx.fillStyle = '#9fdcf0';
  ctx.font = `600 14px ${MONO}`;
  ctx.fillText(`${state.kills} DRONES DOWN`, pad, 60);
  // Combo, under the wave.
  if (state.mult > 1 || state.combo > 0) {
    const frac = Math.max(0, state.comboTimer / 2.6);
    ctx.fillStyle = state.mult >= 8 ? '#ff5d8f' : '#7df9ff';
    ctx.font = `800 20px ${MONO}`;
    ctx.fillText(`COMBO x${state.mult}  (${state.combo})`, pad, 92);
    ctx.fillStyle = 'rgba(125,249,255,0.25)';
    ctx.fillRect(pad, 100, 150, 6);
    ctx.fillStyle = '#7df9ff';
    ctx.fillRect(pad, 100, 150 * frac, 6);
  }
  // Lives and bombs, top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#eafcff';
  ctx.font = `800 20px ${MONO}`;
  ctx.fillText('LIVES', VIEW.width - pad, 34);
  for (let i = 0; i < state.lives; i++) {
    const x = VIEW.width - pad - 14 - i * 26;
    ctx.save();
    ctx.translate(x, 56);
    ctx.fillStyle = '#37e0ff';
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(8, 7);
    ctx.lineTo(-8, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#ffd166';
  ctx.font = `700 16px ${MONO}`;
  ctx.fillText(`BOMBS ${state.bombs}  [X]`, VIEW.width - pad, 88);
  // Active power-ups, bottom left.
  const active = Object.entries(state.timers)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => ({ label: powerLabel(k), left: v }));
  active.forEach((p, i) => {
    const y = VIEW.height - 24 - i * 26;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd166';
    ctx.font = `700 15px ${MONO}`;
    ctx.fillText(p.label, pad, y);
    ctx.fillStyle = 'rgba(255,209,102,0.25)';
    ctx.fillRect(150, y - 11, 110, 7);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(150, y - 11, 110 * Math.min(1, p.left / 12), 7);
  });
  // Boss bar, under the score.
  if (state.boss) {
    const bw = 420;
    const bx = VIEW.width / 2 - bw / 2;
    const by = 92;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5d8f';
    ctx.font = `800 16px ${MONO}`;
    ctx.fillText(state.boss.entered ? 'VOID MAW' : 'WARNING — VOID MAW APPROACHES', VIEW.width / 2, by);
    ctx.fillStyle = 'rgba(255,46,99,0.25)';
    ctx.fillRect(bx, by + 8, bw, 10);
    ctx.fillStyle = '#ff2e63';
    ctx.fillRect(bx, by + 8, bw * Math.max(0, state.boss.hp / state.boss.maxHp), 10);
    ctx.strokeStyle = '#ff8fb0';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by + 8, bw, 10);
  }
  ctx.restore();
}

function dim(ctx, alpha) {
  ctx.fillStyle = `rgba(2,4,12,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawTitle(ctx, state, hover) {
  dim(ctx, 0.45);
  for (const d of state.attract) drawAttractDrone(ctx, d);
  ctx.save();
  ctx.textAlign = 'center';
  neon(ctx, '#37e0ff', 28);
  ctx.fillStyle = '#eafcff';
  ctx.font = `900 92px ${MONO}`;
  ctx.fillText('NOVA DRIFT', VIEW.width / 2, 210);
  noGlow(ctx);
  ctx.fillStyle = '#ff5d8f';
  ctx.font = `800 34px ${MONO}`;
  ctx.fillText('— SALVAGE RUN —', VIEW.width / 2, 262);
  ctx.fillStyle = '#9fdcf0';
  ctx.font = `400 19px ${FONT}`;
  ctx.fillText('Blast the void drones. Chain kills to x8. Strip them for salvage.', VIEW.width / 2, 316);
  ctx.fillText('Every fifth wave, the Void Maw wakes up.', VIEW.width / 2, 344);
  if (state.best > 0) {
    ctx.fillStyle = '#ffd166';
    ctx.font = `700 20px ${MONO}`;
    ctx.fillText(`BEST SCORE  ${state.best}`, VIEW.width / 2, 396);
  }
  ctx.fillStyle = '#6fa8c0';
  ctx.font = `400 16px ${FONT}`;
  ctx.fillText('WASD / arrows or mouse to fly  •  SPACE to fire  •  X for bomb  •  P to pause', VIEW.width / 2, 640);
  ctx.fillText('Press ENTER or click LAUNCH RUN', VIEW.width / 2, 668);
  ctx.restore();
  for (const b of buttonsFor('title')) drawButton(ctx, b, hover === b.id);
}

function drawHowto(ctx, hover) {
  dim(ctx, 0.72);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eafcff';
  ctx.font = `900 44px ${MONO}`;
  ctx.fillText('HOW TO FLY', VIEW.width / 2, 120);
  const rows = [
    ['W A S D  /  ARROWS', 'Fly the Kestrel — free flight, no rails'],
    ['MOUSE', 'Steer toward the cursor'],
    ['SPACE  /  Z  /  CLICK', 'Fire the salvage cannons'],
    ['X', 'Bomb — clears the screen (limited)'],
    ['P', 'Pause'],
    ['R', 'Instant rematch after game over'],
  ];
  ctx.textAlign = 'left';
  rows.forEach((r, i) => {
    const y = 190 + i * 42;
    ctx.fillStyle = '#ffd166';
    ctx.font = `700 19px ${MONO}`;
    ctx.fillText(r[0], 300, y);
    ctx.fillStyle = '#cfe8ff';
    ctx.font = `400 18px ${FONT}`;
    ctx.fillText(r[1], 620, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5d8f';
  ctx.font = `800 22px ${MONO}`;
  ctx.fillText('SALVAGE & POWER-UPS', VIEW.width / 2, 470);
  ctx.fillStyle = '#cfe8ff';
  ctx.font = `400 18px ${FONT}`;
  ctx.fillText('Gems pay 25 × your combo. Drones drop TRIPLE SHOT, RAPID FIRE,', VIEW.width / 2, 506);
  ctx.fillText('SHIELD, MAGNET and +1 BOMB. Kills inside the combo window raise', VIEW.width / 2, 534);
  ctx.fillText('the multiplier to x8. Clearing a wave pays 100 × the wave.', VIEW.width / 2, 562);
  ctx.fillStyle = '#6fa8c0';
  ctx.font = `400 16px ${FONT}`;
  ctx.fillText('The Void Maw comes every fifth wave. Break its ring, burn its hull.', VIEW.width / 2, 606);
  ctx.restore();
  for (const b of buttonsFor('howto')) drawButton(ctx, b, hover === b.id);
}

function drawPaused(ctx, hover) {
  dim(ctx, 0.6);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eafcff';
  ctx.font = `900 64px ${MONO}`;
  ctx.fillText('PAUSED', VIEW.width / 2, 330);
  ctx.fillStyle = '#9fdcf0';
  ctx.font = `400 19px ${FONT}`;
  ctx.fillText('The void waits. Press P to keep flying.', VIEW.width / 2, 380);
  ctx.restore();
  for (const b of buttonsFor('paused')) drawButton(ctx, b, hover === b.id);
}

function drawGameOver(ctx, state, hover) {
  dim(ctx, 0.62);
  ctx.save();
  ctx.textAlign = 'center';
  neon(ctx, '#ff2e63', 24);
  ctx.fillStyle = '#ffdfe8';
  ctx.font = `900 72px ${MONO}`;
  ctx.fillText('GAME OVER', VIEW.width / 2, 190);
  noGlow(ctx);
  if (state.newBest) {
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 26px ${MONO}`;
    ctx.fillText('★  NEW BEST SCORE  ★', VIEW.width / 2, 240);
  }
  const rows = [
    ['FINAL SCORE', String(state.finalScore)],
    ['WAVE REACHED', String(state.wave)],
    ['DRONES DOWN', String(state.kills)],
    ['BEST SCORE', String(state.best)],
  ];
  rows.forEach((r, i) => {
    const y = 310 + i * 46;
    ctx.fillStyle = '#6fa8c0';
    ctx.font = `700 20px ${MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(r[0], VIEW.width / 2 - 20, y);
    ctx.fillStyle = '#eafcff';
    ctx.font = `800 26px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(r[1], VIEW.width / 2 + 20, y);
  });
  ctx.fillStyle = '#9fdcf0';
  ctx.font = `400 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('The Kestrel is scrap — but the salvage is yours. Fly again?', VIEW.width / 2, 520);
  ctx.restore();
  for (const b of buttonsFor('over')) drawButton(ctx, b, hover === b.id);
}

// The one entry point: draw the whole frame for the current screen.
export function render(ctx, state, hoverButton) {
  ctx.save();
  // Screen shake from bombs and hits.
  if (state.shake > 0) {
    ctx.translate(
      (Math.random() - 0.5) * state.shake,
      (Math.random() - 0.5) * state.shake,
    );
  }
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  bg.addColorStop(0, '#050914');
  bg.addColorStop(0.6, '#04060f');
  bg.addColorStop(1, '#0a0616');
  ctx.fillStyle = bg;
  ctx.fillRect(-20, -20, VIEW.width + 40, VIEW.height + 40);
  drawNebula(ctx, state);
  drawStars(ctx, state);

  if (state.screen === 'title') {
    drawTitle(ctx, state, hoverButton);
  } else if (state.screen === 'howto') {
    drawHowto(ctx, hoverButton);
  } else {
    for (const e of state.enemies) drawDrone(ctx, e);
    if (state.boss) drawBoss(ctx, state.boss, state);
    drawPickups(ctx, state);
    drawBullets(ctx, state);
    drawShip(ctx, state);
    drawParticles(ctx, state);
    if (state.screen === 'play' || state.screen === 'paused') drawHud(ctx, state);
    if (state.screen === 'paused') drawPaused(ctx, hoverButton);
    if (state.screen === 'over') drawGameOver(ctx, state, hoverButton);
  }

  // Bomb flash washes the frame white for a beat.
  if (state.bombFlash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.55, state.bombFlash)})`;
    ctx.fillRect(-20, -20, VIEW.width + 40, VIEW.height + 40);
  }
  ctx.restore();
}
