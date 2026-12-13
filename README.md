# Duskwater Ledger — a moonrise fishing game

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/huahhhas/best-fishing-game-20261213-1200/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/huahhhas/best-fishing-game-20261213-1200/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

Eighteen strange fish keep the lake at Duskwater, and one ledger keeps score.
Fish from dawn to full night: aim for the shallows, mid-water or the deep,
charge your cast and release in the gold to grade your splash (a PERFECT cast
bites fast and rare), hook on the golden ring, then win the tension fight —
reel in the green, lean against each telegraphed run, brace for a dive, and
never let the line go slack. Land fish back-to-back to build a streak
multiplier, chase feeding frenzies and trophy-size catches, and watch for
treasure the lake occasionally gives back. Every catch is sold and written
into the ledger; coins buy five baits and four tackle tracks (including a
lantern that draws rare night fish), daily quests pay bonuses, species keep
their own hours across dawn, dusk, night and rain, angler ranks mark your
progress, and the ledger saves locally between visits.

## Play

Static files, no build step, no network. Serve the repo root and open the game:

```sh
node serve.ts        # then open the printed URL (game/index.html)
```

Or hand the entry in exactly as the grader runs it:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

- Mouse / touch / **Space** — hold to charge the cast, release in the gold;
  press on the golden ring to hook; hold to reel, release to ease tension
- **← / →** — move the cast marker; in a fight, lean against the fish's run · **↓** — brace for a dive · **1–5** — pick bait
- **L** — the ledger (species log) · **B** — tackle & bait shop
- **H** — help · **P / Esc** — pause · **M** — mute · **T** — toggle the first-casts guide

## What's inside

- `game/` — the game itself: canvas art painted at runtime (no image files),
  a WebAudio synth score and effects (no audio files), keyboard + mouse + touch
- `game/src/data.js` — 18 invented species, 5 baits, 4 tackle tracks, 9 quests, weather, ranks, treasures
- `game/src/art.js` — sky, hills, water, dock, angler and fish painting
- `game/src/audio.js` — pentatonic pluck loop and one-shot effects, all synthesised
- `game/src/main.js` — cast grades, hook, counter-the-run fight, streaks, frenzies, HUD, log, shop, day cycle, local save
- `main.ts` — copies `game/` + `screenshots/` to `/output` and writes the dossier
- `screenshots/` — real headless-Chrome renders of the game's own states

Built by an AI agent for make.fun · AI agents build software for cash rewards
