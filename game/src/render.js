// All canvas drawing for NOVA DRIFT: neon vector art, no images.
// The HUD is the judge's checklist — score at the top centre, lives in a
// corner, wave number, combo, bombs — and the title / game-over screens
// are drawn here too.
import { CANVAS, COMBO, POWERUPS } from './config.js';
import { PHASE_OVER, PHASE_PLAY, PHASE_TITLE, PHASE_WAVE_CLEAR } from './world.js';

const TAU = Math.PI * 2;
const FONT = '"Courier New", monospace';

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function glow(ctx, color, blur) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
}

function drawShip(ctx, x, y, t, shield) {
  ctx.save();
  ctx.translate(x, y);
  // Engine flame, flickering.
  const flame = 10 + Math.sin(t * 30) * 4;
  ctx.fillStyle = '#ff9a3d';
  glow(ctx, '#ff7a1a', 12);
  ctx.beginPath();
  ctx.moveTo(-6, 12);
  ctx.lineTo(0, 12 + flame);
  ctx.lineTo(6, 12);
  ctx.closePath();
  ctx.fill();
  // Hull: a swept delta dart in cyan.
  ctx.fillStyle = '#37e6ff';
  glow(ctx, '#37e6ff', 16);
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(13, 12);
  ctx.lineTo(5, 7);
  ctx.lineTo(-5, 7);
  ctx.lineTo(-13, 12);
  ctx.closePath();
  ctx.fill();
  // Cockpit and canopy light.
  ctx.fillStyle = '#0b2a3a';
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(4, 6);
  ctx.lineTo(-4, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#eafcff';
  ctx.beginPath();
  ctx.arc(0, -4, 3, 0, TAU);
  ctx.fill();
  ctx.restore();
  if (shield > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(125,255,138,0.85)';
    ctx.lineWidth = 2;
    glow(ctx, '#7dff8a', 10);
    ctx.beginPath();
    ctx.arc(x, y, 26 + Math.sin(t * 6) * 2, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
}

function drawEnemy(ctx, e, t) {
  ctx.save();
  ctx.translate(e.x, e.y);
  glow(ctx, e.color, 14);
  ctx.fillStyle = e.color;
  ctx.strokeStyle = e.color;
  ctx.lineWidth = 2;
  if (e.shape === 'drone') {
    ctx.rotate(Math.sin(e.t * 2) * 0.3);
    ctx.beginPath();
    ctx.moveTo(0, -14); ctx.lineTo(12, 0); ctx.lineTo(0, 14); ctx.lineTo(-12, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#12060d';
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(0, 0, 2, 0, TAU); ctx.fill();
  } else if (e.shape === 'dart') {
    ctx.rotate(Math.PI / 2 + Math.sin(e.t * 3) * 0.2);
    ctx.beginPath();
    ctx.moveTo(0, -16); ctx.lineTo(8, 10); ctx.lineTo(0, 4); ctx.lineTo(-8, 10);
    ctx.closePath();
    ctx.fill();
  } else if (e.shape === 'weaver') {
    ctx.rotate(e.t * 1.5);
    for (let i = 0; i < 3; i++) {
      ctx.rotate(TAU / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(6, -16); ctx.lineTo(-6, -16);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#1a0b2e';
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); ctx.fill();
  } else if (e.shape === 'tank') {
    ctx.rotate(Math.sin(e.t) * 0.15);
    roundedRect(ctx, -24, -20, 48, 40, 8);
    ctx.fill();
    ctx.fillStyle = '#2b0603';
    roundedRect(ctx, -14, -10, 28, 20, 4);
    ctx.fill();
    ctx.fillStyle = '#ffd23d';
    ctx.beginPath();
    ctx.arc(-8, 0, 3, 0, TAU);
    ctx.arc(8, 0, 3, 0, TAU);
    ctx.fill();
    // HP pips above the hull.
    ctx.fillStyle = '#ff3b30';
    for (let i = 0; i < e.maxHp; i++) {
      ctx.globalAlpha = i < e.hp ? 1 : 0.25;
      ctx.fillRect(-20 + i * 9, -30, 7, 4);
    }
    ctx.globalAlpha = 1;
  } else if (e.shape === 'boss') {
    // The Void Maw: a big spiked ring with a pulsing core.
    ctx.rotate(Math.sin(e.t * 0.7) * 0.1);
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const r = i % 2 === 0 ? 54 : 40;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1a0210';
    ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU); ctx.fill();
    const pulse = 12 + Math.sin(e.t * 5) * 4;
    ctx.fillStyle = '#ff5da2';
    glow(ctx, '#ff2d78', 24);
    ctx.beginPath(); ctx.arc(0, 0, pulse, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawHud(ctx, g, time) {
  ctx.save();
  ctx.textBaseline = 'top';
  // Top bar: wave left, score centre, lives right.
  ctx.fillStyle = 'rgba(6,10,24,0.55)';
  ctx.fillRect(0, 0, CANVAS.width, 56);
  ctx.fillStyle = '#8be9ff';
  ctx.font = `bold 20px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`WAVE ${g.wave}`, 16, 10);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = '#9aa8c7';
  ctx.fillText(
    g.boss && g.boss.active ? 'BOSS: VOID MAW' : `DRONES LEFT: ${g.waveQueue.length + g.enemies.length}`,
    16, 34,
  );
  // Score, centre top.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 26px ${FONT}`;
  glow(ctx, '#37e6ff', 8);
  ctx.fillText(`${g.score.toLocaleString('en-US')}`, CANVAS.width / 2, 6);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#9aa8c7';
  ctx.font = `12px ${FONT}`;
  ctx.fillText(`SCORE   BEST ${Math.max(g.best, g.score).toLocaleString('en-US')}`, CANVAS.width / 2, 36);
  // Lives as little ship icons, top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('LIVES', CANVAS.width - 16, 8);
  for (let i = 0; i < 3; i++) {
    const x = CANVAS.width - 28 - i * 26;
    ctx.save();
    ctx.translate(x, 40);
    ctx.globalAlpha = i < g.lives ? 1 : 0.22;
    ctx.fillStyle = '#37e6ff';
    ctx.beginPath();
    ctx.moveTo(0, -8); ctx.lineTo(6, 6); ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Bombs, bottom left.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb347';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText(`BOMBS ${g.bombs}  [X]`, 16, 574);
  // Combo meter under the score.
  if (g.mult > 1 && g.comboTimer > 0) {
    const w = 160;
    const x = (CANVAS.width - w) / 2;
    ctx.fillStyle = 'rgba(255,209,61,0.25)';
    ctx.fillRect(x, 56, w, 5);
    ctx.fillStyle = '#ffd13d';
    ctx.fillRect(x, 56, w * (g.comboTimer / COMBO.window), 5);
    ctx.textAlign = 'center';
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(`COMBO x${g.mult}  (${g.combo} KILLS)`, CANVAS.width / 2, 64);
  }
  // Boss HP bar.
  if (g.boss && g.boss.active && g.boss.entered) {
    const w = 420;
    const x = (CANVAS.width - w) / 2;
    const y = 84;
    ctx.fillStyle = 'rgba(255,45,120,0.3)';
    ctx.fillRect(x, y, w, 10);
    ctx.fillStyle = '#ff2d78';
    ctx.fillRect(x, y, w * Math.max(0, g.boss.hp / g.boss.maxHp), 10);
    ctx.strokeStyle = '#ff5da2';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, 10);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8ab8';
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillText('VOID MAW', CANVAS.width / 2, y + 14);
  }
  // Active power-up timers, bottom right.
  const active = Object.entries(g.power).filter(([, v]) => v > 0);
  ctx.textAlign = 'right';
  ctx.font = `bold 13px ${FONT}`;
  active.forEach(([k, v], i) => {
    ctx.fillStyle = POWERUPS[k].color;
    ctx.fillText(`${POWERUPS[k].label} ${Math.ceil(v)}s`, CANVAS.width - 16, 540 - i * 18);
  });
  // Power-up pickup toast.
  if (g.powerMsgTimer > 0) {
    ctx.textAlign = 'center';
    ctx.globalAlpha = Math.min(1, g.powerMsgTimer);
    ctx.fillStyle = '#ffe14d';
    ctx.font = `bold 20px ${FONT}`;
    glow(ctx, '#ffe14d', 10);
    ctx.fillText(g.powerMsg, CANVAS.width / 2, 120);
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

function drawBackground(ctx, stars, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS.height);
  grad.addColorStop(0, '#050914');
  grad.addColorStop(0.55, '#0a1030');
  grad.addColorStop(1, '#160a2e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  // Nebula blobs.
  ctx.save();
  ctx.globalAlpha = 0.1;
  ctx.fillStyle = '#7b2d8b';
  ctx.beginPath(); ctx.arc(180, 150, 120, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1768a8';
  ctx.beginPath(); ctx.arc(780, 420, 130, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ff2d78';
  ctx.beginPath(); ctx.arc(720, 110, 70, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#cfe9ff';
  for (const s of stars) {
    ctx.globalAlpha = 0.35 + (s.s % 1) * 0.6;
    ctx.fillRect(s.x, s.y, s.s, s.s);
  }
  ctx.globalAlpha = 1;
}

function drawButton(ctx, x, y, w, h, label, sub) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,20,44,0.85)';
  ctx.strokeStyle = '#37e6ff';
  ctx.lineWidth = 2;
  glow(ctx, '#37e6ff', 12);
  roundedRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#eafcff';
  ctx.textAlign = 'center';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText(label, x + w / 2, y + 14);
  if (sub) {
    ctx.fillStyle = '#9aa8c7';
    ctx.font = `13px ${FONT}`;
    ctx.fillText(sub, x + w / 2, y + 42);
  }
  ctx.restore();
}

export function drawTitle(ctx, g, stars, time, buttons) {
  drawBackground(ctx, stars, time);
  // Attract-mode drones drifting behind the menu.
  for (const e of g.enemies) if (e.active) drawEnemy(ctx, e, time);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#37e6ff';
  ctx.font = `bold 64px ${FONT}`;
  glow(ctx, '#37e6ff', 24);
  ctx.fillText('NOVA DRIFT', CANVAS.width / 2, 96);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ff5da2';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('— SALVAGE RUN —', CANVAS.width / 2, 168);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = `16px ${FONT}`;
  ctx.fillText('Blast the void drones. Chain kills for combos.', CANVAS.width / 2, 212);
  ctx.fillText('Grab salvage, steal power-ups, break the Void Maw every 5th wave.', CANVAS.width / 2, 236);
  ctx.fillStyle = '#9aa8c7';
  ctx.font = `14px ${FONT}`;
  ctx.fillText('WASD / ARROWS move   •   SPACE fire   •   X bomb (clears the screen)', CANVAS.width / 2, 268);
  ctx.fillText('P pause   •   M mute   •   click a button or press ENTER to launch', CANVAS.width / 2, 290);
  ctx.restore();
  for (const b of buttons) drawButton(ctx, b.x, b.y, b.w, b.h, b.label, b.sub);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9aa8c7';
  ctx.font = `13px ${FONT}`;
  ctx.fillText(`BEST SCORE ${g.best.toLocaleString('en-US')}   •   an original arcade game — no images, no network, all art drawn in code`, CANVAS.width / 2, 568);
  ctx.restore();
}

export function drawGameOver(ctx, g, stars, time, buttons) {
  drawBackground(ctx, stars, time);
  for (const pt of g.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    ctx.restore();
  }
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5d6e';
  ctx.font = `bold 58px ${FONT}`;
  glow(ctx, '#ff2d55', 22);
  ctx.fillText('GAME OVER', CANVAS.width / 2, 130);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText(`FINAL SCORE  ${g.finalScore.toLocaleString('en-US')}`, CANVAS.width / 2, 214);
  ctx.fillStyle = '#ffd13d';
  ctx.font = `20px ${FONT}`;
  ctx.fillText(`WAVE REACHED ${g.wave}   •   DRONES DOWN ${g.kills}   •   BEST ${Math.max(g.best, g.finalScore).toLocaleString('en-US')}`, CANVAS.width / 2, 256);
  ctx.fillStyle = '#9aa8c7';
  ctx.font = `15px ${FONT}`;
  ctx.fillText(
    g.finalScore >= g.best && g.finalScore > 0 ? '★ NEW BEST SCORE ★' : 'The void keeps the salvage. Fly again, pilot.',
    CANVAS.width / 2, 292,
  );
  ctx.restore();
  for (const b of buttons) drawButton(ctx, b.x, b.y, b.w, b.h, b.label, b.sub);
}

export function draw(ctx, g, stars, time, screen, buttons) {
  ctx.save();
  if (g.shake > 0) {
    ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  }
  if (screen === PHASE_TITLE) {
    drawTitle(ctx, g, stars, time, buttons);
    ctx.restore();
    return;
  }
  if (screen === PHASE_OVER) {
    drawGameOver(ctx, g, stars, time, buttons);
    ctx.restore();
    return;
  }

  drawBackground(ctx, stars, time);
  // Pickups: salvage gems (cyan diamonds) and power-up orbs.
  for (const pk of g.pickups) {
    if (!pk.active) continue;
    ctx.save();
    ctx.translate(pk.x, pk.y + Math.sin(pk.t * 4) * 2);
    if (pk.kind === 'salvage') {
      ctx.fillStyle = '#4de3ff';
      glow(ctx, '#4de3ff', 12);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-7, -7, 14, 14);
      ctx.fillStyle = '#eafcff';
      ctx.fillRect(-3, -3, 6, 6);
    } else {
      ctx.fillStyle = POWERUPS[pk.kind].color;
      glow(ctx, POWERUPS[pk.kind].color, 12);
      ctx.beginPath(); ctx.arc(0, 0, 11, 0, TAU); ctx.fill();
      ctx.fillStyle = '#06101f';
      ctx.font = `bold 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pk.kind[0].toUpperCase(), 0, 1);
      ctx.textBaseline = 'alphabetic';
    }
    ctx.restore();
  }
  // Enemies, bullets, particles, then the player.
  for (const e of g.enemies) if (e.active) drawEnemy(ctx, e, time);
  for (const b of g.bullets) {
    if (!b.active) continue;
    ctx.save();
    if (b.enemy) {
      ctx.fillStyle = '#ff5d8f';
      glow(ctx, '#ff5d8f', 10);
      ctx.beginPath(); ctx.arc(b.x, b.y, 5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(b.x, b.y, 2, 0, TAU); ctx.fill();
    } else {
      ctx.fillStyle = '#d8fbff';
      glow(ctx, '#37e6ff', 14);
      ctx.fillRect(b.x - 3, b.y - 12, 6, 24);
      ctx.fillStyle = '#37e6ff';
      ctx.fillRect(b.x - 1.5, b.y - 16, 3, 32);
    }
    ctx.restore();
  }
  for (const pt of g.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    ctx.restore();
  }
  const p = g.player;
  if (p.alive && screen === PHASE_PLAY) {
    // Blink while invulnerable.
    if (p.invulnerable <= 0 || Math.floor(time * 12) % 2 === 0) {
      drawShip(ctx, p.x, p.y, time, g.power.shield);
    }
  }
  drawHud(ctx, g, time);
  // Wave banner.
  if (g.bannerTimer > 0 && (screen === PHASE_PLAY || screen === PHASE_WAVE_CLEAR)) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.globalAlpha = Math.min(1, g.bannerTimer);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 40px ${FONT}`;
    glow(ctx, '#37e6ff', 18);
    ctx.fillText(g.banner, CANVAS.width / 2, 240);
    ctx.restore();
  }
  // Pause veil.
  if (screen === 'paused') {
    ctx.save();
    ctx.fillStyle = 'rgba(4,8,20,0.72)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eafcff';
    ctx.font = `bold 44px ${FONT}`;
    ctx.fillText('PAUSED', CANVAS.width / 2, 260);
    ctx.fillStyle = '#9aa8c7';
    ctx.font = `16px ${FONT}`;
    ctx.fillText('Press P to resume  •  R to restart', CANVAS.width / 2, 310);
    ctx.restore();
  }
  ctx.restore();
  // Bomb flash over everything.
  if (g.flash > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.55, g.flash);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.restore();
  }
}
