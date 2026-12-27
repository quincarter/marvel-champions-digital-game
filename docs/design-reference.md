# Design reference: where the designs are and how to use them

All of the game's designs are in their own repo, [MC-digital-design](https://github.com/quincarter/MC-digital-design), as pictures, playable prototypes, animation notes and videos. **Start with its [README](https://github.com/quincarter/MC-digital-design#readme)**, which says what to look at for each job and which drawing wins when two disagree. Clone it beside this repo with `gh repo clone quincarter/MC-digital-design`.

| Folder there                                                                                | What it is                                                                                                                       |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| [`table-layouts/`](https://github.com/quincarter/MC-digital-design/tree/main/table-layouts) | The new Playmat and Face-off table layouts (#659): every size, every animation with its timing and still frames, the build notes |
| [`game-screens/`](https://github.com/quincarter/MC-digital-design/tree/main/game-screens)   | The first designs of the whole game: one picture for each screen, the canvases, the villain phase redesign, statistics           |

**The code wins over a drawing**, unless the task is to make the game match it.

## Names used in this repo's notes and comments

| Written here                                                                                                                      | In MC-digital-design                                                                                                                                                                    |
| --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Marvel Champions game screens/`                                                                                                  | `game-screens/canvases/`                                                                                                                                                                |
| `artifacts/design-screenshots/individual/<canvas>.dc/`, `docs/design-renders/`                                                    | `game-screens/screens/<canvas>/`                                                                                                                                                        |
| `artifacts/design-screenshots/villain-phase/`                                                                                     | `game-screens/villain-phase/`                                                                                                                                                           |
| `D01` to `D14`, `P01` to `P17`                                                                                                    | `game-screens/screens/screens-desktop/`, `screens-phone/`                                                                                                                               |
| `L01`, `L02`, `T-P01`, `T-P02`, `L05` to `L08`                                                                                    | `game-screens/screens/screens-tablet/`, where they are `T01` to `T08`, in this order                                                                                                    |
| `C00b` to `C12`, sometimes with a box number in front                                                                             | The desktop and tablet number: `D-C08` in `campaign-desktop/`, `T-C08` in `campaign-tablet/`. `campaign-phone/` numbers its screens differently from `C05b` on, so go by the name there |
| "Design tile NN" in campaign code                                                                                                 | The picture that starts with `NN-` in `campaign-phone/`                                                                                                                                 |
| `D01` to `D03`, `T01` to `T03`, `P01` to `P07` in guided mode code (`guide-*`, `hold-on.ts`, `how-to-win.ts`, `round-debrief.ts`) | `guided-desktop/`, `guided-tablet/`, `guided-phone/`, not the main screens                                                                                                              |
| `B1`, `B2`, `S1`, `TB1` to `TB3` and the villain phase `D1` to `D3`, `T1` to `T3`, `P1` to `P4`                                   | `game-screens/villain-phase/`, listed in its README. **These replace `D11`, `P09` and `L02`**                                                                                           |
| `Screens…_NN.png`, `Board…_NN.png`, `Components_NN.png`                                                                           | See the next table: **the tile number is not the screen number**                                                                                                                        |

There is no D07: the table itself is `screens/board-long-table/`.

The numbered tiles were slices of a whole canvas, each running into the next:

| Tiles                                           | Screens on them                                                                                                                                           |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ScreensDesktop_`                               | 00-01 D01 · 01-02 D02 · 02-03 D03 · 03-04 D04 · 04-05 D05 · 05-06 D06 · 06-07 D08 · 07-08 D09 · 08-09 D10 · 09-10 D11 · 10-11 D12 · 11-12 D13 · 12-13 D14 |
| `ScreensPhone_`                                 | 00 P01 to P04 · 00-01 P05 to P07 · 01-02 P08 to P11 · 02-03 P12 to P14 · 03-04 P15 to P17                                                                 |
| `ScreensTablet_`                                | 00 T01 · 00-01 T02 · 01-02 T03 and T04 · 02-03 T05 · 03-04 T06 · 04-05 T07 · 05 T08                                                                       |
| `BoardLongTable_`, `BoardPhone_`, `Components_` | The one picture in `board-long-table/`, `board-phone/` or `components/`                                                                                   |

## How a screen workstream uses this

1. **Look before building.** Open the pictures of every canvas that draws the screen (desktop, tablet _and_ phone). Write down the composition in words in the view-model or layout file's header comment: which grounds (void / ink / paper / parchment / card), how the space is split, what is fixed vs. scrolling, where the one red action sits, what's dashed. That paragraph is the spec the layout function implements; `tokens.ts` already carries the palette, type roles and border weights.
2. **Content comes from `@mc/content`**, never from the mock's placeholder text (see `phase4-screen-gaps.md` §5).
3. **Prove it side by side.** Run the client (Vite from Bash on a free port) and screenshot the built screen at desktop (1440×900), tablet (1024×768 and 768×1024) and phone (390×844) beside the matching picture. Fix what differs in composition, grounds, hierarchy and density. Put the screenshots in the scratchpad and name them in the report — a workstream isn't "landed" until this comparison has been done and the remaining differences are written down.
4. Layout tests still assert no-overlap at those sizes; the screenshot pass is on top of them, not instead of them.
