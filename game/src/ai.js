// The brains of the other nine players and the autopilot that plays both sides for the
// screenshots. Teammates make runs into space when their side has the ball and press when
// they have not; opponents hunt the carrier, shoot when the goal opens up, and pass when
// they are closed down. The keeper shadows the ball along his line and dives at close shots.

import { BALL, FORMATION, PITCH, PLAYER } from './config.js';
import { clamp, distance, range } from './random.js';

/** Where a player stands at kickoff, from the formation and the side they defend. */
export function formationSpot(team, roleIndex) {
  const slot = FORMATION[roleIndex];
  const fx = team.attacks > 0 ? slot.x : 1 - slot.x;
  return {
    x: PITCH.x + fx * PITCH.width,
    y: PITCH.y + slot.y * PITCH.height,
    role: slot.role,
  };
}

/** The outfield teammate with the most space ahead of them — the pass to play. */
export function bestPassTarget(passer, teammates) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === passer || mate.role === 'keeper') continue;
    const forward = (mate.x - passer.x) * passer.team.attacks;
    const space = mate.nearestOpponentDist ?? 120;
    const score = forward * 1.4 + space * 2 + (mate.role === 'forward' ? 40 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** A keeper's home: on his line, tracking the ball's height across the mouth. */
export function keeperHome(player, ball) {
  const ownGoalX = player.team.attacks > 0 ? PITCH.x + 26 : PITCH.x + PITCH.width - 26;
  const track = clamp(ball.y, PITCH.centerY - PITCH.goalMouth / 2 + 10, PITCH.centerY + PITCH.goalMouth / 2 - 10);
  const y = PITCH.centerY + (track - PITCH.centerY) * 0.85;
  return { x: ownGoalX, y };
}

/**
 * One AI decision for one player this frame. Returns what the player should do:
 * a target to run to, and optionally a kick (shoot or pass) to take. The human's
 * controlled player never comes through here.
 */
export function decidePlayer(player, world, random) {
  const { ball } = world;
  const myTeam = player.team;
  const hasBall = ball.carrier && ball.carrier.team === myTeam;
  const iAmCarrier = ball.carrier === player;
  const goalX = myTeam.attacks > 0 ? PITCH.x + PITCH.width : PITCH.x;
  const distToBall = distance(player.x, player.y, ball.x, ball.y);
  const distToGoal = distance(player.x, player.y, goalX, PITCH.centerY);

  if (player.role === 'keeper') {
    // A keeper who has just gathered the ball plays it out to a teammate.
    if (iAmCarrier) {
      const mates = world.players.filter((p) => p.team === myTeam);
      const target = bestPassTarget(player, mates);
      if (target && random() < 0.03) return { passTo: target };
      return { targetX: player.x, targetY: player.y, speed: 0 };
    }
    const home = keeperHome(player, ball);
    const ballComing = ball.carrier === null && Math.abs(ball.vx) > 260 &&
      ((myTeam.attacks > 0 && ball.vx < 0) || (myTeam.attacks < 0 && ball.vx > 0));
    if (ballComing && distance(player.x, player.y, ball.x, ball.y) < 320) {
      // Lunge along the line to where the ball will cross it, not out to meet it:
      // a keeper who chases the ball is unbeatable, and unbeatable is boring.
      const ownGoalX = myTeam.attacks > 0 ? PITCH.x + 26 : PITCH.x + PITCH.width - 26;
      const crossY = clamp(ball.y, PITCH.centerY - PITCH.goalMouth / 2 + 8, PITCH.centerY + PITCH.goalMouth / 2 - 8);
      return { targetX: ownGoalX, targetY: crossY, speed: PLAYER.sprintSpeed, dive: true };
    }
    return { targetX: home.x, targetY: home.y, speed: PLAYER.runSpeed };
  }

  if (iAmCarrier) {
    // With the ball: drive at goal, but lay it off when a defender closes in.
    const nearestFoe = player.nearestOpponentDist ?? 200;
    const mates = world.players.filter((p) => p.team === myTeam);
    if (nearestFoe < 40 && random() < 0.02) {
      const target = bestPassTarget(player, mates);
      if (target) return { passTo: target };
    }
    if (distToGoal < 250 && Math.abs(player.y - PITCH.centerY) < 190 && random() < 0.02) {
      return { shoot: 0.55 + random() * 0.45 };
    }
    const pushX = goalX + (player.y < PITCH.centerY ? -60 : 60) * 0.15;
    return { targetX: pushX, targetY: PITCH.centerY + (player.y - PITCH.centerY) * 0.55, speed: PLAYER.carrySpeed, sprint: random() < 0.25 };
  }

  if (hasBall) {
    // A teammate has it: make a run — push up the far side, into the space ahead.
    const home = formationSpot(myTeam, player.slot);
    const push = clamp((ball.x - PITCH.centerX) * 0.45, -160, 160) * myTeam.attacks;
    const lane = player.slot % 2 === 0 ? -1 : 1;
    const targetX = clamp(home.x + push + myTeam.attacks * 90, PITCH.x + 40, PITCH.x + PITCH.width - 40);
    const targetY = clamp(home.y + lane * 60 + (ball.y - PITCH.centerY) * 0.25, PITCH.y + 40, PITCH.y + PITCH.height - 40);
    return { targetX, targetY, speed: PLAYER.runSpeed };
  }

  // Defending: the closest outfielder presses the carrier; the rest fall back goal-side.
  const carrier = ball.carrier;
  const teammates = world.players.filter((p) => p.team === myTeam && p.role !== 'keeper' && p !== player);
  let closest = player;
  let closestDist = distToBall;
  for (const mate of teammates) {
    const d = distance(mate.x, mate.y, ball.x, ball.y);
    if (d < closestDist) {
      closestDist = d;
      closest = mate;
    }
  }
  if (closest === player) {
    const chaseSpeed = ball.carrier ? PLAYER.sprintSpeed : PLAYER.runSpeed;
    return { targetX: ball.x, targetY: ball.y, speed: chaseSpeed, sprint: true };
  }
  const home = formationSpot(myTeam, player.slot);
  const goalSideX = clamp(home.x - myTeam.attacks * 40 + (ball.x - PITCH.centerX) * 0.2, PITCH.x + 40, PITCH.x + PITCH.width - 40);
  const goalSideY = clamp(home.y + (ball.y - PITCH.centerY) * 0.35, PITCH.y + 40, PITCH.y + PITCH.height - 40);
  return { targetX: goalSideX, targetY: goalSideY, speed: PLAYER.runSpeed };
}

/**
 * The autopilot that plays a whole side for the screenshot scenes: it steers the controlled
 * player like a human would (chase the ball, shoot in range, pass when pressed) and lets the
 * AI run everyone else. Returns the same input shape the live game feeds the world.
 */
export function autopilotInput(world, random) {
  const controlled = world.controlled;
  const { ball } = world;
  const input = { moveX: 0, moveY: 0, sprint: false, shoot: 0, pass: false };
  if (!controlled) return input;
  const distToBall = distance(controlled.x, controlled.y, ball.x, ball.y);
  const goalX = controlled.team.attacks > 0 ? PITCH.x + PITCH.width : PITCH.x;
  const distToGoal = distance(controlled.x, controlled.y, goalX, PITCH.centerY);
  if (ball.carrier === controlled) {
    if (distToGoal < 280 && random() < 0.03) {
      input.shoot = 0.6 + random() * 0.4;
    } else if ((controlled.nearestOpponentDist ?? 200) < 40 && random() < 0.02) {
      input.pass = true;
    }
    const tx = goalX;
    const ty = PITCH.centerY + (controlled.y - PITCH.centerY) * 0.5;
    const d = Math.hypot(tx - controlled.x, ty - controlled.y) || 1;
    input.moveX = (tx - controlled.x) / d;
    input.moveY = (ty - controlled.y) / d;
    input.sprint = random() < 0.3;
  } else if (ball.carrier && ball.carrier.team === controlled.team) {
    const home = formationSpot(controlled.team, controlled.slot);
    const tx = clamp(home.x + controlled.team.attacks * 120, PITCH.x + 40, PITCH.x + PITCH.width - 40);
    const ty = clamp(home.y, PITCH.y + 40, PITCH.y + PITCH.height - 40);
    const d = Math.hypot(tx - controlled.x, ty - controlled.y) || 1;
    input.moveX = (tx - controlled.x) / d;
    input.moveY = (ty - controlled.y) / d;
  } else {
    const d = Math.hypot(ball.x - controlled.x, ball.y - controlled.y) || 1;
    input.moveX = (ball.x - controlled.x) / d;
    input.moveY = (ball.y - controlled.y) / d;
    input.sprint = distToBall > 120;
  }
  return input;
}

/** A little jitter so two AI players never march in lockstep. */
export function wander(random, amount) {
  return range(random, -amount, amount);
}
