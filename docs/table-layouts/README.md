# The new table layouts: designs, prototypes and animations

Everything drawn for the two new table layouts, **Playmat** and **Face-off** (issue
[#659](https://github.com/quincarter/marvel-champions-digital-game/issues/659)), as plain files. You need no design tool and no account.
Nothing here ships with the game.

- **Playmat:** cards lie on a villain mat and a hero mat, which roll out at the start of a game.
- **Face-off:** the hero fills one side, the villain the other, and the cards lie between them.
- **Classic** is today's table. It stays, and is the default.

**The code wins.** Both layouts are being built from these drawings. Where the game and a drawing differ, follow the game, unless the task
is to make it match. The drawings show places, order, looks and timing. Card positions in them are written by hand and are not worth
copying, and the numbers in play are examples.

## What to look at for which job

| Job                                         | Start with                                                                                                                                               |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Build or fix an animation                   | [animations.md](animations.md): what happens, timing, easing, sounds and still frames in order. Exact keyframes are in `animations/data/`                |
| Place things on the table                   | [screens/playmat](screens/playmat/) and [screens/faceoff](screens/faceoff/), every size. Then [build-notes.md](build-notes.md) for the rules behind them |
| Phones                                      | [screens/crowd](screens/crowd/) (only the files that start with `Mix`), then the `-phone` and `-se` pictures of any page                                 |
| The villain phase                           | [screens/villain](screens/villain/), numbered in the order they come, then "The villain phase" in [animations.md](animations.md)                         |
| A full play area, or scrolling rows         | [screens/stress](screens/stress/) and "A very full play area" in [build-notes.md](build-notes.md)                                                        |
| Something from a campaign or a special hero | The page list below, then "What each campaign adds" in [parity-list.md](parity-list.md)                                                                  |
| Keyboard and controller                     | [screens/keys](screens/keys/), above all `Controls-list`                                                                                                 |
| Check that a layout is complete             | [parity-list.md](parity-list.md): everything today's table does                                                                                          |
| Understand how the work is split            | [build-plan.md](build-plan.md)                                                                                                                           |

## What is in this folder

| Path                             | What it is                                                                              |
| -------------------------------- | --------------------------------------------------------------------------------------- |
| [animations.md](animations.md)   | Every animation in words, with a table of what moves when                               |
| `animations/`                    | One strip of still frames for each animation and layout, the time printed on each frame |
| `animations/data/`               | The same animations as JSON: every keyframe, delay, duration and easing                 |
| `screens/`                       | 591 pictures, one folder for each page                                                  |
| `prototypes/`                    | The playable drawings. Open [prototypes/index.html](prototypes/index.html) in a browser |
| `videos/`                        | Screen recordings of longer flows, without sound                                        |
| [build-notes.md](build-notes.md) | The decisions and rules                                                                 |
| [parity-list.md](parity-list.md) | What today's table does and the new ones must keep                                      |
| [build-plan.md](build-plan.md)   | How the layouts are split so that each is easy to remove                                |

If you can't open a browser or a video, `animations.md`, `animations/` and `screens/` cover everything.

## Pages and where each one stands

"Agreed" means the owner saw it and said yes, on its own or with the whole set. "Proposal agreed" means the owner said yes to the idea in
[parity-list.md](parity-list.md) before it was drawn, and has not commented on the drawing. "No word back" means it was drawn at the owner's request and is being built from, but the owner has not
commented on that drawing, so ask before treating a detail as settled. "Replaced" means don't build it. As of December 27, 2026.

| Page                                                     | What it shows                                                                                  | Status                                                                                                |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| [Playmats and roll-out](screens/start/)                  | The first roll-out, and the first sketch of the layout picker                                  | Agreed. The picker sketch is replaced by "Getting to the view settings"                               |
| [Setting the table](screens/setup/)                      | Setting the table, one card at a time, and the mulligan                                        | No word back                                                                                          |
| [Changing form](screens/form/)                           | Hero to alter-ego, Ant-Man, Spectrum, Vision                                                   | No word back                                                                                          |
| [Notes on hand cards](screens/notes/)                    | Notes such as "Not an action" on hand cards, and the switch that hides them                    | No word back                                                                                          |
| [Heroes with extra decks](screens/decks/)                | Elektra, Doctor Strange, Storm, Hercules, Daredevil                                            | Proposal agreed                                                                                       |
| [Deadpool's games](screens/pool/)                        | Tic-Tac-Toe and Rock, Paper, Scissors                                                          | Proposal agreed: they keep the scenes the game has today                                              |
| [Campaign cards and team-ups](screens/extra/)            | Permanent campaign cards, the prison, the Gauntlet, team-ups                                   | Proposal agreed                                                                                       |
| [Galaxy's Most Wanted](screens/galaxy/)                  | Nebula's ship, the Collection, the museum                                                      | Proposal agreed                                                                                       |
| [Every campaign, part 1](screens/boxa/)                  | One special piece from each campaign box, part 1                                               | Proposal agreed                                                                                       |
| [Every campaign, part 2](screens/boxb/)                  | One special piece from each campaign box, part 2                                               | Proposal agreed                                                                                       |
| [Many villains](screens/foes/)                           | Wrecking Crew, Sinister Six, Tower Defense                                                     | Proposal agreed                                                                                       |
| [Schemes on the left or right](screens/side/)            | Playmat only: the left or right option, at five sizes, also with the villain phase open        | Agreed: left is the default                                                                           |
| [More on the table](screens/more/)                       | Teammates, attachments, large cards, sorting, the last villain phase                           | Proposal agreed                                                                                       |
| [A very full play area](screens/stress/)                 | 25 cards in play, stacks, two rows, scrolling, the sheet with every card                       | No word back                                                                                          |
| [Playing online and replays](screens/online/)            | Whose turn, ready check, requests, chat, host leaving, replays                                 | Agreed                                                                                                |
| [Getting to the view settings](screens/view/)            | The Table view panel, its three ways in, your own picture, mats to unlock, and changing layout | Agreed, except how mats unlock and that your own picture stays on your device: no word back           |
| [Keyboard and controller](screens/keys/)                 | What every key and button does on the new views, focus rings, zones                            | Agreed. The new shortcuts (Shift+V, LT + View, Select on a stack) have no word back                   |
| [Attacks and events](screens/actions/)                   | Attack, thwart and event cards flying to their targets                                         | Agreed                                                                                                |
| [Choosers](screens/choosers/)                            | Picking targets, a defender, a character, a reaction                                           | Agreed for phones. On desktop, "who defends" is replaced by the side panel in "Villain phase and log" |
| [Villain phase and log](screens/villain/)                | The whole villain phase, driven step by step, plus the log and the recap                       | Agreed: side panel on desktop and tablet sideways, dock on phones and tablet upright                  |
| [Banter in battle](screens/talk/)                        | Hero and villain lines, in one-off games and campaigns                                         | Agreed                                                                                                |
| [Campaign issue, start to finish](screens/campaign/)     | Map, briefing, roll-out, mission guide, battle, aftermath, and a loss                          | Agreed                                                                                                |
| [Inspect](screens/inspect/)                              | A card opened large, with its rules help                                                       | Agreed                                                                                                |
| [Crowded phone: stacks, fans, scrolling](screens/crowd/) | Three ways to fit a crowded phone                                                              | **Mix is agreed.** Stacks and Rows are replaced by Mix: don't build them                              |
| [Playmat: in play](screens/playmatplay/)                 | Still drawings of a turn: paying, targets, reading a card, alter-ego, teammates                | Agreed. The desktop boost picture (`Playmat-play-boost-desktop`) is replaced by the side panel        |
| [Face-off: in play](screens/faceoffplay/)                | The same, on Face-off                                                                          | Agreed. The desktop boost picture (`Faceoff-play-boost-desktop`) is replaced by the side panel        |
| [Playmat: every size](screens/playmat/)                  | Where everything sits, from iPhone SE to desktop                                               | Agreed                                                                                                |
| [Face-off: every size](screens/faceoff/)                 | Where everything sits, from iPhone SE to desktop                                               | Agreed                                                                                                |

Not drawn: guided lessons (they keep today's look and ask the layout where things are), and Epic and Competitive games (they stay on Classic at
first).

When two drawings disagree, the press-to-play page is newer than the still one.

### File names

`<layout>-<page>-<size>--<tab or step>.webp`, for example `Faceoff-boxa-phone--bell.webp`.

| Size in the name | Screen                                           |
| ---------------- | ------------------------------------------------ |
| `desktop`        | 1440 x 900                                       |
| `tablet`         | tablet held sideways                             |
| `tablet-tall`    | tablet held upright                              |
| `phone`, `pixel` | 412 x 924                                        |
| `promax`         | iPhone Pro Max. `promax-side` is held sideways   |
| `se`             | iPhone SE, 375 x 667. `se-side` is held sideways |

Many pictures have a light bar at the top with tabs or buttons. It belongs to the drawing, for changing the example, and is not part of the table.

## Playing a prototype

Open `prototypes/index.html` from disk, with no server. Or open one directly:

```text
prototypes/play.html?board=Playmat-foes-desktop          one drawing
  &do=way:six&do=vil:27095                               opens a tab, then presses a control
  &speed=0.25                                            slow motion
  &at=700                                                freezes the last press at 700 ms
  &manual                                                the villain phase waits for you at every step
```

A control's name is its `data-v` or `data-do` attribute. To record frames from a script, open the page with Playwright, call
`press("vil:27095")`, pause what `document.getAnimations()` returns and set each `currentTime`. `window.animLog` then lists every animation of
that press.

The prototypes are drawings: `table.js` draws one fixed situation at a time and knows no rules. Don't copy code from it into the game.
