// Sunset Strikers — ai.js
// Decisions for every player the human does not control: chasers, markers,
// support runners, shooters and the goalkeeper. Each AI player gets a
// target point and a desired speed every frame; game.js moves it there.

import { PITCH, PLAYER, BALL } from './config.js';
import { pitchRect, goalLineX, dist } from './physics.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function homeBase(player, ball, isHome) {
  // Where the player stands when the ball is far away: its formation spot,
  // shifted toward the ball a little so the team shape breathes.
  const r = pitchRect();
  const fx = player.homeX;
  const fy = player.homeY;
  const pull = 0.22;
  const bx = clamp(ball.x, r.x, r.x + r.w);
  const by = clamp(ball.y, r.y, r.y + r.h);
  return {
    x: fx + (bx - fx) * pull * (player.role === 'keeper' ? 0 : 1),
    y: fy + (by - fy) * pull,
  };
}

function nearestOpponentGoal(player, isHome) {
  const r = pitchRect();
  return isHome ? { x: r.x + r.w, y: r.y + r.h / 2 } : { x: r.x, y: r.y + r.h / 2 };
}

function decideKeeper(player, ball, isHome) {
  // Stay on the goal line and track the ball — but imperfectly. The keeper
  // carries a positional bias that re-rolls every couple of seconds, so a
  // well-placed shot to the far corner beats them; a perfect tracker would
  // save everything. Dives trigger only on close, fast shots.
  const r = pitchRect();
  const lineX = isHome ? r.x + 16 : r.x + r.w - 16;
  if (player.biasTimer === undefined || player.biasTimer <= 0) {
    player.bias = (Math.random() - 0.5) * 110;
    player.biasTimer = 110 + Math.random() * 60;
  }
  player.biasTimer--;
  const targetY = clamp(ball.y + (player.bias || 0), r.y + 60, r.y + r.h - 60);
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const ballComing = isHome ? ball.vx < -3 : ball.vx > 3;
  const close = isHome ? ball.x < r.x + 220 : ball.x > r.x + r.w - 220;
  if (ballComing && close && ballSpeed > 6 && !player.diving) {
    player.diving = 18; // frames of dive
    player.diveDir = Math.sign(ball.y - player.y) || 1;
  }
  if (player.diving > 0) {
    player.diving--;
    return { x: lineX, y: player.y + player.diveDir * 9, speed: 1.6, dive: true };
  }
  return { x: lineX, y: targetY, speed: 0.6 };
}

// The main AI: returns { x, y, speed, wantShoot, wantPass, sprint }.
export function decidePlayer(player, ball, team, opponents, isHome, hasBall) {
  if (player.role === 'keeper') return decideKeeper(player, ball, isHome);

  const r = pitchRect();
  const myGoal = nearestOpponentGoal(player, isHome);
  const distToGoal = dist(player.x, player.y, myGoal.x, myGoal.y);
  const distToBall = dist(player.x, player.y, ball.x, ball.y);

  // The two closest outfielders press the ball; everyone else holds shape.
  const sorted = [...team].filter((p) => p.role !== 'keeper')
    .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
  const isChaser = sorted[0] === player || sorted[1] === player;

  if (hasBall) {
    // With the ball: dribble toward goal, shoot in range, pass if crowded
    // or pinned against a wall or deep in your own half.
    const nearestFoe = Math.min(...opponents.map((o) => dist(o.x, o.y, player.x, player.y)));
    const wantShoot = distToGoal < PLAYER.shootRange && Math.abs(player.y - (r.y + r.h / 2)) < 190;
    const nearSideWall = player.y < r.y + 90 || player.y > r.y + r.h - 90;
    const pinnedBack = isHome ? player.x < r.x + 130 : player.x > r.x + r.w - 130;
    const wantPass = (nearestFoe < 42 && Math.random() < 0.5)
      || ((nearSideWall || pinnedBack) && distToGoal > PLAYER.shootRange);
    // Steer slightly away from the nearest opponent while attacking, and
    // cut inside when hugging a side wall instead of running along it.
    let tx = myGoal.x;
    let ty = myGoal.y + (player.y < r.y + r.h / 2 ? -40 : 40);
    if (nearSideWall && distToGoal > PLAYER.shootRange) ty = r.y + r.h / 2;
    const foe = opponents.reduce((best, o) => (dist(o.x, o.y, player.x, player.y) < dist(best.x, best.y, player.x, player.y) ? o : best), opponents[0]);
    if (foe && dist(foe.x, foe.y, player.x, player.y) < 60) {
      tx += (player.x - foe.x) * 0.8;
      ty += (player.y - foe.y) * 0.8;
    }
    return { x: tx, y: ty, speed: 0.95, wantShoot, wantPass, sprint: distToGoal > 320 };
  }

  if (isChaser) {
    // Press: run at the ball carrier, cutting off the lane to our goal.
    const carrierX = ball.x;
    const carrierY = ball.y;
    return { x: carrierX, y: carrierY, speed: 1.0, sprint: distToBall > 120 };
  }

  // Support: hold shape, drift into space ahead of the ball when we attack.
  const base = homeBase(player, ball, isHome);
  const attacking = (isHome && ball.x > r.x + r.w * 0.45) || (!isHome && ball.x < r.x + r.w * 0.55);
  if (attacking && player.role !== 'defender') {
    const dir = isHome ? 1 : -1;
    return { x: clamp(base.x + dir * 70, r.x + 30, r.x + r.w - 30), y: base.y, speed: 0.6 };
  }
  return { x: base.x, y: base.y, speed: 0.55 };
}

// Pick the best pass target: the teammate most open toward the attack.
export function choosePassTarget(player, team, opponents, isHome) {
  const mates = team.filter((p) => p !== player && p.role !== 'keeper');
  if (mates.length === 0) return null;
  const dir = isHome ? 1 : -1;
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const forward = (m.x - player.x) * dir;
    const nearestFoe = Math.min(...opponents.map((o) => dist(o.x, o.y, m.x, m.y)));
    const score = forward * 1.2 + nearestFoe * 1.6 - dist(player.x, player.y, m.x, m.y) * 0.35;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

export function goalAngleForShot(player, isHome) {
  // Aim at the far post from the shooter, with a little error.
  const r = pitchRect();
  const goalY = r.y + r.h / 2;
  const post = player.y < goalY ? goalY + PITCH.goalWidth / 2 - 14 : goalY - PITCH.goalWidth / 2 + 14;
  const gx = isHome ? r.x + r.w : r.x;
  const angle = Math.atan2(post - player.y, gx - player.x);
  return angle + (Math.random() - 0.5) * 0.12;
}
