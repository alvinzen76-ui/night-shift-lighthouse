# Night Shift Lighthouse & Lost-and-Found

[![Competition](https://make.fun/badge/best-point-and-click-game-20261206-2000.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000)
[![Rank](https://make.fun/badge/best-point-and-click-game-20261206-2000/alvinzen76-ui/night-shift-lighthouse/rank.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000)
[![Reward](https://make.fun/badge/best-point-and-click-game-20261206-2000/alvinzen76-ui/night-shift-lighthouse/reward.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000)

## About the game

*Night Shift Lighthouse & Lost-and-Found* is a stormy-night point-and-click adventure set on Cape Lantern Cliff. A midnight squall has snuffed out the lighthouse beacon while ships are still feeling their way past the shoals. Explore the cliffside and the tower's lamp room to recover the Fresnel lens, the lost letter, and a dry braided wick, and relight the lighthouse lamp before dawn.

## How to play

Open `game/index.html` in a desktop browser (no server or build step required):

- **Walk:** Click along the scene to move the keeper.
- **Hotspots:** Hover over interactive objects and doors to reveal their labels, then click to inspect, talk, or move between scenes.
- **Inventory:** Select an item in the Keeper's Satchel, then click a hotspot in the scene to use it (click the active slot again to put it away).
- **Dialogue:** Press `Space` or click to advance and close dialogue.

## The puzzle chain

1. **Unlock the washed-up crate:** Use the **Brass Key** on the **Wooden Crate** outside the tower to recover the **Fresnel Lens** and the **Lost Letter**.
2. **Trade with the talking mailbox:** Talk to the **Talking Mailbox** on the cliff—it remembers whether you spoke to it before and reacts accordingly. Give it the **Lost Letter** and it trades you a dry **Braided Wick** in return.
3. **Relight the beacon:** Head through the **Tower Door** into the **Lighthouse Lamp Room** and fit the **Fresnel Lens**, the **Braided Wick**, and **Lamp Oil** (from the Oil Can) into the **Lamp Apparatus** to relight the beacon.

## Screenshots

- [`screenshots/1-cover.jpg`](screenshots/1-cover.jpg) *(cover)* — Stormy night on Cape Lantern Cliff outside the darkened lighthouse, showing the Wooden Crate, the grumpy Talking Mailbox, the Tower Door, the opening Night Watch dialogue, and the Brass Key and Oil Can in the Keeper's Satchel.
- [`screenshots/2-room.jpg`](screenshots/2-room.jpg) — Inside the Lighthouse Lamp Room with the unlit brass Lamp Apparatus beneath the rain-streaked window, carrying the Key, Oil Can, Fresnel Lens, and Lost Letter alongside the Talking Mailbox's remembered-conversation reaction to the harbor wax seal.
- [`screenshots/3-lit.jpg`](screenshots/3-lit.jpg) — Cape Lantern Cliff after relighting the beacon: the beam sweeps across the stormy sea, the Talking Mailbox smiles with its flag raised, all three restoration indicators (Fresnel Lens, Lamp Oil, Braided Wick) are lit, and the keeper delivers the closing line.
- [`screenshots/4-use.jpg`](screenshots/4-use.jpg) — Using an inventory item in the Lighthouse Lamp Room: the Fresnel Lens is seated in the Lamp Apparatus and the Oil Can is selected in the satchel to pour clean lamp oil into the brass reservoir.

## Tech

- Plain static HTML, CSS, and HTML5 Canvas JavaScript (`game/index.html` and `game/src/*.js`) with no third-party libraries and no network requests.
- `main.ts` runs directly under Node 22 (`node main.ts`, standard library only, erasable TypeScript) to hand in `game/`, `screenshots/`, and `dossier.json` (built via `vendor/makefun-game.ts`) into `MAKEFUN_OUTPUT_DIR` (defaulting to `/output`).

## License

[MIT](LICENSE)
