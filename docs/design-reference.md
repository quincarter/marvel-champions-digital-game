# Design reference: where the designs are and how to use them

All of the game's designs are in their own repo, [MC-digital-design](https://github.com/quincarter/MC-digital-design), as pictures, playable prototypes, animation notes and videos. **Start with its [README](https://github.com/quincarter/MC-digital-design#readme)**, which says what to look at for each job and which drawing wins when two disagree. Clone it beside this repo with `gh repo clone quincarter/MC-digital-design`.

| Folder there                                                                                | What it is                                                                                                                       |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| [`table-layouts/`](https://github.com/quincarter/MC-digital-design/tree/main/table-layouts) | The new Playmat and Face-off table layouts (#659): every size, every animation with its timing and still frames, the build notes |
| [`game-screens/`](https://github.com/quincarter/MC-digital-design/tree/main/game-screens)   | The first designs of the whole game: one picture for each screen, the canvases, the villain phase redesign, statistics           |

**The code wins over a drawing**, unless the task is to make the game match it.

## Names used in this repo's notes and comments

| Written here                                                                   | In MC-digital-design                                                                       |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| `Marvel Champions game screens/`                                               | `game-screens/canvases/`                                                                   |
| `artifacts/design-screenshots/individual/<canvas>.dc/`, `docs/design-renders/` | `game-screens/screens/<canvas>/`                                                           |
| `artifacts/design-screenshots/villain-phase/`                                  | `game-screens/villain-phase/`                                                              |
| `D01` to `D14`, `P01` to `P17`                                                 | `game-screens/screens/screens-desktop/`, `screens-phone/`                                  |
| `L01` to `L08`, `T-P01`, `T-P02`                                               | `game-screens/screens/screens-tablet/`, where they are `T01` to `T08`                      |
| `ScreensDesktop_NN.png` and the other numbered tiles                           | The same canvas's folder in `game-screens/screens/`, which has one picture for each screen |

## How a screen workstream uses this

1. **Look before building.** Open the pictures of every canvas that draws the screen (desktop, tablet _and_ phone). Write down the composition in words in the view-model or layout file's header comment: which grounds (void / ink / paper / parchment / card), how the space is split, what is fixed vs. scrolling, where the one red action sits, what's dashed. That paragraph is the spec the layout function implements; `tokens.ts` already carries the palette, type roles and border weights.
2. **Content comes from `@mc/content`**, never from the mock's placeholder text (see `phase4-screen-gaps.md` §5).
3. **Prove it side by side.** Run the client (Vite from Bash on a free port) and screenshot the built screen at desktop (1440×900), tablet (1024×768 and 768×1024) and phone (390×844) beside the matching picture. Fix what differs in composition, grounds, hierarchy and density. Put the screenshots in the scratchpad and name them in the report — a workstream isn't "landed" until this comparison has been done and the remaining differences are written down.
4. Layout tests still assert no-overlap at those sizes; the screenshot pass is on top of them, not instead of them.
