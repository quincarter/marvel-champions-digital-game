import { defineConfig, devices } from "@playwright/test";

/**
 * The guided-mode e2e suite (`docs/guided-mode.md` §4 G11): a small, fast, deterministic regression net so the
 * tutorial flow can't silently break.
 *
 * It runs against the **e2e build** (`pnpm build:e2e`, `vite build --mode e2e`): production code built once and served
 * by `vite preview`, with the dev and test hooks turned on (`scenes/boot.ts`'s `?screen=` jumps, `window.__mc*`, the dev
 * fixtures are gated on `__MC_TEST_HOOKS__`, which that mode alone of the builds defines true; `vite.config.ts`). A dev server transforms
 * every module on each of the suite's ~1,200 page loads; the built bundle is a handful of cached files. The shipped
 * build (`pnpm build`) keeps none of the hooks.
 *
 * - `E2E_DEV_SERVER=1` runs against the Vite dev server instead (source maps, no build step), for debugging a spec.
 * - `E2E_PREBUILT=1` serves the `dist-e2e/` already on disk without building it again, for rerunning failed specs
 *   on unchanged code. It is only as fresh as the last `pnpm build:e2e`.
 *
 * A fixed, distinct port (5193): other agents/sessions routinely run their own dev servers on other ports (5183 and
 * friends — see `docs/guided-mode.md` §6), so this must never attach to someone else's server. The build runs never
 * reuse a server they find on the port: one already there fails the run, since a leftover dev server or a preview of
 * an older build would otherwise be tested in place of a fresh `pnpm build:e2e`. `E2E_REUSE_SERVER=1` opts in to
 * reusing one, and the run then first checks it serves the `dist-e2e/` on disk (`e2e/reused-server-check.ts`); like
 * `E2E_PREBUILT`, that is only as fresh as the last build. The dev server run (`E2E_DEV_SERVER`) reuses one outside
 * CI, as before. The pre-push gate picks a free port of its own (`.githooks/e2e-gate.sh`).
 */
const PORT = Number(process.env.E2E_PORT ?? "5193");
const DEV_SERVER = !!process.env.E2E_DEV_SERVER;
const SERVE_BUILD = `pnpm exec vite preview --mode e2e --port ${PORT} --strictPort`;
/** Opt-in: use an e2e build server already on the port, once it proves it is this build (see above). */
const REUSE_SERVER = !DEV_SERVER && !!process.env.E2E_REUSE_SERVER;

export default defineConfig({
  testDir: "./e2e",
  // The server check first: a run it refuses has made no temp folder yet.
  globalSetup: [...(REUSE_SERVER ? ["./e2e/reused-server-check.ts"] : []), "./e2e/temp-folders.ts"],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Two workers in CI (measured 2026-10-04 on the 4 vCPU runner, four shards, motion off, two runs each: one worker
  // 6-18 min per shard; two workers 6-15 min and green both times; three workers timed out specs (a 60 s mojo-setup
  // page.evaluate, Shadowcat at 4 minutes) because three software-WebGL Phaser pages starve each other). The specs share
  // no state (a fresh context each, nothing written to disk), so this is a CPU limit, not a dependency. `E2E_WORKERS`
  // overrides it (the workflow's `workers` dispatch input). Locally, eight (the owner's call, 2026-10-05): the suite is
  // the pre-push gate, a laptop renders on its GPU, and Playwright's own default is only half the cores.
  workers: process.env.E2E_WORKERS ? Number(process.env.E2E_WORKERS) : process.env.CI ? 2 : 8,
  // Most specs finish in about a minute on a laptop and take two to three times that on the CI runner (software WebGL),
  // so this is a ceiling for a hung test, not a speed check; the long guided runs set their own with `test.setTimeout`.
  timeout: 120_000,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    // Auto-advance on for the suite (2026-10-14): with it off (the game's default) the docked villain phase waits on
    // START VILLAIN PHASE and holds each decision behind ANSWER, which every spec that plays through a villain phase
    // would have to press. `villain-phase-gate.spec.ts` plays the default, gated flow itself; a spec that sets
    // `mc-settings` on its own replaces this. Flip each encounter card and Hold encounter cards are off too: they stop
    // the phase on each encounter card even with motion off (#342), and only the specs about them turn them back on.
    // The boost card spotlight (#1388) and the encounter card spotlight (#1531) run on Auto at their shortest: their
    // default, Click to continue, waits for a press.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: `http://localhost:${PORT}`,
          localStorage: [
            {
              name: "mc-settings",
              value: JSON.stringify({
                version: 1,
                battleBanter: false,
                // Opens over the log's place at the start of a campaign battle: `mission-card.spec.ts` turns it on.
                missionCard: false,
                villainAutoAdvance: "on",
                flipEncounterCards: false,
                holdEncounterCards: false,
                boostSpotlight: "auto",
                boostSpotlightTime: "1.5s",
                encounterSpotlight: "auto",
                encounterSpotlightTime: "1.5s",
              }),
            },
          ],
        },
      ],
    },
    // English for the whole suite: the app's language follows the browser's (`Settings.cardLanguage`), and specs find
    // menu text by its English label (#390). A spec about another language sets it itself.
    locale: "en-US",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
    // Motion off for the whole suite (the owner's call, 2026-10-04): the client reads `prefers-reduced-motion` for its
    // default Reduce motion setting, so no slide, fade, pulse or walkthrough auto-advance runs, and a test never has
    // to catch a moment. A spec that is about animation or timing opts back in with
    // `test.use({ reducedMotion: "no-preference" })` and asserts through a durable record, not by watching.
    reducedMotion: "reduce",
    // macOS SwiftShader (the default software GL) renders black bands on some masked draws in headless Chromium;
    // Metal is the fix locally (`docs/guided-mode.md` MEMORY "Headless GPU for masks"). Linux CI runners have no
    // Metal, so this only applies on the machine that has it — the default ANGLE backend is fine there.
    launchOptions: {
      // `E2E_SOFTWARE_GL=1` models the CI runner on a laptop: software WebGL (SwiftShader) instead of Metal.
      args: process.env.E2E_SOFTWARE_GL
        ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
        : process.platform === "darwin"
          ? ["--use-angle=metal"]
          : process.platform === "win32"
            ? // Windows headless Chromium also defaults to SwiftShader, which pegs every core with eight workers and
              // times specs out however large the machine is (measured 2026-10-11). Direct3D puts WebGL on the GPU.
              ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"]
            : [],
    },
  },
  projects: [
    {
      name: "desktop",
      testIgnore: "table-layouts/*/*.phone.spec.ts",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    {
      name: "phone",
      use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
      // tutorial.spec.ts and never-locked-in.spec.ts drive the long-table board layout directly (the payment bar,
      // the desktop/tablet-landscape guide rail's own "Skip this step"/"Stop tutorial"); the phone board's tabbed
      // layout routes the same actions through Inspect and a bottom tab rail instead (`docs/guided-mode.md` §4 G11
      // phone QA findings), which is real, separately-shaped UI this suite doesn't drive yet. holdon.spec.ts and
      // tips.spec.ts only click focus-rect actions that exist on the phone board's default tab, so those two run
      // here unchanged.
      testMatch: [
        // A table layout's own specs live in its folder and leave with it, so they are found by name, never listed.
        "table-layouts/*/*.phone.spec.ts",
        "account-import-swipe.spec.ts",
        "lightning-strike-spend-x.spec.ts",
        "table-choice.spec.ts",
        "campaign-map.spec.ts",
        "campaign-story-page.spec.ts",
        "account-move-games-swipe.spec.ts",
        "account-sign-in-methods-swipe.spec.ts",
        "app-sign-in.spec.ts",
        "attack-targets-loading.spec.ts",
        "killer-instinct-boost-card.spec.ts",
        "villain-recap-ally-damage.spec.ts",
        "villain-phase-spanish.spec.ts",
        "amplify-withheld-log.spec.ts",
        "spdr-recover-undo-1441.spec.ts",
        "attachment-hover.spec.ts",
        "table-change-moments.spec.ts",
        "fourth-wall-cards.spec.ts",
        "loss-callout.spec.ts",
        "collector-museum.spec.ts",
        "campaign-scenery.spec.ts",
        "campaign-moments.spec.ts",
        "room-chat-context-menu.spec.ts",
        "room-ready-check.spec.ts",
        "room-lobby-footer-fit.spec.ts",
        "settings-lit-panel.spec.ts",
        "inspect-over-routed-page.spec.ts",
        "pause-lit-panel.spec.ts",
        "table-view.spec.ts",
        "popups-lit-panel.spec.ts",
        "popup-swipe-dismiss.spec.ts",
        "credits-lit-panel.spec.ts",
        "rules-howto-lit-panel.spec.ts",
        "guide-chooser-lit-panel.spec.ts",
        "scenario-select-lit-panel.spec.ts",
        "deck-check-lit-panel.spec.ts",
        "table-setup-lit-panel.spec.ts",
        "modular-combos.spec.ts",
        "how-to-win-lit-panel.spec.ts",
        "extras-lit-panel.spec.ts",
        "extras-reader-lit-panel.spec.ts",
        "decks-lit-panel.spec.ts",
        "mod-store-play.spec.ts",
        "mod-store-pack-links.spec.ts",
        "combat-badges.spec.ts",
        "combat-reminders.spec.ts",
        "past-games.spec.ts",
        "past-games-lit-panel.spec.ts",
        "past-games-removal.spec.ts",
        "trophy-room-lit-panel.spec.ts",
        "player-stats-lit-panel.spec.ts",
        "stats-deck-showcase.spec.ts",
        "stats-assign-games.spec.ts",
        "power-stone-holder-stats.spec.ts",
        "crushing-blow-mixed-hand.spec.ts",
        "miles-morales-alter-ego-shuffle.spec.ts",
        "holdon.spec.ts",
        "villain-encounter-spotlight.spec.ts",
        "villain-stage-splash-spanish.spec.ts",
        "campaign-deck-edit-parity.spec.ts",
        "grand-collection-hero-form.spec.ts",
        "campaign-load-deck.spec.ts",
        "saga-phone-page.spec.ts",
        "sector-scan.spec.ts",
        "campaign-cover-lit-panel.spec.ts",
        "campaign-roster-lit-panel.spec.ts",
        "gmw-market-sold-out-tier.spec.ts",
        "release-history.spec.ts",
        "deck-builder-quick-filters.spec.ts",
        "deck-builder-identity-card.spec.ts",
        "house-rule-printing.spec.ts",
        "victory-display.spec.ts",
        "scheme-stack-fan.spec.ts",
        "deck-builder-search-help.spec.ts",
        "deck-builder-cameo.spec.ts",
        "deck-builder-spanish-search.spec.ts",
        "cameo-plan.spec.ts",
        "ios-input-zoom.spec.ts",
        "deck-builder-review.spec.ts",
        "ironheart-level-up.spec.ts",
        "tips.spec.ts",
        "overlay-input-block.spec.ts",
        "settings-blocks-presses.spec.ts",
        "settings-search.spec.ts",
        "long-press-peek.spec.ts",
        "overlay-controls.spec.ts",
        "energy-transfer-host.spec.ts",
        "uncanny-controller.spec.ts",
        "any-number-cost.spec.ts",
        "repurpose-cost-sheet.spec.ts",
        "power-man-chi.spec.ts",
        "titanium-exoskeleton-cost-labels.spec.ts",
        "tap-redraw.spec.ts",
        "language-button.spec.ts",
        "discard-pile-view.spec.ts",
        "deck-left.spec.ts",
        "break-time.spec.ts",
        "angel-form.spec.ts",
        "off-turn-action.spec.ts",
        "which-ability.spec.ts",
        "slingshot-hand-action.spec.ts",
        "card-view-touch-echo.spec.ts",
        "inspect-hand-swipe.spec.ts",
        "inspect-named-cards.spec.ts",
        "threat-popup.spec.ts",
        "routed-tucked.spec.ts",
        "assault-thwart-preview.spec.ts",
        "grapnel-red-house-choice.spec.ts",
        "prompt-clarity.spec.ts",
        "undo.spec.ts",
        "pause-undo-moment.spec.ts",
        "game-log-title-bar.spec.ts",
        "game-log-card-links.spec.ts",
        "wave10-discard-sheet.spec.ts",
        "wave10-hunted-sheet.spec.ts",
        "make-the-call-sheet.spec.ts",
        "wave10-x-stepper-phone.spec.ts",
        "x-cost.spec.ts",
        "wonder-man-overpay.spec.ts",
        "payment-order.spec.ts",
        "card-icons-inspect.spec.ts",
        "scheme-other-side.spec.ts",
        "identity-sides-inspect.spec.ts",
        "qa-v0200-client.spec.ts",
        "card-size-scroll.spec.ts",
        "campaign-market-scroll.spec.ts",
        "title-short-landscape.spec.ts",
        "setup-landscape-seats.spec.ts",
        "mission-guide.spec.ts",
        "setup-mission-guide.spec.ts",
        "setup-tower-defense.spec.ts",
        "title-lit-panel.spec.ts",
        "title-icon-popups.spec.ts",
        "campaign-aftermath-scroll.spec.ts",
        "campaign-comic-motion.spec.ts",
        "settings-close-after-card-size.spec.ts",
        "villain-phase-gate.spec.ts",
        "campaign-balanced.spec.ts",
        "briefing-deck-row-tap.spec.ts",
        "deck-tap-options.spec.ts",
        "decks-list-back.spec.ts",
        "discard-stale-pick.spec.ts",
        "villain-review-handle.spec.ts",
        "battle-story.spec.ts",
        "battle-banter.spec.ts",
        "mission-card.spec.ts",
        "live-host.spec.ts",
        "live-watch.spec.ts",
        "live-setup.spec.ts",
        "briefing-watch-toggle.spec.ts",
        "player-stats.spec.ts",
        "global-stats.spec.ts",
        "roster-picker-drag.spec.ts",
        "shelf-flick-momentum.spec.ts",
        "shelf-fold-swipe.spec.ts",
        "roster-picker-row-text.spec.ts",
        "villain-decision-dock.spec.ts",
        "villain-threat-interrupt.spec.ts",
        "villain-damage-interrupt.spec.ts",
        "choice-peek.spec.ts",
        "seat-peek.spec.ts",
        "peek-banner-move.spec.ts",
        "payment-table-tile-tap.spec.ts",
        "org-support-one-way.spec.ts",
        "two-org-supports.spec.ts",
        "play-modes.spec.ts",
        "music-volume-pause.spec.ts",
        "villain-boost-breakdown.spec.ts",
        "treachery-scheme-boost.spec.ts",
        "release-notice.spec.ts",
        "settings-earned-items.spec.ts",
        "achievement-popup.spec.ts",
        "spectrum-energy-forms.spec.ts",
        "play-area-drag.spec.ts",
        "play-area-sort.spec.ts",
        "save-transfer-touch.spec.ts",
        "continue-platform-icon.spec.ts",
        "sync-ui.spec.ts",
        "sync-ui-touch.spec.ts",
        "sync-ui-flows.spec.ts",
        "sync-join-existing.spec.ts",
        "games-list.spec.ts",
        "sync-setup-prompt.spec.ts",
        "controls-hint-slider.spec.ts",
        "chip-info-swipe.spec.ts",
        "deck-builder-tabs.spec.ts",
        "room-lobby-swipe.spec.ts",
        "room-change-game-mode.spec.ts",
        "room-deck-picker-lit-panel.spec.ts",
        "room-lit-regressions.spec.ts",
        "room-lobby-lit-panel.spec.ts",
        "deck-builder-lit-panel.spec.ts",
        "seats-lit-panel.spec.ts",
        "setup-compact-controller.spec.ts",
        "mod-store-lit-panel.spec.ts",
        "offline-single-player.spec.ts",
        "mod-campaign-cover-art.spec.ts",
        // Only its swipe-and-lift test over the featured banner runs here; the others skip off desktop.
        "mod-store-box-set.spec.ts",
        "mod-store-install-selected.spec.ts",
      ],
    },
  ],
  webServer: {
    command: DEV_SERVER
      ? `pnpm exec vite --port ${PORT} --strictPort`
      : process.env.E2E_PREBUILT
        ? SERVE_BUILD
        : `pnpm build:e2e && ${SERVE_BUILD}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: DEV_SERVER ? !process.env.CI : REUSE_SERVER,
    // The e2e build takes a minute or two before the server starts; a dev server on a cold cache also pre-bundles.
    timeout: DEV_SERVER ? 180_000 : 300_000,
    stdout: "pipe",
    stderr: "pipe",
  },
});
