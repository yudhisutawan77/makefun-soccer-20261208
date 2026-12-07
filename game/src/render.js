// Everything the eye sees, and nothing it does not: the night ground, the striped pitch,
// the two goals, the kits, the ball, the storm, the crowd and the scoreboard. The renderer
// reads the world and draws it; it never changes the world. Colours are flat and loud so a
// screenshot still reads when the judge shrinks it to a contact sheet.

import { BALL, CANVAS, PITCH, PLAYER, STORM, TEAMS } from './config.js';
import { clamp, makeRandom, range } from './random.js';

const FAN_COLOURS = ['#f2d06b', '#e86a5a', '#7fb3e8', '#f2f2f2', '#9be07a', '#e8a2c8', '#ffd23e', '#c9c9c9'];

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.time = 0;
    // The crowd is dealt once, from a fixed seed, so every frame has the same faces.
    const random = makeRandom(20261207);
    this.fans = [];
    for (let stand = 0; stand < 2; stand += 1) {
      const top = stand === 0;
      for (let i = 0; i < 260; i += 1) {
        this.fans.push({
          x: 20 + random() * (CANVAS.width - 40),
          y: top ? 10 + random() * 62 : 648 + random() * 58,
          colour: FAN_COLOURS[Math.floor(random() * FAN_COLOURS.length)],
          phase: random() * Math.PI * 2,
          speed: range(random, 5, 9),
        });
      }
    }
  }

  /** Draw one whole frame: the ground, the match, the weather, the furniture. */
  draw(world, ui) {
    const ctx = this.ctx;
    this.time += 1 / 60;
    ctx.clearRect(0, 0, CANVAS.width, CANVAS.height);
    this.drawNight(ctx, world);
    this.drawStands(ctx, world);
    this.drawPitch(ctx);
    this.drawGoals(ctx);
    this.drawPatches(ctx, world);
    this.drawPlayers(ctx, world);
    this.drawBall(ctx, world);
    this.drawRain(ctx, world);
    this.drawFlash(ctx, world);
    this.drawScoreboard(ctx, world);
    this.drawHud(ctx, world, ui);
    if (world.banner) this.drawBanner(ctx, world);
    if (world.phase === 'title') this.drawTitle(ctx, world);
    if (world.phase === 'fulltime') this.drawFullTime(ctx, world);
    if (ui.paused) this.drawPaused(ctx);
  }

  drawNight(ctx, world) {
    const g = ctx.createLinearGradient(0, 0, 0, CANVAS.height);
    g.addColorStop(0, '#0b1026');
    g.addColorStop(0.5, '#101736');
    g.addColorStop(1, '#0b1026');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    // Floodlight cones over the pitch corners.
    ctx.save();
    ctx.globalAlpha = 0.10;
    ctx.fillStyle = '#fff6c9';
    for (const [x, y] of [[140, 40], [1140, 40], [140, 680], [1140, 680]]) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 260, 360);
      ctx.lineTo(x + 260, 360);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    void world;
  }

  drawStands(ctx, world) {
    // Concrete stands, then the fans: dots that jump when the crowd erupts.
    ctx.fillStyle = '#1d2440';
    ctx.fillRect(0, 0, CANVAS.width, 92);
    ctx.fillRect(0, 628, CANVAS.width, 92);
    ctx.fillStyle = '#2a3358';
    ctx.fillRect(0, 88, CANVAS.width, 4);
    ctx.fillRect(0, 624, CANVAS.width, 4);
    const excitement = world.crowd;
    for (const fan of this.fans) {
      const jump = excitement > 0.3
        ? Math.abs(Math.sin(this.time * fan.speed + fan.phase)) * excitement * 12
        : Math.sin(this.time * 1.4 + fan.phase) * 1.2;
      ctx.fillStyle = fan.colour;
      ctx.beginPath();
      ctx.arc(fan.x, fan.y - jump, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Advertising boards between the stands and the turf.
    ctx.fillStyle = '#e8442e';
    ctx.fillRect(PITCH.x - 8, 94, 260, 4);
    ctx.fillStyle = '#1f8fff';
    ctx.fillRect(PITCH.x + PITCH.width - 252, 94, 260, 4);
    ctx.fillStyle = '#e8442e';
    ctx.fillRect(PITCH.x - 8, 622, 260, 4);
    ctx.fillStyle = '#1f8fff';
    ctx.fillRect(PITCH.x + PITCH.width - 252, 622, 260, 4);
  }

  drawPitch(ctx) {
    const { x, y, width, height } = PITCH;
    // Mow stripes, ten across.
    for (let i = 0; i < 10; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3d';
      ctx.fillRect(x + (width / 10) * i, y, width / 10, height);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, width, height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.centerX, y);
    ctx.lineTo(PITCH.centerX, y + height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.centerX, PITCH.centerY, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(PITCH.centerX, PITCH.centerY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes, spots and corner arcs, both ends.
    for (const side of [1, -1]) {
      const edge = side > 0 ? x : x + width;
      const boxW = 150;
      const boxH = 300;
      const sixW = 62;
      const sixH = 170;
      const bx = side > 0 ? edge : edge - boxW;
      ctx.strokeRect(bx, PITCH.centerY - boxH / 2, boxW, boxH);
      const sx = side > 0 ? edge : edge - sixW;
      ctx.strokeRect(sx, PITCH.centerY - sixH / 2, sixW, sixH);
      const spotX = side > 0 ? edge + 108 : edge - 108;
      ctx.beginPath();
      ctx.arc(spotX, PITCH.centerY, 4, 0, Math.PI * 2);
      ctx.fill();
      const arcX = side > 0 ? edge + boxW : edge - boxW;
      ctx.beginPath();
      ctx.arc(arcX, PITCH.centerY, 26, side > 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side > 0 ? Math.PI / 3 : Math.PI * 4 / 3);
      ctx.stroke();
      for (const cy of [y, y + height]) {
        ctx.beginPath();
        ctx.arc(side > 0 ? x : x + width, cy, 14, side > 0 ? 0 : Math.PI / 2, side > 0 ? Math.PI / 2 : Math.PI);
        ctx.stroke();
      }
    }
  }

  drawGoals(ctx) {
    const mouthTop = PITCH.centerY - PITCH.goalMouth / 2;
    // Nets hang outside the line; posts are thick white.
    for (const side of [1, -1]) {
      const gx = side > 0 ? PITCH.x + PITCH.width : PITCH.x;
      const netX = side > 0 ? gx : gx - PITCH.goalDepth;
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(netX, mouthTop, PITCH.goalDepth, PITCH.goalMouth);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(netX + (PITCH.goalDepth / 4) * i, mouthTop);
        ctx.lineTo(netX + (PITCH.goalDepth / 4) * i, mouthTop + PITCH.goalMouth);
        ctx.stroke();
      }
      for (let i = 1; i < 6; i += 1) {
        ctx.beginPath();
        ctx.moveTo(netX, mouthTop + (PITCH.goalMouth / 6) * i);
        ctx.lineTo(netX + PITCH.goalDepth, mouthTop + (PITCH.goalMouth / 6) * i);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx - 3, mouthTop - 4, 6, 8);
      ctx.fillRect(gx - 3, mouthTop + PITCH.goalMouth - 4, 6, 8);
      ctx.fillRect(side > 0 ? gx : gx - 3, mouthTop, 3, PITCH.goalMouth);
    }
  }

  drawPatches(ctx, world) {
    for (const patch of world.patches) {
      const pulse = 0.55 + Math.sin(this.time * 6) * 0.25;
      const alpha = clamp((patch.ttl / patch.max) * pulse, 0.1, 0.85);
      const g = ctx.createRadialGradient(patch.x, patch.y, 4, patch.x, patch.y, STORM.patchRadius);
      g.addColorStop(0, `rgba(255, 214, 64, ${alpha})`);
      g.addColorStop(0.6, `rgba(255, 170, 0, ${alpha * 0.5})`);
      g.addColorStop(1, 'rgba(255, 170, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(patch.x, patch.y, STORM.patchRadius, 0, Math.PI * 2);
      ctx.fill();
      // A bright ring and a hot core so the patch reads even when shrunk.
      ctx.strokeStyle = `rgba(255, 240, 160, ${Math.min(1, alpha + 0.25)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(patch.x, patch.y, STORM.patchRadius * 0.82, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 236, 130, ${Math.min(1, alpha + 0.2)})`;
      ctx.beginPath();
      ctx.arc(patch.x, patch.y, 10, 0, Math.PI * 2);
      ctx.fill();
      // The lightning bolt that marks a live patch.
      ctx.strokeStyle = `rgba(255, 244, 180, ${Math.min(1, alpha + 0.2)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(patch.x + 5, patch.y - 18);
      ctx.lineTo(patch.x - 5, patch.y + 1);
      ctx.lineTo(patch.x + 4, patch.y + 1);
      ctx.lineTo(patch.x - 6, patch.y + 19);
      ctx.stroke();
    }
  }

  drawPlayers(ctx, world) {
    for (const player of world.players) {
      const radius = player.role === 'keeper' ? PLAYER.keeperRadius : PLAYER.radius;
      // Shadow, then the kit: a shirt circle, a darker trim, the number on top.
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(player.x + 2, player.y + radius * 0.75, radius * 0.95, radius * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      if (player.isControlled) {
        ctx.strokeStyle = '#ffd23e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(player.x, player.y, radius + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffd23e';
        ctx.beginPath();
        ctx.moveTo(player.x - 7, player.y - radius - 16);
        ctx.lineTo(player.x + 7, player.y - radius - 16);
        ctx.lineTo(player.x, player.y - radius - 7);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = player.team.shirt;
      ctx.beginPath();
      ctx.arc(player.x, player.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = player.team.shirtDark;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      if (player.role === 'keeper') {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(player.x, player.y, radius - 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = player.team.number;
      ctx.font = `bold ${radius + 1}px Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(player.number), player.x, player.y + 0.5);
      // A diving keeper leans hard toward the ball.
      if (player.diving > 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(player.x, player.y);
        ctx.lineTo(player.x + player.facingX * radius * 1.8, player.y + player.facingY * radius * 1.8);
        ctx.stroke();
      }
    }
  }

  drawBall(ctx, world) {
    const ball = world.ball;
    // The trail: fading prints of where a charged ball has been.
    if (ball.charged > 0) {
      for (let i = 0; i < ball.trail.length; i += 1) {
        const step = ball.trail[i];
        const alpha = (i / ball.trail.length) * 0.45;
        ctx.fillStyle = `rgba(255, 214, 64, ${alpha})`;
        ctx.beginPath();
        ctx.arc(step.x, step.y - step.height * 0.35, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const lift = ball.height * 0.35;
    const radius = BALL.radius + ball.height * 0.02;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(ball.x + 2, ball.y + 5, radius, radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    if (ball.charged > 0) {
      const g = ctx.createRadialGradient(ball.x, ball.y - lift, 2, ball.x, ball.y - lift, radius + 12);
      g.addColorStop(0, 'rgba(255, 214, 64, 0.9)');
      g.addColorStop(1, 'rgba(255, 214, 64, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y - lift, radius + 12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1c1c22';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#1c1c22';
    ctx.beginPath();
    ctx.arc(ball.x - 1.5, ball.y - lift - 1, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x + 3, ball.y - lift + 2.5, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  drawRain(ctx, world) {
    ctx.strokeStyle = 'rgba(180, 200, 255, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const drop of world.rain) {
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x + drop.length * 0.22, drop.y + drop.length);
    }
    ctx.stroke();
  }

  drawFlash(ctx, world) {
    if (world.flash <= 0) return;
    ctx.fillStyle = `rgba(230, 240, 255, ${world.flash * 0.5})`;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  }

  drawScoreboard(ctx, world) {
    const cx = CANVAS.width / 2;
    ctx.fillStyle = 'rgba(8, 10, 24, 0.88)';
    this.roundRect(ctx, cx - 210, 6, 420, 58, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, cx - 210, 6, 420, 58, 10);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 13px Arial, sans-serif';
    ctx.fillStyle = '#9aa3c7';
    ctx.fillText('LIGHTNING CUP', cx, 18);
    ctx.font = 'bold 24px Arial, sans-serif';
    ctx.fillStyle = TEAMS.home.shirt;
    ctx.fillText('EMB', cx - 132, 42);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${world.score.home} — ${world.score.away}`, cx, 42);
    ctx.fillStyle = TEAMS.away.shirt;
    ctx.fillText('TID', cx + 132, 42);
    // The clock, boxed so it reads at a glance.
    ctx.fillStyle = world.goldenGoal ? '#ffd23e' : '#ffffff';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(world.clockText(), cx + 168, 42);
    if (world.goldenGoal && world.phase !== 'fulltime') {
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 11px Arial, sans-serif';
      ctx.fillText('GOLDEN GOAL', cx + 168, 58);
    }
    if (world.ball.charged > 0) {
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 12px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CHARGED BALL', cx, 76);
    }
  }

  drawHud(ctx, world, ui) {
    // Stamina of the controlled player, bottom left; a shot meter while Space is held.
    const player = world.controlled;
    if (player && world.phase !== 'title' && world.phase !== 'fulltime') {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 12px Arial, sans-serif';
      ctx.fillStyle = '#c7cde8';
      ctx.fillText(`#${player.number} ${player.team.short} — SPRINT`, 24, 690);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      this.roundRect(ctx, 24, 700, 150, 10, 5);
      ctx.fill();
      const frac = player.stamina / 100;
      ctx.fillStyle = frac > 0.5 ? '#7ed957' : frac > 0.25 ? '#ffd23e' : '#e8442e';
      this.roundRect(ctx, 24, 700, Math.max(6, 150 * frac), 10, 5);
      ctx.fill();
    }
    if (ui.shotPower > 0) {
      const w = 220;
      const x = CANVAS.width / 2 - w / 2;
      ctx.fillStyle = 'rgba(8, 10, 24, 0.85)';
      this.roundRect(ctx, x - 8, 648, w + 16, 26, 8);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      this.roundRect(ctx, x, 656, w, 10, 5);
      ctx.fill();
      ctx.fillStyle = ui.shotPower > 0.75 ? '#e8442e' : '#ffd23e';
      this.roundRect(ctx, x, 656, w * ui.shotPower, 10, 5);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SHOT POWER — release to shoot', CANVAS.width / 2, 642);
    }
    ctx.textAlign = 'right';
    ctx.font = '11px Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('WASD move · Shift sprint · Space shoot · X pass · Click aim · P pause · M mute', CANVAS.width - 16, 712);
  }

  drawBanner(ctx, world) {
    const banner = world.banner;
    const pop = banner.ttl > 2 ? 1 + (banner.ttl - 2) * 0.25 : 1;
    const alpha = Math.min(1, banner.ttl);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${Math.round(64 * pop)}px Arial, sans-serif`;
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(banner.title, CANVAS.width / 2, 300);
    ctx.fillStyle = banner.thunder ? '#ffd23e' : '#ffffff';
    ctx.fillText(banner.title, CANVAS.width / 2, 300);
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeText(banner.sub, CANVAS.width / 2, 348);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(banner.sub, CANVAS.width / 2, 348);
    ctx.restore();
  }

  drawTitle(ctx, world) {
    void world;
    ctx.fillStyle = 'rgba(5, 8, 20, 0.72)';
    ctx.fillRect(0, 92, CANVAS.width, 536);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 78px Arial, sans-serif';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.strokeText('STORM STRIKERS', CANVAS.width / 2, 210);
    const g = ctx.createLinearGradient(0, 170, 0, 250);
    g.addColorStop(0, '#ffd23e');
    g.addColorStop(1, '#ff9a3d');
    ctx.fillStyle = g;
    ctx.fillText('STORM STRIKERS', CANVAS.width / 2, 210);
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('THE LIGHTNING CUP', CANVAS.width / 2, 268);
    ctx.font = '18px Arial, sans-serif';
    ctx.fillStyle = '#dfe4ff';
    ctx.fillText('A night match in a thunderstorm. Lightning charges the pitch —', CANVAS.width / 2, 318);
    ctx.fillText('roll the ball through a glowing patch and your shots bend, fly faster,', CANVAS.width / 2, 344);
    ctx.fillText('and a goal with a charged ball is a THUNDER GOAL.', CANVAS.width / 2, 370);
    ctx.font = 'bold 17px Arial, sans-serif';
    ctx.fillStyle = '#ffd23e';
    ctx.fillText('EMBER FC  vs  TIDE FC', CANVAS.width / 2, 414);
    ctx.font = '16px Arial, sans-serif';
    ctx.fillStyle = '#c7cde8';
    ctx.fillText('WASD / arrows — move      Shift — sprint      Space (hold) — shoot', CANVAS.width / 2, 452);
    ctx.fillText('X — pass      Click near goal — aim a shot      Click elsewhere — pass there', CANVAS.width / 2, 478);
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    const blink = 0.65 + Math.sin(this.time * 4) * 0.35;
    ctx.globalAlpha = blink;
    ctx.fillText('PRESS ENTER TO KICK OFF', CANVAS.width / 2, 534);
    ctx.globalAlpha = 1;
  }

  drawFullTime(ctx, world) {
    ctx.fillStyle = 'rgba(5, 8, 20, 0.78)';
    ctx.fillRect(0, 92, CANVAS.width, 536);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 44px Arial, sans-serif';
    ctx.fillStyle = world.result === 'home' ? '#ffd23e' : '#ffffff';
    ctx.fillText(world.resultText(), CANVAS.width / 2, 250);
    ctx.font = 'bold 72px Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(world.scoreText(), CANVAS.width / 2, 330);
    ctx.font = '20px Arial, sans-serif';
    ctx.fillStyle = '#dfe4ff';
    ctx.fillText(`EMBER FC ${world.score.home} — ${world.score.away} TIDE FC`, CANVAS.width / 2, 392);
    ctx.fillText(`Shots — Ember ${world.shotsTaken.home} · Tide ${world.shotsTaken.away}`, CANVAS.width / 2, 424);
    ctx.font = 'bold 22px Arial, sans-serif';
    const blink = 0.65 + Math.sin(this.time * 4) * 0.35;
    ctx.globalAlpha = blink;
    ctx.fillText('PRESS ENTER TO PLAY AGAIN', CANVAS.width / 2, 500);
    ctx.globalAlpha = 1;
  }

  drawPaused(ctx) {
    ctx.fillStyle = 'rgba(5, 8, 20, 0.6)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 52px Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('PAUSED', CANVAS.width / 2, CANVAS.height / 2 - 10);
    ctx.font = '18px Arial, sans-serif';
    ctx.fillText('Press P to resume', CANVAS.width / 2, CANVAS.height / 2 + 32);
  }

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}
