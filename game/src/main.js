// Storm Strikers — the wiring: the loop, the keys, the shot charge, and the screenshot
// mode. Live play runs at a fixed 60 Hz step; ?shot=<scene> instead stages one frozen
// moment from a seeded world and draws it, which is how the screenshots are taken.

import { SHOOT } from './config.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { SoundEngine } from './audio.js';
import { World, PHASE_FULLTIME, PHASE_PLAY, PHASE_TITLE } from './world.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) ? seedParam : (Date.now() % 2147483647);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const sounds = new SoundEngine();
const renderer = new Renderer(canvas);
const input = new Input(canvas);

let world;
let paused = false;
let shotMode = false;
let shotPower = 0;
let shotHeldSeconds = 0;
let wasShootHeld = false;

if (shotName) {
  // Screenshot mode: stage the scene once, then draw the frozen frame. No audio, no
  // input, no clock — the frame is exactly what the simulation left behind.
  shotMode = true;
  world = stageShot(shotName, seed);
  renderer.draw(world, { paused: false, shotPower: 0 });
  announce(world);
} else {
  world = new World(seed);
  world.sounds = sounds;
  input.onFirstGesture = () => sounds.unlock();
  input.onConfirm = () => {
    sounds.unlock();
    if (world.phase === PHASE_TITLE || world.phase === PHASE_FULLTIME) {
      sounds.click();
      world.startMatch();
      announce(world);
    }
  };
  input.onPause = () => {
    if (world.phase === PHASE_PLAY) {
      paused = !paused;
      announce(world);
    }
  };
  input.onMute = () => {
    sounds.unlock();
    sounds.toggleMute();
  };
  let last = performance.now();
  let accumulator = 0;
  const frame = (now) => {
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (!paused) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        stepGame(STEP);
      }
    }
    renderer.draw(world, { paused, shotPower });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** One fixed step of live play: read the keys, charge the shot, step the world. */
function stepGame(dt) {
  const move = input.moveVector();
  const held = input.shootHeld;
  if (held) {
    shotHeldSeconds += dt;
    shotPower = Math.min(1, shotHeldSeconds / SHOOT.chargeSeconds);
  }
  let shoot = 0;
  if (wasShootHeld && !held && shotHeldSeconds > 0.05) {
    shoot = SHOOT.minPower + (SHOOT.maxPower - SHOOT.minPower) * shotPower;
  }
  if (!held) {
    shotHeldSeconds = 0;
    shotPower = 0;
  }
  wasShootHeld = held;
  const click = input.mouse.clicked ? { x: input.mouse.x, y: input.mouse.y } : null;
  world.step(dt, {
    moveX: move.x,
    moveY: move.y,
    sprint: input.sprint,
    shoot,
    pass: input.wasPressed('x'),
    click,
  });
  input.endFrame();
  announce(world);
}

/** The status line screen readers announce: score, clock, and what just happened. */
function announce(world) {
  if (!status) return;
  const phase = world.phase === PHASE_TITLE
    ? 'Storm Strikers title screen. Press Enter to kick off.'
    : world.phase === PHASE_FULLTIME
      ? `Full time. ${world.resultText()} Final score ${world.scoreText()}. Press Enter to play again.`
      : world.banner
        ? `${world.banner.title} ${world.banner.sub} Score ${world.scoreText()}.`
        : `Ember ${world.score.home}, Tide ${world.score.away}. ${world.clockText()} left.`;
  if (status.textContent !== phase) status.textContent = phase;
}
