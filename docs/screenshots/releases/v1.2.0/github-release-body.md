## Healing Factor

The phone apps launch again: v1.1.0's Android and iOS apps stopped before their first screen with "App.then()" is not implemented, and v1.2.0 fixes it (#1101), thanks to @kirangp, who tested the iOS previews and reported the error (#1085). The Decks screen and the deck builder also do their card-pool work in a background worker, with the same look, so scrolling, searching and editing a deck no longer stall the screen (#1092).

**[Read the full v1.2.0 report on the site ↗](https://champions-digital-game.com/releases/v1.2.0/)**: the phone apps launching again, lighter Decks and what we measured, and who helped.

**[Lee el informe completo en español ↗](https://champions-digital-game.com/releases/v1.2.0/index.es.html)**

![The numbers: 2 apps fixed, no long tasks left in the deck builder on desktop and 35% less long-task time scrolling Decks on a phone](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/c4201f5b2659c427e6a72e995dc169d07bf1c3ac/docs/screenshots/releases/v1.2.0/v1-2-0-release-01-the-numbers.jpg)

![The phone apps launch again: why v1.1.0 stopped at launch on Android and iOS, and the title screen on an iPhone SE-size screen](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/c4201f5b2659c427e6a72e995dc169d07bf1c3ac/docs/screenshots/releases/v1.2.0/v1-2-0-release-02-the-phone-apps-launch-again.jpg)

![Decks, lighter: Decks & Collection's card pool on a desktop and an iPhone SE, and what we measured](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/c4201f5b2659c427e6a72e995dc169d07bf1c3ac/docs/screenshots/releases/v1.2.0/v1-2-0-release-03-decks-lighter.jpg)

![Also in v1.2.0: the README's download buttons and this report](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/c4201f5b2659c427e6a72e995dc169d07bf1c3ac/docs/screenshots/releases/v1.2.0/v1-2-0-release-04-also-in-v1-2-0.jpg)

![Thank you to @kirangp and to Android and iOS players](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/c4201f5b2659c427e6a72e995dc169d07bf1c3ac/docs/screenshots/releases/v1.2.0/v1-2-0-release-05-thank-you.jpg)

![Code shipped since v1.1.0: 4 pull requests, 81 files, 4,697 lines added and 637 removed](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/c4201f5b2659c427e6a72e995dc169d07bf1c3ac/docs/screenshots/releases/v1.2.0/v1-2-0-release-06-code-shipped.jpg)

---

## [v1.2.0] - 2026-12-01

### Added

- The v1.2.0 release report has its own page on the site, at /releases/v1.2.0/

### Changed

- The Decks screen and the deck builder now do their card-pool work in one background worker, so scrolling, searching and editing a deck no longer stall the screen.

### Fixed

- The Android and iOS apps start again: since v1.1.0's stats sync learned to follow the app coming to the front, they stopped before the first screen with "App.then() is not implemented" (thanks @kirangp for the iOS report).

### Special thanks

- @kirangp reported the iOS app stopping at launch, on #1085.
