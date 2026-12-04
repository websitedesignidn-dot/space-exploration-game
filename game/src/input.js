// Keyboard and pointer input. Held keys give a thrust vector; one-shot presses
// (scan, land, start, pause) are queued as bit flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice. The mouse steers
// too: hold the pointer down and the ship burns toward it. This game has no text
// input, so letter keys are free to be controls.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_LAND = 8;

const THRUST_KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};
const SCAN_KEYS = new Set(['Space']);
const LAND_KEYS = new Set(['Enter']);
const CONFIRM_KEYS = new Set(['Enter', 'Space']);
const PAUSE_KEYS = new Set(['Escape', 'KeyP']);

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let pointerHeld = false;
  let pointerX = 0;
  let pointerY = 0;
  let clicks = [];

  /** Convert a client point to logical 1280x720 field coordinates. */
  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    const offsetX = (rect.width - 1280 * scale) / 2;
    const offsetY = (rect.height - 720 * scale) / 2;
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.code in THRUST_KEYS) {
      held.add(event.code);
      event.preventDefault();
    } else if (SCAN_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SCAN | ACTION_CONFIRM;
      event.preventDefault();
    } else if (LAND_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_LAND | ACTION_CONFIRM;
      event.preventDefault();
    } else if (PAUSE_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.clear();
    pointerHeld = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toField(event.clientX, event.clientY);
    pointerHeld = true;
    pointerX = point.x;
    pointerY = point.y;
    clicks.push(point);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!pointerHeld) return;
    const point = toField(event.clientX, event.clientY);
    pointerX = point.x;
    pointerY = point.y;
  });
  window.addEventListener('pointerup', () => {
    pointerHeld = false;
  });

  return {
    /** Thrust vector from held keys, each component in -1..1. */
    thrustFromKeys() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const vector = THRUST_KEYS[code];
        if (vector) {
          x += vector[0];
          y += vector[1];
        }
      }
      const length = Math.hypot(x, y);
      if (length > 1) {
        x /= length;
        y /= length;
      }
      return { x, y };
    },
    /** The pointer position while it is held down, or null. */
    pointerTarget() {
      return pointerHeld ? { x: pointerX, y: pointerY } : null;
    },
    /** Click points since the last call (consumed). */
    takeClicks() {
      const taken = clicks;
      clicks = [];
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
