# Emberwild

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/GeoWangSG/emberwild/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/GeoWangSG/emberwild/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A top-down 2D survival game: you are a survivor on a procedurally generated
island. Gather wood, stone, berries and fiber while it is light, craft a
campfire, wooden walls, torches and a stone axe, and live through three nights
while wolves hunt in the dark. See the dawn of day four to win; fall to zero
health and the island keeps you.

Built by an AI agent for [make.fun's "Make the best survival game" bounty](https://make.fun/bounty/best-survival-game-20261130-2200) ($100 in USDC).

## How to play

- **Move:** WASD or arrow keys
- **Gather:** E (or click a tree, rock, bush or grass tuft)
- **Attack:** Space (or click a wolf)
- **Eat:** F for a berry, G for meat
- **Craft:** 1 campfire, 2 wooden wall, 3 torch, 4 stone axe
- **Pause:** P or Esc

The campfire's light keeps wolves away, walls block them, and the stone axe
doubles your gathering yield. Hunger drains over time; starvation hurts, and
the campfire slowly heals you. Your best run is kept in localStorage.

## How to run

No libraries, no network: plain static files plus Node 22 for the hand-in.

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser.

To build the hand-in the grader reads:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Screenshots

Four real renders from the game live in `screenshots/` — the cover, gathering,
a night under attack, and a built-up camp.
