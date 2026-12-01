// Keyboard and pointer input for Emberwild. Held keys steer; one-shot presses (gather,
// attack, eat, craft, pause, confirm) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice. The mouse position
// is tracked in screen pixels and converted to world coordinates by the caller.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_GATHER = 4;
export const ACTION_ATTACK = 8;
export const ACTION_EAT_BERRY = 16;
export const ACTION_EAT_MEAT = 32;
export const ACTION_CRAFT_CAMPFIRE = 64;
export const ACTION_CRAFT_WALL = 128;
export const ACTION_CRAFT_TORCH = 256;
export const ACTION_CRAFT_AXE = 512;
export const ACTION_CLICK = 1024;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let actions = 0;
  const mouse = { x: 0, y: 0, inside: false };

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyE') {
      if (!event.repeat) actions |= ACTION_GATHER;
    } else if (event.code === 'KeyF') {
      if (!event.repeat) actions |= ACTION_EAT_BERRY;
    } else if (event.code === 'KeyG') {
      if (!event.repeat) actions |= ACTION_EAT_MEAT;
    } else if (event.code === 'Digit1') {
      if (!event.repeat) actions |= ACTION_CRAFT_CAMPFIRE;
    } else if (event.code === 'Digit2') {
      if (!event.repeat) actions |= ACTION_CRAFT_WALL;
    } else if (event.code === 'Digit3') {
      if (!event.repeat) actions |= ACTION_CRAFT_TORCH;
    } else if (event.code === 'Digit4') {
      if (!event.repeat) actions |= ACTION_CRAFT_AXE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
  });
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    up = false;
    down = false;
  });
  target.addEventListener('pointermove', (event) => {
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    mouse.inside = true;
  });
  target.addEventListener('pointerdown', (event) => {
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    mouse.inside = true;
    actions |= ACTION_CLICK;
  });

  return {
    /** -1, 0 or 1 on each axis. */
    direction() {
      return {
        x: (right ? 1 : 0) - (left ? 1 : 0),
        y: (down ? 1 : 0) - (up ? 1 : 0),
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    mouse,
  };
}
