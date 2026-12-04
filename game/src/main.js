// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the starfield. ?shot=start|flight|discovery|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, resetWorld, stepWorld, landableSite, EVENT_SCAN, EVENT_LAND, EVENT_WIN, EVENT_LOSE, EVENT_REFUEL } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_SCAN, ACTION_LAND, createInput } from './input.js';
import { createRenderer, clickHitsButton, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();
// Test hook for the browser play-test: the live mission state, read-only from outside.
window.__game = world;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each discovery.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    resetWorld(world);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Chart all 5 sites, then return to Haven.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.resource > best) {
      best = world.resource;
      saveBest(best);
    }
    announce(world.status === 'won'
      ? `Mission complete. Resource ${world.resource}.`
      : `Mission failed. Resource ${world.resource}. Best ${best}.`);
  }

  /** Thrust from keys, or toward the held pointer when no key is held. */
  function thrustVector() {
    const keys = input.thrustFromKeys();
    if (keys.x !== 0 || keys.y !== 0) return keys;
    const target = input.pointerTarget();
    if (target === null) return { x: 0, y: 0 };
    const dx = target.x - world.ship.x;
    const dy = target.y - world.ship.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 12) return { x: 0, y: 0 };
    const power = Math.min(1, distance / 120);
    return { x: (dx / distance) * power, y: (dy / distance) * power };
  }

  function handleActions() {
    const actions = input.takeActions();
    const clicks = input.takeClicks();
    let started = false;
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      started = true;
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if ((actions & (ACTION_PAUSE | ACTION_CONFIRM)) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    for (const click of clicks) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        startGame();
        started = true;
        continue;
      }
      if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
        continue;
      }
      if (screen !== SCREEN_PLAY) continue;
      const button = clickHitsButton(click);
      if (button === 'scan') {
        const events = stepWorld(world, { tx: 0, ty: 0, scan: true, land: false });
        if (events & EVENT_SCAN) sound.scan();
      } else if (button === 'land') {
        const events = stepWorld(world, { tx: 0, ty: 0, scan: false, land: true });
        if (events & EVENT_LAND) sound.land();
        if (events & EVENT_WIN) sound.win();
      }
    }
    return { actions, started };
  }

  function step() {
    const { actions, started } = handleActions();
    if (screen === SCREEN_TITLE) return;
    if (screen !== SCREEN_PLAY) return;
    const thrust = thrustVector();
    const events = stepWorld(world, {
      tx: thrust.x,
      ty: thrust.y,
      scan: !started && Boolean(actions & ACTION_SCAN),
      land: !started && Boolean(actions & ACTION_LAND),
    });
    if (events & EVENT_SCAN) {
      sound.scan();
      announce('Scan complete. Check the discovery log.');
    }
    if (events & EVENT_LAND) {
      sound.land();
      const site = landableSite(world);
      if (site) announce(`Landed on ${site.name}.`);
    }
    if (events & EVENT_REFUEL) sound.refuel();
    if (events & EVENT_WIN) {
      sound.win();
      endGame();
    } else if (events & EVENT_LOSE) {
      sound.lose();
      endGame();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      // Paused or over: still let clicks and keys through, but do not advance the world.
      handleActions();
      accumulator = 0;
    }
    renderer.draw(world, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  canvas.addEventListener('pointerdown', () => sound.unlock());
  window.addEventListener('keydown', () => sound.unlock(), { once: true });

  announce('Starlight Cartographer. Press Enter or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
