// Keyboard + mouse, in one place. The game reads this each frame; the
// screenshot staging drives it with scripted input instead of the real
// keys, so both paths steer the same ship.

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    keys,
    // True while the fire button is held (Space, Z, or mouse button).
    firing: false,
    // The mouse position in playfield coordinates, or null before the
    // mouse has moved. Steering toward it is the mouse control scheme.
    mouse: null,
    mouseDown: false,
    // Edge-triggered actions: consumed by main.js once per press.
    pressed: new Set(),
    // Scripted input (the autopilot) overrides the real keys when set.
    script: null,
  };

  const codeOf = (e) => e.code;

  function down(e) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) state.pressed.add(e.code);
    keys.add(e.code);
    if (e.code === 'Space' || e.code === 'KeyZ') state.firing = true;
  }
  function up(e) {
    keys.delete(e.code);
    if (e.code === 'Space' || e.code === 'KeyZ') state.firing = false;
  }

  function mousePos(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 800 / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => {
    keys.clear();
    state.firing = false;
    state.mouseDown = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    state.mouse = mousePos(e);
  });
  canvas.addEventListener('mousedown', (e) => {
    state.mouse = mousePos(e);
    state.mouseDown = true;
    state.firing = true;
  });
  window.addEventListener('mouseup', () => {
    state.mouseDown = false;
    if (!keys.has('Space') && !keys.has('KeyZ')) state.firing = false;
  });
  // Losing the window mid-click must not leave the ship firing forever.
  canvas.addEventListener('mouseleave', () => {
    state.mouseDown = false;
  });

  return state;
}

// The frame's steering: -1/0/1 on each axis from keys, or a vector toward
// the mouse when the mouse moved recently and no movement key is held.
export function steering(input) {
  if (input.script) return input.script;
  const k = input.keys;
  let x = 0;
  let y = 0;
  if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
  if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
  if (k.has('KeyW') || k.has('ArrowUp')) y -= 1;
  if (k.has('KeyS') || k.has('ArrowDown')) y += 1;
  if (x === 0 && y === 0 && input.mouse) {
    // Mouse steering: the ship chases the cursor, no keys needed.
    return { mx: input.mouse.x, my: input.mouse.y, mouse: true };
  }
  return { mx: x, my: y, mouse: false };
}

// True when the fire button is held this frame.
export function firing(input) {
  if (input.script) return input.script.fire;
  return input.firing;
}

// Was this code pressed since the last frame? Clears the flag.
export function wasPressed(input, code) {
  if (input.pressed.has(code)) {
    input.pressed.delete(code);
    return true;
  }
  return false;
}

// Clear every edge-triggered press (used when changing screens).
export function clearPressed(input) {
  input.pressed.clear();
}
