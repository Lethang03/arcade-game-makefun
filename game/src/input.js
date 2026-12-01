// Input: the live keyboard/mouse state, a scripted stand-in the autopilot
// drives, and the autopilot itself. The world reads one plain object per
// frame — move axes, fire held, a bomb edge, mouse position/click.
export function liveInput() {
  const keys = new Set();
  const state = {
    keys,
    mouseX: 0,
    mouseY: 0,
    mouseClicked: false,
    _bombEdge: false,
    get left() { return keys.has('ArrowLeft') || keys.has('KeyA'); },
    get right() { return keys.has('ArrowRight') || keys.has('KeyD'); },
    get up() { return keys.has('ArrowUp') || keys.has('KeyW'); },
    get down() { return keys.has('ArrowDown') || keys.has('KeyS'); },
    get fire() { return keys.has('Space') || keys.has('KeyZ') || keys.has('KeyJ'); },
    get bombEdge() { return state._bombEdge; },
    consumeBomb() { state._bombEdge = false; },
  };
  function onKey(e, down) {
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'ArrowUp'
      || e.code === 'ArrowDown' || e.code === 'Space') e.preventDefault();
    if (down) {
      if (e.code === 'KeyX' || e.code === 'KeyK') state._bombEdge = true;
      keys.add(e.code);
    } else {
      keys.delete(e.code);
    }
  }
  window.addEventListener('keydown', (e) => onKey(e, true));
  window.addEventListener('keyup', (e) => onKey(e, false));
  window.addEventListener('blur', () => keys.clear());
  return state;
}

// A scripted input the autopilot (and screenshot staging) writes directly.
export function scriptedInput() {
  return {
    left: false, right: false, up: false, down: false, fire: false,
    mouseX: 0, mouseY: 0, mouseClicked: false,
    _bombEdge: false,
    get bombEdge() { return this._bombEdge; },
    consumeBomb() { this._bombEdge = false; },
    reset() {
      this.left = this.right = this.up = this.down = this.fire = false;
      this.mouseClicked = false;
      this._bombEdge = false;
    },
  };
}

function nearest(list, px, py, pred) {
  let best = null;
  let bestD = Infinity;
  for (const item of list) {
    if (pred && !pred(item)) continue;
    const d = Math.hypot(item.x - px, item.y - py);
    if (d < bestD) { bestD = d; best = item; }
  }
  return { item: best, dist: bestD };
}

/**
 * Autopilot: chases the nearest drone's x, hovers mid-field, strafes away
 * from the closest incoming bullet and from any drone about to ram us.
 * `skill` 0..1 scales the play: 0 stands still and never fires (used for
 * the game-over screenshot, where the drones must win).
 */
export function autopilot(game, input, skill) {
  input.reset();
  if (skill <= 0) return;
  const p = game.player;

  // 1. Dodge the nearest enemy bullet that is close enough to matter.
  const bullet = nearest(game.bullets, p.x, p.y, (b) => b.enemy && b.active);
  if (bullet.item && bullet.dist < 150) {
    input.left = bullet.item.x >= p.x;
    input.right = bullet.item.x < p.x;
    if (bullet.item.y > p.y - 60) input.up = true;
  } else {
    // 2. Otherwise line up under the nearest enemy and hold mid-field.
    const foe = nearest(game.enemies, p.x, p.y, (e) => e.active);
    if (foe.item) {
      input.left = foe.item.x < p.x - 12;
      input.right = foe.item.x > p.x + 12;
    }
    input.up = p.y > 470;
    input.down = p.y < 380;
  }
  input.fire = true;

  // 3. A drone closing in to ram: strafe away from it.
  const close = nearest(game.enemies, p.x, p.y, (e) => e.active);
  if (close.item && close.dist < 110) {
    input.left = close.item.x >= p.x;
    input.right = close.item.x < p.x;
    input.up = close.item.y >= p.y;
    input.down = close.item.y < p.y;
    if (close.item.y > p.y - 40 && close.item.y < p.y + 40) input.up = p.y > 300;
  }

  // 4. Crowded field? Spend a bomb.
  if (game.bombs > 0 && game.enemies.filter((e) => e.active).length > 14) {
    input._bombEdge = true;
  }
}
