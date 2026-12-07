// The ball and the bodies: how a ball rolls, how a player carries it, how a kick, a pass
// and a shot leave the boot, and when the ball has crossed the line. No rendering here —
// only positions, velocities and the facts the match needs (goal? charged? stolen?).

import { BALL, PITCH, PLAYER, SHOOT, STORM } from './config.js';
import { clamp, distance } from './random.js';

export function makeBall() {
  return {
    x: PITCH.centerX,
    y: PITCH.centerY,
    vx: 0,
    vy: 0,
    // How high the ball is off the turf (0 on the ground): a rising shot grows and its
    // shadow stays behind, which is what makes a shot read as a shot from above.
    height: 0,
    heightVelocity: 0,
    charged: 0,
    carrier: null,
    lastTouch: null,
    // The teammate a pass was played to: they trap it even while it is still quick.
    passTarget: null,
    // Which launch the keeper has already had his one save roll against.
    launchId: 0,
    saveLaunch: -1,
    // Where the current shot was struck from: a ball hit from point-blank range
    // is past the keeper before he can move.
    launchX: 0,
    trail: [],
  };
}

/** The ball's speed right now. */
export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/** Roll the ball one step: friction, height arc, pitch bounds, and the goalmouths. */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const drag = Math.exp(-BALL.friction * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.abs(ball.vx) < 2) ball.vx = 0;
  if (Math.abs(ball.vy) < 2) ball.vy = 0;

  // Height is a little parabola: it rises, hangs, and lands back on the turf.
  if (ball.height > 0 || ball.heightVelocity !== 0) {
    ball.height += ball.heightVelocity * dt;
    ball.heightVelocity -= 620 * dt;
    if (ball.height <= 0) {
      ball.height = 0;
      ball.heightVelocity = 0;
    }
  }

  // Touchlines and the goal line: the ball stays in play except through a goalmouth,
  // where it keeps travelling into the net until the match stops play.
  const top = PITCH.y + BALL.radius;
  const bottom = PITCH.y + PITCH.height - BALL.radius;
  if (ball.y < top) { ball.y = top; ball.vy = Math.abs(ball.vy) * 0.55; }
  if (ball.y > bottom) { ball.y = bottom; ball.vy = -Math.abs(ball.vy) * 0.55; }
  const mouthTop = PITCH.centerY - PITCH.goalMouth / 2;
  const mouthBottom = PITCH.centerY + PITCH.goalMouth / 2;
  const inMouth = ball.y > mouthTop && ball.y < mouthBottom;
  const leftEdge = PITCH.x - PITCH.goalDepth;
  const rightEdge = PITCH.x + PITCH.width + PITCH.goalDepth;
  if (!inMouth) {
    if (ball.x < PITCH.x + BALL.radius) { ball.x = PITCH.x + BALL.radius; ball.vx = Math.abs(ball.vx) * 0.55; }
    if (ball.x > PITCH.x + PITCH.width - BALL.radius) { ball.x = PITCH.x + PITCH.width - BALL.radius; ball.vx = -Math.abs(ball.vx) * 0.55; }
  } else {
    if (ball.x < leftEdge) { ball.x = leftEdge; ball.vx = Math.abs(ball.vx) * 0.3; }
    if (ball.x > rightEdge) { ball.x = rightEdge; ball.vx = -Math.abs(ball.vx) * 0.3; }
  }

  ball.trail.push({ x: ball.x, y: ball.y, height: ball.height });
  if (ball.trail.length > 14) ball.trail.shift();
}

/**
 * Which side, if any, the ball has just scored against: 'home' means the ball crossed
 * Ember's line, so Tide scores. Returns null while the ball is still in play.
 */
export function goalScored(ball) {
  const mouthTop = PITCH.centerY - PITCH.goalMouth / 2;
  const mouthBottom = PITCH.centerY + PITCH.goalMouth / 2;
  if (ball.y <= mouthTop || ball.y >= mouthBottom) return null;
  if (ball.x <= PITCH.x - PITCH.goalDepth + 4) return 'home';
  if (ball.x >= PITCH.x + PITCH.width + PITCH.goalDepth - 4) return 'away';
  return null;
}

/** Move a player one step toward a target at a given speed, staying on the pitch. */
export function movePlayerToward(player, targetX, targetY, speed, dt) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return;
  const step = Math.min(dist, speed * dt);
  player.x += (dx / dist) * step;
  player.y += (dy / dist) * step;
  player.x = clamp(player.x, PITCH.x + PLAYER.radius, PITCH.x + PITCH.width - PLAYER.radius);
  player.y = clamp(player.y, PITCH.y + PLAYER.radius, PITCH.y + PITCH.height - PLAYER.radius);
  player.moving = true;
}

/** A carrier dribbles: the ball rides just ahead of the run, a step behind the boot. */
export function dribbleBall(ball, carrier, dt) {
  const speed = Math.hypot(carrier.vx, carrier.vy);
  const ahead = 16;
  const dirX = speed > 20 ? carrier.vx / speed : carrier.facingX;
  const dirY = speed > 20 ? carrier.vy / speed : carrier.facingY;
  const targetX = carrier.x + dirX * ahead;
  const targetY = carrier.y + dirY * ahead;
  const blend = Math.min(1, 14 * dt);
  ball.x += (targetX - ball.x) * blend;
  ball.y += (targetY - ball.y) * blend;
  ball.vx = carrier.vx * BALL.dribbleSpeed;
  ball.vy = carrier.vy * BALL.dribbleSpeed;
  ball.carrier = carrier;
}

/** Launch the ball from a boot: direction, speed, and how high it rises. */
export function strikeBall(ball, fromX, fromY, angle, speed, lift, kicker) {
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.x = fromX + Math.cos(angle) * (PLAYER.radius + BALL.radius + 2);
  ball.y = fromY + Math.sin(angle) * (PLAYER.radius + BALL.radius + 2);
  ball.height = 0;
  ball.heightVelocity = lift;
  ball.carrier = null;
  ball.lastTouch = kicker;
  ball.passTarget = null;
  ball.launchId += 1;
  ball.launchX = fromX;
  ball.trail.length = 0;
}

/** A shot at the opponent's goal, charged by how long the key was held. */
export function shootAtGoal(ball, shooter, power, charged) {
  const goalX = shooter.team.attacks > 0
    ? PITCH.x + PITCH.width
    : PITCH.x;
  // Aim at the far corner: a shooter on the top half picks the bottom corner, and the
  // keeper, who shadows the ball, has to travel for it. The corner offset shrinks
  // when close in — from a yard out, a fixed far-corner target would send the shot
  // almost parallel to the goal line instead of into the net.
  const dist = Math.hypot(goalX - shooter.x, PITCH.centerY - shooter.y);
  const side = shooter.y < PITCH.centerY ? 1 : -1;
  const goalY = PITCH.centerY + side * Math.min(48, dist * 0.25);
  const angle = Math.atan2(goalY - shooter.y, goalX - shooter.x);
  const speed = SHOOT.minSpeed + (SHOOT.maxSpeed - SHOOT.minSpeed) * power;
  const lift = 120 + power * 260;
  strikeBall(ball, shooter.x, shooter.y, angle, charged ? speed * STORM.chargedSpeedBonus : speed, lift, shooter);
  return { angle, speed };
}

/** A pass to a teammate, led so the receiver runs onto it. */
export function passTo(ball, passer, receiver) {
  const lead = 0.35;
  const targetX = receiver.x + receiver.vx * lead;
  const targetY = receiver.y + receiver.vy * lead;
  const angle = Math.atan2(targetY - passer.y, targetX - passer.x);
  strikeBall(ball, passer.x, passer.y, angle, SHOOT.passSpeed, 40, passer);
  ball.passTarget = receiver;
  return { angle };
}

/** A charged ball bends: each step it curves a little toward the goal it attacks. */
export function bendChargedBall(ball, dt) {
  if (ball.charged <= 0 || ball.carrier) return;
  const goalX = ball.vx >= 0 ? PITCH.x + PITCH.width : PITCH.x;
  const toGoal = Math.atan2(PITCH.centerY - ball.y, goalX - ball.x);
  const heading = Math.atan2(ball.vy, ball.vx);
  let turn = toGoal - heading;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn < -Math.PI) turn += Math.PI * 2;
  const speed = ballSpeed(ball);
  const newHeading = heading + clamp(turn, -1, 1) * (STORM.bendStrength / Math.max(120, speed)) * dt;
  ball.vx = Math.cos(newHeading) * speed;
  ball.vy = Math.sin(newHeading) * speed;
}

/** The nearest player of either team to a point, and how far away they are. */
export function nearestPlayer(players, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const player of players) {
    const d = distance(player.x, player.y, x, y);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  return { player: best, dist: bestDist };
}
