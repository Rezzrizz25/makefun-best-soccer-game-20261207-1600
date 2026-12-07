# Sunset Strikers — Five-a-Side Football

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Rezzrizz25/makefun-best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Rezzrizz25/makefun-best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

**Sunset Strikers** is a complete five-a-side soccer game that plays offline in a
desktop browser from its own static files. You are the Sunset Strikers, in orange,
against the Harbor Blues, in blue — a 90-minute derby (3 real minutes) under the
floodlights, with a roaring crowd, a first-to-5 early finish, and a full-time
result screen.

[Play the entry on make.fun](https://make.fun/bounty/best-soccer-game-20261207-1600) ·
[Refer a friend to make.fun](https://make.fun/r/v4m1pbv2)

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). No network, no build step, no install.

| Key | Action |
| --- | --- |
| WASD / arrow keys | Move your player |
| Space | Shoot (aims at the far post) |
| K | Pass to the most open teammate |
| Shift | Sprint (drains stamina) |
| Click the pitch | Pass toward the mouse |
| Q / Tab | Switch to another Sunset player |
| P / Esc | Pause |
| M | Mute |
| R | Restart the match |
| Enter | Kick off from the title screen |

## What's in the game

- **A real match:** kickoff, two 45-minute halves on the clock, goals with a
  celebration banner and confetti, restarts after every goal, and full time
  with a win / lose / draw result screen. First to 5 goals ends it early.
- **Two teams of five:** a goalkeeper, two defenders, a midfielder and a
  forward each, with named players, shirt numbers and readable kits.
- **Ball physics:** friction, dribble glue, rising shots, deflections off the
  post line, and the ball settling in the net.
- **AI opponents:** Harbor press the ball in pairs, tackle, shoot inside
  range, and pass out of trouble. Their keeper tracks the ball and dives at
  close shots. Your own teammates make support runs and hold their shape.
- **Depth:** stamina that rewards sprinting at the right moment, passing
  lanes that open as defenders commit, and shooting that trades power for
  accuracy with distance.
- **Feel:** synthesized WebAudio kicks, whistles, a goal horn and a crowd bed
  that swells on every goal; the crowd jumps in the stands when the net
  ripples; the ball leaves a trail at speed.
- **Look:** a striped floodlit pitch with marked boxes and arcs, two goals
  with nets, advertising boards, and a live scoreboard with the score, the
  match clock and the half.

## Files

- `game/index.html` — the page; everything else loads from `game/`.
- `game/src/main.js` — boots the canvas and runs the frame loop.
- `game/src/game.js` — match phases, clock, control, shooting, passing.
- `game/src/ai.js` — opponent and teammate decisions, goalkeeper dives.
- `game/src/physics.js` — ball motion, collisions, goals.
- `game/src/render.js` — stadium, pitch, players, ball, HUD and screens.
- `game/src/input.js` — keyboard and mouse.
- `game/src/audio.js` — synthesized sounds (Web Audio, no audio files).
- `game/src/config.js` — every tunable number: pitch, teams, balance.
- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `screenshots/` — real renders of the game running in a browser.

## License

MIT — see [LICENSE](LICENSE).
