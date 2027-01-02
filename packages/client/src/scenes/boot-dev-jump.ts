/**
 * Boot's dev-only `?screen=` jumps, split out so a production build never loads any of it: `boot.ts` imports
 * this module only inside an `__MC_TEST_HOOKS__` branch, so the bundler drops it (and the pool, deck-list and
 * fixture code it pulls in) from the entry chunk.
 */

import type { OnlineData } from "./online.js";
import type { Command } from "@mc/engine";
import { POOL_CARDS, POOL_DEPS, POOL_SCENARIOS, POOL_VERSION } from "../content/pool.js";
import { deckOptionsOf, preconDecks } from "../view/deck-list-model.js";
import { replacementCandidatesOf } from "../view/replacement-candidates.js";
import { applyDeckSwaps } from "../view/name-conflicts.js";
import { corePlayerForSeat } from "../view/deck-seat.js";
import { tableRulesOf } from "../settings.js";
import { addSeat, initialSetupDraft, toSessionConfig } from "../view/setup-draft.js";
import type { SessionConfig } from "../engine/host.js";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import { rollSeed } from "../view/seed.js";
import { appSession, campaignService, registerDevCampaignDefinition } from "../session.js";
import type { SessionStore } from "../store/session-store.js";
import { SCENES } from "./keys.js";
import { boardModel } from "../view/board-model.js";
import type { DeckBuilderSceneData } from "./deck-builder.js";
import type { InspectData } from "./inspect.js";
import type { DeckCheckSceneData } from "./deck-check.js";
import type { DecksSceneData } from "./decks.js";
import type { RulesSceneData } from "./rules.js";
import type { RulesTab } from "../view/rules-layout.js";
import type { ScenarioSelectData } from "./scenario-select.js";
import type { CivilWarBuilderData } from "./civil-war-builder.js";
import { enterBuilder } from "../view/civil-war-entry.js";
import type { BuilderStep } from "../view/civil-war-builder-step.js";
import type { SeatsData } from "./seats.js";
import type { TableSetupData } from "./table-setup.js";
import type { ExtrasPageTab } from "../view/extras-model.js";
import type { StatsTab } from "../view/player-stats-tabs.js";
import { TUTORIAL_LESSONS } from "../guide/tutorial-lessons.js";
import type { LessonListEntry } from "../view/lesson-model.js";
import type { RoundDebriefData } from "./round-debrief.js";
import { instanceId, playerId, type GameEvent } from "@mc/engine";
import { devAspectOf } from "../guide/aspects.js";
import { notePadInput } from "../platform/input-device.js";
import { detectPad } from "../view/pad-family.js";
import { holdSoleTargetAnswer } from "../view/sole-target-answer.js";
import { t } from "../i18n/translate.js";

/**
 * Dev-only screenshot entry point: `?screen=…` jumps straight past Title, for
 * visual QA against the design canvases (docs/design-reference.md) without
 * scripting a click-through of the whole app. Never reachable in a normal
 * session — Title's own menu is still the only in-game way to reach any of
 * these scenes — and harmless if left in a production build (an unrecognized
 * or absent `screen` param falls through to Title as usual).
 *
 * `scenario-select` / `seats` / `table-setup` jump with a fresh default
 * `SetupDraft` (no live game). `deck-check` / `deck-builder` load the first
 * precon deck straight into the scene (no live game either). `decks` (D14)
 * jumps with no data — it builds its own deck list from storage. `board` /
 * `pause` / `rules` / `settings` need one, since D13/P16/L07's status line and
 * glossary/card-list content only mean anything against a real table — those
 * four start a real one-seat Rhino/Spider-Man game through the same
 * `store.start`/`toSessionConfig` path Table setup uses (`board` alone also takes `&scenario=`/`&deck=`/`&seed=`
 * to pick which one, `startDevGame`'s own doc comment), then jump: `board`
 * alone, `pause` launches the Pause overlay over it, `rules`/`settings` skip
 * straight past Pause to the overlay itself (`initialTab`/`initialQuery` via
 * `?tab=`/`?q=`, mirroring `RulesSceneData`). `setup-deal` (W3,
 * docs/phase4-screen-gaps.md §3) starts a real **four**-seat Rhino game
 * instead — one seat alone can't show the checklist's "other seats" section
 * or the tablet-landscape all-seats-at-once layout — and jumps straight to
 * `TableSetupScene`'s own hand-off target, `SCENES.setupDeal`, mid-mulligan.
 */
/**
 * `?screen=debrief`'s own sample `RoundDebriefData`: the real tutorial lessons (`TUTORIAL_LESSONS`), round 1's
 * six marked done and the seventh left `"upcoming"` — `view/round-debrief-model.ts#lessonRowsOf` turns that
 * into the "up next" row — plus a couple of synthetic round-1 events (Black Cat played and declared as a
 * defender) so "Worth remembering" has something to say.
 */
function devRoundDebriefData(isFinal: boolean): RoundDebriefData {
  // `&final=1` shows every lesson done, matching the tutorial's own last debrief (`scenes/board/guide-mount.ts
  // #tryShowDebrief`'s `allDone`) — otherwise the usual "round 1's lessons done, the next one up next" sample below.
  const lessons: readonly LessonListEntry[] = TUTORIAL_LESSONS.map((lesson, index) => ({
    lesson,
    status: isFinal || index < 6 ? "done" : "upcoming",
  }));
  const blackCat = instanceId("dev:black-cat");
  const player = playerId("dev:player");
  const events: readonly GameEvent[] = [
    {
      type: "cardPlayed",
      playerId: player,
      instanceId: blackCat,
      cardId: "01002" as never,
      resourcesPaid: 2,
      paid: { physical: 0, mental: 0, energy: 2, wild: 0 },
    },
    {
      type: "defenderDeclared",
      attackInstanceId: instanceId("dev:rhino-attack"),
      defenderInstanceId: blackCat,
      playerId: player,
    },
  ];
  return {
    lessons,
    round: 1,
    events,
    level: "full",
    isFinal,
    // A dev-only jump with no live game to resume; logging is the point. "Replay a lesson" gets no override here,
    // so its own default (opening How to win) is what a click-through actually exercises.
    onNextRound: () => console.log("[debrief demo] Round N+1 ▸"),
  };
}

/**
 * Plays `finish` once the Board has been created: its walkthrough only collects the beats it was mounted for, and on a
 * slow load a fixed wait ran the villain phase before that, leaving the question with no phase panel.
 */
function onceBoardIsUp(finish: () => Promise<void>): void {
  const up = (window as unknown as { __mcBoardDebug?: unknown }).__mcBoardDebug !== undefined;
  if (up) window.setTimeout(() => void finish(), 1500);
  else window.setTimeout(() => onceBoardIsUp(finish), 100);
}

export async function devScreenJump(): Promise<{ readonly key: string; readonly data?: object } | null> {
  // Dev builds only: `scripts/shoot-app.mjs`, this jump's one caller, only ever points at the Vite dev server
  // (`http://localhost:5173`, its own doc comment) for visual QA against the design canvases — never at a
  // production build or `vite preview`. Gating the whole jump (rather than per-screen) means a shipped build
  // always boots to Title regardless of `?screen=`, and lets the dev-only fixtures below (`dev-hold-on-game.js`,
  // `dev-tips-game.js`, `dev-alliance-game.js`) stay dynamic imports that a production build never pulls in.
  if (!__MC_TEST_HOOKS__) return null;
  const params = new URLSearchParams(location.search);
  const screen = params.get("screen");
  if (!screen) return null;
  // `&online=host|guest` on a board: a made-up room beside the game (`scenes/dev-room-table.ts`).
  if (screen === "board" && params.has("online"))
    void import("./dev-room-table.js").then((m) => m.openDevRoomTable(params));
  // `&boardpad=1` (any screen but controls): a fake Xbox pad was the last input, so the board shows pad glyphs.
  if (params.get("boardpad") === "1")
    notePadInput(detectPad("Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)"));
  // `&padhold=lt|rt` (with `boardpad=1`): the board draws that hold layer's sheet as if the trigger were held.
  // `&padfake=1`: a connected standard pad whose buttons the page can press, for screenshots of a held trigger and a
  // bumper press: `__fakePad.buttons[7].value = 1` holds RT, `[5]` is RB (set `pressed` and `value`, then back).
  if (params.get("padfake") === "1") {
    const button = () => ({ pressed: false, touched: false, value: 0 });
    const pad = {
      connected: true,
      id: "Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)",
      index: 0,
      mapping: "standard",
      timestamp: 0,
      buttons: Array.from({ length: 17 }, button),
      axes: [0, 0, 0, 0],
    };
    (globalThis as { __fakePad?: unknown }).__fakePad = pad;
    Object.defineProperty(navigator, "getGamepads", {
      value: () => {
        pad.timestamp = performance.now();
        return [pad];
      },
      configurable: true,
    });
  }
  const padHold = params.get("padhold");
  if (padHold === "lt" || padHold === "rt") (globalThis as { __devPadHold?: string }).__devPadHold = padHold;

  if (screen === "scenario-select" || screen === "seats" || screen === "table-setup" || screen === "set-cards") {
    // `&scenario=<id>&deck=<precon deck id>`: which scenario/precon this dev jump seats, for screenshotting a
    // specific setup screen (Standard II/Expert II, The Hood's own modular choice) without clicking through
    // Scenario select/Seats by hand. Falls back to the original fixed Rhino/first-precon draft when either param
    // is absent or names something the pool doesn't have. `&seed=<n>` (below) fixes the deal too.
    const params = new URLSearchParams(location.search);
    const scenario = POOL_SCENARIOS.find((s) => s.id === params.get("scenario")) ?? POOL_SCENARIOS[0]!;
    const decks = preconDecks(POOL_VERSION);
    const deck = decks.find((d) => (d.id as string) === params.get("deck")) ?? decks[0]!;
    // `&players=<2-4>` seats the next precons too, for the first player row with more than one seat.
    const players = Math.min(4, Math.max(1, Number(params.get("players")) || 1));
    // `&seed=<n>` deals a fixed game, for a spec that plays on past the deal (as `board`'s own `&seed=` does).
    const seed = Number(params.get("seed"));
    // `&blank=1`: a real New game's arrival state, no villain picked and every seat blank (the jump otherwise
    // preselects Rhino and the first precon so a spec can go straight on).
    const blank = params.get("blank") === "1";
    const draft = decks
      .filter((d) => d !== deck && !blank)
      .slice(0, players - 1)
      .reduce(
        (seated, extra) => addSeat(seated, extra.id as string),
        initialSetupDraft({
          scenarioId: scenario.id as string,
          seatDeckId: blank ? null : (deck.id as string),
          scenarioPicked: !blank,
          seed: Number.isFinite(seed) && params.get("seed") ? seed : rollSeed(),
        }),
      );
    if (screen === "scenario-select")
      return { key: SCENES.scenarioSelect, data: { draft } satisfies ScenarioSelectData };
    if (screen === "seats") return { key: SCENES.seats, data: { draft } satisfies SeatsData };
    return { key: SCENES.setup, data: { draft } satisfies TableSetupData };
  }

  // `?screen=name-conflict`: the "Cards that can't be played" sheet over Take your seats for Quicksilver (Order and
  // Chaos swapped out for a legal filler, so a Team-Up card can replace his Scarlet Witch ally; RRG 1.8 p. 50) beside
  // Scarlet Witch. Add `&noteam=1` to keep the starter's own Order and Chaos (the row then offers only Keep).
  if (screen === "name-conflict") {
    const all = preconDecks(POOL_VERSION);
    const quicksilver = all.find((d) => (d.id as string) === "precon:qsv-protection");
    const scarletWitch = all.find((d) => (d.id as string) === "precon:scw-justice");
    const identity = POOL_CARDS.find((c) => c.id === quicksilver?.identityCardId);
    if (!quicksilver || !scarletWitch || identity?.type !== "hero_identity") return null;
    const filler =
      new URLSearchParams(location.search).get("noteam") === "1"
        ? undefined
        : replacementCandidatesOf({
            deck: quicksilver,
            fromCardId: "14018",
            seatedHeroes: [identity],
            identity,
            pool: POOL_CARDS,
          })[0]?.card.id;
    const decks = [
      filler
        ? applyDeckSwaps(quicksilver, [{ deckId: quicksilver.id as string, from: "14018", to: filler as string }])
        : quicksilver,
      scarletWitch,
    ];
    const draft = initialSetupDraft({
      scenarioId: POOL_SCENARIOS[0]!.id as string,
      seatDeckId: quicksilver.id as string,
      seed: rollSeed(),
    });
    return {
      key: SCENES.nameConflict,
      data: {
        backdrop: { draft } satisfies SeatsData,
        decks,
        swaps: [],
        kept: [],
        tableRules: tableRulesOf(appSession().settings),
        continueLabel: t("seats.play"),
        onChange: () => undefined,
        onContinue: () => undefined,
      },
    };
  }
  // `?screen=civil-war-builder[&scenario=<leader scenario id>][&entry=build][&step=1..5]`: the Civil War scenario builder on
  // the cards package's own `cw` data (the scenarios are not in the client pool until the box is scripted). Default is
  // "Customize" on Iron Man (the review step); `entry=build` is the "Build your own" tile (the side step).
  if (screen === "civil-war-builder") {
    const decks = preconDecks(POOL_VERSION);
    const scenarioId = params.get("scenario") ?? "registration-iron-man";
    const draft = initialSetupDraft({ scenarioId, seatDeckId: decks[0]!.id as string, seed: rollSeed() });
    const entry = enterBuilder(params.get("entry") === "build" ? "build" : "customize", draft, scenarioId);
    const step = Number(params.get("step"));
    return {
      key: SCENES.civilWarBuilder,
      data: {
        draft: entry.draft,
        step: step >= 1 && step <= 5 ? (step as BuilderStep) : entry.step,
      } satisfies CivilWarBuilderData,
    };
  }

  if (screen === "deck-check" || screen === "deck-builder") {
    // `&new=1` opens New deck's hero picker instead.
    if (screen === "deck-builder" && params.get("new") === "1") {
      return { key: SCENES.deckBuilder, data: {} satisfies DeckBuilderSceneData };
    }
    // `&deck=<precon id>` picks another starter (default the first); `&tab=cards` opens the narrow layout's card list.
    const all = preconDecks(POOL_VERSION);
    const deck = all.find((d) => (d.id as string) === params.get("deck")) ?? all[0]!;
    if (screen === "deck-check") {
      // `&fixture=usage`: one won game with this deck, every card played, for the Showcase's "Show usage".
      if (params.get("fixture") === "usage") await (await import("../store/dev-past-games.js")).seedDeckUsageGame(deck);
      const tab = params.get("tab");
      const data: DeckCheckSceneData = { deck, ...(tab === "cards" || tab === "aspect" ? { tab } : {}) };
      return { key: SCENES.deckCheck, data };
    }
    return { key: SCENES.deckBuilder, data: { deck } satisfies DeckBuilderSceneData };
  }

  if (screen === "decks") return { key: SCENES.decks, data: {} satisfies DecksSceneData };
  // `?screen=chooser`: the first-run "New to the fight?" chooser (guided mode G6a, `docs/guided-mode.md` §4),
  // reachable any time for QA without clearing `localStorage`.
  if (screen === "chooser") return { key: SCENES.guideChooser, data: {} };
  // `?screen=howtowin`: the tutorial's "How to win" screen (guided mode G6b, `docs/guided-mode.md` §4), reachable
  // any time for QA. No `backTo`, so its own Back/×/Escape go to Title, the same as reaching it from Settings.
  if (screen === "howtowin") return { key: SCENES.howToWin, data: {} };
  // `?screen=aspect&aspect=<id>`: the per-aspect lesson page (guided mode G10c, `docs/guided-mode.md` §4),
  // reachable any time for QA before the hub (G6c) wires into it. Falls back to Justice if `aspect` is missing or
  // names something with no `AspectGuide` yet ('Pool, §3.7).
  if (screen === "aspect") {
    return { key: SCENES.aspectLesson, data: { aspect: devAspectOf(params.get("aspect")) } };
  }
  // `?screen=howtoplay`: the "How to play" learning hub (guided mode G6c, `docs/guided-mode.md` §4), reachable
  // any time for QA.
  if (screen === "howtoplay") return { key: SCENES.howToPlay, data: {} };
  // `?screen=termtext`: the `McTermText`/`McTooltip` dev demo (guided mode G3b, `docs/guided-mode.md` §4).
  if (screen === "termtext") return { key: SCENES.termTextDemo, data: {} };
  // `?screen=guidecallout`: the `McGuideCallout` dev demo (guided mode G4a, `docs/guided-mode.md` §4).
  if (screen === "guidecallout") return { key: SCENES.guideCalloutDemo, data: {} };
  // `?screen=guidepanel`: the `McGuidePanel` dev demo (guided mode G4b, `docs/guided-mode.md` §4).
  if (screen === "guidepanel") return { key: SCENES.guidePanelDemo, data: {} };
  // `?screen=holdondemo`: the "Hold on!" overlay dev demo (guided mode G9b, `docs/guided-mode.md` §4).
  if (screen === "holdondemo") return { key: SCENES.holdOnDemo, data: {} };
  // `?screen=debrief[&final=1]`: the round debrief dev demo (guided mode G8, `docs/guided-mode.md` §4) — sample
  // data for round 1, lessons 1-6 done, lesson 7 up next, the same state the real end-of-round-1 debrief shows.
  // `&final=1` shows every lesson done instead, the state the tutorial's own last debrief shows ("Keep playing ▸"
  // in place of "Round N ▸"). No live game underneath: "Round N+1 ▸"/"Keep playing ▸" and "Replay a lesson" both
  // just log to the console here.
  if (screen === "debrief") return { key: SCENES.roundDebrief, data: devRoundDebriefData(params.get("final") === "1") };
  // `?screen=extras[&tab=music]`: the Extras shelf; pair with `&unlock=all` to see every tile open.
  if (screen === "extras") {
    const tab = params.get("tab");
    return { key: SCENES.extras, data: tab ? { tab: tab as ExtrasPageTab } : {} };
  }
  // `?screen=trophies`: the Trophy Room; seed saves into IndexedDB first to see earned rows.
  if (screen === "trophies") return { key: SCENES.trophyRoom, data: {} };
  // `?screen=stats`: the Stats screen (reached from the Trophy Room); like the room, it reads the saves in IndexedDB.
  // `&fixture=demo` first writes the Past games demo games (`store/dev-past-games.ts`); `&tab=records` opens that tab,
  // where the fastest and longest game link to their game in Past games (#911).
  if (screen === "stats") {
    if (params.get("fixture") === "demo") await (await import("../store/dev-past-games.js")).seedDemoPastGames();
    // `&fixture=custom`: a won game of a custom scenario pack, for its name and designer on the Matchups grid (#937).
    if (params.get("fixture") === "custom") await (await import("../store/dev-past-games.js")).seedCustomScenarioGame();
    const tab = params.get("tab");
    return { key: SCENES.playerStats, data: tab ? { tab: tab as StatsTab } : {} };
  }
  // `?screen=past-games`: Past games (#706); finished games in IndexedDB are its rows.
  // `&fixture=demo` first writes six finished games (`store/dev-past-games.ts`) for the list to show.
  if (screen === "past-games") {
    if (params.get("fixture") === "demo") await (await import("../store/dev-past-games.js")).seedDemoPastGames();
    return { key: SCENES.pastGames, data: {} };
  }
  // `?screen=controls`: Settings ▸ Controls (`&pad=xbox|playstation|nintendo|handheld` fakes the last pad seen, for the drawing).
  if (screen === "controls") {
    const fakePads: Readonly<Record<string, string>> = {
      xbox: "Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)",
      playstation: "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)",
      nintendo: "Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)",
      handheld: "Steam Deck (STANDARD GAMEPAD Vendor: 28de Product: 1205)",
    };
    const fake = fakePads[params.get("pad") ?? ""];
    if (fake) {
      notePadInput(detectPad(fake));
      // The status line reads the browser's connected pads: stand one in.
      Object.defineProperty(navigator, "getGamepads", {
        value: () => [{ connected: true, id: fake, index: 0, mapping: "standard", buttons: [], axes: [] }],
        configurable: true,
      });
    }
    return { key: SCENES.controls, data: {} };
  }
  // `?screen=unlocks[&guide=1]` and `?screen=save-data`: Settings' Unlocks and Save data sheets (as `settings` opens them).
  if (screen === "unlocks" && !params.has("campaign")) {
    // What was earned shows, as it does once Title has read it.
    const { refreshUnlocks } = await import("../progression/progression.js");
    await refreshUnlocks().catch(() => false);
    return { key: SCENES.unlocks, data: params.get("guide") === "1" ? { guideSection: 0 } : {} };
  }
  if (screen === "save-data") return { key: SCENES.saveData, data: {} };
  // `?screen=room-lobby&competitive=host|guest[&phase=building|sealed|ready][&size=2][&side=resistance]`: the Civil War Competitive
  // lobby over a made-up room (`view/competitive-room-fixture.ts`, issue #883). Presses are recorded in `__mcRoomCalls`. Dev only.
  if (screen === "room-lobby" && params.get("competitive") !== null && __MC_TEST_HOOKS__) {
    const { competitiveRoomFixture } = await import("../view/competitive-room-fixture.js");
    const phase = params.get("phase");
    return {
      key: SCENES.roomLobby,
      data: {
        preview: competitiveRoomFixture({
          as: params.get("competitive") === "guest" ? "guest" : "host",
          phase: phase === "sealed" || phase === "ready" ? phase : "building",
          perTeam: params.get("size") === "2" ? 2 : 1,
          side: params.get("side") === "resistance" ? "resistance" : "registration",
        }),
      },
    };
  }
  // `?screen=board&fixture=competitive[&size=2][&inactive=1][&over=concede]`: a real Civil War Competitive game on the board
  // (`store/dev-competitive-game.ts`); `inactive=1` looks at the resistance seat during registration's hero phase, and
  // `over=concede` ends it with the registration team's concession and opens Game over; `over=win|loss|tie` opens Game over
  // over a made-up result for registration, the viewer (issue #883). Dev only.
  if ((screen === "board" || screen === "gameover") && params.get("fixture") === "competitive" && __MC_TEST_HOOKS__) {
    const { store } = appSession();
    const { startDevCompetitiveGame } = await import("../store/dev-competitive-game.js");
    await startDevCompetitiveGame(store, params.get("size") === "2" ? 2 : 1);
    const preview = params.get("over");
    if ((preview === "win" || preview === "loss" || preview === "tie") && store.state.game?.teams) {
      // A made-up result for the screenshots: the same outcome shape the engine reports, the viewer being registration.
      const { competitiveFixtureOutcome } = await import("../view/competitive-over-fixture.js");
      Object.assign(store.state.game, { outcome: competitiveFixtureOutcome(preview, store.state.game.teams) });
      return { key: SCENES.gameOver, data: {} };
    }
    if (params.get("over") === "concede" && store.state.game) {
      await store.dispatch({ type: "concede", playerId: store.state.game.firstPlayerId });
      return { key: SCENES.gameOver, data: {} };
    }
    if (params.get("inactive") === "1") {
      const other = store.state.game?.players.find((player) => player.playerId !== store.state.perspectiveId);
      if (other) store.peekAtSeat(other.playerId);
    }
    return { key: SCENES.board, data: {} };
  }
  // `?screen=choosing-sides`: the Choosing Sides reward sheet over Iron Man's four basic cards (issue #883). Dev only.
  if (screen === "choosing-sides" && __MC_TEST_HOOKS__) {
    const { gameCardsById } = await import("../content/game-deps.js");
    const { previewEarnedCards } = await import("../view/choosing-sides.js");
    return {
      key: SCENES.choosingSides,
      data: {
        preview: {
          leaderName: "Iron Man",
          remaining: previewEarnedCards(["56129", "56130", "56131", "56132"], (id) => gameCardsById().get(id)?.name),
        },
      },
    };
  }
  // `?screen=competitive-over[&kind=tie|win|both]`: the result sheet over a made-up result, with the tie-break panel (issue #883).
  if (screen === "competitive-over" && __MC_TEST_HOOKS__) {
    const { competitiveOverFixture } = await import("../view/competitive-over-fixture.js");
    return {
      key: SCENES.competitiveOver,
      data: { preview: competitiveOverFixture(params.get("kind") === "win" ? "win" : "tie") },
    };
  }
  // `?screen=room-lobby&epic=organizer|player[&phase=playing]`: the Epic lobby over a made-up room (`view/epic-room-fixture.ts`).
  if (screen === "room-lobby" && params.get("epic") !== null) {
    const { epicRoomFixture } = await import("../view/epic-room-fixture.js");
    const as = params.get("epic") === "player" ? "player" : "organizer";
    return {
      key: SCENES.roomLobby,
      data: { preview: epicRoomFixture({ as, phase: params.get("phase") === "playing" ? "playing" : "lobby" }) },
    };
  }
  // `?screen=board&fixture=epic[&as=player|watcher][&flip=1][&mangog=1][&away=1][&stuck=1]`: a real Loki game on the board with a
  // made-up Epic room beside it (the pod strip, the flip banner, a Mangog in the next table). Dev only.
  if (screen === "board" && params.get("fixture") === "epic" && __MC_TEST_HOOKS__) {
    const { store } = appSession();
    await store.start({
      scenarioId: "god-of-lies",
      difficulty: "standard",
      players: [{ starterDeckId: "core-spider-man-justice" }],
      seed: 2026,
      // One group of a 3-group, 5-player pod: the game then takes the pod's shared record from a coordinator.
      epic: { groupId: "t1", groupIdsInPod: ["t1", "t2"], groupsInGame: 3, playersInGame: 5 },
    });
    // Keep the first mulligan and setup choices out of the way: the table is what is being looked at.
    for (let i = 0; i < 6; i++) {
      const choice = store.state.game?.pendingChoice;
      if (!choice) break;
      await store.dispatch({
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.choiceId,
        selectedOptionIds: [],
      });
    }
    // As the hero, so the basic attack is there for the remote target.
    const first = store.state.game?.firstPlayerId;
    if (first && store.state.game?.step.phase === "player")
      await store.dispatch({ type: "changeForm", playerId: first });
    // The coordinator's record, as the pod would send it: the game's own panels and the strip read the same numbers.
    const base = store.state.game?.pod?.shared;
    let sharedOf: ((flipped: boolean) => unknown) | undefined;
    if (base && first) {
      const flipping = params.get("flip") === "1";
      sharedOf = (flipped) => {
        const left = flipped ? Math.max(1, (base.villainFlipAtRemaining ?? 10) - 2) : Math.round(base.villainHp * 0.7);
        return {
          ...base,
          villainDamage: base.villainHp - left,
          villainFlipped: flipped,
          schemeThreat: 3,
          status: "playing",
        };
      };
      await store.dispatch({
        type: "externalEvent",
        playerId: first,
        sequence: (store.state.game?.pod?.inboundSeq ?? 0) + 1,
        event: { kind: "sharedStateChanged", shared: sharedOf(flipping) as never },
      });
    }
    await injectEpicRoom(params, sharedOf as never);
    return { key: SCENES.board, data: {} };
  }
  // `?screen=room-lobby&as=host|guest`: a room's lobby over a made-up room (`view/room-lobby-fixture.ts`); presses are recorded in `__mcRoomCalls`, never sent.
  if (screen === "room-lobby") {
    const { roomLobbyFixture, seatMoveOf } = await import("../view/room-lobby-fixture.js");
    const lobby = roomLobbyFixture(params.get("as") === "guest" ? "guest" : "host", variantOf(params.get("v")), {
      // `&activity=table&scenario=Rhino` shows the host's setup status line; `&unread=5` marks the latest 5 chat lines unread.
      ...(params.get("activity")
        ? {
            hostActivity: {
              step: params.get("activity") as "scenario" | "table" | "modular" | "decks" | "starting",
              ...(params.get("scenario") ? { scenario: params.get("scenario")! } : {}),
            },
          }
        : {}),
      ...(params.get("unread") ? { unread: Number(params.get("unread")) } : {}),
      // `&plan=none` shows a lobby whose host has not picked the table yet.
      ...(params.get("plan") === "none" ? { tablePlan: null } : {}),
      // `&campaign=1`: the room plays a campaign run (the banner, hero seats, "Open the Briefing").
      ...(params.get("campaign") === "1" ? { campaign: true } : {}),
      // `&campaign=1&between=1`: the host is between scenarios and two heroes' players are away at a question.
      ...(params.get("campaign") === "1" && params.get("between") === "1" ? { between: true } : {}),
      // `&seatmove=available|elsewhere|moved|byCode|problem|moving`: the player's seat on another device (#886).
      ...(seatMoveOf(params.get("seatmove")) ? { seatMove: seatMoveOf(params.get("seatmove"))! } : {}),
      // `&campaign=1&resume=blocked|diverged|catching|newer|current|none`: the Resume panel (host) or the copy status line (guest).
      ...(params.get("campaign") === "1" && resumeOf(params.get("resume"))
        ? { resume: resumeOf(params.get("resume"))! }
        : {}),
    });
    // `&mismatch=1`: the guest is on another build than the host (the guest's own view), or a seat holder is (the host's).
    // `&mismatch=rules`: the same, as the same version on other rules code: the host is on the Windows app, the guest on the web version.
    const shown =
      params.get("mismatch") === "1" || params.get("mismatch") === "rules"
        ? {
            ...lobby,
            buildMatches: lobby.role === "host" ? lobby.buildMatches : false,
            ...(params.get("mismatch") === "rules"
              ? {
                  buildGap: "rules" as const,
                  settings: lobby.settings ? { ...lobby.settings, appVersion: "1.0.0" } : null,
                  participants: lobby.participants.map((p) =>
                    p.me
                      ? {
                          ...p,
                          buildMatches: false,
                          buildGap: "rules" as const,
                          device: { platform: "web" as const, form: "desktop" as const },
                        }
                      : p,
                  ),
                }
              : {}),
            seats: lobby.seats.map((s, i) => (i === 0 && lobby.role === "host" ? { ...s, mismatch: true } : s)),
          }
        : lobby;
    // `&lan=1`: a LAN room (#956): its server is on the own network, so the header has the QR code button and no Live now.
    // `&admin=1`: a self-hosted server whose admins can read the chat, which the chat says.
    // `&branding=dark|light|busy|long|off`: a self-hosted server with its own logo, name and background (#1454).
    const preview =
      params.get("lan") === "1"
        ? { ...shown, server: "http://192.168.1.20:8787" }
        : params.get("admin") === "1"
          ? { ...shown, server: "https://rooms.example.com", adminReadsChat: true }
          : params.get("branding")
            ? { ...shown, server: "https://rooms.example.com" }
            : shown;
    if (params.get("branding") && __MC_TEST_HOOKS__) {
      await (
        await import("./room-lobby/lobby-branding-preview.js")
      ).previewBranding(params.get("branding")!, "https://rooms.example.com");
    }
    if (params.get("lan") === "1") (await import("../platform/room.js")).previewRoomState(preview);
    return {
      key: SCENES.roomLobby,
      data: {
        preview,
        // `&modes=1`: the game mode picker opens over the lobby.
        ...(params.get("modes") === "1" ? { openModes: true } : {}),
        ...(params.get("result") === "decks" ? { startResult: "decks" } : {}),
        // `&keep=cap|diverged|newer|own-run|too-big|failed`: the copy keeper kept no copy on this device (guest).
        ...(params.get("keep") ? { keep: params.get("keep") } : {}),
        // `&bind=mods|lobby|no-run|error`: Continue online could not bind its run (the host's lobby, with no run bound).
        ...(params.get("bind") ? { bindFailed: params.get("bind") } : {}),
      },
    };
  }
  // `?screen=room-chat` (dev only): the room chat sheet over a made-up room. `__mcChatArrives(text)` makes a line arrive
  // from another player, as the room worker would send it.
  if (screen === "room-chat" && __MC_TEST_HOOKS__) {
    const { roomLobbyFixture } = await import("../view/room-lobby-fixture.js");
    const { previewRoomState, roomState } = await import("../platform/room.js");
    previewRoomState(roomLobbyFixture("guest", "open"));
    (globalThis as { __mcChatArrives?: (text: string) => void }).__mcChatArrives = (text) => {
      const now = roomState();
      previewRoomState({
        ...now,
        chat: [
          ...now.chat,
          {
            from: "p2",
            name: "Ava",
            text,
            at: now.chat.length,
            mine: false,
            seq: (now.chat.at(-1)?.seq ?? -1) + 1,
            live: now.chatLive + 1,
          },
        ],
        chatLive: now.chatLive + 1,
      });
    };
    return { key: SCENES.roomChat, data: { draft: params.get("draft") ?? "" } };
  }
  // `?screen=seat-move&state=code|asking|expired|moved|elsewhere|problem` (issue #886, dev only): the move-a-seat sheet over
  // a made-up room. `code`/`asking`/`expired` are the device that has the seat; the rest are the notice on a device without.
  if (screen === "seat-move" && __MC_TEST_HOOKS__) {
    const { roomLobbyFixture } = await import("../view/room-lobby-fixture.js");
    const { previewRoomState } = await import("../platform/room.js");
    const { NO_SEAT_MOVE } = await import("../live/room-state.js");
    const state = params.get("state") ?? "code";
    const base = roomLobbyFixture("guest", "decks");
    const other = { seats: ["s1"], device: { platform: "web", form: "desktop" } } as const;
    const seatMove = { ...NO_SEAT_MOVE, available: true };
    const holder = state === "code" || state === "asking" || state === "expired";
    const code = (until: number) => ({
      code: "XK7Q2M",
      until,
      link: `https://marvel.champions-digital-game.com/#join=${base.code ?? "ABC234"}-XK7Q2M`,
    });
    previewRoomState({
      ...base,
      started: true,
      mySeats: holder ? ["s1"] : [],
      seatMove:
        state === "code"
          ? { ...seatMove, code: code(Date.now() + 252_000) }
          : state === "expired"
            ? { ...seatMove, code: code(Date.now() - 1000) }
            : state === "moved"
              ? { ...seatMove, moved: other }
              : state === "elsewhere"
                ? { ...seatMove, elsewhere: other }
                : state === "problem"
                  ? { ...seatMove, elsewhere: other, problem: { what: "claim", reason: "claimed", seq: 1 } }
                  : seatMove,
    });
    const sheet = holder ? "code" : "notice";
    return { key: SCENES.seatMove, data: { sheet } };
  }
  // `?screen=room-deck-picker&as=guest|host`: the deck picker for a seat of the made-up room (a guest's own seat, or the host's Set deck on seat 2).
  if (screen === "room-deck-picker") {
    const { roomLobbyFixture } = await import("../view/room-lobby-fixture.js");
    const host = params.get("as") === "host";
    return {
      key: SCENES.roomDeckPicker,
      data: { seat: host ? "s2" : "s1", preset: host, preview: roomLobbyFixture(host ? "host" : "guest", "open") },
    };
  }
  // `?screen=campaign-between&as=guest[&v=waiting|two]`: a guest's Between scenarios page over a made-up room (`view/campaign-between-fixture.ts`); presses are recorded in `__mcRoomCalls`, never sent.
  if (screen === "campaign-between" && __MC_TEST_HOOKS__) {
    const { campaignBetweenFixture } = await import("../view/campaign-between-fixture.js");
    const variantOf = (v: string | null) => (v === "waiting" || v === "two" ? v : "open");
    return {
      key: SCENES.campaignBetween,
      data: { preview: campaignBetweenFixture(variantOf(params.get("v"))) },
    };
  }
  // `?screen=aftermath-host[&v=guest|away|group]`: the online host's Aftermath over a real fold and a made-up roster (`campaign/dev-host-preview.ts`); nothing is sent.
  if (screen === "aftermath-host" && __MC_TEST_HOOKS__) {
    const { startHostPreview } = await import("../campaign/dev-host-preview.js");
    const v = params.get("v");
    const { runId } = await startHostPreview(v === "away" || v === "group" ? v : "guest");
    return { key: SCENES.campaignAftermath, data: { runId } };
  }
  // `?screen=room-play-host&name=Mara[&mode=strict][&handover=0][&undo=ask]` and `?screen=room-play-guest&code=ABC123&name=Ava` (issue #881,
  // dev only): a real two-seat room game, the host Spider-Man (s1) and the guest Captain Marvel (s2). The host makes the
  // room, takes s1, gives s2 to the first person who asks and starts the game (its code is `__mcRoomCode`); the guest joins,
  // asks for s2 and lands in the lobby, which opens the board once the host has started.
  if ((screen === "room-play-host" || screen === "room-play-guest") && __MC_TEST_HOOKS__) {
    const room = await import("../platform/room.js");
    const until = async (done: () => boolean, label: string, ms = 120_000): Promise<void> => {
      const end = Date.now() + ms;
      while (!done()) {
        if (Date.now() > end) throw new Error(`room dev jump: timed out waiting for ${label}`);
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    };
    (globalThis as { __mcRoomState?: unknown }).__mcRoomState = room.roomState;
    // Lets a spec or a screenshot send a move the room will refuse (a seat acting out of turn).
    (globalThis as { __mcDispatch?: unknown }).__mcDispatch = (command: Command) =>
      appSession().store.dispatch(command);
    const name = params.get("name") ?? (screen === "room-play-host" ? "Mara" : "Ava");
    // `&each=1` (`e2e/room-each-hero-discard.spec.ts`, #1218): both seats play a deck of one test support whose Action has
    // an "each player discards 1 card from hand" cost (`dev-room-each-discard.ts`). It is a pack, and a guest plays a
    // room's game from the packs it has installed, so both devices load it, as two players who installed the mod would.
    const each = params.get("each") === "1" ? await import("./dev-room-each-discard.js") : null;
    if (each) {
      // The installed packs reload on their own schedule and replace the list, so the pack is put back whenever it goes.
      const { loadedPacks, onLoadedPacksChange, setLoadedPacks } = await import("../packs/pack-registry.js");
      const keep = (): void => {
        if (!loadedPacks().includes(each.eachDiscardPack)) setLoadedPacks([...loadedPacks(), each.eachDiscardPack]);
      };
      onLoadedPacksChange(keep);
      keep();
    }
    if (screen === "room-play-guest") {
      await room.joinRoom(params.get("code") ?? "", name);
      await until(() => room.roomState().connection === "connected" && room.roomState().seats.length > 0, "the lobby");
      // A real join remembers the room (the Rejoin row); the e2e that removes this guest checks it is forgotten.
      const joined = room.roomState();
      if (joined.code)
        (await import("../platform/recent-rooms.js")).rememberRoom(joined.code, "guest", Date.now(), joined.server);
      room.requestSeat("s2");
      await until(() => room.roomState().mySeats.length > 0, "a seat");
      return { key: SCENES.roomLobby, data: {} };
    }
    await room.hostRoom(name);
    await until(() => room.roomState().connection === "connected", "the room");
    (globalThis as { __mcRoomCode?: string | null }).__mcRoomCode = room.roomState().code;
    room.setLobby({
      settings: {
        playMode: params.get("mode") === "strict" ? "strict" : "host",
        // `&undo=ask|host|off|own`: the room's Undo policy (absent: the room's default for the mode).
        ...(params.get("undo") ? { undo: params.get("undo") as "ask" } : {}),
        multiSeat: false,
        chat: true,
        handover: params.get("handover") !== "0",
      },
      seats: [
        { id: "s1", label: "Spider-Man (Justice) - Core Set starter deck" },
        { id: "s2", label: "Captain Marvel (Leadership) - Core Set starter deck" },
      ],
    });
    room.requestSeat("s1");
    // The guest takes s2 at once when the lobby lets it (no request), or asks for it and waits to be assigned.
    await until(
      () => room.roomState().seats.some((s) => s.id === "s2" && (s.holder !== null || s.requests.length > 0)),
      "a guest taking or asking for s2",
    );
    const s2 = room.roomState().seats.find((s) => s.id === "s2");
    const asker = s2?.holder === null ? s2.requests[0] : undefined;
    if (asker) room.assignSeat("s2", asker.participant);
    await until(() => room.roomState().seats.every((s) => s.holder !== null), "both seats held");
    await room.startGame({
      scenarioId: "rhino",
      difficulty: "standard",
      players: each
        ? [
            {
              identityCardId: "01001a",
              deck: each.eachDiscardDeck("core-spider-man-justice"),
              aspects: ["justice"],
            },
            {
              identityCardId: "01010a",
              deck: each.eachDiscardDeck("core-captain-marvel-leadership"),
              aspects: ["leadership"],
            },
          ]
        : [{ starterDeckId: "core-spider-man-justice" }, { starterDeckId: "core-captain-marvel-leadership" }],
      seed: intParam(params.get("seed"), 7),
    });
    // `&setup=1`: through the setup deal and mulligan screen, as the lobby's Start does, instead of straight to the board.
    return { key: params.get("setup") === "1" ? SCENES.setupDeal : SCENES.board, data: {} };
  }
  // `?screen=room-competitive-host&name=Mara` and `?screen=room-competitive-guest&code=ABC123&name=Ava` (issue #883, dev only;
  // `e2e/competitive-room.spec.ts`): a real 1v1 Civil War Competitive room, the host Spider-Man on the registration side (s1)
  // and the guest Captain Marvel on the resistance side (s2). Each side seals a scenario for the other and readies; the host
  // starts the game once the room says both are ready (the room code is `__mcRoomCode`). Both land on their own board.
  if ((screen === "room-competitive-host" || screen === "room-competitive-guest") && __MC_TEST_HOOKS__) {
    const room = await import("../platform/room.js");
    const until = async (done: () => boolean, label: string, ms = 120_000): Promise<void> => {
      const end = Date.now() + ms;
      while (!done()) {
        if (Date.now() > end) throw new Error(`competitive room dev jump: timed out waiting for ${label}`);
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    };
    (globalThis as { __mcRoomState?: unknown }).__mcRoomState = room.roomState;
    const name = params.get("name") ?? (screen === "room-competitive-host" ? "Mara" : "Ava");
    // Each player picks their own deck on their own device (a precon here): the host's Start judges them.
    const precon = (starterDeckId: string) => {
      const option = deckOptionsOf([], POOL_CARDS, POOL_VERSION, POOL_DEPS).find(
        (o) => o.deck.source.kind === "precon" && (o.deck.source.starterDeckId as string) === starterDeckId,
      );
      if (!option) throw new Error(`competitive room dev jump: no precon ${starterDeckId}`);
      return option;
    };
    const sealed = (leader: string, sets: readonly string[]) => ({
      leaderScenarioId: leader,
      modularSetIds: sets,
      mainSchemeStageIds: [],
    });
    if (screen === "room-competitive-guest") {
      await room.joinRoom(params.get("code") ?? "", name);
      await until(() => room.roomState().connection === "connected" && room.roomState().seats.length > 0, "the lobby");
      room.requestSeat("s2");
      await until(() => room.roomState().mySeats.length > 0, "a seat");
      const chosen = await room.chooseDeck("s2", precon("core-captain-marvel-leadership"));
      if (!chosen.ok) throw new Error(`competitive room dev jump: deck ${chosen.reason}`);
      room.submitScenario(sealed("resistance-captain-america", ["new_avengers", "namor_modular", "secret_avengers"]));
      await until(() => room.roomState().competitive?.teams.resistance.submitted === true, "the sealed scenario");
      room.setTeamReady(true);
      return { key: SCENES.roomLobby, data: {} };
    }
    await room.hostRoom(name);
    await until(() => room.roomState().connection === "connected", "the room");
    (globalThis as { __mcRoomCode?: string | null }).__mcRoomCode = room.roomState().code;
    room.setCompetitive(
      [
        { id: "s1", team: "registration" },
        { id: "s2", team: "resistance" },
      ],
      true,
    );
    room.requestSeat("s1");
    // The guest takes s2 at once when the lobby lets it (no request), or asks for it and waits to be assigned.
    await until(
      () => room.roomState().seats.some((s) => s.id === "s2" && (s.holder !== null || s.requests.length > 0)),
      "a guest taking or asking for s2",
    );
    const s2 = room.roomState().seats.find((s) => s.id === "s2");
    const asker = s2?.holder === null ? s2.requests[0] : undefined;
    if (asker) room.assignSeat("s2", asker.participant);
    await until(() => room.roomState().seats.every((s) => s.holder !== null), "both seats held");
    const chosen = await room.chooseDeck("s1", precon("core-spider-man-justice"));
    if (!chosen.ok) throw new Error(`competitive room dev jump: deck ${chosen.reason}`);
    await until(() => room.roomState().seats.every((s) => s.deck !== null), "both decks");
    room.submitScenario(sealed("registration-iron-man", ["martial_law", "mighty_avengers", "paladin"]));
    await until(() => room.roomState().competitive?.teams.registration.submitted === true, "the sealed scenario");
    room.setTeamReady(true);
    await until(() => room.roomState().competitive?.canStart === true, "both sides ready");
    const result = await room.startCompetitive({ seed: intParam(params.get("seed"), 7) });
    if (!result.ok) {
      throw new Error(
        `competitive room dev jump: ${result.reason === "room" ? JSON.stringify(result.result) : result.reason}`,
      );
    }
    return { key: params.get("setup") === "1" ? SCENES.setupDeal : SCENES.board, data: {} };
  }
  // Epic Multiplayer, a real two-host pod (issue #882, dev only; `e2e/epic-pod.spec.ts`):
  // `?screen=room-epic-host&table=t1[&name=Olga]` makes the room (its code is `__mcRoomCode`), sets up two tables (t1 North,
  // t2 South, one pod, one seat each), hosts t1 and starts the game; `&table=t2&code=ABC234[&name=Theo]` joins that room, takes
  // t2's seat, becomes its host and starts t2 when the organizer starts. Both land on the board of their own group.
  // `?screen=room-epic-watch&code=ABC234[&table=t1]` joins as a watcher of one table and opens it as a live watch.
  // `__mcEpicDamageLoki(n)` damages Loki from this table's group; `__mcWatchTable(id)` swaps the watched table.
  if ((screen === "room-epic-host" || screen === "room-epic-watch") && __MC_TEST_HOOKS__) {
    return epicRoomJump(screen, params);
  }
  // `?screen=room-hands-board&as=host|guest&hands=0|1` (issue #887, dev only): a two-hero game on the board with a
  // made-up room around it and no room service. The host holds Captain Marvel (p2), the guest Spider-Man (p1), who acts
  // first, so the host's board shows the guest's hand (face down unless `hands=1`); `as=guest` is the guest's view.
  if (screen === "room-hands-board" && __MC_TEST_HOOKS__) {
    const { roomLobbyFixture, seatMoveOf } = await import("../view/room-lobby-fixture.js");
    const { previewRoomState } = await import("../platform/room.js");
    // Tips off, so the screenshot shows the table and not a first-run toast.
    const { guidePrefs, setGuidePrefs } = await import("../guide/guide-store.js");
    const { withLevel } = await import("../guide/guide-prefs.js");
    setGuidePrefs(withLevel(guidePrefs(), "hints"));
    const host = params.get("as") !== "guest";
    // `&seatmove=` as the lobby's (#886); `&pause=1` opens Pause over the board (scenes/boot.ts).
    const moved = seatMoveOf(params.get("seatmove"));
    const base = roomLobbyFixture(host ? "host" : "guest", "decks", moved ? { seatMove: moved } : {});
    const seat = (id: string, player: string, mine: boolean, holder: string, name: string, label: string) => ({
      ...base.seats[0]!,
      id,
      player,
      mine,
      holder,
      holderName: name,
      holderConnected: true,
      away: false,
      takenOver: false,
      mismatch: false,
      requests: [],
      label,
    });
    const hostId = "p0";
    previewRoomState({
      ...base,
      started: true,
      seats: [
        seat("s1", "p1", !host, "p1", "Ava", "Spider-Man (Justice)"),
        seat("s2", "p2", host, hostId, "Mara", "Captain Marvel (Leadership)"),
      ],
      mySeats: [host ? "s2" : "s1"],
      settings: { ...base.settings!, hostSeesHands: params.get("hands") === "1" },
    });
    await appSession().store.start({
      scenarioId: "rhino",
      difficulty: "standard",
      players: [{ starterDeckId: "core-spider-man-justice" }, { starterDeckId: "core-captain-marvel-leadership" }],
      seed: intParam(params.get("seed"), 7),
    } as SessionConfig);
    // `&setup=1`: the setup deal and mulligan screen instead of the board.
    return { key: params.get("setup") === "1" ? SCENES.setupDeal : SCENES.board, data: {} };
  }
  // `?screen=room-villain-follow[&pacing=each][&at=N]` (issue #881, dev only): a seated guest's villain phase over a
  // made-up room with no room service. The host leads (or `pacing=each`); `at=N` is the host's cursor, absent while the
  // host has not started. The game is the surge fixture's Rhino game, whose villain phase has no choice for the guest.
  if (screen === "room-villain-follow" && __MC_TEST_HOOKS__) {
    const { roomLobbyFixture } = await import("../view/room-lobby-fixture.js");
    const { previewRoomState } = await import("../platform/room.js");
    const { setSeatGameUp } = await import("../view/seat-context.js");
    const { guidePrefs, setGuidePrefs } = await import("../guide/guide-store.js");
    const { withLevel } = await import("../guide/guide-prefs.js");
    setGuidePrefs(withLevel(guidePrefs(), "hints"));
    const base = roomLobbyFixture("guest", "decks");
    const at = params.get("at");
    previewRoomState({
      ...base,
      started: true,
      seats: [
        {
          ...base.seats[0]!,
          id: "s1",
          player: "p1",
          mine: true,
          holder: "p1",
          holderName: "Ava",
          label: "Spider-Man (Justice)",
        },
      ],
      mySeats: ["s1"],
      settings: { ...base.settings!, villainPacing: params.get("pacing") === "each" ? "each" : "host" },
      villainCursor: at === null ? null : { key: "1", at: Number(at), state: "playing" },
    });
    setSeatGameUp(true);
    const { startDevSurgeGame } = await import("../store/dev-order-surge-game.js");
    const finish = await startDevSurgeGame();
    window.setTimeout(() => void finish(), 1500);
    return { key: SCENES.board, data: {} };
  }
  // `?screen=online`: Play online.
  // `&closed=host`: with the "room closed" notice over it (the guest of a room the host closed lands here); `admin`,
  // `removed`, `blocked` or `blocked-room`: what the admin of a self-hosted server did instead.
  // `&continue=1`: the notice also offers "Continue in single player" (for a made-up saved game id; pressing it fails).
  // `&seat=ABC234`: the "You have a seat in room ABC234 / Continue here" card (#886): a made-up sync link and seat beacon.
  if (screen === "online") {
    const seat = params.get("seat");
    if (seat) {
      localStorage.setItem("mcsync.code", "dev-seat-preview");
      localStorage.setItem("mc-online-seat", JSON.stringify({ code: seat.toUpperCase(), at: Date.now() }));
    }
    const why = params.get("closed");
    const closed = (
      {
        host: "closed-host",
        admin: "closed-admin",
        removed: "removed",
        blocked: "blocked",
        "blocked-room": "blocked-room",
      } as const
    )[why ?? ""];
    const data: OnlineData = closed
      ? {
          closedNotice: closed,
          ...(params.get("continue") === "1" ? { continueGameId: "dev-closed-room-game" } : {}),
        }
      : {};
    return { key: SCENES.online, data };
  }
  // `?screen=credits`: Art & Credits.
  if (screen === "credits") return { key: SCENES.credits, data: {} };
  // `?screen=mod-store&catalog=/packs/fixture.json&pack=fan-x`: the Mod Store, optionally on another catalog and open on a pack.
  if (screen === "mod-store") {
    const catalogUrl = params.get("catalog");
    const packId = params.get("pack");
    return { key: SCENES.modStore, data: { ...(catalogUrl ? { catalogUrl } : {}), ...(packId ? { packId } : {}) } };
  }
  // `?screen=extras-reader&book=book:rrg`: one rulebook in the Extras reader.
  if (screen === "extras-reader")
    return { key: SCENES.extrasReader, data: { bookId: params.get("book") ?? "book:rrg" } };
  // `?screen=side-story&story=thor-she-hulk-badlands-date`: a side story in its comic reader.
  if (screen === "side-story")
    return { key: SCENES.sideStoryReader, data: { storyId: params.get("story") ?? "thor-she-hulk-badlands-date" } };

  // `?screen=board&guidedemo=1`: G5a's `TUTORIAL_CONFIG` game, for G4c's spotlight/tag keyboard demo
  // (`scenes/guide-spotlight-demo.ts`, → / Space / ← to cycle, Esc to hide) — screenshottable well ahead of G5c's
  // real lesson controller existing. Board is started and left running underneath, the same shape as
  // `screen=choice`/`villain-interrupt` below; the demo overlay is launched once Board itself has started (see the
  // `BootScene.create` hand-off below, which mirrors its own `screen=pause` launch).
  if (screen === "board" && params.get("guidedemo") === "1") {
    await startDevTutorialGame();
    return { key: SCENES.board, data: {} };
  }

  // `?screen=board&tutorial=1`: the same `TUTORIAL_CONFIG` game, but as a real guided run (guided mode G5c,
  // `docs/guided-mode.md` §4) — `appSession().guidedRun` is what tells `BoardScene` to mount the guide controller
  // and its side panel (desktop/tablet landscape only in this part; see `scenes/board/guide-mount.ts`). Lesson 1
  // ("How to win") is G6b's own pre-game screen, not a board step, so it's marked done up front rather than run.
  // Goes through `guide/start-tutorial.ts`'s own `startTutorialGame` — the same call `scenes/how-to-win.ts`'s
  // "Start the fight" makes — rather than duplicating its steps here.
  if (screen === "board" && params.get("tutorial") === "1") {
    const { startTutorialGame } = await import("../guide/start-tutorial.js");
    await startTutorialGame();
    return { key: SCENES.board, data: {} };
  }

  // `?screen=board&fixture=holdon-scheme` / `&fixture=holdon-lethal` / `&fixture=holdon-close` (guided mode QA
  // item I, `docs/guided-mode.md` §4/§3.13): the three `store/dev-hold-on-game.ts` fixtures, stopped one End turn
  // away from `hintsFor`'s `schemeFinish`/`lethal`/`schemeClose` hint. No explicit level write here:
  // `defaultGuidePrefs.level` (`@mc/client`'s `guide/guide-prefs.ts`) is already `"full"`, which is what a jump
  // with no `mc-guide` record in `localStorage` reads — and leaving it alone (rather than forcing a run override,
  // which always wins over a saved level) is what lets QA pre-set `mc-guide` to `"off"` in `localStorage` before
  // this jump and see Hold on! stay silent. Must come before the generic `screen === "board"` catch-all below,
  // which would otherwise shadow it.
  if (
    screen === "board" &&
    (params.get("fixture") === "holdon-scheme" ||
      params.get("fixture") === "holdon-lethal" ||
      params.get("fixture") === "holdon-close")
  ) {
    await startDevHoldOnGame(params.get("fixture") as "holdon-scheme" | "holdon-lethal" | "holdon-close");
    return { key: SCENES.board, data: {} };
  }

  // `?screen=board&fixture=tips` (guided mode G10e QA, `docs/guided-mode.md` §4): the `store/dev-tips-game.ts`
  // fixture, stopped at round 2's own turn with a minion engaged (and a boost card with icons already flipped)
  // from round 1's villain phase — enough for `view/guide-tips.ts#tipsFor` to have a real candidate the moment
  // round 2 begins. Same no-explicit-level reasoning as the hold-on fixtures above: `defaultGuidePrefs.level` is
  // already `"full"`, so leaving `mc-guide` alone is what lets QA pre-set it to `"off"`/`"hints"` before this jump
  // and see tips stay silent. Must come before the generic `screen === "board"` catch-all below.
  if (screen === "board" && params.get("fixture") === "tips") {
    await startDevTipsGame();
    return { key: SCENES.board, data: {} };
  }

  // `?screen=board&fixture=mission[&mission=code][&overseer=code][&team=0][&deck=..][&hand=..][&atmission=..][&top=..]`: a one-seat
  // Rhino game with the Age of Apocalypse mission area in play (the mission, its Overseer and Mission Team), for the
  // board's mission-area zone, the ally destination question and the mission attempt's pair sheet. The campaign is not
  // registered in the client, so this is the only way to a mission (`store/dev-mission-game.ts`).
  // `&fixture=horsemen`: the Four Horsemen with Golden Horse on the first Horseman (Inspect's hit point floor note).
  if (screen === "board" && params.get("fixture") === "horsemen") {
    const { startDevHorsemenGame } = await import("../store/dev-mission-game.js");
    await startDevHorsemenGame();
    return { key: SCENES.board, data: {} };
  }

  // `?screen=replay[&commands=N][&at=N][&other=1][&scenario=id]` (issue #693): plays a short real game in the page, opens it as
  // a replay and shows it on the Board with the transport over it (`store/dev-replay-game.ts`). `at` starts it at that
  // position.
  if (screen === "replay") {
    if (params.get("epic") !== null) await injectEpicRoom(params);
    const [{ openDevReplay }, { enterReplay }] = await Promise.all([
      import("../store/dev-replay-game.js"),
      import("../replay/replay-mode.js"),
    ]);
    const host = await openDevReplay(intParam(params.get("commands"), 120), {
      otherBuild: params.get("other") === "1",
      ...(params.get("scenario") ? { scenarioId: params.get("scenario")! } : {}),
    });
    const at = intParam(params.get("at"), 0);
    if (at > 0) await host.seek(at);
    await enterReplay(host);
    return { key: SCENES.board, data: {} };
  }

  // `?screen=gameover`: a fresh Rhino game conceded at once, on Game over (its "Watch replay" action, issue #693).
  if (screen === "gameover") {
    const { store } = appSession();
    const cardWin = params.get("over") === "card-win";
    await store.start({
      scenarioId: cardWin ? "escape-the-museum" : "rhino",
      difficulty: "standard",
      players: [{ starterDeckId: "core-spider-man-justice" }],
      seed: 2026,
    });
    const game = store.state.game;
    if (game) await store.dispatch({ type: "concede", playerId: game.firstPlayerId });
    // `&over=win`: the same screen as a win, for comparing the campaign Victory look with the competitive one (issue #883).
    if (params.get("over") === "win" && store.state.game) {
      Object.assign(store.state.game, { outcome: { result: "win", reason: "villainDefeated" } });
    }
    // `&over=card-win`: Escape the Museum won by The Great Escape's own text (issue #1655).
    if (cardWin && store.state.game) {
      const { game: over, record } = store.state;
      const { cardId } = over.instances[over.mainScheme.instanceId]!;
      Object.assign(over.mainScheme, { stageIndex: 2 });
      Object.assign(over, { outcome: { result: "win", reason: "villainDefeated" } });
      // Some damage, so the Table MVP row shows too: the fullest a phone's win gets.
      const seats = record.seats.map((seat, index) => (index === 0 ? { ...seat, damage: 12 } : seat));
      Object.assign(record, { wonBy: { cardId, stageIndex: 2 }, seats });
    }
    return { key: SCENES.gameOver, data: {} };
  }

  // `&fixture=drones[&seats=N]`: a two-seat Ultron game at the first turn (up to four with `seats`), each seat with its own
  // facedown Drone, in hero form (the attack target picker's Drone labels, issue #357; `view/targeting-panel.test.ts`
  // plays the same game). Four seats give an attack five targets, one more than a page of the pad's direct picks.
  // `&choice=1` stops at the first setup decision instead, for PEEK AT TABLE's seat row (`view/seat-peek.ts`).
  if (screen === "board" && params.get("fixture") === "drones") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      await store.start({
        scenarioId: "ultron",
        difficulty: "standard",
        players: [
          { starterDeckId: "core-spider-man-justice" },
          { starterDeckId: "core-she-hulk-aggression" },
          { starterDeckId: "core-iron-man-aggression" },
          { starterDeckId: "core-captain-marvel-leadership" },
        ].slice(0, Math.min(4, Math.max(2, intParam(params.get("seats"), 2)))),
        seed: 1,
      });
      const stop = params.get("choice") === "1" ? 0 : 24;
      for (let step = 0; step < stop && store.state.legal?.actions.kind === "choice"; step++) {
        const { choice } = store.state.legal.actions;
        await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
      }
      const turn = store.state.legal?.actions;
      const flip = turn?.kind === "turn" ? turn.legal.find((entry) => entry.action.kind === "changeForm") : undefined;
      if (flip && stop > 0) await store.dispatch(flip.example);
    }
    return { key: SCENES.board, data: {} };
  }
  // `&fixture=commander`: Captain Marvel (alter-ego) and Spider-Man at the first turn, with Carol's Commander ("Action:
  // Choose a player to draw 1 card") used, so the sheet asks which player: VIEW TABLE beside each row (`view/seat-peek.ts`).
  if (screen === "board" && params.get("fixture") === "commander") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      await store.start({
        scenarioId: "rhino",
        difficulty: "standard",
        players: [{ starterDeckId: "core-captain-marvel-leadership" }, { starterDeckId: "core-spider-man-justice" }],
        seed: 1,
      });
      for (let step = 0; step < 24 && store.state.legal?.actions.kind === "choice"; step++) {
        const { choice } = store.state.legal.actions;
        await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
      }
      const turn = store.state.legal?.actions;
      const commander =
        turn?.kind === "turn"
          ? turn.legal.find((entry) => entry.action.kind === "useAbility" && /commander/.test(entry.action.abilityId))
          : undefined;
      if (commander) await store.dispatch(commander.example);
    }
    return { key: SCENES.board, data: {} };
  }
  // `&fixture=upgraded-drones`: Upgraded Drones attached to Ultron Drones, its discard action usable from the
  // environment tile (`store/dev-upgraded-drones-game.ts`, issue #462).
  if (screen === "board" && params.get("fixture") === "upgraded-drones") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startUpgradedDronesGame } = await import("../store/dev-upgraded-drones-game.js");
      await startUpgradedDronesGame(store);
    }
    return { key: SCENES.board, data: {} };
  }
  // `&fixture=tech-hand`: Iron Man in hero form with two Tech upgrades in play, for his hand size on the identity panel.
  if (screen === "board" && params.get("fixture") === "tech-hand") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startTechHandGame } = await import("../store/dev-tech-hand-game.js");
      await startTechHandGame(store);
    }
    return { key: SCENES.board, data: {} };
  }
  // `&fixture=sync-ratio`: SP//dr in hero form with two ready Interface upgrades and a card to pay for (issue #601).
  if (screen === "board" && params.get("fixture") === "sync-ratio") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startSyncRatioGame } = await import("../store/dev-sync-ratio-game.js");
      await startSyncRatioGame(store);
    }
    return { key: SCENES.board, data: {} };
  }
  // `&fixture=repurpose`: Iron Man in hero form with seven Tech upgrades in play and Repurpose in hand, for a pick panel
  // with more cards than a phone shows at once.
  if (screen === "board" && params.get("fixture") === "repurpose") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startRepurposeGame } = await import("../store/dev-repurpose-game.js");
      await startRepurposeGame(store);
    }
    return { key: SCENES.board, data: {} };
  }
  // `&fixture=dynamic-duo`: Luke Cage with Dynamic Duo and every Team-Up card of his deck in hand, for the pay bar's
  // "pay with it so Dynamic Duo can find it" (issue #966).
  if (screen === "board" && params.get("fixture") === "dynamic-duo") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startDynamicDuoGame } = await import("../store/dev-dynamic-duo-game.js");
      await startDynamicDuoGame(store);
    }
    return { key: SCENES.board, data: {} };
  }
  // `&fixture=combat-sense`: the Mod Store's Spider-Punisher (installed first) with two Weapon upgrades in play and
  // Enhanced Combat Sense in hand, for its one-tile-per-upgrade payment (issue #966).
  if (screen === "board" && params.get("fixture") === "combat-sense") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      await (await import("../packs/active-packs.js")).refreshActivePacks();
      const { startCombatSenseGame } = await import("../store/dev-combat-sense-game.js");
      await startCombatSenseGame(store);
    }
    return { key: SCENES.board, data: {} };
  }
  // `&fixture=stat-stars&ally=cypher|chamber|clea|black-cat|hulk`: one ally with printed consequential damage in play
  // on turn 1, for the stat badges against the printed card (`store/dev-stat-stars-game.ts`, issue #935).
  if (screen === "board" && params.get("fixture") === "stat-stars") {
    const { store } = appSession();
    const { isStatStarAlly, startStatStarsGame } = await import("../store/dev-stat-stars-game.js");
    const ally = params.get("ally");
    if (!gameRunning(store)) await startStatStarsGame(store, isStatStarAlly(ally) ? ally : "cypher");
    return { key: SCENES.board, data: {} };
  }
  // `&fixture=crowded`: three seats (Doctor Strange first) with the table full, for the Card size QA
  // (`store/dev-crowded-game.ts`).
  if (screen === "board" && params.get("fixture") === "crowded") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startCrowdedGame } = await import("../store/dev-crowded-game.js");
      await startCrowdedGame(store);
    }
    return { key: SCENES.board, data: {} };
  }
  // `&fixture=forms&hero=<name>[&side=hero][&cards=N][&labors=out]`: one hero with forms or a second deck
  // (`store/dev-form-decks-game.ts`).
  if (screen === "board" && params.get("fixture") === "forms") {
    const { startDevFormDeckGame, isFormDeckHero } = await import("../store/dev-form-decks-game.js");
    const hero = params.get("hero");
    const side = params.get("side") === "hero" ? "hero" : "alter-ego";
    const more = {
      cards: Number(params.get("cards")) || 0,
      laborsOut: params.get("labors") === "out",
      hand: (params.get("hand") ?? "").split(",").filter(Boolean),
    };
    if (isFormDeckHero(hero)) await startDevFormDeckGame(hero, side, more);
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=marks&kind=<captive|protect|glider|spells|show|place|freed|team|gauntlet|alarm>`: `store/dev-loose-marks-game.ts`.
  if (screen === "board" && params.get("fixture") === "marks") {
    const { startLooseMarksGame, isMarksKind, marksDevConfig } = await import("../store/dev-loose-marks-game.js");
    const kind = params.get("kind");
    if (isMarksKind(kind))
      await startLooseMarksGame(appSession().store, kind, async (state) => {
        const { DevStateHost } = await import("../engine/dev-state-host.js");
        const { useDevHost } = await import("../session.js");
        useDevHost(new DevStateHost(state, POOL_DEPS));
        await appSession().store.start(marksDevConfig(kind));
        return appSession().store;
      });
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=crowded-hero`: Drax stunned, exhausted, with Retaliate, vengeance counters and four upgrades, for the
  // identity panel's stat badges and HP plate under a full column (`store/dev-crowded-hero-game.ts`).
  if (screen === "board" && params.get("fixture") === "crowded-hero") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startCrowdedHeroGame } = await import("../store/dev-crowded-hero-game.js");
      await startCrowdedHeroGame(store);
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=ally-attachments` (#1655): an ally holding two upgrades and a minion holding one
  // (`store/dev-ally-attachments-game.ts`).
  if (screen === "board" && params.get("fixture") === "ally-attachments") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startAllyAttachmentsGame } = await import("../store/dev-ally-attachments-game.js");
      await startAllyAttachmentsGame(store);
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=sinister-six[&step=defeat|agent13]`: Team Leader's crisis icon and Taunting Presence keep threat on both
  // schemes, so the Thwart button, the villain's panel and the log say which card did it (#1295, #1298).
  if (screen === "board" && params.get("fixture") === "sinister-six") {
    const { startDevSinisterSixGame } = await import("../store/dev-sinister-six-game.js");
    await startDevSinisterSixGame(params.get("step"));
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=victory`: Specialized Training defeated and in the victory display (`store/dev-victory-game.ts`).
  if (screen === "board" && params.get("fixture") === "victory") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startVictoryDevGame } = await import("../store/dev-victory-game.js");
      await startVictoryDevGame(store);
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=multi-gun`: Venom and Spider-Man, a minion engaged with each, on Multi-Gun's "Choose a player" question,
  // so the sheet shows each seat's engaged minions (`store/dev-multi-gun-game.ts`, issue #911).
  if (screen === "board" && params.get("fixture") === "multi-gun") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startMultiGunGame } = await import("../store/dev-multi-gun-game.js");
      await startMultiGunGame(store);
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=grapnel-red-house`: Cable against Red Skull on Grapnel Launcher's "Choose a scheme to thwart", where The
  // Red House is offered once for THW and once for ATK (`store/dev-grapnel-red-house-game.ts`).
  if (screen === "board" && params.get("fixture") === "grapnel-red-house") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startGrapnelRedHouseGame } = await import("../store/dev-grapnel-red-house-game.js");
      await startGrapnelRedHouseGame(store);
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=caught-off-guard`: She-Hulk and Spider-Man, on Caught Off Guard's pick after Spider-Man reveals it, so
  // the first player is asked which of Spider-Man's cards goes (`store/dev-caught-off-guard-game.ts`, issue #1357).
  if (screen === "board" && params.get("fixture") === "caught-off-guard") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startCaughtOffGuardGame } = await import("../store/dev-caught-off-guard-game.js");
      await startCaughtOffGuardGame(store);
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=nowhere-is-safe`: Daredevil stopped in the villain phase on Nowhere is Safe's discard, two supports in
  // play, for the docked decision's choices (`store/dev-nowhere-is-safe-game.ts`).
  if (screen === "board" && params.get("fixture") === "nowhere-is-safe") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startNowhereIsSafeGame } = await import("../store/dev-nowhere-is-safe-game.js");
      const finish = await startNowhereIsSafeGame(store);
      // The walkthrough only collects beats while Board is mounted.
      onceBoardIsUp(finish);
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=order-players&heroes=N`: stopped on Assault on NORAD's "order the players" (`store/dev-order-players-game.ts`).
  if (screen === "board" && params.get("fixture") === "order-players") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startOrderPlayersGame } = await import("../store/dev-order-players-game.js");
      const finish = await startOrderPlayersGame(store, Number(params.get("heroes") ?? 2));
      onceBoardIsUp(finish);
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=retaliate-order`: stopped on the order of the retaliates Gang-Up left waiting, so the first player decides
  // (`store/dev-retaliate-order-game.ts`, issue #1827).
  if (screen === "board" && params.get("fixture") === "retaliate-order") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startRetaliateOrderGame } = await import("../store/dev-retaliate-order-game.js");
      const finish = await startRetaliateOrderGame(store);
      // The walkthrough only collects beats while Board is mounted.
      onceBoardIsUp(finish);
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=engaged-target`: Iron Man and Spider-Man against Ultron, each with a facedown Drone, on Repulsor Blast's
  // choose-an-enemy, so each Drone tile says who it is engaged with (`store/dev-engaged-target-game.ts`, issue #1001).
  if (screen === "board" && params.get("fixture") === "engaged-target") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startEngagedTargetGame } = await import("../store/dev-engaged-target-game.js");
      await startEngagedTargetGame(store);
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=villainous-target`: Elektra against Klaw with Melter in play, before her basic attack, so its target
  // picker shows "+ ?" for her facedown villainous boost card (`store/dev-villainous-target-game.ts`, issue #1414).
  if (screen === "board" && params.get("fixture") === "villainous-target") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startVillainousTargetGame } = await import("../store/dev-villainous-target-game.js");
      await startVillainousTargetGame(store);
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=killer-instinct`: the same game on to Elektra's attack on Klaw, at the Killer Instinct offer on her
  // turned-up boost card, which the prompt shows (`store/dev-killer-instinct-game.ts`, issue #1511).
  if (screen === "board" && params.get("fixture") === "killer-instinct") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startKillerInstinctGame } = await import("../store/dev-killer-instinct-game.js");
      await startKillerInstinctGame(store);
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=status-target`: Iron Man and Spider-Man against Rhino, on Repulsor Blast's choose-an-enemy with a tough
  // Sandman and a stunned Shocker, so each tile shows its statuses (`store/dev-status-target-game.ts`, issue #1243).
  if (screen === "board" && params.get("fixture") === "status-target") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startStatusTargetGame } = await import("../store/dev-status-target-game.js");
      await startStatusTargetGame(store);
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=status-attack`: the same game with Repulsor Blast's damage dealt to Rhino and Iron Man's turn open, so a
  // basic attack's target picker shows the tough Sandman's and the stunned Shocker's statuses (issue #1277).
  if (screen === "board" && params.get("fixture") === "status-attack") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startStatusAttackGame } = await import("../store/dev-status-target-game.js");
      await startStatusAttackGame(store);
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=attack-barred`: Hawkeye against Rhino on Vibranium Arrow's choose-an-enemy after Face the Past, so the
  // sheet says why Rhino is not offered (`store/dev-attack-barred-game.ts`, issue #1236).
  if (screen === "board" && params.get("fixture") === "attack-barred") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startAttackBarredGame } = await import("../store/dev-attack-barred-game.js");
      await startAttackBarredGame(store);
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=attack-barred-hand`: the same game after Vibranium Arrow defeats Crossfire, so the second arrow in hand
  // is tagged with Face the Past instead of "no target" (`store/dev-attack-barred-game.ts`, issue #1241).
  if (screen === "board" && params.get("fixture") === "attack-barred-hand") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startAttackBarredHandGame } = await import("../store/dev-attack-barred-game.js");
      await startAttackBarredHandGame(store);
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=peril`: a two-seat Brotherhood of Badoon game (Groot, Rocket) whose round-one villain phase stops on Blind
  // Side's Peril decision, for the other seat's hand face down when viewed (#1237, `store/dev-peril-game.ts`).
  if (screen === "board" && params.get("fixture") === "peril") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { PERIL_CONFIG, playToPeril } = await import("../store/dev-peril-game.js");
      await store.start(PERIL_CONFIG);
      // As with the villain-decision jump: the walkthrough only collects beats while Board is mounted.
      window.setTimeout(() => void playToPeril(store), 1500);
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=attackers`: Captain Marvel's turn in hero form with three ready allies, so "Who attacks?" offers four characters
  // (`store/dev-attackers-game.ts`).
  if (screen === "board" && params.get("fixture") === "attackers") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startAttackersGame } = await import("../store/dev-attackers-game.js");
      await startAttackersGame(store);
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=stunned-counter-punch`: a stunned Black Panther stopped on Counter-Punch's window after defending Rhino's
  // attack, so picking it warns that the stunned card cancels it (`store/dev-stunned-counter-punch-game.ts`, #1591).
  if (screen === "board" && params.get("fixture") === "stunned-counter-punch") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startStunnedCounterPunchGame } = await import("../store/dev-stunned-counter-punch-game.js");
      await startStunnedCounterPunchGame();
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=weapon-cost`: Groot in hero form against Ronan, Universal Weapon on Ronan and Armor Plating in play, so the
  // weapon's damage cost can be prevented and then paid (`store/dev-weapon-cost-game.ts`, #1655).
  if (screen === "board" && params.get("fixture") === "weapon-cost") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startWeaponCostGame } = await import("../store/dev-weapon-cost-game.js");
      await startWeaponCostGame();
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=amplify-withheld`: Elektra in hero form against Rhino, Ninja Stars on top of the encounter deck and an
  // amplify icon in play, so ending the turn shows a boost card that adds no amplify icon
  // (`store/dev-amplify-withheld-game.ts`, #1538).
  if (screen === "board" && params.get("fixture") === "amplify-withheld") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startAmplifyWithheldGame } = await import("../store/dev-amplify-withheld-game.js");
      await startAmplifyWithheldGame();
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=retaliate-ally`: the attackers game with a Whiplash (Retaliate 1) engaged, so an ally's basic attack on him is
  // warned of his Retaliate on the target tile (`store/dev-combat-reminders-game.ts`, issue #1424).
  if (screen === "board" && params.get("fixture") === "retaliate-ally") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startRetaliateAllyGame } = await import("../store/dev-combat-reminders-game.js");
      await startRetaliateAllyGame();
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=sidearm-attack`: Winter Soldier attacking Shocker with S.H.I.E.L.D. Sidearm taken, on its choose-an-enemy question
  // with the attacked Shocker marked (`store/dev-combat-reminders-game.ts`, issue #1424).
  if (screen === "board" && params.get("fixture") === "sidearm-attack") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startSidearmAttackGame } = await import("../store/dev-combat-reminders-game.js");
      await startSidearmAttackGame(store);
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=hand-drag`: a turn with one of each kind of card to drag out of the hand (issue #1800,
  // `store/dev-hand-drag-game.ts`).
  if (screen === "board" && params.get("fixture") === "hand-drag") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startHandDragGame } = await import("../store/dev-hand-drag-game.js");
      await startHandDragGame(store);
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=ability-drag`: Iron Man in hero form with upgrades and a support to drag onto their targets
  // (`store/dev-ability-drag-game.ts`). `&pick=two`: Captain Marvel with a card that has two Actions to use.
  if (screen === "board" && params.get("fixture") === "ability-drag") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startAbilityDragGame, startTwoActionsGame } = await import("../store/dev-ability-drag-game.js");
      await (params.get("pick") === "two" ? startTwoActionsGame : startAbilityDragGame)(store);
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=slingshot`: Maria Hill's first turn with Slingshot and Energy in hand, so a tap on Slingshot asks "Play it" or
  // her Action (issue #634, `store/dev-slingshot-game.ts`).
  if (screen === "board" && params.get("fixture") === "slingshot") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startSlingshotDevGame } = await import("../store/dev-slingshot-game.js");
      await startSlingshotDevGame(store);
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=abilities`: Captain Marvel's turn with five or more usable abilities on the table, so the pad's RT layer
  // has a second page (`store/dev-many-abilities-game.ts`).
  if (screen === "board" && params.get("fixture") === "abilities") {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { startManyAbilitiesGame } = await import("../store/dev-many-abilities-game.js");
      await startManyAbilitiesGame(store);
    }
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=shadowland[&corruption=N][&traps=N][&flip=1]`: Shadow Labyrinth's trap deck and discard, Creeping Corruption
  // with counters and The Streets Below in the villain area, as a preset board state (`store/dev-shadowland-game.ts`).
  if (screen === "board" && params.get("fixture") === "shadowland") {
    const { startDevShadowlandGame } = await import("../store/dev-shadowland-game.js");
    await startDevShadowlandGame({
      corruption: intParam(params.get("corruption"), 4),
      traps: intParam(params.get("traps"), 5),
      flip: params.get("flip") === "1",
    });
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=zemo[&bare=all|none][&minions=N]`: a Baron Zemo game at the first player turn with the Tactical Board Member
  // bare, for the evidence view and the accusation, and N minions engaged for the Enemies tab (`store/dev-zemo-game.ts`).
  if (screen === "board" && params.get("fixture") === "zemo") {
    const { startDevZemoGame } = await import("../store/dev-zemo-game.js");
    const bare = params.get("bare");
    await startDevZemoGame(
      bare === "all" || bare === "none" ? bare : "tactical",
      Number(params.get("minions") ?? 0) || 0,
    );
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=team-building-pay`: issue #569's game, at the payment Team-Building Exercise opens
  // (`store/dev-team-building-pay-game.ts`).
  if (screen === "board" && params.get("fixture") === "team-building-pay") {
    const { startTeamBuildingPayGame } = await import("../store/dev-team-building-pay-game.js");
    const { store } = appSession();
    if (!gameRunning(store)) await startTeamBuildingPayGame(store);
    return { key: SCENES.board, data: {} };
  }

  // `?screen=board&fixture=prompt-*`: the prompts of issue #1655, each stopped where its wording shows
  // (`store/dev-prompt-clarity-game.ts`).
  if (screen === "board" && params.get("fixture")?.startsWith("prompt-")) {
    const { startPromptClarityGame } = await import("../store/dev-prompt-clarity-game.js");
    const { store } = appSession();
    const finish = gameRunning(store) ? null : await startPromptClarityGame(store, params.get("fixture")!);
    // As with the threat window: the walkthrough only collects beats while Board is mounted, so this waits for it.
    const mounted = (): boolean => Boolean((window as { __mcBoardDebug?: unknown }).__mcBoardDebug);
    const poll = window.setInterval(() => {
      if (!mounted()) return;
      window.clearInterval(poll);
      void finish?.();
    }, 250);
    return { key: SCENES.board, data: {} };
  }

  // `?screen=board&fixture=museum[&balanced=1]`: Galaxy's Most Wanted's Infiltrate the Museum as its campaign issue
  // launches it, The Collection holding a card per seat; `balanced=1` signs the run on the Balanced house rule, so the
  // Collector's Balanced scan and note show (issue #1655).
  if (screen === "board" && params.get("fixture") === "museum" && __MC_TEST_HOOKS__) {
    const fixtures = await import("../campaign/dev-fixtures.js");
    const { store } = appSession();
    if (!gameRunning(store)) await fixtures.startGmwMuseum(campaignService(), store, params.get("balanced") === "1");
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=enchantress`: a real Enchantress game stopped at round 3's turn with a Kiss of Temptation owed, the Crown
  // on Enchantress and the Gaze still hidden (`store/dev-enchantress-game.ts`).
  if (screen === "board" && params.get("fixture") === "enchantress") {
    const { startEnchantressGame } = await import("../store/dev-enchantress-game.js");
    const { store } = appSession();
    const at = params.get("at");
    const variant = at === "call-pay" || at === "call-none" || at === "greed-pay" || at === "greed-none" ? at : "start";
    if (!gameRunning(store)) await startEnchantressGame(store, variant);
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=god-of-lies`: a real God of Lies game at round 1's turn; `&at=ready` is the Avatar one hit from
  // falling, `&at=swap` plays on until it is shattered and swapped (`store/dev-god-of-lies-game.ts`).
  if (screen === "board" && params.get("fixture") === "god-of-lies") {
    const { startGodOfLiesGame } = await import("../store/dev-god-of-lies-game.js");
    const { store } = appSession();
    const at = params.get("at");
    if (!gameRunning(store)) await startGodOfLiesGame(store, at === "swap" || at === "ready" ? at : "start");
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=sense`: Daredevil (with his Sense deck) and Echo, two seats, for the side-deck and Team-Up blurb layout.
  if (screen === "board" && params.get("fixture") === "sense") {
    const { startDevSenseGame } = await import("../store/dev-sense-game.js");
    await startDevSenseGame();
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=drang-phase`: Venom against Drang with an interrupt, a defend and two minions to order ahead of him.
  if (screen === "board" && params.get("fixture") === "drang-phase") {
    const { startDrangPhaseDevGame } = await import("../store/dev-drang-phase-game.js");
    await startDrangPhaseDevGame();
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=sense-hero`: Daredevil alone, flipped to his hero face, so the Sense deck's top card offers "Play it".
  if (screen === "board" && params.get("fixture") === "sense-hero") {
    const { startDevSenseHeroGame } = await import("../store/dev-sense-game.js");
    await startDevSenseHeroGame();
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=klaw-attachment` / `&fixture=player-side-scheme` (table readability, #763 to #769): `store/dev-table-readability-game.ts`.
  if (screen === "board" && params.get("fixture") === "klaw-attachment") {
    const { startDevKlawAttachmentGame } = await import("../store/dev-table-readability-game.js");
    await startDevKlawAttachmentGame();
    return { key: SCENES.board, data: {} };
  }
  if (screen === "board" && params.get("fixture") === "player-side-scheme") {
    const { startDevPlayerSideSchemeGame } = await import("../store/dev-table-readability-game.js");
    await startDevPlayerSideSchemeGame();
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=space-pirates[&card=commander]` (#1655): `store/dev-space-pirates-game.ts`; end the turn to see the
  // removal.
  if (screen === "board" && params.get("fixture") === "space-pirates") {
    const { startDevSpacePiratesGame } = await import("../store/dev-space-pirates-game.js");
    await startDevSpacePiratesGame(params.get("card"));
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=play-area-order[&order=played|type|cost|aspect|name][&copies=1]` (#768, #1584) and `&fixture=surge` (#764):
  // `store/dev-order-surge-game.ts`.
  if (screen === "board" && params.get("fixture") === "play-area-order") {
    const { startDevPlayAreaOrderGame } = await import("../store/dev-order-surge-game.js");
    await startDevPlayAreaOrderGame(params.get("order"), params.get("copies") === "1");
    return { key: SCENES.board, data: {} };
  }
  // `&fixture=player-pick&pick=order|one|manifold|mission[&seats=2..4]` (#659): a question that picks players (`store/dev-player-pick-game.ts`).
  if (screen === "board" && params.get("fixture") === "player-pick") {
    const { PLAYER_PICKS, startPlayerPickDevGame } = await import("../store/dev-player-pick-game.js");
    const pick = PLAYER_PICKS.find((each) => each === params.get("pick")) ?? "order";
    if (!gameRunning(appSession().store)) await startPlayerPickDevGame(pick, intParam(params.get("seats"), 2));
    return { key: SCENES.board, data: {} };
  }
  // `&fixture=hand-pick&pick=cards|cost|cost-two|research|meditate|bunker` (#659): a question about the hand
  // alone (`store/dev-hand-pick-game.ts`).
  if (screen === "board" && params.get("fixture") === "hand-pick") {
    const { HAND_PICKS, startHandPickDevGame } = await import("../store/dev-hand-pick-game.js");
    await startHandPickDevGame(HAND_PICKS.find((pick) => pick === params.get("pick")) ?? "cards");
    return { key: SCENES.board, data: {} };
  }
  // `&fixture=deck-pick&pick=few|covered|covered-many|many|look|discard|order` (#1829): a question about cards
  // found in a deck (`store/dev-deck-pick-game.ts`).
  if (screen === "board" && params.get("fixture") === "deck-pick") {
    const { DECK_PICKS, startDeckPickDevGame } = await import("../store/dev-deck-pick-game.js");
    await startDeckPickDevGame(DECK_PICKS.find((pick) => pick === params.get("pick")) ?? "few");
    return { key: SCENES.board, data: {} };
  }
  // `&fixture=lone-discard&pick=scout|villain` (#1827): a card effect that may discard one card
  // (`store/dev-lone-discard-game.ts`).
  if (screen === "board" && params.get("fixture") === "lone-discard") {
    const games = await import("../store/dev-lone-discard-game.js");
    const { useDevHost } = await import("../session.js");
    const pick = games.LONE_DISCARDS.find((each) => each === params.get("pick")) ?? "scout";
    useDevHost(await games.loneDiscardHost(pick));
    const ask = await games.startLoneDiscardGame(appSession().store, pick);
    // The walkthrough only collects beats while Board is mounted.
    if (pick === "villain") onceBoardIsUp(ask);
    else await ask();
    return { key: SCENES.board, data: {} };
  }
  // `&fixture=villain-pay|villain-search` (#1829): a payment or a search in the villain phase
  // (`store/dev-villain-pay-game.ts`).
  const villainAsks = params.get("fixture");
  if (screen === "board" && (villainAsks === "villain-pay" || villainAsks === "villain-search")) {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const games = await import("../store/dev-villain-pay-game.js");
      const start = villainAsks === "villain-pay" ? games.startVillainPayGame : games.startVillainSearchGame;
      // The walkthrough only collects beats while Board is mounted.
      onceBoardIsUp(await start(store));
    }
    return { key: SCENES.board, data: {} };
  }
  // `&fixture=flyout&pick=patrol|target|target-many|target-discard|apartment|mixed` (#1829): cards that come out over
  // the table to be picked (`store/dev-flyout-game.ts`).
  if (screen === "board" && params.get("fixture") === "flyout") {
    const { FLYOUTS, startFlyoutDevGame } = await import("../store/dev-flyout-game.js");
    await startFlyoutDevGame(FLYOUTS.find((pick) => pick === params.get("pick")) ?? "patrol");
    return { key: SCENES.board, data: {} };
  }
  // `&fixture=asked-box&pick=effects|response|abilities|number|scheme[&seats=2]` (#659): a question asked beside its card
  // (`store/dev-asked-box-game.ts`).
  if (screen === "board" && params.get("fixture") === "asked-box") {
    const { ASKED_BOXES, startAskedBoxDevGame } = await import("../store/dev-asked-box-game.js");
    const pick = ASKED_BOXES.find((each) => each === params.get("pick")) ?? "effects";
    await startAskedBoxDevGame(pick, intParam(params.get("seats"), 1));
    return { key: SCENES.board, data: {} };
  }
  // `&fixture=play-area-full` (#659): Iron Man with 30 cards in play (`store/dev-play-area-full-game.ts`).
  if (screen === "board" && params.get("fixture") === "play-area-full") {
    const { startPlayAreaFullGame } = await import("../store/dev-play-area-full-game.js");
    await startPlayAreaFullGame(params.get("cards"), params.get("enemies") === "1");
    return { key: SCENES.board, data: {} };
  }
  // `&fixture=villains&scenario=tower-defense&heroes=4&minions=2` (#659): several villains, all of them busy; and
  // `&fixture=wideawake&under=2`: cards in Project Wideawake's prison (`store/dev-villains-game.ts`).
  const under = intParam(params.get("under"), 0);
  if (screen === "board" && (params.get("fixture") === "villains" || under > 0)) {
    const { startPrisonGame, startVillainsGame } = await import("../store/dev-villains-game.js");
    const count = (name: string, fallback: number): number => intParam(params.get(name), fallback);
    await (under > 0
      ? startPrisonGame(under)
      : startVillainsGame(params.get("scenario") ?? "tower-defense", count("heroes", 1), count("minions", 0)));
    return { key: SCENES.board, data: {} };
  }
  // `&fixture=wideawake`, `&fixture=zola-late` and `&fixture=villain-stack` (#659): crowded tables
  // (`store/dev-crowded-tables.ts`).
  const crowded = params.get("fixture");
  if (screen === "board" && (crowded === "wideawake" || crowded === "zola-late" || crowded === "villain-stack")) {
    const tables = await import("../store/dev-crowded-tables.js");
    await (crowded === "wideawake"
      ? tables.startWideawakeGame()
      : crowded === "zola-late"
        ? tables.startZolaLateGame(params.get("extras") === "1")
        : tables.startVillainStackGame(params.get("beside") === "1"));
    return { key: SCENES.board, data: {} };
  }
  // `&fixture=zola-full[&heroes=N]` (#659): every group of cards crowded (`store/dev-zola-full-game.ts`).
  if (screen === "board" && params.get("fixture") === "zola-full") {
    const { startZolaFullGame } = await import("../store/dev-zola-full-game.js");
    await startZolaFullGame(Number(params.get("heroes") ?? 1));
    return { key: SCENES.board, data: {} };
  }
  // `&fixture=play-area-pick` (#659): the same table on Caught Off Guard's pick, or with
  // `&from=defend` on the villain's attack before it (`store/dev-play-area-pick-game.ts`).
  if (screen === "board" && params.get("fixture") === "play-area-pick") {
    const { startPlayAreaPickGame } = await import("../store/dev-play-area-pick-game.js");
    await startPlayAreaPickGame(params.get("cards"), params.get("from"));
    return { key: SCENES.board, data: {} };
  }
  if (screen === "board" && params.get("fixture") === "surge") {
    const { startDevSurgeGame } = await import("../store/dev-order-surge-game.js");
    const finish = await startDevSurgeGame();
    // The walkthrough only collects beats while Board is mounted: the turn ends once it is up.
    if (params.get("delay") !== "manual") window.setTimeout(() => void finish(), Number(params.get("delay")) || 1500);
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=grounded`: Jubilee on round 2 with Grounded in play, for Flip to hero's additional cost.
  // `?screen=board&fixture=jackpot`: Domino paused on Jackpot!'s response to Luck Be a Lady's discard (#222).
  // `?screen=board&fixture=work-life-ally`: Work-Life Balance used with an ally while Jessica is stalwart; the log says
  // why the confuse option was not offered (#412).
  if (screen === "board" && params.get("fixture") === "work-life-ally") {
    const { startDevWorkLifeAllyGame } = await import("../store/dev-work-life-game.js");
    await startDevWorkLifeAllyGame();
    // One ally is the pick's only candidate, which the Board would answer itself (#1135); this fixture shows the sheet.
    holdSoleTargetAnswer(appSession().store.state.gameId);
    return { key: SCENES.board, data: {} };
  }

  // `?screen=board&fixture=work-life-flip`: Jessica in alter-ego form with Work-Life Balance in play, so changing form
  // asks which hand card to discard (#1314).
  if (screen === "board" && params.get("fixture") === "work-life-flip") {
    const { startDevWorkLifeFlipGame } = await import("../store/dev-work-life-game.js");
    await startDevWorkLifeFlipGame();
    return { key: SCENES.board, data: {} };
  }

  // `?screen=board&fixture=iron-lad`: Hulkling's Iron Lad attacks with no other Avenger ally out, so his interrupt is not
  // offered and the board says why (#431).
  // `&fixture=aneka`: the same with Black Panther's Aneka and no other Dora Milaje ally to choose.
  if (screen === "board" && (params.get("fixture") === "iron-lad" || params.get("fixture") === "aneka")) {
    const { store } = appSession();
    if (!gameRunning(store)) {
      const { playAllyAttack } = await import("../store/dev-iron-lad-game.js");
      await playAllyAttack(store, params.get("fixture")!, false);
    }
    return { key: SCENES.board, data: {} };
  }

  // `?screen=board&fixture=make-the-call`: Captain Marvel with Make the Call in hand and an ally in her discard pile, so
  // playing it lists the allies in the discard piles and whose pile each is in (#419); `&tight=1` first spends down the
  // hand so the allies it cannot pay for are shown dimmed; `&many=1` moves every ally in the deck to the discard pile,
  // so the list is longer than a phone's sheet holds and pages (#420); `&free=1` adds a 0-cost ally under the others (#1050).
  if (screen === "board" && params.get("fixture") === "make-the-call") {
    const { startDevMakeTheCallGame } = await import("../store/dev-make-the-call-game.js");
    await startDevMakeTheCallGame(params.get("tight") === "1", params.get("many") === "1", params.get("free") === "1");
    return { key: SCENES.board, data: {} };
  }

  // `?screen=board&fixture=heart-panther`: Black Panther (Shuri) with the T'Challa ally in play and Heart of the
  // Panther in hand, which the hand shows as playable, not "needs partner" (#425).
  if (screen === "board" && params.get("fixture") === "heart-panther") {
    const { startDevHeartPantherGame } = await import("../store/dev-heart-panther-game.js");
    await startDevHeartPantherGame();
    return { key: SCENES.board, data: {} };
  }

  // `?screen=board&fixture=option-reasons`: Nick Fury's "choose one" with its threat option disabled, and why (#412).
  if (screen === "board" && params.get("fixture") === "option-reasons") {
    const { startDevOptionReasonsGame } = await import("../store/dev-option-reasons-game.js");
    await startDevOptionReasonsGame();
    return { key: SCENES.board, data: {} };
  }

  // `?screen=board&fixture=molecular-decay`: Scarlet Witch paused on Chaos Control as Molecular Decay counts the boost
  // icons on the cards it discarded; the sheet lists them with their icons (#1098).
  if (screen === "board" && params.get("fixture") === "molecular-decay") {
    const { startDevMolecularDecayGame } = await import("../store/dev-molecular-decay-game.js");
    await startDevMolecularDecayGame();
    return { key: SCENES.board, data: {} };
  }

  if (screen === "board" && params.get("fixture") === "jackpot") {
    const { startDevJackpotGame } = await import("../store/dev-jackpot-game.js");
    await startDevJackpotGame();
    return { key: SCENES.board, data: {} };
  }

  // `?screen=board&fixture=gamma-blast`: Spectrum's Gamma Blast, stopped on the response window its sentence holds (#410):
  // the Gamma form's response is headed by the form change it answers, not by the attack.
  if (screen === "board" && params.get("fixture") === "gamma-blast") {
    const { startGammaBlastDevGame } = await import("../store/dev-gamma-blast-game.js");
    await startGammaBlastDevGame(appSession().store);
    return { key: SCENES.board, data: {} };
  }

  // `?screen=board&fixture=giant-wasp`: Wasp in her Giant face; the log names the face ("You changed to Giant Wasp.").
  if (screen === "board" && params.get("fixture") === "giant-wasp") {
    const { startGiantWaspDevGame } = await import("../store/dev-giant-wasp-game.js");
    await startGiantWaspDevGame(appSession().store);
    return { key: SCENES.board, data: {} };
  }

  // `&fixture=jessica-peek`: Jessica Drew's "Look at the top card of any deck" against Red Skull (#1289).
  if (screen === "board" && params.get("fixture") === "jessica-peek") {
    const { startJessicaPeekDevGame } = await import("../store/dev-jessica-peek-game.js");
    await startJessicaPeekDevGame(appSession().store);
    return { key: SCENES.board, data: {} };
  }

  if (screen === "board" && params.get("fixture") === "grounded") {
    const { startDevGroundedGame } = await import("../store/dev-mission-game.js");
    await startDevGroundedGame();
    return { key: SCENES.board, data: {} };
  }

  if (screen === "board" && params.get("fixture") === "mission") {
    const { startDevMissionGame } = await import("../store/dev-mission-game.js");
    const codes = (name: string): string[] => (params.get(name) ?? "").split(",").filter(Boolean);
    await startDevMissionGame({
      mission: params.get("mission") ?? "45167a",
      overseer: params.get("overseer") ?? "45182a",
      team: params.get("team") !== "0",
      deck: codes("deck"),
      hand: codes("hand"),
      atMission: codes("atmission"),
      top: codes("top"),
      attempts: Number(params.get("attempts") ?? 0),
    });
    return { key: SCENES.board, data: {} };
  }

  if (screen === "board" || screen === "pause" || screen === "rules" || screen === "settings") {
    await startDevGame();
    if (screen === "settings") return { key: SCENES.settings, data: {} };
    if (screen === "rules") {
      const tab = params.get("tab");
      const query = params.get("q");
      const data: RulesSceneData = {
        ...(tab ? { initialTab: tab as RulesTab } : {}),
        ...(query ? { initialQuery: query } : {}),
      };
      return { key: SCENES.rules, data };
    }
    return { key: SCENES.board, data: {} };
  }

  // `?screen=story&campaign=gmw&page=museum[&picture=museum-a]`: a campaign story page (#1682), with the box's own cast as
  // the heroes and nothing remembered as read; `&picture=` picks one of a page's alternatives. Dev builds only.
  if (screen === "story" && __MC_TEST_HOOKS__) {
    const { storyPagesOf } = await import("../campaign/story-pages/index.js");
    const { storyFor } = await import("../campaign/story.js");
    const campaignId = params.get("campaign") ?? "gmw";
    const pageId = params.get("page") ?? storyPagesOf(campaignId)[0]?.id ?? "";
    const heroIds = storyFor(campaignId)?.castIdentityIds ?? [];
    const only = params.get("picture");
    return {
      key: SCENES.campaignStory,
      data: {
        campaignId,
        pageIds: [pageId],
        seed: "dev",
        heroIds,
        ...(heroIds[0] ? { holderId: heroIds[0] } : {}),
        returnTo: { key: SCENES.campaignSaga },
        preview: true,
        ...(only ? { only } : {}),
      },
    };
  }

  // `?screen=scenario-intro[&scenario=rhino]`: a one-off scenario's intro artboard over a started dev game.
  if (screen === "scenario-intro") {
    await startDevGame();
    return { key: SCENES.scenarioIntro, data: { scenarioId: params.get("scenario") ?? "rhino" } };
  }

  if (screen === "setup-deal") {
    await startDevSetupGame();
    return { key: SCENES.setupDeal, data: {} };
  }

  // `?screen=inspect&fixture=work-life`: Inspect on Work-Life Balance while its action has no valid target (#412).
  if (screen === "inspect" && params.get("fixture") === "work-life") {
    const { startDevWorkLifeGame } = await import("../store/dev-work-life-game.js");
    const instanceId = await startDevWorkLifeGame();
    if (!instanceId) return { key: SCENES.board, data: {} };
    return {
      key: SCENES.inspect,
      data: { instanceId, siblings: [instanceId] } satisfies InspectData,
    };
  }

  // `?screen=inspect&fixture=iron-lad`: Iron Lad's Inspect sheet after he attacked alone, so "Right now" says his
  // interrupt has no other ready Avenger ally to exhaust (#431).
  if (screen === "inspect" && (params.get("fixture") === "iron-lad" || params.get("fixture") === "aneka")) {
    const { NOT_OFFERED_GAMES, playAllyAttack } = await import("../store/dev-iron-lad-game.js");
    const { store } = appSession();
    const fixture = params.get("fixture")!;
    await playAllyAttack(store, fixture);
    const code = NOT_OFFERED_GAMES[fixture]!.code;
    const lad = Object.values(store.state.game?.instances ?? {}).find((i) => i.cardId === code)?.instanceId;
    if (!lad) return { key: SCENES.board, data: {} };
    return { key: SCENES.inspect, data: { instanceId: lad, siblings: [lad] } satisfies InspectData };
  }

  // `?screen=inspect&cardId=50183a`: a card's printed sheet from the content alone, as a picker opens it (a
  // double-sided card's side toggle, #1493).
  if (screen === "inspect" && params.get("cardId")) {
    const { defaultFaceFor } = await import("../art/art-source.js");
    const card = POOL_CARDS.find((c) => (c.id as string) === params.get("cardId"));
    if (card) return { key: SCENES.inspect, data: { card: { cardId: card.id, face: defaultFaceFor(card) } } };
  }

  // `?screen=inspect[&card=N]`: the Inspect sheet over a live board, open on
  // the Nth card of the opening hand (default the first), for checking the
  // sheet against D08/P14/T06 at every size without clicking through a game.
  // The mulligan is kept as dealt, so the sheet reads a hand card during the
  // player's own turn — the state D08 draws — rather than a mulligan option.
  if (screen === "inspect") {
    await startDevGame();
    const { store } = appSession();
    if (store.state.game?.pendingChoice) await store.resolveChoice([]);
    const state = store.state;
    if (!state.game || state.perspectiveId === null) return { key: SCENES.board, data: {} };
    const hand = boardModel(state.game, state.perspectiveId, POOL_DEPS).hand.map((card) => card.instanceId);
    const index = Number(params.get("card") ?? "0");
    const instanceId = hand[Number.isInteger(index) && index >= 0 ? index : 0];
    if (!instanceId) return { key: SCENES.board, data: {} };
    return { key: SCENES.inspect, data: { instanceId, siblings: hand } satisfies InspectData };
  }

  // `?screen=choice`: the pending-choice overlay, open on a real `chooseTarget` with a real source card — Doctor
  // Strange's Spell Mastery, resolving Crimson Bands of Cyttorak's own "Special: Stun an enemy and deal 7 damage to
  // it." (the same scenario `view/choice-source.test.ts` and `view/choice-source-panel.test.ts` pin down), so the
  // source-card rail/strip (`view/choice-source-panel.ts`) has a real card and ability line to draw. Board is
  // started and left running underneath: `#syncChoiceOverlay` opens the sheet itself the moment it sees the state
  // already carries a `pendingChoice`, same as a real game reaching this choice mid-session.
  if (screen === "choice") {
    await startDevChoiceGame();
    return { key: SCENES.board, data: {} };
  }

  // `?screen=villain-interrupt`: a real villain phase, paused on Spider-Man's own optional Hero Interrupt
  // ("Spider-Sense", `01001a.spider-sense` — "When the villain attacks you, you may draw 1 card") — a real
  // `chooseTriggers` the viewer can answer, for the villain-phase inline interrupt's own source-card strip
  // (`scenes/villain-phase.ts`'s `#drawInterrupt`, which shows *what's attacking*, not just the candidate card).
  // Both Board and the villain-phase overlay are started already running, same as `screen=choice` above: Board's
  // subscription sees the state as it already stands, `lastEvents` included, so `#openVillainWalkthrough` and
  // `#syncChoiceOverlay` both fire exactly as they would mid-session.
  if (screen === "villain-interrupt") {
    await startDevVillainInterruptGame();
    return { key: SCENES.board, data: {} };
  }

  // `?screen=villain-boost-interrupt`: a real Scarlet Witch game paused on Chaos Control's boost-count window ("When
  // boost icons on an encounter card would be counted"), the interrupt panel showing the counted boost card (#172).
  // The boost is Crowd Control, a side scheme lying on its side; `&seed=4` counts "I'm Tough!", a portrait card (#285).
  if (screen === "villain-boost-interrupt") {
    const finish = await startDevBoostInterruptGame(Number(params.get("seed")) || 1);
    // The villain phase starts a command or two before the window, and the walkthrough only collects beats while
    // Board is mounted: those last commands run once Board is up.
    window.setTimeout(() => void finish(), 1500);
    return { key: SCENES.board, data: {} };
  }

  // `?screen=villain-threat-interrupt`: a real Spider-Man game paused at villain step one on Great Responsibility's
  // window ("When any amount of threat would be placed on a scheme"), whose caption names the scheme and the amount (#371).
  if (screen === "villain-threat-interrupt") {
    const finish = await startDevThreatInterruptGame();
    // As with the boost window: the walkthrough only collects beats while Board is mounted.
    window.setTimeout(() => void finish(), 1500);
    return { key: SCENES.board, data: {} };
  }

  // `?screen=villain-damage-interrupt`: a real Spider-Man game paused on Backflip's window for the damage from Rhino's
  // attack, with the attack's breakdown resolved: "happening now" must still show the damage total on a phone (#394).
  // `&fixture=energy-barrier`: Ms. Marvel's three Energy Barriers on 1, 1 and 3 reflection counters in that window, so
  // it says which copy is on its last counter (#1262).
  if (screen === "villain-damage-interrupt" && params.get("fixture") === "energy-barrier") {
    const { startDevEnergyBarrierGame } = await import("../store/dev-energy-barrier-game.js");
    const { store } = appSession();
    const finish = gameRunning(store) ? async () => {} : await startDevEnergyBarrierGame(store);
    window.setTimeout(() => void finish(), 1500);
    return { key: SCENES.board, data: {} };
  }
  if (screen === "villain-damage-interrupt") {
    const { startDamageInterruptGame } = await import("../store/dev-damage-interrupt-game.js");
    const { store } = appSession();
    const finish = gameRunning(store) ? async () => {} : await startDamageInterruptGame(store);
    // As with the threat window: the walkthrough only collects beats while Board is mounted.
    window.setTimeout(() => void finish(), 1500);
    return { key: SCENES.board, data: {} };
  }

  // `?screen=spectrum-tuck`: a real Falcon game stopped on Spectrum's tuck choice, paid for with Falcon's Flock's
  // resource ability and two hand cards, so the prompt offers the Flock and carries its out-of-play warning (#525).
  if (screen === "spectrum-tuck") {
    const { startSpectrumTuckGame } = await import("../store/dev-spectrum-tuck-game.js");
    const { store } = appSession();
    if (!gameRunning(store)) await startSpectrumTuckGame(store);
    return { key: SCENES.board, data: {} };
  }

  // `?screen=villain-decision`: a real Spider-Man game whose round-one villain phase reveals an encounter card that asks
  // the player to choose (`chooseOption`, seed 17), for the decision docked beside the table (#231).
  if (screen === "villain-decision") {
    const finish = await startDevVillainDecisionGame();
    // As with the boost window: the walkthrough only collects beats while Board is mounted.
    window.setTimeout(() => void finish(), 1500);
    return { key: SCENES.board, data: {} };
  }

  // `?screen=villain-card-attack`: a real Spider-Man game whose round-one villain phase turns up a boost card with a
  // Boost ability, then reveals Stampede, whose attack opens the defend panel (#1342).
  if (screen === "villain-card-attack") {
    const { store } = appSession();
    const { startCardAttackDevGame } = await import("../store/dev-card-attack-game.js");
    if (!gameRunning(store)) {
      const finish = await startCardAttackDevGame(store);
      window.setTimeout(() => void finish(), 1500);
    }
    return { key: SCENES.board, data: {} };
  }

  // `?screen=villain-boost-spotlight[&form=alter-ego]`: the same game with icon-only boost cards, for the boost card
  // spotlight flying its number to Rhino's ATK (hero form) or the main scheme (alter-ego) (#1388).
  if (screen === "villain-boost-spotlight") {
    const { store } = appSession();
    const { startCardAttackDevGame, BOOST_SPOTLIGHT_DEV_CONFIG } = await import("../store/dev-card-attack-game.js");
    if (!gameRunning(store)) {
      const hero = params.get("form") !== "alter-ego";
      const finish = await startCardAttackDevGame(store, BOOST_SPOTLIGHT_DEV_CONFIG, hero);
      window.setTimeout(() => void finish(), 1500);
    }
    return { key: SCENES.board, data: {} };
  }

  // `?screen=defend-allies`: a real Iron Man game on Rhino's attack with War Machine and Mockingbird ready to defend and
  // one of them already hurt, for each defender's health in the defend panel (#298).
  if (screen === "defend-allies") {
    const { store } = appSession();
    const { startDefendAlliesGame } = await import("../store/dev-defend-allies-game.js");
    const finish = gameRunning(store) ? null : await startDefendAlliesGame(store);
    if (finish) window.setTimeout(() => void finish(), 1500);
    return { key: SCENES.board, data: {} };
  }

  // `?screen=concussive-blast`: a real Rhino game on its first turn, whose next boost card, Concussive Blast, hurts
  // Iron Man, Tigra and Mockingbird, for the allies' damage in the villain-phase recap (#1712).
  if (screen === "concussive-blast") {
    const { store } = appSession();
    const { playConcussiveBlastGame } = await import("../store/dev-concussive-blast-game.js");
    if (!gameRunning(store)) await playConcussiveBlastGame(store);
    return { key: SCENES.board, data: {} };
  }

  // `?screen=alliance`: a real two-seat hot-seat game on War Machine's own turn with Cosmic Alliance (an alliance
  // card) in hand and Star-Lord's hand free to help pay — the per-helper approval bar (wave 4 Q10,
  // `scenes/board/controller.ts`'s `confirmingAllianceHelp`) is one play and one pick of a Star-Lord card away.
  if (screen === "alliance") {
    await startDevAllianceGame();
    return { key: SCENES.board, data: {} };
  }

  // `?screen=hidden-evidence[&revealed=1][&view=briefing]`: the hidden-evidence envelope (campaign design Q4) on a
  // dev-only synthetic box, sealed or revealed, on the Dossier (default) or the Briefing. Dev builds only: the
  // fixture's definition is never registered in production (`session.ts`'s `registerDevCampaignDefinition`).
  if (screen === "hidden-evidence" && __MC_TEST_HOOKS__) {
    const fixtures = await import("../campaign/dev-fixtures.js");
    registerDevCampaignDefinition(fixtures.HIDDEN_EVIDENCE_DEFINITION);
    const record = await fixtures.seedHiddenEvidenceFixture(campaignService(), params.get("revealed") === "1");
    if (params.get("view") === "briefing") return { key: SCENES.campaignBriefing, data: { runId: record.id } };
    return { key: SCENES.campaignDossier, data: { runId: record.id } };
  }

  // `?screen=fne-briefing`: Fear No Evil (Daredevil and Echo), fresh, on the Briefing's first-playthrough question.
  if (screen === "fne-briefing" && __MC_TEST_HOOKS__) {
    const fixtures = await import("../campaign/dev-fixtures.js");
    const record = await fixtures.seedFneFresh(campaignService());
    return { key: SCENES.campaignBriefing, data: { runId: record.id } };
  }

  // `?screen=saga`: the Saga shelf. `?screen=campaign-opener&campaign=shadowland&node=heart-of-shadow`: that issue's opener
  // read from Extras (no run needed), for checking a story's pictures. Dev builds only.
  if (screen === "saga" && __MC_TEST_HOOKS__) return { key: SCENES.campaignSaga, data: {} };
  // `?screen=finale[&campaign=<box id>]`: that box's Finale over a run played to its win (#1524; NeXt Evolution when
  // `campaign` is left out), so the victory screen is one link away. Dev builds only.
  if (screen === "finale" && __MC_TEST_HOOKS__) {
    const fixtures = await import("../campaign/dev-fixtures.js");
    const record = await fixtures.seedFinishedRun(campaignService(), params.get("campaign") ?? "next_evol");
    const { refreshUnlocks } = await import("../progression/progression.js");
    await refreshUnlocks().catch(() => false);
    return { key: SCENES.campaignFinale, data: { runId: record.id } };
  }
  // `?screen=unlock-splash[&campaign=<box id>][&expert=1]` (also `?screen=unlocks&campaign=<box id>`, since a bare `unlocks` is
  // Settings' sheet): the unlock splash (#1524) for that box over a run played to its win (NeXt Evolution when `campaign` is left
  // out); `&expert=1` plays it as an Expert run. Dev builds only.
  if ((screen === "unlock-splash" || (screen === "unlocks" && params.has("campaign"))) && __MC_TEST_HOOKS__) {
    const fixtures = await import("../campaign/dev-fixtures.js");
    const campaignId = params.get("campaign") ?? "next_evol";
    await fixtures.seedFinishedRun(campaignService(), campaignId);
    const { refreshUnlocks } = await import("../progression/progression.js");
    await refreshUnlocks().catch(() => false);
    return {
      key: SCENES.campaignUnlocks,
      data: { campaignId, expertRun: params.get("expert") === "1", expertAlreadyOpen: false },
    };
  }
  // `?screen=campaign-balanced[&expert=1]`: the Galaxy's Most Wanted Balanced prompt (issue #609). Dev builds only.
  if (screen === "campaign-balanced" && __MC_TEST_HOOKS__) {
    return {
      key: SCENES.campaignBalanced,
      data: { campaignId: "gmw", ...(params.get("expert") === "1" ? { expertCampaign: true } : {}) },
    };
  }
  if (screen === "campaign-opener" && __MC_TEST_HOOKS__) {
    return {
      key: SCENES.campaignOpener,
      data: {
        campaignId: params.get("campaign") ?? "shadowland",
        nodeId: params.get("node") ?? "shadows-in-the-night",
      },
    };
  }

  // `?screen=shadowland-dossier[&view=briefing][&expert=1][&fresh=1]`: Shadowland (Daredevil and Echo) after scenario 1 on the
  // Dossier (its log sheet), or on the Briefing before scenario 1 (`&fresh=1`, `&view=briefing`). Dev builds only.
  if (screen === "shadowland-dossier" && __MC_TEST_HOOKS__) {
    const fixtures = await import("../campaign/dev-fixtures.js");
    const fresh = params.get("fresh") === "1";
    const record = await fixtures.seedShadowlandRun(campaignService(), fresh ? "fresh" : "afterIssue1", {
      expertCampaign: params.get("expert") === "1",
    });
    if (params.get("view") === "briefing" || fresh) return { key: SCENES.campaignBriefing, data: { runId: record.id } };
    return { key: SCENES.campaignDossier, data: { runId: record.id } };
  }

  // `?screen=mut-gen-captive`: Mutant Genesis on the Briefing before scenario 3, Rictor recorded as a CAPTIVE ally; its Open
  // starts a game whose setup offers to shuffle him into a deck (#1563). Dev builds only.
  if (screen === "mut-gen-captive" && __MC_TEST_HOOKS__) {
    const fixtures = await import("../campaign/dev-fixtures.js");
    const record = await fixtures.seedMutGenCaptiveRun(campaignService());
    return { key: SCENES.campaignBriefing, data: { runId: record.id } };
  }

  // `?screen=saga-copy`: the Saga with two stored online copies (Shadowland and Galaxy's Most Wanted, after issue #1) under its
  // volumes. `?screen=copy-dossier`: the first copy's read-only Dossier. Dev builds only.
  if ((screen === "saga-copy" || screen === "copy-dossier") && __MC_TEST_HOOKS__) {
    const fixtures = await import("../campaign/dev-fixtures.js");
    const service = campaignService();
    const shadowland = await fixtures.seedShadowlandRun(service, "afterIssue1");
    const copy = await fixtures.seedOnlineCopy(service, shadowland, {
      id: "dev-copy-shadowland",
      hostName: "Olga",
      seatNumber: 2,
    });
    await fixtures.seedOnlineCopy(service, await fixtures.seedGmwRun(service, "afterIssue1"), {
      id: "dev-copy-gmw",
      hostName: "Borja",
      seatNumber: 1,
    });
    if (screen === "copy-dossier") return { key: SCENES.campaignDossier, data: { runId: copy.id, copy: true } };
    return { key: SCENES.campaignSaga, data: {} };
  }

  // `?screen=campaign-market[&units=N]`: The Galaxy's Most Wanted (Groot and Rocket) after issue #1, on the Market
  // before issue #2. `units` sets both wallets so the whole shelf can be priced as affordable. Dev builds only.
  if (screen === "campaign-market" && __MC_TEST_HOOKS__) {
    const fixtures = await import("../campaign/dev-fixtures.js");
    const service = campaignService();
    let record = await fixtures.seedGmwRun(service, "afterIssue1");
    const units = Number(params.get("units"));
    if (Number.isFinite(units) && units > 0) {
      record = {
        ...record,
        seats: record.seats.map((seat) => ({
          ...seat,
          fields: { ...seat.fields, units: { kind: "number", value: units } },
        })),
      };
      await service.storage.put(record);
    }
    return { key: SCENES.campaignMarket, data: { runId: record.id } };
  }

  // `?screen=campaign-map[&campaign=<gmw|trors|sm|mts|mut_gen|next_evol|aoa|aos|mojo|fne|shadowland>][&stop=<fresh|afterIssue1|...|finished>]`: that run on its map
  // (issue #1688). Dev builds only.
  if (screen === "campaign-map" && __MC_TEST_HOOKS__) {
    const fixtures = await import("../campaign/dev-fixtures.js");
    // Each campaign's fixtures stop where they do: one it does not have is a mistake in the address, said as one.
    const at = <Stop extends string>(...stops: readonly Stop[]): Stop => {
      const asked = params.get("stop") ?? "afterIssue1";
      const stop = stops.find((candidate) => candidate === asked);
      if (!stop) throw new Error(`campaign-map: no stop "${asked}"; try ${stops.join(", ")}`);
      return stop;
    };
    const service = campaignService();
    const seeds: Readonly<Record<string, () => Promise<{ readonly id: string }>>> = {
      gmw: () =>
        fixtures.seedGmwRun(
          service,
          at(
            ...(["fresh", "afterIssue1", "afterIssue2", "lostIssue3", "expertLostIssue5"] as const),
            ...(["afterIssue3", "afterIssue4", "finished"] as const),
          ),
        ),
      trors: () =>
        fixtures.seedDesignRun(
          service,
          at("fresh", "afterIssue1", "afterIssue2", "lostIssue3", "afterIssue3", "finished"),
        ),
      sm: () =>
        fixtures.seedSmRun(
          service,
          at("fresh", "afterIssue1", "afterIssue2", "afterIssue3", "afterIssue4", "finished"),
        ),
      mts: () => {
        const stop = at("fresh", "afterIssue1", "afterIssue2", "afterIssue3", "beforeFinale", "finished");
        return stop === "finished" ? fixtures.seedMtsFinishedRun(service) : fixtures.seedMtsRun(service, stop);
      },
      mut_gen: () =>
        fixtures.seedMutGenRun(
          service,
          at("fresh", "afterIssue1", "afterIssue2", "afterIssue3", "afterIssue4", "finished"),
        ),
      next_evol: () =>
        fixtures.seedNextEvolRun(
          service,
          at("fresh", "lostIssue1", "afterIssue1", "afterIssue2", "afterIssue3", "afterIssue4", "finished"),
        ),
      aoa: () =>
        fixtures.seedAoaRun(
          service,
          at("fresh", "lostIssue1", "afterIssue1", "afterIssue2", "afterIssue3", "afterIssue4", "finished"),
        ),
      fne: () =>
        fixtures.seedFneRun(
          service,
          at(
            "fresh",
            "afterIssue1",
            "afterIssue2",
            "lostIssue3",
            "afterIssue3",
            "kingpinOpen",
            "beforeFinale",
            "lostToKingpin",
            "finished",
          ),
        ),
      shadowland: () => fixtures.seedShadowlandRun(service, at("fresh", "afterIssue1", "afterIssue2", "finished")),
      aos: () =>
        fixtures.seedAosRun(
          service,
          at("fresh", "afterIssue1", "afterIssue2", "afterIssue3", "afterIssue4", "lostIssue5", "finished"),
        ),
      mojo: () => fixtures.seedMojoRun(service, at("fresh", "afterIssue1", "afterIssue2", "finished")),
    };
    const campaign = params.get("campaign") ?? "gmw";
    const seed = seeds[campaign];
    if (!seed) throw new Error(`campaign-map: no campaign "${campaign}"`);
    const record = await seed();
    return { key: SCENES.campaignRun, data: { runId: record.id } };
  }

  // `?screen=campaign-briefing&campaign=<id>`: a fresh run of any campaign, signed with two precons, at its first
  // Briefing. Dev builds only.
  if (screen === "campaign-briefing" && __MC_TEST_HOOKS__) {
    const fixtures = await import("../campaign/dev-fixtures.js");
    // A pack's campaign (`<pack-id>-<name>`) needs its installed pack loaded before a run can be signed.
    await (await import("../packs/active-packs.js")).refreshActivePacks();
    const record = await fixtures.seedFreshRun(campaignService(), params.get("campaign") ?? "trors");
    return { key: SCENES.campaignBriefing, data: { runId: record.id } };
  }

  // `?screen=campaign-battle&stop=<fresh|afterIssue2|afterIssue3|beforeFinale>`: that run of The Mad Titan's Shadow's
  // next issue, composed and started on the table (its story lines, #1681). With `&campaign=gmw`, The Galaxy's Most
  // Wanted's: `stop=<fresh|afterIssue1|...|afterIssue4>`; `&campaign=sm`, `trors`, `aoa` and `aos` take the same stops.
  // `&campaign=mojo` and `&campaign=shadowland` stop at `<fresh|afterIssue1|afterIssue2>`, `&campaign=fne` takes
  // `&node=<scenario>&villain=<encounter set>`, and `&campaign=mut_gen` and `&campaign=next_evol` take `&wins=<0-4>`.
  // `&view=briefing` stops on that issue's Briefing, `&view=setup` on the table being set. Dev builds only.
  if (screen === "campaign-battle" && __MC_TEST_HOOKS__) {
    const fixtures = await import("../campaign/dev-fixtures.js");
    const pick = <const T extends string>(stops: readonly [T, ...T[]]): T =>
      stops.find((candidate) => candidate === params.get("stop")) ?? stops[0];
    const service = campaignService();
    const issues = ["fresh", "afterIssue1", "afterIssue2", "afterIssue3", "afterIssue4"] as const;
    const wins = Math.min(Number(params.get("wins")) || 0, 4);
    const seeds: Readonly<Record<string, () => Promise<CampaignRecord>>> = {
      mts: () => fixtures.seedMtsComposed(service, pick(["fresh", "afterIssue2", "afterIssue3", "beforeFinale"])),
      gmw: async () => fixtures.seedGmwComposed(service, await fixtures.seedGmwRun(service, pick(issues))),
      trors: () => fixtures.seedTrorsComposed(service, pick(issues)),
      sm: () => fixtures.seedSmComposed(service, pick(issues)),
      mut_gen: async () => fixtures.seedComposedAfter(service, await fixtures.seedFreshRun(service, "mut_gen"), wins),
      next_evol: async () =>
        fixtures.seedComposedAfter(service, await fixtures.seedNextEvolRun(service, "fresh"), wins),
      aoa: () => fixtures.seedAoaComposed(service, pick(issues)),
      aos: () => fixtures.seedAosComposed(service, pick(issues)),
      mojo: () => fixtures.seedMojoComposed(service, pick(["fresh", "afterIssue1", "afterIssue2"])),
      shadowland: () => fixtures.seedShadowlandComposed(service, pick(["fresh", "afterIssue1", "afterIssue2"])),
      fne: () => {
        const node = params.get("node") ?? "art-museum-heist";
        return fixtures.seedFneComposed(service, {
          node,
          ...(node === "kingpin" ? {} : { villain: params.get("villain") ?? "hammerhead" }),
        });
      },
    };
    const record = await (seeds[params.get("campaign") ?? "mts"] ?? seeds["mts"]!)();
    if (params.get("view") === "briefing") return { key: SCENES.campaignBriefing, data: { runId: record.id } };
    await appSession().store.start(service.launchConfig(record));
    return { key: params.get("view") === "setup" ? SCENES.setupDeal : SCENES.board, data: {} };
  }

  // `?screen=campaign-gmw-balanced-ronan`: a Balanced Galaxy's Most Wanted run at Ronan's Briefing, on its free Milano
  // Mods pick (issue #609). `&won=1` plays the run to its win instead, for the Trophy Room. Dev builds only.
  if (screen === "campaign-gmw-balanced-ronan" && __MC_TEST_HOOKS__) {
    const fixtures = await import("../campaign/dev-fixtures.js");
    const won = params.get("won") === "1";
    const record = await fixtures.seedGmwRun(campaignService(), won ? "finished" : "afterIssue4", { balanced: true });
    if (won) return { key: SCENES.trophyRoom, data: {} };
    return { key: SCENES.campaignBriefing, data: { runId: record.id } };
  }

  return null;
}

/** A whole-number query parameter, or `fallback` when it is absent or not a number (`?corruption=abc`). */
/** The two-host Epic pod jumps (`room-epic-host`, `room-epic-watch`), driven through the real room worker. */
async function epicRoomJump(screen: string, params: URLSearchParams): Promise<{ key: string; data: object }> {
  const [room, live] = await Promise.all([import("../platform/room.js"), import("../platform/live-watch.js")]);
  const until = async (done: () => boolean, label: string, ms = 120_000): Promise<void> => {
    const end = Date.now() + ms;
    while (!done()) {
      if (Date.now() > end) throw new Error(`epic room jump: timed out waiting for ${label}`);
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  };
  const g = globalThis as Record<string, unknown>;
  g.__mcRoomState = room.roomState;
  g.__mcDispatch = (command: Command) => appSession().store.dispatch(command);
  g.__mcEpicDamageLoki = (amount: number) => live.postRoomCommand({ kind: "room-dev-shared-damage", amount });
  const code = params.get("code") ?? "";

  if (screen === "room-epic-watch") {
    const { enterReplay, leaveReplay } = await import("../replay/replay-mode.js");
    await room.joinRoom(code, params.get("name") ?? "Wes");
    await until(
      () => room.roomState().connection === "connected" && (room.roomState().epic?.tables.length ?? 0) > 0,
      "the lobby",
    );
    const watch = async (table: string): Promise<boolean> => {
      const opened = await room.watchTable(table);
      if (!opened.ok) return false;
      leaveReplay();
      await enterReplay(opened.host);
      g.__mcWatching = table;
      return true;
    };
    g.__mcWatchTable = watch;
    // The table's game must exist before it can be opened.
    const first = params.get("table") ?? "t1";
    await until(() => room.roomState().epic?.tables.find((t) => t.id === first)?.started === true, "the table's game");
    if (!(await watch(first))) throw new Error("epic room jump: the watch did not open");
    return { key: SCENES.board, data: {} };
  }

  const table = params.get("table") === "t2" ? "t2" : "t1";
  const settle = async (): Promise<void> => {
    // The first mulligan and setup choices, out of the way: the table is what is being looked at.
    const { store } = appSession();
    for (let i = 0; i < 6; i++) {
      const choice = store.state.game?.pendingChoice;
      if (!choice) break;
      await store.dispatch({
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.choiceId,
        selectedOptionIds: [],
      });
    }
  };
  const config = (...decks: string[]) => ({
    scenarioId: "god-of-lies",
    difficulty: "standard" as const,
    players: decks.map((starterDeckId) => ({ starterDeckId })),
    seed: 0,
  });
  /** `&guest=1` on both hosts: the second table has a second hero, for a player who joins with `&seat=s3`. */
  const withGuest = params.get("guest") === "1";

  if (params.get("seat") === "s3") {
    await room.joinRoom(code, params.get("name") ?? "Ben");
    await until(() => room.roomState().connection === "connected" && room.roomState().seats.length > 0, "the lobby");
    room.requestSeat("s3");
    await until(() => room.roomState().mySeats.length > 0, "its seat");
    return { key: SCENES.roomLobby, data: {} };
  }

  if (table === "t2") {
    await room.joinRoom(code, params.get("name") ?? "Theo");
    await until(() => room.roomState().connection === "connected" && room.roomState().seats.length > 0, "the lobby");
    room.requestSeat("s2");
    await until(() => room.roomState().mySeats.length > 0, "its seat");
    await until(() => room.roomState().epic?.hostsTable === "t2", "being made the table's host");
    await until(() => room.roomState().epic?.start != null, "the organizer's start");
    await room.startEpicTable(
      config("core-captain-marvel-leadership", ...(withGuest ? ["core-she-hulk-aggression"] : [])),
    );
    await settle();
    return { key: SCENES.board, data: {} };
  }

  await room.hostRoom(params.get("name") ?? "Olga");
  await until(() => room.roomState().connection === "connected", "the room");
  g.__mcRoomCode = room.roomState().code;
  room.setEpic(
    [
      { id: "t1", name: "North Table", pod: "a" },
      { id: "t2", name: "South Table", pod: "a" },
    ],
    [{ id: "a", name: "Pod A" }],
    [
      { id: "s1", label: "Spider-Man (Justice) - Core Set starter deck", table: "t1" },
      { id: "s2", label: "Captain Marvel (Leadership) - Core Set starter deck", table: "t2" },
      ...(withGuest ? [{ id: "s3", label: "She-Hulk (Aggression) - Core Set starter deck", table: "t2" }] : []),
    ],
  );
  await until(() => room.roomState().epic?.tables.length === 2, "the tables");
  room.requestSeat("s1");
  await until(() => room.roomState().mySeats.length > 0, "its seat");
  // Each other player takes their seat at once when the lobby lets them, or asks for it and waits to be assigned.
  const seated = async (id: string): Promise<string | undefined> => {
    const seat = () => room.roomState().seats.find((s) => s.id === id);
    await until(() => seat()?.holder != null || !!seat()?.requests.length, `someone taking or asking for ${id}`);
    const holder = seat()?.holder;
    const asker = holder ? undefined : seat()?.requests[0]?.participant;
    if (asker) room.assignSeat(id, asker);
    return holder ?? asker;
  };
  const other = await seated("s2");
  if (withGuest) await seated("s3");
  await until(() => room.roomState().seats.every((s) => s.holder !== null), "every seat held");
  const me = room.roomState().me?.id;
  if (me) room.assignTableHost("t1", me);
  if (other) room.assignTableHost("t2", other);
  await until(() => room.roomState().epic?.tables.every((t) => t.host !== null) === true, "both tables' hosts");
  room.startEpicGame();
  await until(() => room.roomState().epic?.start != null, "the start");
  await room.startEpicTable(config("core-spider-man-justice"));
  await settle();
  return { key: SCENES.board, data: {} };
}

function intParam(value: string | null, fallback: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * A real one-seat game (Rhino, standard, Spider-Man's own precon) started
 * through the exact same `store.start(toSessionConfig(...))` call Table setup
 * makes — so Pause's status line, the glossary's "N terms on the table" and
 * the scenario card list all show real numbers rather than the "No game in
 * progress" placeholder. A no-op if a game is somehow already running (this
 * only ever runs once, straight out of Boot).
 */
/** Whether a game is already running, from behind a function boundary (see `startDevVillainInterruptGame`'s own comment on why). */
function gameRunning(store: SessionStore): boolean {
  return store.state.game !== null;
}

/**
 * `?screen=board&scenario=<id>&deck=<starterDeckId>[&seed=<n>]`: any pool scenario against any pool precon, for
 * screenshotting a specific mechanic (Tower Defense's two schemes, Spectrum's energy forms, …) without clicking
 * through Title/Seats/Table setup by hand. Falls back to the original fixed Rhino/first-precon game when either
 * param is absent or names something the pool doesn't have, so every existing `?screen=board` caller is unchanged.
 */
async function startDevGame(): Promise<void> {
  const { store } = appSession();
  if (store.state.game) return;
  const params = new URLSearchParams(location.search);
  const scenario = POOL_SCENARIOS.find((s) => s.id === params.get("scenario")) ?? POOL_SCENARIOS[0]!;
  const options = deckOptionsOf([], POOL_CARDS, POOL_VERSION, POOL_DEPS);
  const wantedDeck = params.get("deck");
  const seat =
    options.find((o) => o.deck.source.kind === "precon" && (o.deck.source.starterDeckId as string) === wantedDeck) ??
    options[0]!;
  const seed = Number(params.get("seed"));
  const draft = initialSetupDraft({
    scenarioId: scenario.id as string,
    seatDeckId: seat.deck.id as string,
    seed: Number.isFinite(seed) && params.get("seed") ? seed : rollSeed(),
  });
  const config = toSessionConfig(draft, [corePlayerForSeat(seat)], undefined, tableRulesOf(appSession().settings));
  // `&watch=1`: the game is open to watchers (issue #876), for checking a live room end to end.
  // `&roomstrict=1`: the game of a lobby room on Strict rules (issue #880): no Undo, Back out or Manual adjust.
  const started: SessionConfig = params.get("watch") === "1" ? { ...config, watchable: true as const } : config;
  await store.start(params.get("roomstrict") === "1" ? { ...started, roomPlayMode: "strict" as const } : started);
}

/**
 * G5a's tutorial matchup (`guide/tutorial-config.ts`'s `TUTORIAL_CONFIG`), started exactly as a real session would
 * (`store.start`), for `?screen=board&guidedemo=1` (G4c's spotlight/tag demo) — no `TUTORIAL_SCRIPT` commands run,
 * since the demo's four anchors (the main scheme, Flip, Black Cat in hand, Thwart) are all on screen from the
 * opening hand, before any lesson step would actually fire. The mulligan choice is declined (keep the stacked
 * hand), same as `startDevChoiceGame` above.
 */
async function startDevTutorialGame(): Promise<void> {
  const { store } = appSession();
  const { TUTORIAL_CONFIG } = await import("../guide/tutorial-config.js");
  await store.start(TUTORIAL_CONFIG);
  if (store.state.game?.pendingChoice) await store.resolveChoice([]);
}

/**
 * A real Doctor Strange (Protection) solo Klaw game, paused on a real `chooseTarget` with a real source card:
 * Spell Mastery resolving Crimson Bands of Cyttorak's own "Special: Stun an enemy and deal 7 damage to it." Seed 7
 * deals Crimson Bands to the top of the Invocation deck and Klaw starts with a minion, so the pick has two enemies:
 * a pick with one candidate is answered by the Board itself (`view/sole-target-answer.ts`, #1135) and would never
 * open the sheet this jump is for.
 */
async function startDevChoiceGame(): Promise<void> {
  const { store } = appSession();
  if (store.state.game) return;
  await store.start({
    scenarioId: "klaw",
    difficulty: "standard",
    players: [{ starterDeckId: "drs-protection" }],
    seed: 7,
  });
  for (let step = 0; step < 12 && store.state.legal?.actions.kind === "choice"; step++) {
    const { choice } = store.state.legal.actions as {
      choice: { options: readonly { optionId: string }[]; minSelections: number };
    };
    await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
  }
  let legal = store.state.legal?.actions;
  if (legal?.kind === "turn") {
    const flip = legal.legal.find((e) => e.action.kind === "changeForm");
    if (flip) await store.dispatch(flip.example);
  }
  legal = store.state.legal?.actions;
  if (legal?.kind !== "turn") return;
  const spellMastery = legal.legal.find(
    (entry) => entry.action.kind === "useAbility" && entry.action.abilityId === "09001a.spell-mastery",
  );
  if (spellMastery) await store.dispatch(spellMastery.example);
}

/**
 * A real solo Rhino/Spider-Man game, seeded (like `startDevChoiceGame`) rather than `startDevGame`'s random
 * `rollSeed()` — reaching this pause depends on Rhino's very first activation landing as an attack (true once
 * flipped to hero form, RRG "Activation" p. 6) *and* on the exact command that starts the villain phase being the
 * same one this function stops on, which only a fixed, traced seed can promise: a random deal can just as easily
 * reach the same `chooseTriggers` one `resolveChoice` later (an earlier optional trigger answered first, e.g. Great
 * Responsibility's own "take threat as damage instead" at step one), and Board — mounted only *after* every command
 * below has already run — only ever sees the *last* command's events, so `#openVillainWalkthrough` misses a phase
 * that started an earlier command than the one this jump happens to stop on. (Not a client bug: a real session has
 * Board mounted the whole time, accumulating every command's beats — see `scenes/villain-phase.ts`'s own doc
 * comment.) Seed 12345 was traced with a scripted game to reach Spider-Man's own optional Hero Interrupt
 * ("Spider-Sense", `01001a.spider-sense`, "When the villain attacks you, you may draw 1 card") as a real
 * `chooseTriggers`, in the very command that starts round one's villain phase, with no earlier pause in between.
 */
async function startDevVillainInterruptGame(): Promise<void> {
  const { store } = appSession();
  // `gameRunning(store)`, not `if (store.state.game) return` inline: TS's control-flow narrowing carries "this
  // exact property access is null" across the `await` below when the check is written inline, and every later read
  // of `store.state.game` in this function (its own `game.stack` in the loop) then typechecks against `never`
  // instead of `GameState | null`. Narrowing is per-function, so hiding the check behind a call sidesteps it.
  if (gameRunning(store)) return;
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed: 12345,
  });
  if (store.state.game?.pendingChoice) await store.resolveChoice([]);
  let legal = store.state.legal?.actions;
  if (legal?.kind === "turn") {
    const flip = legal.legal.find((entry) => entry.action.kind === "changeForm");
    if (flip) await store.dispatch(flip.example);
  }
  for (let step = 0; step < 40; step++) {
    const game = store.state.game;
    if (!game || game.outcome) break;
    const actions = store.state.legal?.actions;
    if (!actions) break;
    if (actions.kind === "choice") {
      const duringAttack = game.stack.some(
        (frame) => frame.kind === "enemyAttack" || (frame.kind === "event" && frame.event.kind === "enemyAttack"),
      );
      if (actions.choice.prompt.kind === "chooseTriggers" && duringAttack) break;
      await store.resolveChoice(actions.choice.options.slice(0, actions.choice.minSelections).map((o) => o.optionId));
      continue;
    }
    if (actions.kind !== "turn") break;
    const end = actions.legal.find((entry) => entry.action.kind === "endTurn");
    if (!end) break;
    await store.dispatch(end.example);
  }
}

/**
 * A seeded solo Rhino/Scarlet Witch game: hero form, then her turn ends, which stops on the end-of-turn discard. The
 * returned function answers that and whatever else comes first with the fewest picks, and stops on Chaos Control's
 * `chooseTriggers` for the boost card Rhino's attack turned faceup (traced with seed 1).
 */
async function startDevBoostInterruptGame(seed: number): Promise<() => Promise<void>> {
  const { store } = appSession();
  const answerUntilBoostCount = async (): Promise<void> => {
    for (let step = 0; step < 20; step++) {
      const actions = store.state.legal?.actions;
      if (actions?.kind !== "choice") return;
      const prompt = actions.choice.prompt;
      if (prompt.kind === "chooseTriggers" && prompt.event.kind === "boostIconsCounting") return;
      await store.resolveChoice(actions.choice.options.slice(0, actions.choice.minSelections).map((o) => o.optionId));
    }
  };
  if (gameRunning(store)) return answerUntilBoostCount;
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "scw-justice" }],
    seed,
  });
  if (store.state.game?.pendingChoice) await store.resolveChoice([]);
  const legal = store.state.legal?.actions;
  if (legal?.kind === "turn") {
    const flip = legal.legal.find((entry) => entry.action.kind === "changeForm");
    if (flip) await store.dispatch(flip.example);
  }
  const turn = store.state.legal?.actions;
  const end = turn?.kind === "turn" ? turn.legal.find((entry) => entry.action.kind === "endTurn") : undefined;
  if (end) await store.dispatch(end.example);
  return answerUntilBoostCount;
}

/**
 * A seeded solo Rhino/Spider-Man (Justice) game in hero form with its turn ended, stopped on the end-of-turn discard.
 * The returned function answers that with the fewest picks and stops on Great Responsibility's `chooseTriggers` for the
 * main scheme's step-one threat (traced with seed 3).
 */
async function startDevThreatInterruptGame(): Promise<() => Promise<void>> {
  const { store } = appSession();
  const answerUntilThreat = async (): Promise<void> => {
    for (let step = 0; step < 20; step++) {
      const actions = store.state.legal?.actions;
      if (actions?.kind !== "choice") return;
      const prompt = actions.choice.prompt;
      if (prompt.kind === "chooseTriggers" && prompt.event.kind === "placeThreat") return;
      await store.resolveChoice(actions.choice.options.slice(0, actions.choice.minSelections).map((o) => o.optionId));
    }
  };
  if (gameRunning(store)) return answerUntilThreat;
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed: 3,
  });
  if (store.state.game?.pendingChoice) await store.resolveChoice([]);
  const legal = store.state.legal?.actions;
  if (legal?.kind === "turn") {
    const flip = legal.legal.find((entry) => entry.action.kind === "changeForm");
    if (flip) await store.dispatch(flip.example);
  }
  const turn = store.state.legal?.actions;
  const end = turn?.kind === "turn" ? turn.legal.find((entry) => entry.action.kind === "endTurn") : undefined;
  if (end) await store.dispatch(end.example);
  return answerUntilThreat;
}

/**
 * A seeded solo Rhino/Spider-Man game in hero form. The returned function ends the turn and answers whatever comes
 * first with the fewest picks, and stops on the encounter card revealed in round one's villain phase that makes the
 * player choose (traced with seed 17).
 */
async function startDevVillainDecisionGame(): Promise<() => Promise<void>> {
  const { store } = appSession();
  const endTurnAndAnswer = async (): Promise<void> => {
    const turn = store.state.legal?.actions;
    const end = turn?.kind === "turn" ? turn.legal.find((entry) => entry.action.kind === "endTurn") : undefined;
    if (end) await store.dispatch(end.example);
    for (let step = 0; step < 20; step++) {
      const game = store.state.game;
      const actions = store.state.legal?.actions;
      if (!game || actions?.kind !== "choice") return;
      const kind = actions.choice.prompt.kind;
      if (game.step.phase === "villain" && kind !== "chooseTriggers" && kind !== "declareDefender") return;
      await store.resolveChoice(actions.choice.options.slice(0, actions.choice.minSelections).map((o) => o.optionId));
    }
  };
  if (gameRunning(store)) return endTurnAndAnswer;
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed: 17,
  });
  if (store.state.game?.pendingChoice) await store.resolveChoice([]);
  const legal = store.state.legal?.actions;
  if (legal?.kind === "turn") {
    const flip = legal.legal.find((entry) => entry.action.kind === "changeForm");
    if (flip) await store.dispatch(flip.example);
  }
  return endTurnAndAnswer;
}

async function startDevAllianceGame(): Promise<void> {
  const { store } = appSession();
  if (gameRunning(store)) return;
  const { startAllianceDevGame } = await import("../store/dev-alliance-game.js");
  await startAllianceDevGame(store);
}

async function startDevHoldOnGame(which: "holdon-scheme" | "holdon-lethal" | "holdon-close"): Promise<void> {
  const { store } = appSession();
  if (gameRunning(store)) return;
  const { startHoldOnCloseGame, startHoldOnLethalGame, startHoldOnSchemeGame } =
    await import("../store/dev-hold-on-game.js");
  if (which === "holdon-scheme") await startHoldOnSchemeGame(store);
  else if (which === "holdon-lethal") await startHoldOnLethalGame(store);
  else await startHoldOnCloseGame(store);
}

async function startDevTipsGame(): Promise<void> {
  const { store } = appSession();
  if (gameRunning(store)) return;
  const { startTipsGame } = await import("../store/dev-tips-game.js");
  await startTipsGame(store);
}

/**
 * A real four-seat Rhino game (four distinct precon identities, so `createGame`'s "one copy of each unique card"
 * rule doesn't reject the seating), left exactly where `store.start` stops on its own: the first seat's mulligan
 * `PendingChoice` (`view/setup-walkthrough.ts`'s own doc comment covers why the flow always pauses there).
 */
async function startDevSetupGame(): Promise<void> {
  const { store } = appSession();
  if (store.state.game) return;
  // `?screen=setup-deal&scenario=klaw&deck=core-she-hulk-aggression`: a one-seat setup of a chosen scenario and
  // precon, to look at a setup-time decision (the owner's I Object! report, a Setup ability that asks something).
  const params = new URLSearchParams(window.location.search);
  const pickedDeck = params.get("deck");
  if (pickedDeck) {
    await store.start({
      scenarioId: params.get("scenario") ?? "rhino",
      difficulty: "standard",
      players: [{ starterDeckId: pickedDeck }],
      seed: Number(params.get("seed") ?? 1),
    });
    return;
  }
  const scenario = POOL_SCENARIOS[0]!;
  const options = deckOptionsOf([], POOL_CARDS, POOL_VERSION, POOL_DEPS);
  const seats = options
    .filter((option, index, all) => all.findIndex((other) => other.identityName === option.identityName) === index)
    .slice(0, 4);
  const draft = initialSetupDraft({
    scenarioId: scenario.id as string,
    seatDeckId: seats[0]!.deck.id as string,
    seed: rollSeed(),
  });
  await store.start(
    toSessionConfig(
      draft,
      seats.map((seat) => corePlayerForSeat(seat)),
      undefined,
      tableRulesOf(appSession().settings),
    ),
  );
}

/** Dev only: puts a made-up Epic room (`view/epic-room-fixture.ts`) in front of the screens, as the room worker would. */
async function injectEpicRoom(
  params: URLSearchParams,
  sharedOf?: (flipped: boolean) => import("@mc/engine").SharedPodState,
): Promise<void> {
  const [{ epicRoomFixture }, room] = await Promise.all([
    import("../view/epic-room-fixture.js"),
    import("../platform/room.js"),
  ]);
  const raw = params.get("as") ?? params.get("epic");
  const as = raw === "watcher" ? "watcher" : raw === "organizer" ? "organizer" : "player";
  const fixture = epicRoomFixture({
    as,
    phase: "playing",
    // A flip is shown as it happens: the room starts unflipped and flips a few seconds after the board opens.
    flipped: false,
    hostAway: params.get("away") === "1",
    mangog: params.get("mangog") === "1",
    ...(sharedOf ? { sharedOf } : {}),
  });
  const withStuck =
    params.get("stuck") === "1" && fixture.epic ? { ...fixture, epic: { ...fixture.epic, podStuck: true } } : fixture;
  room.previewRoomState(withStuck);
  if (params.get("flip") === "1") {
    const flipped = epicRoomFixture({
      as,
      phase: "playing",
      flipped: true,
      hostAway: params.get("away") === "1",
      mangog: params.get("mangog") === "1",
      ...(sharedOf ? { sharedOf } : {}),
    });
    setTimeout(() => room.previewRoomState(flipped), 4000);
  }
}

/** `?v=open|decks|problem` of the room lobby preview. */
const variantOf = (value: string | null): "open" | "decks" | "problem" =>
  value === "open" || value === "problem" ? value : "decks";

/** `&resume=blocked|diverged|catching|newer|current` of the campaign room lobby preview, or null for anything else. */
const resumeOf = (value: string | null): "blocked" | "diverged" | "catching" | "newer" | "current" | "none" | null =>
  value === "blocked" ||
  value === "diverged" ||
  value === "catching" ||
  value === "newer" ||
  value === "current" ||
  value === "none"
    ? value
    : null;
