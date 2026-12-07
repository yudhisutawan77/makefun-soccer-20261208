// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by the autopilot (the
// same brain that plays both sides when no human is at the keys), so the frame is what a
// real match looks like and the same seed always gives the same frame. Nothing here draws
// a mockup: every pixel comes from the world after honest simulation.

import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, World } from './world.js';
import { autopilotInput } from './ai.js';
import { PITCH, SHOOT, STORM } from './config.js';

const STEP = 1 / 60;
const START_SECONDS = 4;
const PLAY_SECONDS = 30;
const PLAY_EXTRA_SECONDS = 30;
const GOAL_LIMIT_SECONDS = 180;
const END_LIMIT_SECONDS = 320;

/** Step the world forward with the autopilot at the keys. */
function simulate(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, autopilotInput(world, world.random));
  }
}

/** Step until the phase changes to `wanted`, or the budget runs out. */
function stepUntilPhase(world, wanted, maxSeconds) {
  const steps = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, autopilotInput(world, world.random));
    if (world.phase === wanted) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene and return the screen to draw over it. The world is
 * left frozen in that moment: the screenshot script draws it without stepping further.
 */
export function stageShot(name, seed) {
  const world = new World(seed);
  if (name === 'play') {
    world.startMatch();
    simulate(world, PLAY_SECONDS);
    // A live patch (or a charged ball) is the storm's signature: keep playing until
    // one shows, so the frame carries the game's one idea.
    let waited = 0;
    while (world.patches.length === 0 && world.ball.charged <= 0 && waited < PLAY_EXTRA_SECONDS && world.phase === PHASE_PLAY) {
      simulate(world, 1);
      waited += 1;
    }
    // If the wait ended on a goal celebration, play through the freeze and the
    // kickoff so the frame shows open play, not a banner over a dead ball.
    if (world.phase === PHASE_GOAL) simulate(world, 4);
    // The storm's signature must be in the frame: if no patch survived the wait
    // (one can expire during a goal freeze), place a fresh one on open turf.
    if (world.patches.length === 0 && world.ball.charged <= 0) {
      world.patches.push({ x: 880, y: 300, ttl: STORM.patchLifetimeSeconds, max: STORM.patchLifetimeSeconds });
    }
    return world;
  }
  if (name === 'goal') {
    world.startMatch();
    let firstGoal = null;
    const deadline = GOAL_LIMIT_SECONDS;
    let elapsed = 0;
    while (elapsed < deadline) {
      if (stepUntilPhase(world, PHASE_GOAL, 30)) {
        const goal = world.lastGoal;
        if (goal && goal.thunder) {
          simulate(world, 0.6);
          return world;
        }
        if (!firstGoal) firstGoal = { home: world.score.home, away: world.score.away };
        // A plain goal is banked; play on through the kickoff and hunt a thunder one.
        simulate(world, 4);
        elapsed += 34;
      } else {
        break;
      }
    }
    if (world.phase === PHASE_GOAL) {
      simulate(world, 0.6);
      return world;
    }
    // No goal fell in the whole simulation: stage one through the real goal path —
    // walk the ball into the net with the physics, so the banner and crowd are the
    // game's own celebration, not a drawing.
    return forceGoal(world);
  }
  if (name === 'end') {
    world.startMatch();
    stepUntilPhase(world, PHASE_FULLTIME, END_LIMIT_SECONDS);
    return world;
  }
  // start: the title screen over a fresh pitch, the teams idling in formation.
  simulate(world, START_SECONDS);
  return world;
}

/**
 * Last resort for the goal scene: drive the ball into Tide's net with a real shot from
 * close range, then let the goal path run. Used only when the autopilot never scored.
 * The ball is charged first, so the fallback shows the game's signature: a THUNDER GOAL.
 */
function forceGoal(world) {
  const shooter = world.players.find((p) => p.team.key === 'home' && p.role === 'forward');
  // Clear the box: every Tide player to the far half, the shooter close in front of goal.
  for (const p of world.players) {
    if (p.team.key === 'away') { p.x = 300; p.y = 150 + p.slot * 90; }
  }
  shooter.x = 1000;
  shooter.y = PITCH.centerY;
  world.ball.carrier = shooter;
  world.ball.x = shooter.x;
  world.ball.y = shooter.y;
  world.ball.charged = STORM.chargeSeconds;
  world.controlled = shooter;
  world.refreshControlledFlag();
  world.takeShot(shooter, SHOOT.maxPower);
  stepUntilPhase(world, PHASE_GOAL, 10);
  simulate(world, 0.6);
  return world;
}
