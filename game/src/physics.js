// Sunset Strikers — physics.js
// Ball motion, player-ball contact and goal detection. Pure functions over
// the match state: no drawing, no input, no sound.

import { PITCH, BALL } from './config.js';

export function pitchRect() {
  return { x: PITCH.margin, y: PITCH.margin, w: PITCH.width, h: PITCH.height };
}

export function goalMouthY() {
  const r = pitchRect();
  const top = r.y + (r.h - PITCH.goalWidth) / 2;
  return { top, bottom: top + PITCH.goalWidth };
}

// Where a team's goal line sits: 'left' defends x = margin, 'right' the far side.
export function goalLineX(side) {
  const r = pitchRect();
  return side === 'left' ? r.x : r.x + r.w;
}

export function stepBall(ball) {
  ball.x += ball.vx;
  ball.y += ball.vy;
  ball.vx *= BALL.friction;
  ball.vy *= BALL.friction;
  if (Math.hypot(ball.vx, ball.vy) < 0.05) {
    ball.vx = 0;
    ball.vy = 0;
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
  ball.spin += Math.hypot(ball.vx, ball.vy) * 0.02;
  ball.height = Math.max(0, (ball.height || 0) - 0.35); // shots rise, then settle
}

// Keep the ball inside the pitch, except through a goal mouth. Returns
// 'left' | 'right' when the ball crossed a goal line inside the mouth,
// otherwise null.
export function collideBallWithWalls(ball) {
  const r = pitchRect();
  const mouth = goalMouthY();
  const rad = BALL.radius;
  let goal = null;

  if (ball.y < r.y + rad) { ball.y = r.y + rad; ball.vy = Math.abs(ball.vy) * 0.7; }
  if (ball.y > r.y + r.h - rad) { ball.y = r.y + r.h - rad; ball.vy = -Math.abs(ball.vy) * 0.7; }

  const inMouth = ball.y > mouth.top + 2 && ball.y < mouth.bottom - 2;
  // Through the mouth the ball must be free to cross the line: bounce only
  // when it hits the wall outside the mouth. Inside the mouth it keeps
  // travelling until it is 6px over the line, and that is the goal.
  if (ball.x < r.x + rad) {
    if (inMouth) {
      if (ball.x < r.x - 6) goal = 'left';
    } else { ball.x = r.x + rad; ball.vx = Math.abs(ball.vx) * 0.7; }
  }
  if (ball.x > r.x + r.w - rad) {
    if (inMouth) {
      if (ball.x > r.x + r.w + 6) goal = 'right';
    } else { ball.x = r.x + r.w - rad; ball.vx = -Math.abs(ball.vx) * 0.7; }
  }
  // Inside the net: let the ball drift a little deeper, then stop it.
  if (ball.x < r.x - PITCH.goalDepth) { ball.x = r.x - PITCH.goalDepth; ball.vx = 0; }
  if (ball.x > r.x + r.w + PITCH.goalDepth) { ball.x = r.x + r.w + PITCH.goalDepth; ball.vx = 0; }
  return goal;
}

// A player touching the ball. What happens depends on the ball's speed and
// on who owns it:
// - A fast ball (>6.5) is blocked, never caught: it deflects off the
//   player and keeps some speed, the way a keeper parries a hard shot.
// - A slow ball with no owner, or touched by a teammate of the owner, is
//   dribbled: the ball is pushed gently ahead of the player and slowed to
//   the player's pace, and that player becomes the owner.
// - A slow ball touched by an opponent is a tackle: the ball is knocked
//   loose in a random-ish direction and the owner is cleared, and the
//   tackler cannot tackle again for 0.9 s, so a tackle is a gamble, not a
//   magnet. Returns 'dribble' | 'block' | 'tackle' | 'cooldown' | false.
export function dribbleContact(player, ball, playerTeam, ownerTeam) {
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const dist = Math.hypot(dx, dy);
  const minDist = 15 + BALL.radius;
  if (dist >= minDist || dist === 0) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  const speed = Math.hypot(ball.vx, ball.vy);
  ball.x = player.x + nx * minDist;
  ball.y = player.y + ny * minDist;
  if (speed > 6.5) {
    // Parry: reflect the incoming velocity off the player, kept at 45%,
    // with a small random deflection so blocks are not perfectly straight.
    const dot = ball.vx * nx + ball.vy * ny;
    const rx = ball.vx - 2 * dot * nx;
    const ry = ball.vy - 2 * dot * ny;
    const deflect = (Math.random() - 0.5) * 1.6;
    ball.vx = rx * 0.45 - ry * deflect * 0.1;
    ball.vy = ry * 0.45 + rx * deflect * 0.1;
    return 'block';
  }
  if (ownerTeam !== null && playerTeam !== ownerTeam) {
    if ((player.tackleCooldown || 0) > 0) return 'cooldown';
    // Tackle: knock the ball loose toward the middle of the pitch, never
    // into a wall or a corner where play would die.
    const cx = pitchRect().x + pitchRect().w / 2;
    const cy = pitchRect().y + pitchRect().h / 2;
    const angle = Math.atan2(cy - ball.y, cx - ball.x) + (Math.random() - 0.5) * 1.0;
    ball.vx = Math.cos(angle) * 3.5 + ball.vx * 0.3;
    ball.vy = Math.sin(angle) * 3.5 + ball.vy * 0.3;
    player.tackleCooldown = 0.9;
    return 'tackle';
  }
  // The ball inherits some of the player's velocity so it stays glued.
  ball.vx = ball.vx * 0.4 + player.vx * BALL.dribblePush;
  ball.vy = ball.vy * 0.4 + player.vy * BALL.dribblePush;
  return 'dribble';
}

// Soft body collision between two players so they cannot overlap.
export function separatePlayers(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = 30;
  if (dist >= min || dist === 0) return;
  const push = (min - dist) / 2;
  const nx = dx / dist;
  const ny = dy / dist;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
}

export function clampPlayerToPitch(p) {
  const r = pitchRect();
  p.x = Math.max(r.x + 14, Math.min(r.x + r.w - 14, p.x));
  p.y = Math.max(r.y + 14, Math.min(r.y + r.h - 14, p.y));
}

export function kickBall(ball, fromX, fromY, angle, power, lift = 0) {
  ball.vx = Math.cos(angle) * power;
  ball.vy = Math.sin(angle) * power;
  ball.height = lift;
  ball.lastTouch = { x: fromX, y: fromY };
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
