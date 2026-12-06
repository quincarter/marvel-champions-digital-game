## Making Room for Doom

v1.4.0 built the lab. v1.4.1 opens the last door: a quick mod SDK patch for two of the batch 3 packs, the Fantastic Four campaign cards and Doctor Doom, which ran into two more things the mod SDK couldn't handle. `mc-pack test` now builds a full test deck for a player cards pack with Permanent cards (#1254), and a set that a main scheme sets aside can be scenarioBound, so Doom's four modular sets stay in his own scenario (#1256). Both fixes are in #1255. The packs themselves come to the Mod Store after this release. Thanks again to @bluefireF5ran and the batch 3 designers.

**[Read the full v1.4.1 report on the site ↗](https://champions-digital-game.com/releases/v1.4.1/)**: the two fixes, and who found them.

**[Lee el informe completo en español ↗](https://champions-digital-game.com/releases/v1.4.1/index.es.html)**

![The numbers: 2 mod SDK fixes, 2 packs unblocked, and Doom's 4 modular sets kept to his own scenario](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/f2ae3d528530e3cfe2993c23cd56d3473ec762e0/docs/screenshots/releases/v1.4.1/v1-4-1-release-01-the-numbers.jpg)

![Two last gaps, closed: Permanent cards in the mc-pack test deck, and scenarioBound sets that a main scheme sets aside](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/f2ae3d528530e3cfe2993c23cd56d3473ec762e0/docs/screenshots/releases/v1.4.1/v1-4-1-release-02-two-last-gaps-closed.jpg)

![Thank you to @bluefireF5ran and the batch 3 designers](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/f2ae3d528530e3cfe2993c23cd56d3473ec762e0/docs/screenshots/releases/v1.4.1/v1-4-1-release-03-thank-you.jpg)

![Code shipped since v1.4.0: 3 pull requests, 37 files, 1,378 lines added and 98 removed](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/f2ae3d528530e3cfe2993c23cd56d3473ec762e0/docs/screenshots/releases/v1.4.1/v1-4-1-release-04-code-shipped.jpg)

---

## [v1.4.1] - 2026-12-06

### Added

- The v1.4.1 release report has its own page on the site, at /releases/v1.4.1/

### Fixed

- mc-pack test's own test deck for a player-cards pack adds the pack's Permanent cards on top of the Core precon instead of in its counted slots, so the deck keeps 40 counted cards and its games set up (#1254).
- A pack set a scenario's main scheme sets aside (mainSchemeModularSets) may be scenarioBound, so it is kept out of other scenarios' modular picks (#1256).

### Special thanks

- @bluefireF5ran and the batch 3 designers, whose Fantastic Four campaign packs found these two gaps.
