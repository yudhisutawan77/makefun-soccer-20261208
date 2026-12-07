// The match itself: eleven facts that change every frame — the players, the ball, the
// clock, the score, the storm — and the one step that moves them all. The world knows
// nothing about pixels or keys: it takes a small input object and a sound engine (or null
// for the silent screenshot scenes) and advances the game by dt seconds.

import { BALL, FORMATION, MATCH, PITCH, PLAYER, SHIRT_NUMBERS, SHOOT, STORM, TEAMS } from './config.js';
import { bestPassTarget, decidePlayer, formationSpot } from './ai.js';
import { bendChargedBall, dribbleBall, goalScored, makeBall, nearestPlayer, passTo, shootAtGoal, stepBall, strikeBall } from './physics.js';
import { clamp, makeRandom, range } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

export class World {
  constructor(seed) {
    this.random = makeRandom(seed >>> 0 || 1);
    this.sounds = null;
    this.reset();
  }

  reset() {
    this.players = [];
    for (const team of [TEAMS.home, TEAMS.away]) {
      for (let slot = 0; slot < MATCH.playersPerTeam; slot += 1) {
        const spot = formationSpot(team, slot);
        this.players.push({
          team,
          slot,
          role: FORMATION[slot].role,
          number: SHIRT_NUMBERS[slot],
          x: spot.x,
          y: spot.y,
          vx: 0,
          vy: 0,
          facingX: team.attacks,
          facingY: 0,
          stamina: PLAYER.staminaMax,
          moving: false,
          sprinting: false,
          diving: 0,
          nearestOpponentDist: 200,
          isControlled: false,
        });
      }
    }
    this.ball = makeBall();
    this.score = { home: 0, away: 0 };
    this.clock = MATCH.durationSeconds;
    this.goldenGoal = false;
    this.phase = PHASE_TITLE;
    this.phaseTime = 0;
    this.kickoffTeam = TEAMS.home;
    this.controlled = this.players[3];
    this.controlled.isControlled = true;
    this.patches = [];
    this.nextStrikeIn = range(this.random, STORM.strikeEveryMinSeconds, STORM.strikeEveryMaxSeconds);
    this.flash = 0;
    this.banner = null;
    this.crowd = 0.15;
    this.stealTimer = 0;
    this.possessionGrace = 0;
    this.lastGoal = null;
    this.shotsTaken = { home: 0, away: 0 };
    this.result = null;
    this.rain = [];
    for (let i = 0; i < 130; i += 1) {
      this.rain.push({
        x: this.random() * 1280,
        y: this.random() * 720,
        speed: range(this.random, 420, 700),
        length: range(this.random, 9, 18),
      });
    }
  }

  /** Start a fresh match: kickoff to Ember, clock full, storm on its way. */
  startMatch() {
    this.reset();
    this.phase = PHASE_KICKOFF;
    this.phaseTime = MATCH.kickoffFreezeSeconds;
    this.setKickoff(TEAMS.home);
    if (this.sounds) this.sounds.whistle(1);
  }

  /** Place both teams for a kickoff, the ball at the kicking forward's feet. */
  setKickoff(team) {
    this.kickoffTeam = team;
    for (const player of this.players) {
      const spot = formationSpot(player.team, player.slot);
      player.x = spot.x;
      player.y = spot.y;
      player.vx = 0;
      player.vy = 0;
      player.facingX = player.team.attacks;
      player.facingY = 0;
      player.diving = 0;
    }
    const forward = this.players.find((p) => p.team === team && p.role === 'forward');
    this.ball = makeBall();
    this.ball.x = forward.x + team.attacks * 20;
    this.ball.y = forward.y;
    this.ball.carrier = forward;
    this.ball.lastTouch = forward;
    // The other side must stay outside the centre circle at kickoff.
    for (const player of this.players) {
      if (player.team === team) continue;
      const dx = player.x - PITCH.centerX;
      const dy = player.y - PITCH.centerY;
      const dist = Math.hypot(dx, dy);
      if (dist < 120 && dist > 0.01) {
        player.x = PITCH.centerX + (dx / dist) * 120;
        player.y = PITCH.centerY + (dy / dist) * 120;
      }
    }
    this.possessionGrace = 0.7;
    this.controlled = forward;
    this.refreshControlledFlag();
    this.patches = [];
  }

  refreshControlledFlag() {
    for (const player of this.players) player.isControlled = player === this.controlled;
  }

  /** The clock as the scoreboard shows it: MM:SS, or GG in golden goal. */
  clockText() {
    if (this.goldenGoal && this.phase !== PHASE_FULLTIME) return 'GG';
    const total = Math.max(0, Math.ceil(this.clock));
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return `${minutes}:${String(seconds).padStart(2, '0')}`;
  }

  scoreText() {
    return `${this.score.home} — ${this.score.away}`;
  }

  /** Advance the match by dt seconds. Input is { moveX, moveY, sprint, shoot, pass, click }. */
  step(dt, input) {
    this.phaseTime += dt;
    this.updateRain(dt);
    this.flash = Math.max(0, this.flash - dt * 1.4);
    this.crowd = Math.max(0.12, this.crowd - dt * 0.22);
    if (this.banner) {
      this.banner.ttl -= dt;
      if (this.banner.ttl <= 0) this.banner = null;
    }

    if (this.phase === PHASE_TITLE) {
      this.idleDrift(dt);
      return;
    }
    if (this.phase === PHASE_KICKOFF) {
      if (this.phaseTime >= MATCH.kickoffFreezeSeconds) {
        this.phase = PHASE_PLAY;
        this.phaseTime = 0;
      }
      return;
    }
    if (this.phase === PHASE_GOAL) {
      this.updatePatches(dt);
      if (this.phaseTime >= MATCH.goalFreezeSeconds) {
        this.phase = PHASE_KICKOFF;
        this.phaseTime = MATCH.kickoffFreezeSeconds;
        this.setKickoff(this.lastGoal.concededBy === 'home' ? TEAMS.home : TEAMS.away);
        if (this.goldenGoal) this.endMatch();
      }
      return;
    }
    if (this.phase === PHASE_FULLTIME) return;

    // Play: the clock runs, the storm gathers, the ball rolls.
    this.clock -= dt;
    this.possessionGrace = Math.max(0, this.possessionGrace - dt);
    this.updateStorm(dt);
    this.updatePatches(dt);
    this.switchControl();
    this.stepControlled(dt, input);
    this.stepAi(dt);
    this.stepPossession(dt);
    this.updateOpponentDistances();

    if (this.ball.carrier) {
      const carrier = this.ball.carrier;
      dribbleBall(this.ball, carrier, dt);
    } else {
      bendChargedBall(this.ball, dt);
      stepBall(this.ball, dt);
    }
    if (this.ball.charged > 0) this.ball.charged = Math.max(0, this.ball.charged - dt);

    const scoredAgainst = goalScored(this.ball);
    if (scoredAgainst) this.onGoal(scoredAgainst);
    else if (this.clock <= 0) this.onClockEnd();
  }

  /** Rain never stops: streaks fall, wrap, and fall again. */
  updateRain(dt) {
    for (const drop of this.rain) {
      drop.y += drop.speed * dt;
      drop.x += drop.speed * 0.22 * dt;
      if (drop.y > 720) {
        drop.y = -20;
        drop.x = this.random() * 1280;
      }
      if (drop.x > 1300) drop.x = -20;
    }
  }

  /** On the title screen the players idle in formation and the ball rests at centre. */
  idleDrift(dt) {
    const t = this.phaseTime;
    for (const player of this.players) {
      const spot = formationSpot(player.team, player.slot);
      player.x = spot.x + Math.sin(t * 0.8 + player.slot) * 3;
      player.y = spot.y + Math.cos(t * 0.6 + player.slot * 2) * 3;
    }
  }

  /** Lightning gathers on its own clock: a flash, a crack, a glowing patch. */
  updateStorm(dt) {
    this.nextStrikeIn -= dt;
    if (this.nextStrikeIn > 0) return;
    this.nextStrikeIn = range(this.random, STORM.strikeEveryMinSeconds, STORM.strikeEveryMaxSeconds);
    this.flash = 1;
    // Half the strikes hunt the ball: the storm is drawn to the play, so a charge
    // patch is usually a run away, not a lottery ticket on the far touchline.
    let x;
    let y;
    if (this.random() < 0.5) {
      const angle = this.random() * Math.PI * 2;
      const dist = range(this.random, 100, 190);
      x = clamp(this.ball.x + Math.cos(angle) * dist, PITCH.x + 90, PITCH.x + PITCH.width - 90);
      y = clamp(this.ball.y + Math.sin(angle) * dist, PITCH.y + 70, PITCH.y + PITCH.height - 70);
    } else {
      x = range(this.random, PITCH.x + 90, PITCH.x + PITCH.width - 90);
      y = range(this.random, PITCH.y + 70, PITCH.y + PITCH.height - 70);
    }
    this.patches.push({ x, y, ttl: STORM.patchLifetimeSeconds, max: STORM.patchLifetimeSeconds });
    if (this.sounds) this.sounds.thunder();
  }

  /** Patches fade; a ball that rolls through one comes out electrified — dribbled or loose. */
  updatePatches(dt) {
    for (const patch of this.patches) patch.ttl -= dt;
    this.patches = this.patches.filter((patch) => patch.ttl > 0);
    for (let i = 0; i < this.patches.length; i += 1) {
      const patch = this.patches[i];
      const dx = this.ball.x - patch.x;
      const dy = this.ball.y - patch.y;
      if (dx * dx + dy * dy < STORM.patchRadius * STORM.patchRadius) {
        this.ball.charged = STORM.chargeSeconds;
        this.patches.splice(i, 1);
        this.crowd = Math.max(this.crowd, 0.55);
        if (this.sounds) this.sounds.zap();
        break;
      }
    }
  }

  /** Control follows the play: the carrier when Ember have it, the nearest Ember outfielder when they have not. */
  switchControl() {
    const carrier = this.ball.carrier;
    let next = this.controlled;
    if (carrier && carrier.team === TEAMS.home) {
      next = carrier.role === 'keeper' ? this.controlled : carrier;
    } else if (!carrier || carrier.team === TEAMS.away) {
      let best = null;
      let bestDist = Infinity;
      for (const player of this.players) {
        if (player.team !== TEAMS.home || player.role === 'keeper') continue;
        const d = Math.hypot(player.x - this.ball.x, player.y - this.ball.y);
        if (d < bestDist) {
          bestDist = d;
          best = player;
        }
      }
      if (best) next = best;
    }
    if (next !== this.controlled) {
      this.controlled = next;
      this.refreshControlledFlag();
    }
  }

  /** The human's player: run, sprint on stamina, shoot, pass, or click. */
  stepControlled(dt, input) {
    const player = this.controlled;
    if (!player || !input) return;
    const beforeX = player.x;
    const beforeY = player.y;
    const speed = this.controlledSpeed(player, input);
    const tx = player.x + input.moveX * 40;
    const ty = player.y + input.moveY * 40;
    if (input.moveX !== 0 || input.moveY !== 0) {
      const len = Math.hypot(input.moveX, input.moveY) || 1;
      player.x = clamp(player.x + (input.moveX / len) * speed * dt, PITCH.x + PLAYER.radius, PITCH.x + PITCH.width - PLAYER.radius);
      player.y = clamp(player.y + (input.moveY / len) * speed * dt, PITCH.y + PLAYER.radius, PITCH.y + PITCH.height - PLAYER.radius);
      player.facingX = input.moveX / len;
      player.facingY = input.moveY / len;
    }
    player.vx = (player.x - beforeX) / Math.max(dt, 0.001);
    player.vy = (player.y - beforeY) / Math.max(dt, 0.001);
    player.moving = beforeX !== player.x || beforeY !== player.y;
    player.sprinting = input.sprint && player.moving && player.stamina > 0;
    if (player.sprinting) player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain * dt);
    else player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);

    if (this.ball.carrier !== player) return;
    if (input.shoot > 0) this.takeShot(player, input.shoot);
    else if (input.pass) this.takePass(player);
    else if (input.click) this.takeClick(player, input.click);
  }

  controlledSpeed(player, input) {
    const carrying = this.ball.carrier === player;
    const tired = player.stamina <= PLAYER.tiredBelow;
    if (input.sprint && player.stamina > 0 && !tired) return carrying ? PLAYER.carrySprintSpeed : PLAYER.sprintSpeed;
    if (tired) return carrying ? PLAYER.carrySpeed * 0.82 : PLAYER.runSpeed * 0.85;
    return carrying ? PLAYER.carrySpeed : PLAYER.runSpeed;
  }

  takeShot(player, power) {
    const charged = this.ball.charged > 0;
    shootAtGoal(this.ball, player, clamp(power, SHOOT.minPower, SHOOT.maxPower), charged);
    this.shotsTaken[player.team.key] += 1;
    this.crowd = Math.max(this.crowd, 0.4);
    if (this.sounds) this.sounds.kick(power);
  }

  takePass(player) {
    const mates = this.players.filter((p) => p.team === player.team);
    const target = bestPassTarget(player, mates);
    if (!target) return;
    passTo(this.ball, player, target);
    if (this.sounds) this.sounds.pass();
  }

  takeClick(player, click) {
    const goalX = player.team.attacks > 0 ? PITCH.x + PITCH.width : PITCH.x;
    const nearGoal = Math.hypot(click.x - goalX, click.y - PITCH.centerY) < 330;
    if (nearGoal) {
      // A click near the goal is a placed shot toward the exact spot the mouse named.
      const angle = Math.atan2(click.y - player.y, click.x - player.x);
      const dist = Math.hypot(click.x - player.x, click.y - player.y);
      const power = clamp(0.45 + dist / 900, SHOOT.minPower, SHOOT.maxPower);
      const charged = this.ball.charged > 0;
      const speed = SHOOT.minSpeed + (SHOOT.maxSpeed - SHOOT.minSpeed) * power;
      this.shootToward(player, angle, charged ? speed * STORM.chargedSpeedBonus : speed, power);
    } else {
      // A click anywhere else is a pass to the teammate nearest that spot.
      let best = null;
      let bestDist = Infinity;
      for (const mate of this.players) {
        if (mate.team !== player.team || mate === player || mate.role === 'keeper') continue;
        const d = Math.hypot(mate.x - click.x, mate.y - click.y);
        if (d < bestDist) {
          bestDist = d;
          best = mate;
        }
      }
      if (best) {
        passTo(this.ball, player, best);
        if (this.sounds) this.sounds.pass();
      }
    }
  }

  /** Launch the ball at an exact angle (a mouse-aimed shot), rising off the turf. */
  shootToward(player, angle, speed, power) {
    const lift = 120 + power * 260;
    strikeBall(this.ball, player.x, player.y, angle, speed, lift, player);
    this.shotsTaken[player.team.key] += 1;
    this.crowd = Math.max(this.crowd, 0.4);
    if (this.sounds) this.sounds.kick(power);
  }

  /** Everyone else: one AI decision each, then run where it points. */
  stepAi(dt) {
    for (const player of this.players) {
      if (player === this.controlled) continue;
      const beforeX = player.x;
      const beforeY = player.y;
      const decision = decidePlayer(player, this, this.random);
      if (decision.shoot) {
        if (this.ball.carrier === player) this.takeShot(player, decision.shoot);
      } else if (decision.passTo) {
        if (this.ball.carrier === player) {
          passTo(this.ball, player, decision.passTo);
          if (this.sounds) this.sounds.pass();
        }
      } else if (decision.targetX !== undefined) {
        const speed = decision.speed ?? PLAYER.runSpeed;
        const dx = decision.targetX - player.x;
        const dy = decision.targetY - player.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 2) {
          const step = Math.min(dist, speed * dt);
          player.x += (dx / dist) * step;
          player.y += (dy / dist) * step;
          player.facingX = dx / dist;
          player.facingY = dy / dist;
        }
        player.diving = decision.dive ? Math.max(player.diving, 0.35) : Math.max(0, player.diving - dt);
      }
      player.vx = (player.x - beforeX) / Math.max(dt, 0.001);
      player.vy = (player.y - beforeY) / Math.max(dt, 0.001);
      player.moving = beforeX !== player.x || beforeY !== player.y;
      if (player !== this.controlled) {
        player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt * 0.6);
      }
    }
  }

  /** Traps, steals and keeper saves: who ends the frame with the ball. */
  stepPossession(dt) {
    const ball = this.ball;
    if (ball.carrier) {
      this.stealTimer -= dt;
      if (this.stealTimer <= 0 && this.possessionGrace <= 0) {
        this.stealTimer = BALL.stealEverySeconds;
        const carrier = ball.carrier;
        let nearestFoe = null;
        let nearestDist = Infinity;
        for (const player of this.players) {
          if (player.team === carrier.team) continue;
          const d = Math.hypot(player.x - ball.x, player.y - ball.y);
          if (d < nearestDist) {
            nearestDist = d;
            nearestFoe = player;
          }
        }
        if (nearestFoe && nearestDist < BALL.stealRadius && this.random() < BALL.stealChance) {
          const angle = Math.atan2(ball.y - nearestFoe.y, ball.x - nearestFoe.x) + (this.random() - 0.5) * 1.2;
          ball.vx = Math.cos(angle) * 260;
          ball.vy = Math.sin(angle) * 260;
          ball.carrier = null;
          ball.lastTouch = nearestFoe;
          ball.passTarget = null;
        }
      }
      return;
    }

    const speed = Math.hypot(ball.vx, ball.vy);
    // The pass's own receiver traps it first, even while it is still travelling.
    if (ball.passTarget) {
      const receiver = ball.passTarget;
      const d = Math.hypot(receiver.x - ball.x, receiver.y - ball.y);
      if (d < 42 && speed < 520) {
        ball.carrier = receiver;
        ball.lastTouch = receiver;
        ball.vx = 0;
        ball.vy = 0;
        ball.passTarget = null;
        this.possessionGrace = 0.7;
        return;
      }
      if (speed < 60) ball.passTarget = null;
    }
    // A keeper's save is his own check, not the nearest-player trap: he gets a hand
    // to a hard shot from 48 px out, even when a defender stands closer to the ball.
    // One roll per shot, and never from point-blank range.
    if (speed > 300 && ball.saveLaunch !== ball.launchId) {
      let parried = false;
      for (const keeper of this.players) {
        if (keeper.role !== 'keeper') continue;
        const towardOwnGoal = (keeper.team.attacks > 0 && ball.vx < 0) || (keeper.team.attacks < 0 && ball.vx > 0);
        if (!towardOwnGoal) continue;
        const d = Math.hypot(keeper.x - ball.x, keeper.y - ball.y);
        if (d >= 48) continue;
        const lineX = keeper.team.attacks > 0 ? PITCH.x : PITCH.x + PITCH.width;
        const saveChance = speed > 550 ? 0.6 : 0.75;
        ball.saveLaunch = ball.launchId;
        if (Math.abs(ball.launchX - lineX) >= 110 && this.random() < saveChance) {
          // Parry it wide, toward the nearest touchline — never back into the box,
          // where a tap-in is waiting.
          const wide = ball.y < PITCH.centerY ? -1 : 1;
          ball.vx = -ball.vx * 0.3;
          ball.vy = wide * (250 + this.random() * 150);
          ball.heightVelocity = 120;
          keeper.diving = 0.4;
          if (this.sounds) this.sounds.kick(0.4);
          parried = true;
        }
        break;
      }
      if (parried) return;
    }
    const { player, dist } = nearestPlayer(this.players, ball.x, ball.y);
    if (!player || dist > BALL.controlRadius) return;
    if (speed < 380) {
      ball.carrier = player;
      ball.lastTouch = player;
      ball.vx = 0;
      ball.vy = 0;
      ball.passTarget = null;
      this.possessionGrace = 0.7;
    }
  }

  updateOpponentDistances() {
    for (const player of this.players) {
      let nearest = Infinity;
      for (const foe of this.players) {
        if (foe.team === player.team) continue;
        const d = Math.hypot(foe.x - player.x, foe.y - player.y);
        if (d < nearest) nearest = d;
      }
      player.nearestOpponentDist = nearest;
    }
  }

  /** The ball crossed the line: score it, celebrate it, and set up the next kickoff. */
  onGoal(concededBy) {
    const scoring = concededBy === 'home' ? 'away' : 'home';
    this.score[scoring] += 1;
    const thunder = this.ball.charged > 0;
    this.lastGoal = { scoring, concededBy, thunder, minute: this.clockText() };
    this.phase = PHASE_GOAL;
    this.phaseTime = 0;
    this.banner = {
      title: thunder ? 'THUNDER GOAL!' : 'GOAL!',
      sub: thunder
        ? `${TEAMS[scoring].name} strike with a charged ball — the crowd erupts!`
        : `${TEAMS[scoring].name} find the net!`,
      ttl: MATCH.goalFreezeSeconds,
      thunder,
    };
    this.crowd = 1;
    this.flash = thunder ? 1 : this.flash;
    if (this.sounds) {
      this.sounds.cheer(thunder);
      this.sounds.whistle(2);
      if (thunder) this.sounds.thunder();
    }
  }

  /** The whistle at full time, or golden goal when the scores are level. */
  onClockEnd() {
    if (!this.goldenGoal && this.score.home === this.score.away) {
      this.goldenGoal = true;
      this.clock = MATCH.goldenGoalSeconds;
      this.banner = {
        title: 'GOLDEN GOAL',
        sub: 'Level at full time — the next goal wins the Lightning Cup!',
        ttl: 3,
        thunder: true,
      };
      if (this.sounds) this.sounds.whistle(2);
      return;
    }
    this.endMatch();
  }

  endMatch() {
    this.phase = PHASE_FULLTIME;
    this.phaseTime = 0;
    this.clock = 0;
    const { home, away } = this.score;
    this.result = home > away ? 'home' : away > home ? 'away' : 'draw';
    if (this.sounds) this.sounds.whistle(3);
  }

  resultText() {
    if (this.result === 'home') return 'EMBER FC WIN THE LIGHTNING CUP!';
    if (this.result === 'away') return 'TIDE FC WIN THE LIGHTNING CUP';
    return 'A DRAW UNDER THE LIGHTS';
  }
}
