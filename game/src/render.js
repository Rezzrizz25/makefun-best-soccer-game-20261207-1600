// Sunset Strikers — render.js
// Everything the eye sees: the stadium, the pitch, the players, the ball,
// the scoreboard and every screen. Drawing only — no game logic here.

import { PITCH, COLORS, TEAMS } from './config.js';
import { pitchRect, goalMouthY } from './physics.js';

export const VIEW = { width: 1280, height: 760 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function makeCrowd(seedCount = 900) {
  // Deterministic crowd dots so the stands look the same every frame.
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const dots = [];
  for (let i = 0; i < seedCount; i++) {
    dots.push({
      x: rand(), y: rand(),
      color: COLORS.crowd[Math.floor(rand() * COLORS.crowd.length)],
      jump: rand(),
    });
  }
  return dots;
}

export function drawStadium(ctx, crowd, excitement, time) {
  const r = pitchRect();
  ctx.fillStyle = '#0e1a26';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Floodlight glow.
  const glow = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, 80, VIEW.width / 2, VIEW.height / 2, 720);
  glow.addColorStop(0, 'rgba(180,220,255,0.10)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Stands: a ring of seats around the pitch.
  ctx.fillStyle = COLORS.stand;
  roundRect(ctx, 8, 8, VIEW.width - 16, VIEW.height - 16, 18);
  ctx.fill();

  // Crowd dots in the ring between the outer frame and the pitch.
  for (const d of crowd) {
    const inRing = d.x < 0.045 || d.x > 0.955 || d.y < 0.05 || d.y > 0.95;
    if (!inRing) continue;
    const jump = excitement > 0 && d.jump < excitement ? Math.sin(time * 0.02 + d.jump * 40) * -7 * excitement : 0;
    ctx.fillStyle = d.color;
    ctx.fillRect(d.x * VIEW.width - 2, d.y * VIEW.height - 2 + jump, 4, 4);
  }

  // Advertising board below the pitch only; the scoreboard sits above it.
  // The top line is painted straight onto the stands, clear of the HUD.
  ctx.fillStyle = '#f4f7fa';
  ctx.fillRect(r.x - 26, r.y + r.h + 12, r.w + 52, 14);
  ctx.fillStyle = '#12324a';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PLAY THE BEAUTIFUL GAME  •  NO TWO MATCHES THE SAME', r.x + r.w / 2, r.y + r.h + 19);
}

export function drawPitch(ctx) {
  const r = pitchRect();
  // Mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.grassA : COLORS.grassB;
    ctx.fillRect(r.x + (r.w / stripes) * i, r.y, r.w / stripes + 1, r.h);
  }
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = PITCH.lineWidth;
  ctx.strokeRect(r.x, r.y, r.w, r.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(r.x + r.w / 2, r.y);
  ctx.lineTo(r.x + r.w / 2, r.y + r.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(r.x + r.w / 2, r.y + r.h / 2, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(r.x + r.w / 2, r.y + r.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? r.x : r.x + r.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), r.y + (r.h - 300) / 2, 150, 300);
    ctx.strokeRect(Math.min(x0, x0 + dir * 64), r.y + (r.h - 170) / 2, 64, 170);
    ctx.beginPath();
    ctx.arc(x0 + dir * 104, r.y + r.h / 2, 3, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(x0 + dir * 104, r.y + r.h / 2, 62, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  drawGoals(ctx);
}

function drawGoals(ctx) {
  const r = pitchRect();
  const mouth = goalMouthY();
  for (const side of ['left', 'right']) {
    const gx = side === 'left' ? r.x : r.x + r.w;
    const dir = side === 'left' ? -1 : 1;
    // Net box.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(gx, gx + dir * PITCH.goalDepth), mouth.top, PITCH.goalDepth, PITCH.goalWidth);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(gx, mouth.top);
    ctx.lineTo(gx + dir * PITCH.goalDepth, mouth.top);
    ctx.lineTo(gx + dir * PITCH.goalDepth, mouth.bottom);
    ctx.lineTo(gx, mouth.bottom);
    ctx.stroke();
    // Net mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const y = mouth.top + (PITCH.goalWidth / 5) * i;
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(gx + dir * PITCH.goalDepth, y);
      ctx.stroke();
    }
    // Posts.
    ctx.fillStyle = '#ffde59';
    ctx.fillRect(gx - 3, mouth.top - 3, 6, 6);
    ctx.fillRect(gx - 3, mouth.bottom - 3, 6, 6);
  }
}

export function drawBall(ctx, ball, time) {
  const lift = ball.height || 0;
  const scale = 1 + lift * 0.012;
  // Shadow stays on the grass.
  ctx.fillStyle = COLORS.shadow;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Motion trail.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 5) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x - ball.vx * 1.6, ball.y - ball.vy * 1.6 - lift);
    ctx.lineTo(ball.x, ball.y - lift);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(ball.x, ball.y - lift);
  ctx.scale(scale, scale);
  // Dark halo so the white ball reads against the grass and in a crowd.
  ctx.strokeStyle = 'rgba(10,18,28,0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.ball;
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9aa7b1';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Rotating pentagon patch so the ball reads at speed.
  ctx.rotate(ball.spin || 0);
  ctx.fillStyle = COLORS.ballPanel;
  ctx.beginPath();
  ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, -3.5);
  ctx.lineTo(7, -2);
  ctx.moveTo(0, -3.5);
  ctx.lineTo(-7, -2);
  ctx.moveTo(0, 3.5);
  ctx.lineTo(6, 6);
  ctx.moveTo(0, 3.5);
  ctx.lineTo(-6, 6);
  ctx.strokeStyle = COLORS.ballPanel;
  ctx.stroke();
  ctx.restore();
}

export function drawPlayer(ctx, player, team, isControlled, time) {
  const bob = Math.hypot(player.vx, player.vy) > 0.5 ? Math.sin(time * 0.25 + player.x * 0.05) * 1.5 : 0;
  // Shadow.
  ctx.fillStyle = COLORS.shadow;
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 12, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isControlled) {
    // Selection ring + arrow so the eye finds its player at once.
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y + bob, 21, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - 30 + bob);
    ctx.lineTo(player.x - 6, player.y - 20 + bob);
    ctx.lineTo(player.x + 6, player.y - 20 + bob);
    ctx.closePath();
    ctx.fill();
  }

  // Body: shirt circle with trim ring and shorts block.
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.arc(player.x, player.y + 7 + bob, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(player.x, player.y + bob, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(player.x, player.y + bob, 14, 0, Math.PI * 2);
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y + bob);
  ctx.lineTo(player.x + Math.cos(player.facing) * 14, player.y + Math.sin(player.facing) * 14 + bob);
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + bob);
  // Stamina bar under the controlled player.
  if (isControlled) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(player.x - 16, player.y + 24, 32, 4);
    ctx.fillStyle = player.stamina > 30 ? '#7CFC9A' : '#ff5a3c';
    ctx.fillRect(player.x - 16, player.y + 24, 32 * (player.stamina / 100), 4);
  }
}

export function drawScoreboard(ctx, match) {
  const w = 470;
  const h = 46;
  const x = (VIEW.width - w) / 2;
  const y = 10;
  ctx.fillStyle = COLORS.hudBg;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillText('SUNSET', x + 118, y + 16);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${match.score.home}  –  ${match.score.away}`, x + w / 2, y + 17);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillText('HARBOR', x + w - 118, y + 16);

  // Clock + half, second row.
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.accent;
  ctx.fillText(`${match.clockText}   •   ${match.halfLabel}`, x + w / 2, y + 36);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FIRST TO 5 WINS', x + 12, y + 36);
  ctx.textAlign = 'right';
  ctx.fillText('P PAUSE  •  M MUTE', x + w - 12, y + 36);
}

export function drawHints(ctx, phase) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(244,247,250,0.85)';
  const line = phase === 'menu'
    ? 'WASD / ARROWS move  •  SPACE shoot  •  K pass  •  SHIFT sprint  •  CLICK to pass toward mouse  •  Q switch player'
    : 'SPACE shoot  •  K pass  •  SHIFT sprint  •  CLICK pass to mouse  •  Q switch  •  P pause  •  R restart';
  ctx.fillText(line, VIEW.width / 2, VIEW.height - 14);
}

function dim(ctx, alpha = 0.55) {
  ctx.fillStyle = `rgba(6,12,20,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

export function drawMenu(ctx, time) {
  dim(ctx, 0.62);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('SUNSET STRIKERS', VIEW.width / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('A five-a-side street football cup  •  Sunset vs Harbor', VIEW.width / 2, 305);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(244,247,250,0.9)';
  ctx.fillText('You are SUNSET, in orange. Score more than Harbor before full time.', VIEW.width / 2, 350);
  ctx.fillText('First to 5 goals ends the match early. 90 minutes on the clock, 3 real minutes.', VIEW.width / 2, 378);
  const pulse = 0.65 + Math.sin(time * 0.06) * 0.35;
  ctx.fillStyle = `rgba(255,209,102,${pulse})`;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO KICK OFF', VIEW.width / 2, 450);
  ctx.fillStyle = 'rgba(244,247,250,0.75)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('WASD / arrows — move    SPACE — shoot    K — pass    SHIFT — sprint    Q — switch player', VIEW.width / 2, 505);
  ctx.fillText('Click the pitch to pass toward the mouse.  P — pause    M — mute    R — restart', VIEW.width / 2, 530);
}

export function drawGoalBanner(ctx, text, sub, progress) {
  // progress 0..1 slides the banner in, then holds.
  const slide = Math.min(1, progress * 3);
  const alpha = progress > 0.85 ? Math.max(0, 1 - (progress - 0.85) / 0.15) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(0, (1 - slide) * -60);
  ctx.fillStyle = 'rgba(10,18,28,0.82)';
  ctx.fillRect(0, 300, VIEW.width, 110);
  ctx.fillStyle = COLORS.goalFlash;
  ctx.fillRect(0, 300, VIEW.width, 4);
  ctx.fillRect(0, 406, VIEW.width, 4);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText(text, VIEW.width / 2, 340);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(sub, VIEW.width / 2, 388);
  ctx.restore();
}

export function drawPause(ctx) {
  dim(ctx, 0.6);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, 330);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(244,247,250,0.85)';
  ctx.fillText('P — resume    R — restart match', VIEW.width / 2, 390);
}

export function drawFullTime(ctx, match) {
  dim(ctx, 0.66);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const home = match.score.home;
  const away = match.score.away;
  const result = home > away ? 'SUNSET WIN!' : home < away ? 'HARBOR WIN' : 'DRAW';
  ctx.fillStyle = home >= away ? '#ffd166' : '#8ecae6';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(`SUNSET ${home}  –  ${away} HARBOR`, VIEW.width / 2, 320);
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = home > away ? '#7CFC9A' : home < away ? '#ff8a7a' : '#eaf2ff';
  ctx.fillText(result, VIEW.width / 2, 372);
  ctx.fillStyle = 'rgba(244,247,250,0.9)';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(match.resultLine, VIEW.width / 2, 420);
  const pulse = 0.65 + Math.sin(Date.now() * 0.004) * 0.35;
  ctx.fillStyle = `rgba(255,209,102,${pulse})`;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('PRESS R TO PLAY AGAIN', VIEW.width / 2, 480);
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}
