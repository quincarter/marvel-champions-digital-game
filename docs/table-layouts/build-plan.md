# New table layouts: how to build them so they are easy to remove

One shared table with small plug-in layouts keeps duplication low, and deleting a layout is then a small, contained change. This is the plan as it was agreed before the build started. For how it was really built, read `packages/client/src/table-layouts/`.

## What is decided

- Build both Playmat and Face-off. Classic stays, and is the default.
- Crowded phones use Mix: schemes and minions stay spread out, while upgrades, supports and environments stack and fan out.
- Settings gets a refreshed look with tabs.
- Every layout works fully with a keyboard and a controller.

The drawings are in [this folder](README.md), for [issue 659](https://github.com/quincarter/marvel-champions-digital-game/issues/659).

## What is shared and what belongs to one layout

A layout only answers where things sit and what is behind them. Everything a player does stays in the shared table.

| Piece           | What it holds                                                                                                                                                     | Can it be deleted? |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| Shared table    | Cards, hand, targeting, paying, undo, log, Inspect, villain phase, banter, spotlights, attack and event animations, hover zoom, keyboard, controller, multiplayer | No                 |
| List of layouts | One line for each layout                                                                                                                                          | No                 |
| Classic         | Where today's zones sit. The default, always there                                                                                                                | No                 |
| Playmat         | Where its zones sit, mats and the roll-out, its own tests                                                                                                         | Yes, on its own    |
| Face-off        | Where its zones sit, hero and villain side art, its own tests                                                                                                     | Yes, on its own    |

The game is already close to this shape:

- **Positions:** one function, `boardLayout` in `view/layout.ts`, returns a rectangle for each zone, and the drawing code fills those rectangles. Each layout becomes another function with the same answer.
- **Animations, focus and hover:** these already work from where each card was drawn, so they follow the cards in any layout.
- **Backgrounds:** the table already has a hook that draws scenery under the cards. Mats and side art use it.

The phone card tiles and the fanning stacks are used by both new layouts, so they are written once and shared by the two. They go only if both layouts go.

## What makes a layout easy to remove

Removing one means deleting its folder and its line in the list.

1. **One folder each.** Layout code, art references and tests live together.
2. **No outside mentions.** An automatic check fails if any other file names Playmat or Face-off. Shared code asks what a layout can do, never which one it is.
3. **Saved choices are safe.** Settings already ignores a saved value it does not know. A player who had picked a removed layout gets Classic.
4. **The picker follows the list.** With only Classic left, the Table view button, menu row and settings section hide themselves.
5. **Loaded only when picked.** Classic players do not download the new layouts or mats.
6. **Removal is rehearsed.** Before release, each layout is deleted on a throwaway branch to prove that the game still builds and passes its tests.

## The refreshed Settings panel

The Settings refresh should be its own change, so it stays even if the new layouts are removed.

|             | Today                                                                     | New design                                                                    |
| ----------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Tabs        | Game, Cards, Display, Sound, Guide, More. Phones fold Sound into Display. | The same six, on phones too                                                   |
| Desktop     | A full screen with one narrow column                                      | A framed panel over the dimmed table, with a cream page under black tabs      |
| Display tab | Window, screen and motion settings                                        | Table view comes first: layout, playmat, Match my hero, Roll out at the start |

The drawing shows only a sample of rows. Every setting that exists today stays, and so does the search. The Table view section comes from the list of layouts, so it leaves with them.

## Build order and risks

Each step is a separate pull request, and Classic looks the same after every one.

1. Prepare the shared table, with no visible change.
2. Refresh Settings.
3. Add Table view: the button, the menu row and the settings section. It stays hidden until a second layout exists.
4. Playmat on desktop and tablet, with the mats and the roll-out.
5. Playmat on phones, with Mix.
6. Face-off on desktop and tablet.
7. Face-off on phones, reusing Mix.

The risky part is step 1. About 55 places in 20 files ask whether the table has tabs, and many of them really mean "is this a small screen". The new phone layouts are small screens without tabs, so those two questions have to be separated first. A before-and-after test of every Classic position, at each screen size, guards that step.

The guided lessons also need a check, because on phones they point players to tabs that the new layouts do not have.
