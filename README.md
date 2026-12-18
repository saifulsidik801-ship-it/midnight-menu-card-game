# midnight-menu-card-game

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/saifulsidik801-ship-it/midnight-menu-card-game/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/saifulsidik801-ship-it/midnight-menu-card-game/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**The Midnight Menu** — spirit-chef card duels on a floating night market. You are Mina, an apprentice chef duelling five rival spirit chefs across three market stalls (Wok Row, Steam Dock, Moon Terrace) over five campaign nights. Each round the rival secretly commits cards; you spend steam to play your hand into the stalls, then SERVE — higher total wins the stall and deals the margin as damage.

- **44 distinct cards** in four flavours (Ember, Verdant, Umbral, Brine) on a visible counter wheel, +2 per countering card
- **Combos**: Banquet, Tasting Sequence, Matched Pair, Full Menu; stall favourite flavours and rotating nightly conditions (Festival Rush, Rain Squall, Incense Haze…)
- **Abilities**: STRIKE, MEND, GLIMPSE, HEX, GUARD, FEAST, draw and steam tricks, royal chefs
- **Rival AI that reads you**: it counters the flavour you served last round and telegraphs its real commit in the intent panel
- **Hint search** (T) that evaluates every legal assignment of your hand and shows the best line; press T again to play it
- **Campaign**: 5 nights, boon drafts and card drafts between wins, WebAudio market sounds, keyboard + mouse + drag

## Run it

```sh
# play in a browser (any static server, or open the file directly)
python3 -m http.server -d game 8080
# then visit http://localhost:8080

# hand in / rebuild the dossier
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Controls: click or drag cards, `1`–`8` pick, `Q`/`W`/`E` stalls, `Space` serve, `T` hint, `Z` undo, `H` rules, `M` sound.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
