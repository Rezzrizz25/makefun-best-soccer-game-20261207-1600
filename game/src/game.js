// Sunset Strikers — game.js
// The match itself: phases, the clock, player control, shooting and
// passing, goals, restarts and the result. Rendering and AI live elsewhere.

import { PITCH, MATCH, BALL, PLAYER, TEAMS, FORMATION, PLAYER_NAMES, COLORS } from './config.js';
import { pitchRect, stepBall, collideBallWithWalls, dribbleContact, separatePlayers, clampPlayerToPitch, kickBall, dist, goalLineX } from './physics.js';
import { decidePlayer, choosePassTarget, goalAngleForShot } from './ai.js';
import { SoundBank } from './audio.js';

export const PHASES = {
  MENU: 'menu',
  KICKOFF: 'kickoff',
  PLAYING: 'playing',
  GOAL: 'goal',
  PAUSED: 'paused',
  FULLTIME: 'fulltime',
};

function makePlayer(team, index, isHome) {
  const slot = FORMATION[index];
  const r = pitchRect();
  const fx = isHome ? slot.x : 1 - slot.x;
  return {
    number: index === 0 ? 1 : index + 1,
    name: PLAYER_NAMES[isHome ? 'home' : 'away'][index],
    role: slot.role,
    homeX: r.x + r.w * fx,
    homeY: r.y + r.h * slot.y,
    x: r.x + r.w * fx,
    y: r.y + r.h * slot.y,
    vx: 0, vy: 0,
    facing: isHome ? 0 : Math.PI,
    stamina: PLAYER.staminaMax,
    diving: 0,
    diveDir: 1,
    shootCooldown: 0,
    passCooldown: 0,
    kickFlash: 0,
  };
}

export class Match {
  constructor(sound) {
    this.sound = sound || new SoundBank();
    this.phase = PHASES.MENU;
    this.phaseTime = 0;
    this.score = { home: 0, away: 0 };
    this.elapsed = 0; // real seconds of play
    this.clockText = "00:00";
    this.halfLabel = '1ST HALF';
    this.resultLine = '';
    this.goalScorer = '';
    this.goalTeamIsHome = true;
    this.excitement = 0; // crowd jump energy 0..1
    this.particles = [];
    this.time = 0;
    this.controlledIndex = 3;
    this.kickoffTeamIsHome = true;
    this.dribbleOwner = null;      // player currently dribbling, or null (loose)
    this.dribbleOwnerTeam = null;  // 'home' | 'away' | null
    this.kickGrace = { player: null, t: 0 }; // the kicker may not touch the
    // ball they just kicked for 0.4 s, or the kick would parry off their own foot
    this.resetSquads();
    this.ball = this.centerBall();
  }

  centerBall() {
    const r = pitchRect();
    return { x: r.x + r.w / 2, y: r.y + r.h / 2, vx: 0, vy: 0, spin: 0, height: 0 };
  }

  resetSquads() {
    this.home = Array.from({ length: 5 }, (_, i) => makePlayer('home', i, true));
    this.away = Array.from({ length: 5 }, (_, i) => makePlayer('away', i, false));
    this.controlledIndex = 3;
  }

  setPhase(phase) {
    this.phase = phase;
    this.phaseTime = 0;
  }

  startMatch() {
    this.score = { home: 0, away: 0 };
    this.elapsed = 0;
    this.resultLine = '';
    this.kickoffTeamIsHome = true;
    this.resetSquads();
    this.ball = this.centerBall();
    this.setPhase(PHASES.KICKOFF);
    this.sound.whistle('short');
  }

  kickoff() {
    // Back to formation, ball dead centre, kicking team around it.
    const r = pitchRect();
    for (const p of [...this.home, ...this.away]) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.vx = 0; p.vy = 0;
      p.stamina = PLAYER.staminaMax;
    }
    this.ball = this.centerBall();
    this.dribbleOwner = null;
    this.dribbleOwnerTeam = null;
    const kickers = this.kickoffTeamIsHome ? this.home : this.away;
    kickers[3].x = r.x + r.w / 2 - (this.kickoffTeamIsHome ? 30 : -30);
    kickers[3].y = r.y + r.h / 2;
    kickers[4].x = r.x + r.w / 2 - (this.kickoffTeamIsHome ? -30 : 30);
    kickers[4].y = r.y + r.h / 2 + 26;
    this.controlledIndex = 3;
    this.setPhase(PHASES.KICKOFF);
  }

  get controlled() {
    return this.home[this.controlledIndex];
  }

  ballOwner() {
    // The player standing on the ball, if any.
    for (const p of [...this.home, ...this.away]) {
      if (dist(p.x, p.y, this.ball.x, this.ball.y) < 15 + BALL.radius + 2) return p;
    }
    return null;
  }

  update(dt, input) {
    this.time += dt;
    if (this.phase === PHASES.MENU) {
      if (input.wasPressed('enter', ' ') || input.mouse.clicked) {
        this.sound.unlock();
        this.sound.click();
        this.startMatch();
      }
      return;
    }
    if (this.phase === PHASES.FULLTIME) {
      if (input.wasPressed('r')) this.startMatch();
      this.updateParticles(dt);
      return;
    }
    if (this.phase === PHASES.PAUSED) {
      if (input.wasPressed('p', 'escape')) this.setPhase(PHASES.PLAYING);
      if (input.wasPressed('r')) this.startMatch();
      return;
    }
    if (input.wasPressed('m')) this.sound.toggleMute();
    if (input.wasPressed('p', 'escape') && this.phase === PHASES.PLAYING) {
      this.setPhase(PHASES.PAUSED);
      return;
    }
    if (input.wasPressed('r')) {
      this.startMatch();
      return;
    }

    if (this.phase === PHASES.KICKOFF) {
      this.phaseTime += dt;
      this.updateClock();
      if (this.phaseTime > 0.9) this.setPhase(PHASES.PLAYING);
      this.movePlayers(dt, input, true);
      return;
    }

    if (this.phase === PHASES.GOAL) {
      this.phaseTime += dt;
      this.updateParticles(dt);
      this.excitement = Math.max(0, this.excitement - dt * 0.25);
      stepBall(this.ball);
      collideBallWithWalls(this.ball);
      if (this.phaseTime > 2.6) {
        if (this.matchOver()) this.endMatch();
        else this.kickoff();
      }
      return;
    }

    // PLAYING
    this.phaseTime += dt;
    this.elapsed += dt;
    this.updateClock();
    this.movePlayers(dt, input, false);
    stepBall(this.ball);
    const goalSide = collideBallWithWalls(this.ball);
    if (goalSide) this.onGoal(goalSide);
    this.updateParticles(dt);
    this.excitement = Math.max(0, this.excitement - dt * 0.15);

    if (this.elapsed >= MATCH.realSeconds) this.endMatch();
  }

  updateClock() {
    const gameMinutes = (this.elapsed / MATCH.realSeconds) * MATCH.displayMinutes;
    const mins = Math.floor(gameMinutes);
    const secs = Math.floor((gameMinutes - mins) * 60);
    this.clockText = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    this.halfLabel = mins < 45 ? '1ST HALF' : '2ND HALF';
  }

  matchOver() {
    return this.score.home >= MATCH.goalLimit || this.score.away >= MATCH.goalLimit;
  }

  onGoal(side) {
    // The ball crossed the left line: Harbor (away) conceded, Sunset scored.
    const homeScored = side === 'right';
    if (homeScored) this.score.home += 1;
    else this.score.away += 1;
    const scorer = this.lastTouchPlayer() || (homeScored ? this.home[4] : this.away[4]);
    this.goalScorer = scorer.name;
    this.goalTeamIsHome = homeScored;
    this.kickoffTeamIsHome = !homeScored;
    this.excitement = 1;
    this.sound.goalHorn();
    this.sound.whistle('goal');
    this.burstConfetti(homeScored);
    this.setPhase(PHASES.GOAL);
  }

  lastTouchPlayer() {
    let best = null;
    let bestD = Infinity;
    for (const p of [...this.home, ...this.away]) {
      const d = dist(p.x, p.y, this.ball.x, this.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return bestD < 120 ? best : null;
  }

  burstConfetti(homeScored) {
    const r = pitchRect();
    const gx = homeScored ? r.x + r.w : r.x;
    const gy = r.y + r.h / 2;
    const colors = homeScored
      ? ['#ff5a3c', '#ffd166', '#ffffff']
      : ['#2e7de8', '#eaf2ff', '#ffd166'];
    for (let i = 0; i < 130; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 5;
      this.particles.push({
        x: gx, y: gy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        size: 3 + Math.random() * 5,
        color: colors[i % colors.length],
        life: 1, maxLife: 1 + Math.random() * 0.8,
      });
    }
  }

  updateParticles(dt) {
    const step = dt * 60;
    for (const p of this.particles) {
      p.x += p.vx * step * 0.5;
      p.y += p.vy * step * 0.5;
      p.vy += 0.12 * step;
      p.life -= dt * 0.55;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  endMatch() {
    const { home, away } = this.score;
    if (home > away) this.resultLine = `Sunset take the cup ${home}–${away}. Harbor go home dreaming of a rematch.`;
    else if (away > home) this.resultLine = `Harbor steal it ${away}–${home}. Sunset will want this one back.`;
    else this.resultLine = `Honours even at ${home}–${away}. A derby nobody could split.`;
    this.sound.whistle('fulltime');
    this.setPhase(PHASES.FULLTIME);
  }

  // ---- movement & actions ----

  movePlayers(dt, input, frozen) {
    const step = dt * 60;
    const owner = this.ballOwner();
    const all = [...this.home, ...this.away];

    // The human's player.
    const me = this.controlled;
    if (!frozen) {
      const mv = input.moveVector();
      const sprinting = input.down('shift') && me.stamina > 5 && (mv.x !== 0 || mv.y !== 0);
      const speed = PLAYER.maxSpeed * (sprinting ? PLAYER.sprintMultiplier : 1);
      me.vx += mv.x * PLAYER.accel * step;
      me.vy += mv.y * PLAYER.accel * step;
      const v = Math.hypot(me.vx, me.vy);
      if (v > speed) {
        me.vx = (me.vx / v) * speed;
        me.vy = (me.vy / v) * speed;
      }
      if (mv.x !== 0 || mv.y !== 0) me.facing = Math.atan2(mv.y, mv.x);
      me.stamina = Math.max(0, Math.min(PLAYER.staminaMax,
        me.stamina + (sprinting ? -PLAYER.staminaDrain : PLAYER.staminaRegen) * step));

      // Switch controlled player.
      if (input.wasPressed('q', 'tab')) this.switchControlled();

      // Actions with the ball.
      const iOwnIt = owner === me;
      if (iOwnIt) {
        if (input.wasPressed(' ', 'x', 'j')) this.shoot(me);
        if (input.wasPressed('k', 'l')) this.passBall(me);
        if (input.mouse.clicked) this.passToMouse(me, input.mouse);
      }
      me.shootCooldown = Math.max(0, me.shootCooldown - dt);
      me.passCooldown = Math.max(0, me.passCooldown - dt);
      me.tackleCooldown = Math.max(0, (me.tackleCooldown || 0) - dt);
    }
    me.x += me.vx * step * 0.6;
    me.y += me.vy * step * 0.6;
    me.vx *= 0.82;
    me.vy *= 0.82;
    clampPlayerToPitch(me);

    // AI for everyone else.
    for (const p of all) {
      if (p === me) continue;
      const isHome = this.home.includes(p);
      const team = isHome ? this.home : this.away;
      const foes = isHome ? this.away : this.home;
      const hasBall = owner === p;
      const d = decidePlayer(p, this.ball, team, foes, isHome, hasBall);
      const dx = d.x - p.x;
      const dy = d.y - p.y;
      const dd = Math.hypot(dx, dy);
      const speed = PLAYER.maxSpeed * (d.speed || 0.7) * (d.sprint ? PLAYER.sprintMultiplier : 1);
      if (dd > 6) {
        p.vx += (dx / dd) * PLAYER.accel * step;
        p.vy += (dy / dd) * PLAYER.accel * step;
        p.facing = Math.atan2(dy, dx);
      }
      const v = Math.hypot(p.vx, p.vy);
      if (v > speed) {
        p.vx = (p.vx / v) * speed;
        p.vy = (p.vy / v) * speed;
      }
      p.x += p.vx * step * 0.6;
      p.y += p.vy * step * 0.6;
      p.vx *= 0.82;
      p.vy *= 0.82;
      clampPlayerToPitch(p);
      p.shootCooldown = Math.max(0, p.shootCooldown - dt);
      p.passCooldown = Math.max(0, p.passCooldown - dt);
      p.tackleCooldown = Math.max(0, (p.tackleCooldown || 0) - dt);
      if (hasBall) {
        // A keeper who collects the ball distributes it upfield at once.
        if (p.role === 'keeper') {
          if (p.passCooldown <= 0) this.passBall(p);
        } else if (d.wantShoot && p.shootCooldown <= 0) this.shoot(p);
        else if (d.wantPass && p.passCooldown <= 0) this.passBall(p);
      }
    }

    // Ball contact: dribbles, blocks, tackles. Ownership decides who may
    // glue the ball and who knocks it loose (see physics.js). The player
    // who just kicked it is exempt while the kick leaves their foot.
    if (this.kickGrace.t > 0) this.kickGrace.t -= dt;
    for (const p of all) {
      if (this.kickGrace.player === p && this.kickGrace.t > 0) continue;
      const team = this.home.includes(p) ? 'home' : 'away';
      const res = dribbleContact(p, this.ball, team, this.dribbleOwnerTeam);
      if (res === 'dribble') {
        this.dribbleOwner = p;
        this.dribbleOwnerTeam = team;
      } else if (res === 'block' || res === 'tackle') {
        this.dribbleOwner = null;
        this.dribbleOwnerTeam = null;
      }
    }
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) separatePlayers(all[i], all[j]);
    }
    for (const p of all) clampPlayerToPitch(p);

    // Auto-switch: when the ball is loose and far from our player, hand the
    // human the Sunset player closest to it.
    if (!frozen && this.phase === PHASES.PLAYING) {
      const meDist = dist(me.x, me.y, this.ball.x, this.ball.y);
      if (meDist > 240 && owner !== me) {
        let best = me;
        let bestD = meDist;
        for (const p of this.home) {
          if (p.role === 'keeper') continue;
          const d = dist(p.x, p.y, this.ball.x, this.ball.y);
          if (d < bestD) { bestD = d; best = p; }
        }
        if (best !== me) {
          this.controlledIndex = this.home.indexOf(best);
        }
      }
    }
  }

  switchControlled() {
    // Cycle to the next outfield Sunset player.
    const outfield = this.home.filter((p) => p.role !== 'keeper');
    const current = this.controlled;
    const idx = outfield.indexOf(current);
    const next = outfield[(idx + 1) % outfield.length];
    this.controlledIndex = this.home.indexOf(next);
    this.sound.click();
  }

  shoot(player) {
    const isHome = this.home.includes(player);
    const gx = goalLineX(isHome ? 'right' : 'left');
    const r = pitchRect();
    const goalY = r.y + r.h / 2;
    const farPost = player.y < goalY ? goalY + PITCH.goalWidth / 2 - 12 : goalY - PITCH.goalWidth / 2 + 12;
    const dGoal = dist(player.x, player.y, gx, goalY);
    // Power grows with distance; lift makes the shot rise off the grass.
    const power = Math.min(BALL.kickPower, 6 + dGoal * 0.022);
    let angle = Math.atan2(farPost - player.y, gx - player.x);
    if (!isHome) angle = Math.atan2(farPost - player.y, gx - player.x);
    // Human shots: aim slightly toward the mouse when it is past the goal.
    angle += (Math.random() - 0.5) * 0.06;
    kickBall(this.ball, player.x, player.y, angle, power, 6);
    player.shootCooldown = 0.8;
    player.kickFlash = 8;
    this.dribbleOwner = null;
    this.dribbleOwnerTeam = null;
    this.kickGrace = { player, t: 0.4 };
    this.sound.kick(1);
  }

  passBall(player) {
    const isHome = this.home.includes(player);
    const team = isHome ? this.home : this.away;
    const foes = isHome ? this.away : this.home;
    const target = choosePassTarget(player, team, foes, isHome);
    if (!target) return;
    const angle = Math.atan2(target.y - player.y, target.x - player.x);
    const d = dist(player.x, player.y, target.x, target.y);
    const power = Math.min(BALL.passPower, 4 + d * 0.03);
    kickBall(this.ball, player.x, player.y, angle, power, 0);
    player.passCooldown = 0.7;
    player.kickFlash = 8;
    this.dribbleOwner = null;
    this.dribbleOwnerTeam = null;
    this.kickGrace = { player, t: 0.4 };
    this.sound.pass();
  }

  passToMouse(player, mouse) {
    const r = pitchRect();
    const scaleX = (PITCH.width + PITCH.margin * 2) / 1280;
    const scaleY = (PITCH.height + PITCH.margin * 2) / 760;
    // Mouse is in canvas pixels; the pitch is drawn at canvas scale, so the
    // click maps straight onto pitch coordinates here.
    const tx = mouse.x;
    const ty = mouse.y;
    if (tx < r.x || tx > r.x + r.w || ty < r.y || ty > r.y + r.h) return;
    const angle = Math.atan2(ty - player.y, tx - player.x);
    const d = dist(player.x, player.y, tx, ty);
    const power = Math.min(BALL.passPower, 4 + d * 0.03);
    kickBall(this.ball, player.x, player.y, angle, power, 0);
    player.passCooldown = 0.7;
    this.dribbleOwner = null;
    this.dribbleOwnerTeam = null;
    this.kickGrace = { player, t: 0.4 };
    this.sound.pass();
  }
}
