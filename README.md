# Storm Strikers — The Lightning Cup

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/yudhisutawan77/makefun-soccer-20261208/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/yudhisutawan77/makefun-soccer-20261208/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A night soccer match played in a thunderstorm, built for the
[make.fun "Make the best soccer game" bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).

## The game in one sentence

**Lightning strikes the pitch and leaves glowing charge patches — roll the ball
through one and it comes out electrified: faster, bending toward goal, and a goal
scored with a charged ball is a THUNDER GOAL.**

## How it plays

- **5-a-side, 2-minute matches.** Ember FC (red) vs Tide FC (blue), two goals, a
  scoreboard and a clock. Level at full time? Golden goal — next goal wins.
- **You control one player** (yellow ring, auto-switches to whoever should have the
  ball). Teammates make runs into space; opponents press, pass when closed down,
  and shoot when the goal opens up. Goalkeepers track the ball and dive at shots.
- **Passing, shooting, stamina.** Hold Space to charge a shot — a tap is a placed
  finish, a full hold is a rising thunderbolt. X passes to the teammate with the
  most space. Shift sprints, and sprinting drains stamina: tired legs are slower
  and shoot weaker. Click near the goal to aim a shot there; click anywhere else
  to pass to the teammate nearest that spot.
- **The storm.** Every 14–22 seconds lightning strikes a random patch of turf.
  The patch glows for six seconds. A ball through it is charged for five seconds:
  +35% speed, a bend toward goal, a gold trail — and a THUNDER GOAL banner, a
  lightning flash and a crowd eruption when it goes in.
- **The crowd.** Two stands of fans who bounce when the play excites them and
  erupt on every goal, over synthesized WebAudio: kicks, whistles, cheers and
  thunder — no audio files, nothing downloaded.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Move |
| Shift | Sprint (drains stamina) |
| Space (hold, release) | Charge and release a shot |
| X | Pass to the best teammate |
| Mouse click near goal | Aim a shot at that spot |
| Mouse click elsewhere | Pass to the teammate nearest that spot |
| Enter | Kick off / play again |
| P | Pause |
| M | Mute |

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests: `game/` is plain static files, and every sound
is synthesized in the browser.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` into the output directory and writes
`dossier.json` with the kit's vendored library. Screenshots are real renders of the
game's own code, staged by playing the real rules forward from a seeded world
(`game/src/shots.js`, `?shot=start|play|goal|end`).

## Layout

- `main.ts` — the hand-in program
- `game/index.html` — the page
- `game/src/config.js` — every number that shapes the match
- `game/src/world.js` — the match: players, clock, score, storm, goals
- `game/src/physics.js` — the ball: rolling, dribbling, kicks, goals
- `game/src/ai.js` — teammates, pressing, keepers, and the screenshot autopilot
- `game/src/render.js` — everything the eye sees
- `game/src/audio.js` — synthesized kicks, whistles, cheers and thunder
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/random.js` — seeded random
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — 4 real renders of the game

## License

MIT — see [LICENSE](LICENSE).
