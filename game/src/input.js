// VOID CHART — input: keyboard thrust, scan and survey keys, and the mouse
// waypoint. One object in, one object out; the world never touches the DOM.

import { WORLD } from './config.js';
import { cameraFor } from './render.js';

/** Fresh input state: held keys plus one-shot actions consumed each frame. */
export function createInput() {
  return {
    left: false,
    right: false,
    thrust: false,
    scan: false,
    dock: false,
    waypoint: null, // {x, y} in world coordinates, or null
    _keys: new Set(),
  };
}

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'thrust', KeyW: 'thrust',
  KeyQ: 'scan',
  KeyE: 'dock',
};

/**
 * Wire the keyboard and mouse to `input`. Returns a cleanup function.
 * `onAction` is called with ('launch' | 'restart' | 'pause' | 'mute') for the
 * keys the game loop owns, and `toWorld` converts a canvas point to the sector.
 */
export function attachInput(canvas, input, onAction, toWorld) {
  const down = (event) => {
    if (event.repeat) return;
    const action = KEYMAP[event.code];
    if (action === 'scan' || action === 'dock') {
      input[action] = true; // one-shot: consumed by the next step
      event.preventDefault();
      return;
    }
    if (action) {
      input[action] = true;
      input._keys.add(event.code);
      event.preventDefault();
      return;
    }
    if (event.code === 'Enter') onAction('launch');
    else if (event.code === 'KeyR') onAction('restart');
    else if (event.code === 'KeyP') onAction('pause');
    else if (event.code === 'KeyM') onAction('mute');
  };
  const up = (event) => {
    const action = KEYMAP[event.code];
    if (action && action !== 'scan' && action !== 'dock') {
      input._keys.delete(event.code);
      // Still held by the other key of the pair? (A vs ArrowLeft.)
      const twin = action === 'left' ? ['ArrowLeft', 'KeyA'] : action === 'right' ? ['ArrowRight', 'KeyD'] : ['ArrowUp', 'KeyW'];
      input[action] = twin.some((code) => input._keys.has(code));
    }
  };
  const click = (event) => {
    const rect = canvas.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const py = ((event.clientY - rect.top) / rect.height) * canvas.height;
    input.waypoint = toWorld(px, py);
  };
  const blur = () => {
    input._keys.clear();
    input.left = false;
    input.right = false;
    input.thrust = false;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', blur);
  canvas.addEventListener('click', click);
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    window.removeEventListener('blur', blur);
    canvas.removeEventListener('click', click);
  };
}

/** Clear the one-shot actions after the world has consumed them. */
export function consumeOneShots(input) {
  input.scan = false;
  input.dock = false;
}

/** Convert a canvas point to sector coordinates through the camera. */
export function canvasToWorld(world, canvas, px, py) {
  const cam = cameraFor(world, canvas.width, canvas.height);
  return { x: px + cam.x, y: py + cam.y };
}

export { WORLD };
