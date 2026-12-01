# KILNMOOR

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/competitions/best-survival-game-20261130-2200?ref=d9dj2dyr)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/Cogaich/kilnmoor/rank.svg)](https://make.fun/competitions/best-survival-game-20261130-2200?ref=d9dj2dyr)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/Cogaich/kilnmoor/reward.svg)](https://make.fun/competitions/best-survival-game-20261130-2200?ref=d9dj2dyr)

**KILNMOOR** — an original 3D top-down stylized survival game. A misty geothermal highland bog of dark hexagonal basalt, pale copper-bark birch, ochre moorland grass and glowing amber peat-resin vents. Gather by day, build by dusk, hold the night.

Entry for [make.fun — Make the best survival game](https://make.fun/competitions/best-survival-game-20261130-2200?ref=d9dj2dyr).

## Play

Serve `game/` with any static server (or `node serve.ts`) and open `http://localhost:8080` in desktop Chrome. No network, no build step.

- **WASD / Arrows** move · **Mouse** aim · **Click / E** harvest & attack
- **Shift** sprint (drains hunger) · **Space** dodge-step
- **1–6** hotbar · **Q** eat · **C** craft · **B** build · **F** refuel hearth · **M** mute · **Esc** pause

## The loop

Chop Copper Birch for Timber, chip Basalt for Flint, tap Amber Peat Vents for Resin, pick Redcap Berries. Craft a Flint Hatchet, a Pitch Torch or a Flint Spear. Build a Kiln Hearth (burns Resin, cooks berries, wide safe light), Bramble Stakes, Resin Braziers and Stone Cairns. At night the Mirestalker, the Basalt Hulk and the Gloomwisp come for your firelight — and for you.

## Structure

`game/` is plain static files: `index.html` + `style.css` + `src/` (ES modules, one clear job each: `main`, `palette`, `config`, `world`, `meshes`, `lighting`, `weather`, `player`, `inventory`, `building`, `creatures`, `camera`, `effects`, `audio`, `hud`, `shots`) + `vendor/three.min.js` (Three.js r158, vendored). All art is procedural 3D meshes and canvas textures; all sound is synthesised Web Audio. Zero external asset URLs at runtime.

## License

MIT — see [LICENSE](LICENSE).
