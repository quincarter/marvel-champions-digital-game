# Panel-screen benchmark

`scripts/bench-panels.mjs` measures what a text-panel screen costs while nothing happens and while a fixed amount of
scrolling, hovering and tapping is done on it, so a change to how panels are routed (a Lit router) or to when the
Phaser loop runs can be compared with a baseline taken before it.

## Run it

```sh
pnpm assets:fetch && pnpm packs:fetch      # a fresh worktree lacks art and community packs
node scripts/bench-panels.mjs --profile desktop --out artifacts/bench/desktop.json
node scripts/bench-panels.mjs --profile phone   --out artifacts/bench/phone.json --no-build
node scripts/bench-panels.mjs --profile desktop --loopsleep off   # the awake-loop comparison, same build
```

Options: `--profile desktop|phone`, `--screens title,decks,deck-builder,seats,pause`, `--idle <s>` (default 60),
`--steps <n>` (default 40), `--loopsleep on|off|none` (default on), `--repeat <n>`, `--out <json>`, `--port <n>`
(default 5196), `--no-build`, `--no-lock`, `--headed`.

The Phaser table has its own screens, run only when named: `board` (an ordinary turn), `board-crowded` and
`board-drones` (many cards in play). Run them before and after a Phaser upgrade or a change to how the table draws, once
as the game runs and once with `--redraw always`, which draws every frame and so shows what one full frame costs:

```sh
node scripts/bench-panels.mjs --screens board,board-crowded,board-drones --idle 20 --repeat 3
node scripts/bench-panels.mjs --screens board,board-crowded,board-drones --idle 20 --repeat 3 --redraw always --no-build
```

A desktop GPU hides the cost of extra draw calls and of filling more pixels. `--gl swiftshader` draws on the CPU instead,
so a change in either shows in the GPU process's CPU time and the frame rate. It ranks two builds; it is not a phone's
speed.

What the script does for you:

- **Its own build.** `vite build --mode e2e --outDir dist-bench`: the production bundle with the `?screen=` jumps and
  `__mc*` hooks (the only build that can open a screen directly), in a folder the e2e suite never serves. It serves that
  folder with `vite preview` on its own port and checks the server is up, still alive before each run, and serving the
  build that is on disk. A production build has no screen jumps, so there is no production-equivalent profile of this
  script; compare against the same e2e build with `--loopsleep` as the variable.
- **The rig's e2e lock.** It takes `%TEMP%\mc-e2e.lock` (waiting, 30 s polls, while another run holds it) and releases it
  on exit, error or signal. Do not run other load while it runs. `--no-lock` skips it.
- **A fresh browser per screen** (a new profile and a new set of browser processes), so no screen inherits another's
  caches or leftovers.
- **Loop sleep.** `--loopsleep on|off` adds `loopsleep=on|off` to every URL: the e2e build keeps the Phaser loop awake
  unless it is `on`. The report records what was asked (`options.loopsleepRequested`) and what was seen
  (`loopSleepObserved`, per screen and overall: `sleeping` when idle Phaser ticks are under 10/s, else `running`). On a
  build without loop sleep the parameter is ignored and the observed state is `running`.
- **Provenance.** `provenance` records the checkout's commit and whether tracked files are dirty, when and at which commit
  the build was made, whether the build was reused (`--no-build`) and whether it matches this checkout
  (`buildMatchesCheckout`), the build mode and flags, the served build id, the browser launch flags, node, the machine,
  and `options` (idle seconds, steps, repeat count). Only a run with a clean checkout and `buildMatchesCheckout: true`
  is a comparable baseline.

Profiles: **desktop** is Chromium 1920x1080 on the GPU through Direct3D (`--use-angle=d3d11`, the e2e config's Windows
flags; check `renderer` names the GPU, not SwiftShader). **phone** is 412x924, scale 2.625, touch, 4x CPU throttling.
That throttle simulates main-thread pressure; renderer CPU % under it includes the throttle's own spinning, so it is not
device CPU or battery use. Treat the phone CPU columns as relative.

## The work done

Each screen: open, wait until ready, wait 3 s for its entrance, idle `--idle` seconds, then `--steps` steps. The work is
fixed (a slower build takes longer, it does not do less). A step is: a hover over the next on-screen control (desktop;
controls come from the screen's published stops), a scroll gesture at the middle of the page (four down, four up, 400 px
each), a 100 ms pause, and every fourth step a press on the screen's toggle control (Decks: Filters; Deck builder: the
Ally filter; Seats: the Aggression chip; Pause: the Exhausted keyword; always an even count, so it ends as it began).
Title has no scroller and no toggle, so it only hovers. The report's `active.work` says what actually happened (steps,
hovers, scrolls, how many scrolls moved a real scroller and by how many px, taps done and missed), `stepMsP50/P95` is the
per-step latency, and `sceneUnchanged` shows the run never navigated away.

## What each number means

| Field                                         | Meaning                                                                                                                                                                                                                                                                                                                                                                  |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `globalRafCallbacksPerSec`                    | Every `requestAnimationFrame` callback on the page (a wrapper injected before the app runs): Phaser's, Lit's, anything else.                                                                                                                                                                                                                                             |
| `phaserLoopTicksPerSec`                       | Phaser's own loop ticks (`game.events` `step`). 60 while the loop runs; a sleeping loop with a heartbeat is low, not necessarily 0.                                                                                                                                                                                                                                      |
| `phaserDrawsPerSec`                           | Frames Phaser actually drew (`postrender`). The app already skips a draw identical to the last (`ui/idle-render.ts`), so this is near 2/s idle even when the loop ticks at 60.                                                                                                                                                                                           |
| `mainThreadBusyPct`, `scriptPct`, `layoutPct` | CDP `Performance.getMetrics` `TaskDuration` / `ScriptDuration` / `LayoutDuration` over the phase, as a percent of wall time (one thread).                                                                                                                                                                                                                                |
| `longTasks`, `longTaskMs`                     | `PerformanceObserver` `longtask` entries (over 50 ms) in the phase, and their total duration.                                                                                                                                                                                                                                                                            |
| `cpuPctOfOneCore`, `processChurn`, `cpuValid` | CPU time of each process type (`renderer`, `GPU`, `browser`, ...) over the phase, from `SystemInfo.getProcessInfo`, differenced per process id (100 = one core). A process that started or ended inside the window is counted in `processChurn` and not summed; churn in the renderer or GPU, or a negative delta, sets `cpuValid` false and the table prints `invalid`. |
| `jsHeapUsedMB`, `jsHeapTotalMB`, `domNodes`   | End-of-phase JS heap and DOM node count.                                                                                                                                                                                                                                                                                                                                 |
| `frames`                                      | The frames Phaser drew in the phase: JavaScript time per draw (`drawMsP50/P95`), GPU time per draw where the browser offers timer queries (`gpuMsP50/P95`, over `gpuTimed` frames), WebGL draw calls per frame, and texture uploads in all.                                                                                                                              |
| `sceneActiveMs`, `readyMs`                    | Navigation to the scene being active, and to it being ready: active, with at least one enabled published control (`__mcFocusRoutes`) that has a size, and the same control list on two reads 150 ms apart.                                                                                                                                                               |
| `switch`                                      | A real press on Title's Decks control to Decks being active (`sceneActiveMs`) and ready (`readyMs`), in one page with no reload. `ok: false` with an `error` if it could not be measured, and the script then exits non-zero.                                                                                                                                            |

`renderer` is read from the game's own WebGL context; the script opens no extra context.

## Not measured

- **GPU memory:** CDP exposes no per-process figure. Sample the GPU process by hand (Task Manager, or
  `Get-Counter "\GPU Process Memory(*)\Dedicated Usage"`) during an idle run if it matters.
- **Pixel and Tauri runs:** to be added by hand. For a Pixel, use `chrome://inspect` against the phone with the same
  screens (`?screen=` jumps need the e2e build) and record idle frame rate and battery drain; for Tauri, attach through
  the WebView2 debug port and run the same sequences.
- The Pause screen's game board sits behind the overlay, so its numbers include the live board's loop.

## Phaser 4.2.1 and 4.3 (2026-12-12)

Three builds of the same code, two runs each, in the order old, new, off, off, new, old. Every frame drawn
(`--redraw always`), idle, `--gl swiftshader`, so the drawing is the limit:

| Table                                 | 4.2.1       | 4.3         | 4.3, `sdfShapes: false` |
| ------------------------------------- | ----------- | ----------- | ----------------------- |
| `board`, frames per second            | 28.9 / 31.0 | 21.2 / 22.8 | 35.9 / 36.5             |
| `board-crowded`, frames per second    | 25.3 / 27.8 | 13.4 / 19.9 | 33.4 / 32.0             |
| `board-drones`, frames per second     | 30.2 / 29.7 | 14.4 / 23.4 | 36.5 / 36.8             |
| `board-crowded`, draw calls per frame | 185         | 255         | 185                     |

On the PC's GPU every build held 60 frames per second on the desktop profile, and on the phone profile too. JavaScript
time per frame there moved more between two runs of one build than between builds, so it ranks nothing. The game sets
`sdfShapes: false` (`packages/client/src/main.ts`). No real phone was measured.

## Baselines

`panels-baseline-<date>.json` holds one run per profile (`desktop`, `phone`), taken on `main` before the routing rewrite.

# Table benchmark

`scripts/bench-table.mjs` measures the Phaser table on a server that is already running with the test hooks: the dev
server, or `vite build --mode e2e --outDir dist-bench` served by `vite preview`, which answers the `/src/` imports the
script makes. A plain `vite build` serves neither. It takes the rig's e2e lock as `bench-panels.mjs` does (`--no-lock`
when nothing else runs).

```sh
node scripts/bench-table.mjs --port 5173 --layout classic --size 1440x900
node scripts/bench-table.mjs --port 5173 --only tab,resize --throttle 4 --profile artifacts/bench/tab.cpuprofile
node scripts/bench-table.mjs --port 5173 --verify --only verify
```

- It prints, for each piece of work, how often the table was rebuilt, script time, frame times, draw calls and texture
  uploads, and for repeated work (resizes, layout switches, sheets, games) what was still held afterwards: objects,
  textures, listeners, tweens, timers and heap.
- `--layout` takes any id in the app's list (`src/table-layouts/index.ts`); `--size`, `--card-size`, `--dark` and
  `--players-fixture` (the `?screen=board` query) set up the table, and `--guide full` turns the guided mode on. `--only` runs the labels containing any of its parts.
- `--verify` presses through the focus route and, after every step that did not rebuild the table, draws it again in full
  and compares the two display lists (kinds, positions, text, alpha, depth, press areas). Run it after changing what a
  draw reads of keyboard or pad focus (`view/focus-redraw.ts`).
- It runs headless on the GPU with sound muted. Compare only runs from one machine under the same load.

# The Linux app's web view (2027-01-01)

A player's 4K60 TV stuttered on Bazzite with the Playmat and Face-off tables. The same crowded table drawn every frame
for three seconds, `WebKitGTK` 2.52.6 in WSL, one window per run:

| Table, window, Couch mode | `WEBKIT_DISABLE_DMABUF_RENDERER=1` (the app's default) | `WEBKIT_DMABUF_RENDERER_FORCE_SHM=1` |
| ------------------------- | ------------------------------------------------------ | ------------------------------------ |
| Playmat, 1280x720, off    | 62 fps                                                 | 62 fps                               |
| Playmat, 1920x1080, off   | 35 fps                                                 |                                      |
| Playmat, 2560x1440, off   | 29 fps                                                 |                                      |
| Playmat, 3840x2160, off   | 5 fps                                                  |                                      |
| Playmat, 3840x2160, 250%  | 13 and 8 fps                                           | 20 and 20 fps                        |
| Face-off, 3840x2160, 250% | 14 fps                                                 | 28 fps                               |
| Classic, 3840x2160, 250%  | 9 fps                                                  |                                      |

Chromium on the same PC held 60 fps at 3840x2160. So the number of pixels in the window is what costs, whichever table
is drawn and with or without Couch mode. Classic hides it, because a table where nothing moves is hardly drawn at all
(`ui/idle-render.ts`), and the newer tables move more.

WSL has no DMA-BUF path, so Settings > Hardware acceleration in the Linux app, which turns that path on, can't be
measured there, and these numbers are not those of a PC running Linux. Settings > Performance test
(`scenes/performance-test.ts`) is for that: it runs in the app itself, with a controller too.

The same test on the owner's Bazzite PC (Radeon RX 9070 XT, 3840x2160 at 60 Hz, Couch mode 250%, WebKit 2.50.4,
2027-01-01), with Hardware acceleration off and on. It starts on since then:

| Table                   | Off, frames a second | Off, longest frame | On, frames a second | On, longest frame |
| ----------------------- | -------------------- | ------------------ | ------------------- | ----------------- |
| Playmat                 | 17                   | 61 ms              | 60                  | 28 ms             |
| Playmat, Couch mode off | 17                   | 64 ms              | 60                  | 18 ms             |
| Classic                 | 19                   | 71 ms              | 60                  | 18 ms             |
| Face-off                | 17                   | 65 ms              | 60                  | 19 ms             |
