# Panel-screen benchmark

`scripts/bench-panels.mjs` measures what a text-panel screen costs while nothing happens and while it is scrolled and
tapped, so a change to how panels are routed (a Lit router) or to when the Phaser loop runs can be compared with a
baseline taken before it.

## Run it

```sh
pnpm assets:fetch && pnpm packs:fetch      # a fresh worktree lacks art and community packs
node scripts/bench-panels.mjs --profile desktop --out artifacts/bench/desktop.json
node scripts/bench-panels.mjs --profile phone   --out artifacts/bench/phone.json --no-build
```

Options: `--profile desktop|phone`, `--screens title,decks,deck-builder,seats,pause`, `--idle <s>` (default 60),
`--active <s>` (default 10), `--out <json>`, `--port <n>` (default 5196), `--no-build` (reuse `packages/client/dist-e2e`),
`--headed`. Take the rig's e2e lock (`%TEMP%\mc-e2e.lock`) first; a parallel run skews the numbers.

The script builds the **e2e build** (`vite build --mode e2e`: the production bundle with the `?screen=` jumps and `__mc*`
hooks, the only build that can open a screen directly) and serves it with `vite preview`. Use the same build mode every
run. Each screen opens in a fresh context, waits 3 s for its entrance, idles, then runs the scroll-and-tap drive.

- **Desktop:** Chromium 1920x1080, scale 1, WebGL on the real GPU through Direct3D (`--use-angle=d3d11`, the flags the
  e2e config uses on Windows; the report's `renderer` names the GPU, so check it is not SwiftShader).
- **Phone:** 412x924, scale 2.625, touch, 4x CPU throttling (`Emulation.setCPUThrottlingRate`).
- **Drive:** per 250 ms step, a hover sweep, a wheel scroll and a click at (4, 4) on desktop; a touch scroll gesture
  and a tap at (4, 4) on the phone. The tap hits an inert corner on purpose, so the run never navigates away; it measures
  input handling, not what a button does.

## What each number means

| Field                                         | Meaning                                                                                                                                                                                        |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rafPerSec`                                   | `requestAnimationFrame` callbacks per second (a wrapper injected before the app runs). The loop's own tick rate: 60 while Phaser's loop runs, ideally 0 when only panels are up.               |
| `phaserFramesPerSec`                          | Frames Phaser actually drew (`game.events` `postrender`). The app already skips a draw identical to the last (`ui/idle-render.ts`), so this sits near 2/s idle even when rAF is 60.            |
| `mainThreadBusyPct`, `scriptPct`, `layoutPct` | CDP `Performance.getMetrics` `TaskDuration` / `ScriptDuration` / `LayoutDuration` over the phase, as a percent of wall time (one thread).                                                      |
| `longTasks`, `longTaskMs`                     | `PerformanceObserver` `longtask` entries (over 50 ms) in the phase, and their total duration.                                                                                                  |
| `cpuPctOfOneCore`                             | CPU time of each Chromium process type (`renderer`, `GPU`, `browser`, ...) over the phase from `SystemInfo.getProcessInfo`, where 100 is one full core. Summed across all processes of a type. |
| `jsHeapUsedMB`, `jsHeapTotalMB`, `domNodes`   | End-of-phase JS heap and DOM node count.                                                                                                                                                       |
| `sceneActiveMs`, `interactiveMs`              | Time from navigation to the screen's scene being active, and to two further animation frames after that (cold load, including the boot).                                                       |
| `switch.ms`                                   | A click on Title's Decks control to the Decks scene being active plus two frames, inside one page (no reload). Null if the control was not found.                                              |

## Not measured

- **GPU memory:** CDP exposes no per-process GPU memory. Sample the GPU process by hand (Task Manager, or
  `Get-Counter "\GPU Process Memory(*)\Dedicated Usage"`) during an idle run if it matters.
- **Pixel and Tauri runs:** to be added by hand. For a Pixel, use `chrome://inspect` against the phone with the same screens
  (`?screen=` jumps need the e2e build) and record idle frame rate and battery drain; for Tauri, attach through the
  WebView2 debug port (see the repo's Tauri driving notes) and run the same script against that endpoint.
- The Pause screen's game board sits behind the overlay, so its numbers include the live board's loop.

## Baselines

`panels-baseline-<date>.json` holds one run per profile (`desktop`, `phone`), taken on `main` before the routing rewrite.
