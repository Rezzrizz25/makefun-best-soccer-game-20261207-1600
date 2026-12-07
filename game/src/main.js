// Sunset Strikers — main.js
// Boots the canvas, runs the frame loop and hands each frame to render.js.
// The match lives in game.js; this file only wires it to the screen.

import { Match, PHASES } from './game.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import {
  VIEW, makeCrowd, drawStadium, drawPitch, drawBall, drawPlayer,
  drawScoreboard, drawHints, drawMenu, drawGoalBanner, drawPause,
  drawFullTime, drawParticles,
} from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const sound = new SoundBank();
const match = new Match(sound);
const input = new Input(canvas);
input.onFirstGesture = () => sound.unlock();

const crowd = makeCrowd(1100);
const statusEl = document.getElementById('status');

let last = performance.now();
let statusText = '';

// Test hook for automated play-testing (screenshots, self-checks): the live
// match is reachable as window.__match. It changes nothing in play.
window.__match = match;

function setStatus(text) {
  if (text !== statusText) {
    statusText = text;
    statusEl.textContent = text;
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  const prevPhase = match.phase;
  match.update(dt, input);
  input.endFrame();

  // Announce phase changes for screen readers.
  if (match.phase !== prevPhase) {
    if (match.phase === PHASES.GOAL) setStatus(`Goal! ${match.goalScorer} scores. ${match.score.home} ${match.score.away}.`);
    else if (match.phase === PHASES.FULLTIME) setStatus(`Full time. Sunset ${match.score.home}, Harbor ${match.score.away}. Press R to play again.`);
    else if (match.phase === PHASES.PLAYING) setStatus('Match playing.');
  }

  // Draw everything, back to front.
  drawStadium(ctx, crowd, match.excitement, match.time);
  drawPitch(ctx);
  drawParticles(ctx, match.particles);

  // Players, sorted so lower ones draw over higher ones.
  const all = [...match.home, ...match.away].sort((a, b) => a.y - b.y);
  for (const p of all) {
    const isHome = match.home.includes(p);
    const team = isHome
      ? { shirt: '#ff5a3c', trim: '#ffd166', shorts: '#1c2733' }
      : { shirt: '#2e7de8', trim: '#eaf2ff', shorts: '#101820' };
    drawPlayer(ctx, p, team, p === match.controlled, match.time);
  }
  drawBall(ctx, match.ball, match.time);

  drawScoreboard(ctx, match);
  if (match.phase !== PHASES.MENU) drawHints(ctx, match.phase);

  if (match.phase === PHASES.MENU) drawMenu(ctx, match.time);
  else if (match.phase === PHASES.GOAL) {
    const scorer = match.goalScorer;
    const teamName = match.goalTeamIsHome ? 'SUNSET' : 'HARBOR';
    drawGoalBanner(ctx, 'GOAL!', `${scorer}  •  ${teamName}  ${match.score.home}–${match.score.away}`, match.phaseTime / 2.6);
  } else if (match.phase === PHASES.PAUSED) drawPause(ctx);
  else if (match.phase === PHASES.FULLTIME) drawFullTime(ctx, match);

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
