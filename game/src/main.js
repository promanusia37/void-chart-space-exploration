// VOID CHART — the entry point: the loop, the screens, and the screenshot
// mode. Play it with keyboard and mouse; stage it with ?shot=start|play|end|charted.

import { VIEW } from './config.js';
import { attachInput, canvasToWorld, consumeOneShots, createInput } from './input.js';
import { drawWorld } from './render.js';
import { ensureAudio, playDiscovery, playDock, playFlare, playHit, playScan, setThrustSound, toggleMute } from './audio.js';
import { stageShot } from './shots.js';
import {
  EVENT_FLARE, EVENT_HIT, EVENT_SCANNED, EVENT_SURVEYED,
  SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN,
  createWorld, resetWorld, stepWorld,
} from './world.js';

const STEP = 1 / 60;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const world = createWorld();
const input = createInput();
// Debug hook for play-testing: the live world, readable from the console.
window.__voidchart = { world, input };
let paused = false;
let lastStatus = '';

function announce(text) {
  if (text === lastStatus) return;
  lastStatus = text;
  statusEl.textContent = text;
}

function onAction(action) {
  ensureAudio();
  if (action === 'launch' && world.screen === SCREEN_TITLE) {
    world.screen = SCREEN_PLAY;
    announce('Launched. Survey the six sites of the Kestrel Reach.');
  } else if (action === 'restart' && (world.screen === SCREEN_OVER || world.screen === SCREEN_WIN)) {
    resetWorld(world);
    world.screen = SCREEN_PLAY;
    announce('New sector. Survey the six sites.');
  } else if (action === 'pause' && world.screen === SCREEN_PLAY) {
    paused = !paused;
    announce(paused ? 'Paused.' : 'Resumed.');
  } else if (action === 'mute') {
    toggleMute();
  }
}

attachInput(canvas, input, onAction, (px, py) => canvasToWorld(world, canvas, px, py));

function playEvents(events) {
  if (events & EVENT_SCANNED) playScan();
  if (events & EVENT_SURVEYED) playDiscovery();
  if (events & EVENT_HIT) playHit();
  if (events & EVENT_FLARE) playFlare();
  if (world.surveyTarget && !playEvents._dockPlayed) {
    playDock();
    playEvents._dockPlayed = true;
  }
  if (!world.surveyTarget) playEvents._dockPlayed = false;
}

// Screenshot mode: stage the scene once and draw it, then stop. The shot
// script waits for the frame, screenshots, and leaves.
if (shotName) {
  fitCanvas();
  const staged = stageShot(shotName, world);
  world.screen = staged.screen;
  document.title = `VOID CHART — shot ${shotName}`;
  drawWorld(ctx, world, VIEW.width, VIEW.height);
  announce(`Screenshot scene ${shotName} staged.`);
} else {
  fitCanvas();
  window.addEventListener('resize', fitCanvas);
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!paused) {
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        if (world.screen === SCREEN_PLAY) {
          const events = stepWorld(world, STEP, input);
          playEvents(events);
          setThrustSound(world.ship.thrusting);
        } else {
          setThrustSound(false);
        }
        consumeOneShots(input);
      }
    } else {
      setThrustSound(false);
    }
    drawWorld(ctx, world, VIEW.width, VIEW.height);
    if (world.screen === SCREEN_TITLE) {
      announce('VOID CHART. Press Enter to launch.');
    } else if (world.screen === SCREEN_OVER) {
      announce(`Game over. Final score ${world.score}. Press R to fly again.`);
    } else if (world.screen === SCREEN_WIN) {
      announce(`Sector charted. Final score ${world.score}. Press R to fly again.`);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
