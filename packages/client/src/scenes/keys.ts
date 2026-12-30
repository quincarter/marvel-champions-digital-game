/**
 * Scene keys. Screens replace one another; overlays run in parallel over Board
 * (`scene.launch`), so the board stays alive underneath (PLAN.md Phase 4).
 */
export const SCENES = {
  boot: "Boot",
  title: "Title",
  // W2 (docs/phase4-screen-gaps.md §3): Scenario select → Take your seats → Table setup.
  // `setup` was already reserved for this flow; Table setup is what lands there.
  scenarioSelect: "ScenarioSelect",
  seats: "Seats",
  setup: "Setup",
  // W3 (docs/phase4-screen-gaps.md §3): the one-time setup deal & mulligan screen Table setup's
  // "Deal it out" routes into, before handing off to the Board once round 1 actually begins.
  setupDeal: "SetupDeal",
  scenarioIntro: "ScenarioIntro",
  board: "Board",
  /** A shared replay's versus screen (`scenes/replay-versus.ts`, #858): villain against heroes, before the board. */
  replayVersus: "ReplayVersus",
  gameOver: "GameOver",
  // PLAN.md Phase 9: precons, MarvelCDB import, and the in-app deck builder.
  decks: "Decks",
  deckBuilder: "DeckBuilder",
  // W1 (docs/phase4-screen-gaps.md §3): a deck's curve/composition/list, reached
  // from Decks today and from W2's setup flow once it lands.
  deckCheck: "DeckCheck",
  // Campaign mode (`MC-digital-design/game-screens/canvases/Campaign - *.dc.html`, C00b–C11); data contracts in
  // `scenes/campaign/routes.ts`.
  campaignSaga: "CampaignSaga",
  campaignCover: "CampaignCover",
  /** Galaxy's Most Wanted only (issue #609): Play as normal or Rebalance the campaign, between the Cover and the Roster. */
  campaignBalanced: "CampaignBalanced",
  campaignRoster: "CampaignRoster",
  campaignOpener: "CampaignOpener",
  campaignBriefing: "CampaignBriefing",
  /** A full-page picture at a story moment (`scenes/campaign-story.ts`, #1682). */
  campaignStory: "CampaignStory",
  /** A Market-shaped pending choice mid-Briefing (`scenes/campaign/market.ts`'s own doc comment on the bounce). */
  campaignMarket: "CampaignMarket",
  campaignAftermath: "CampaignAftermath",
  campaignRewind: "CampaignRewind",
  campaignRun: "CampaignRun",
  campaignIssue: "CampaignIssue",
  campaignDossier: "CampaignDossier",
  campaignFinale: "CampaignFinale",
  /** The unlock splash after a campaign's win (#1524): `scenes/campaign/unlocks.ts`. */
  campaignUnlocks: "CampaignUnlocks",
  campaignDeckEdit: "CampaignDeckEdit",
  /** MC16 p. 5's Expert deck freeze (`scenes/campaign/deck-edit.ts` routes here in place of `deckBuilder`). */
  campaignFrozenDeck: "CampaignFrozenDeck",
  /** A guest's Between scenarios page in an online campaign room (`scenes/campaign-between.ts`, docs/online-campaigns.md section 5.4). */
  campaignBetween: "CampaignBetween",
  /** Extras (`scenes/extras.ts`): the comics, artwork, hero and villain files and the soundtrack, opened by play. */
  extras: "Extras",
  /** The installed app's first-launch media flow (`scenes/media-setup.ts`): language, what to download, the splash. */
  mediaSetup: "MediaSetup",
  /** Every achievement, the player's rank and lifetime points (`scenes/trophy-room.ts`), reached from Title and Extras. */
  trophyRoom: "TrophyRoom",
  playerStats: "PlayerStats",
  /** Account (`scenes/account.ts`, #1159): sign in, devices and sign-out; reached only from Cloud sync's Account button. */
  account: "Account",
  /** Past games (`scenes/past-games.ts`, #706): finished games to watch, share or export, reached from Title. */
  pastGames: "PastGames",
  /** Play online (`scenes/online.ts`, #880): Host a room or Join one by its code. */
  online: "Online",
  /** A room's lobby (`scenes/room-lobby.ts`, #880): people, seats, host controls and chat before the game. */
  roomLobby: "RoomLobby",
  /** The room's deck picker (`scenes/room-deck-picker.ts`, #880): choose a deck from this device for a seat. */
  roomDeckPicker: "RoomDeckPicker",
  /** Art & Credits (`scenes/credits.ts`): who made the art, music and card scans, reached from Extras. */
  credits: "Credits",
  /** The Mod Store (`scenes/mod-store.ts`): browse, install, update and remove community packs, reached from Extras. */
  modStore: "ModStore",
  /** One rulebook as plain text (`scenes/extras-reader.ts`), reached from Extras' Rulebooks tab. */
  extrasReader: "ExtrasReader",
  sideStoryReader: "SideStoryReader",
  /** `McTermText`/`McTooltip` dev demo (guided mode G3b, `docs/guided-mode.md` §4): `?screen=termtext` only, never reached in-game. */
  termTextDemo: "TermTextDemo",
  /** `McGuideCallout` dev demo (guided mode G4a, `docs/guided-mode.md` §4): `?screen=guidecallout` only, never reached in-game. */
  guideCalloutDemo: "GuideCalloutDemo",
  /** `McGuidePanel` dev demo (guided mode G4b, `docs/guided-mode.md` §4): `?screen=guidepanel` only, never reached in-game. */
  guidePanelDemo: "GuidePanelDemo",
  /** `McGuideSpotlight`/`McGuideTag` dev demo (guided mode G4c, `docs/guided-mode.md` §4): `?screen=board&guidedemo=1` only, never reached in-game. Launched over a live Board, not standalone — see `scenes/boot.ts`. */
  guideSpotlightDemo: "GuideSpotlightDemo",
  /** The first-run "New to the fight?" chooser (guided mode G6a, `docs/guided-mode.md` §4): `BootScene` on first launch (`isFirstLaunch(guidePrefs())`), or `?screen=chooser`. */
  guideChooser: "GuideChooser",
  /** "How to win" (guided mode G6b, `docs/guided-mode.md` §4): the tutorial's lesson 1, shown as its own screen
   * before the game starts. Reached from the chooser's "Learn as you play", Settings' "Play the tutorial", or
   * `?screen=howtowin`. */
  howToWin: "HowToWin",
  /** The "How to play" learning hub (guided mode G6c, `docs/guided-mode.md` §4): the five tutorial lessons, the
   * four aspect lessons (G10c) and the rules reference, each showing done/next. Reached from Title's own menu
   * button, Settings' "Play the tutorial", the round debrief's "Replay a lesson", or `?screen=howtoplay`. */
  howToPlay: "HowToPlay",
  /** A "New in this box" page (guided mode §3.14, `scenes/new-in-box.ts`): one box's new glossary entries and Try-it lessons, opened from the How to play hub. */
  newInBox: "NewInBox",
  /** The Civil War scenario builder (docs/phase7-wave10-client.md section 2, `scenes/civil-war-builder.ts`): reached from Scenario select's "Customize" button and "Build your own" tile, or `?screen=civil-war-builder` in dev. */
  civilWarBuilder: "CivilWarBuilder",
  /** The per-aspect lesson page (guided mode G10c, `docs/guided-mode.md` §4): what an aspect is for, when to pick
   * it, its signature Core Set cards and a "Try it" hand-off (G10d). Reached from `?screen=aspect&aspect=<id>`
   * today; the "How to play" hub (G6c) and the aspect chips' "Aspects ▸" link wire into it as a follow-up. */
  aspectLesson: "AspectLesson",
  /** The round debrief (guided mode G8, `docs/guided-mode.md` §4): lesson checklist, "Worth remembering", "New
   * on your board", the guide-level control, Replay a lesson and Round N+1 ▸. Launched over the Board (`scenes/
   * round-debrief.ts`'s own `showRoundDebrief`); wiring it to fire at the end of a tutorial round is a separate
   * follow-up. `?screen=debrief` for QA. */
  roundDebrief: "RoundDebriefOverlay",
  // Overlays.
  playersPickReturn: "PlayersPickReturnOverlay",
  choice: "ChoiceOverlay",
  inspect: "InspectOverlay",
  /** "Cards in this modular set" (`scenes/set-cards.ts`): any screen opens it over itself; below Inspect. */
  setCards: "SetCardsOverlay",
  villainPhase: "VillainPhaseOverlay",
  /** Launched over the Board by its own MENU/≡ chrome button or Escape (`scenes/pause.ts`). */
  pause: "PauseOverlay",
  /** Launched over Pause (`scenes/rules.ts`); docs/phase4-screen-gaps.md §3 "W4". */
  rules: "RulesOverlay",
  /** What the box's insert says about the current scenario (issue #1678). */
  missionGuide: "MissionGuideOverlay",
  /**
   * Reachable from Pause and, once Title's rewrite (W2) adds a button for it, from
   * Title too (`scenes/settings.ts`'s own doc comment is that button's entry point).
   */
  settings: "SettingsOverlay",
  tableView: "TableViewOverlay",
  tableChoice: "TableChoiceOverlay",
  /** A campaign issue lost on a new table: the table tears open in place of Game over (`scenes/campaign-lost.ts`). */
  campaignLost: "CampaignLostOverlay",
  /** Settings ▸ Unlocks (`scenes/unlocks.ts`): unlock everything, or one hero at a time. Launched over Settings. */
  unlocks: "UnlocksOverlay",
  /** Settings ▸ Controls (`scenes/controls.ts`): the controller drawn for the active family, and the keyboard's keys. */
  controls: "ControlsOverlay",
  /** Settings ▸ Save data (`scenes/save-data.ts`): export or import every local save. Launched over Settings. */
  saveData: "SaveDataOverlay",
  /** Save data ▸ Sync across devices (`scenes/sync-data.ts`): set up, join, link, unlink. Launched over Save data. */
  syncData: "SyncDataOverlay",
  /** "Which copy do you want?" (`scenes/sync-conflict.ts`): a game both devices changed, over whatever screen is up. */
  syncConflict: "SyncConflictOverlay",
  /** The Install for Steam script's update, with its progress (`scenes/steam-update.ts`). */
  steamUpdate: "SteamUpdateOverlay",
  /** Device sync's watcher (`scenes/sync-prompt.ts`): opens the conflict prompt and shows "Checking your other devices…". */
  syncPrompt: "SyncPrompt",
  /** The one-time "Set up cross-device sync?" question (`scenes/sync-setup-prompt.ts`), launched over Title. */
  syncSetupPrompt: "SyncSetupPromptOverlay",
  /** The one-time "Drawing without WebGL" notice (`scenes/renderer-notice.ts`), launched over Title on the Canvas fallback. */
  rendererNotice: "RendererNoticeOverlay",
  /** The one-time "Share your results?" question for the global win rates (`scenes/global-ask-prompt.ts`), launched over Title. */
  globalStatsPrompt: "GlobalStatsPromptOverlay",
  /** The note that follows its "Not now" (`scenes/sync-setup-prompt.ts`): where to set sync up later. */
  syncSetupNotice: "SyncSetupNotice",
  /** "Unlock this by hand?" (`scenes/unlock-confirm.ts`), over whichever screen is spending champion points. */
  unlockConfirm: "UnlockConfirmOverlay",
  /** "Cards that can't be played" (`scenes/name-conflict.ts`): a same-name clash between seated heroes and decks, over either seat screen. */
  nameConflict: "NameConflictOverlay",
  /** "Your name" for online play (`scenes/online-name.ts`, #880): asked once, changed in Settings. */
  onlineName: "OnlineNameOverlay",
  /** Which server online rooms use (`scenes/room-server.ts`, #1395): changed in Settings > More. */
  roomServer: "RoomServerOverlay",
  /** The one-line text a room asks for (`scenes/room-text.ts`, #1454): its password, over whatever screen the player is on, and a host's room name and password. */
  roomText: "RoomTextOverlay",
  /** "LAN games: what works where", opened from Play online on every platform (`scenes/lan-support.ts`, #956). */
  lanSupport: "LanSupportOverlay",
  /** Set up the table's saved modular set combinations: Save and Load (`scenes/modular-combos.ts`, #1383). */
  modularCombos: "ModularCombosOverlay",
  /** In-game room chat (`scenes/room-chat.ts`, #881): a compact sheet over a room game's board. */
  roomChat: "RoomChatOverlay",
  /** The host's "give this hero to…" picker for an away or vacated seat (`scenes/room-give.ts`, #881). */
  roomGive: "RoomGiveOverlay",
  /** Moving the player's seat between their own devices: the claim code, and what happened to the seat (`scenes/seat-move.ts`, #886). */
  seatMove: "SeatMoveOverlay",
  /** Epic Multiplayer (issue #882): the tables sheet, rename, host and hero pickers (`scenes/epic-sheet.ts`). */
  epicSheet: "EpicSheetOverlay",
  /** The room host's game mode picker: three boxes of cards and an info panel (`scenes/room-mode-picker.ts`). */
  roomModePicker: "RoomModePickerOverlay",
  /** The host's campaign run picker, after the mode picker's Campaign box (`scenes/room-run-picker.ts`). */
  roomRunPicker: "RoomRunPickerOverlay",
  /** Civil War Competitive's result sheet: each team's result and the tie-break panel (`scenes/competitive-over.ts`, #883). */
  competitiveOver: "CompetitiveOverOverlay",
  /** Concede in a Civil War Competitive game: the team's forfeit or leaving alone (`scenes/competitive-concede.ts`, #883). */
  competitiveConcede: "CompetitiveConcedeOverlay",
  /** The Choosing Sides reward: the leader's basic cards a team earned (`scenes/choosing-sides.ts`, #883). */
  choosingSides: "ChoosingSidesOverlay",
  /** A seated guest's "Ask for a change" note to the host (`scenes/room-ask.ts`, #881). */
  roomAsk: "RoomAskOverlay",
  /** "Rejoining room ABC123…" / "Resuming your game…" while a reload reconnects (`scenes/rejoin.ts`). */
  rejoin: "RejoinOverlay",
  /** A deck's options (`scenes/deck-actions-sheet.ts`, #958): a tapped deck on a phone or tablet, over Decks & Collection. */
  deckActions: "DeckActionsSheet",
  /** The search cheat sheet (`scenes/search-help-sheet.ts`), over the deck builder. */
  searchHelp: "SearchHelpSheet",
  /** The pack or wave picker (`scenes/pool-pick-sheet.ts`, #977), over the deck builder. */
  poolPick: "PoolPickSheet",
  /** Cameo's planned ally (`scenes/cameo-pick-sheet.ts`, #1655), over the deck builder. */
  cameoPick: "CameoPickSheet",
  /** "Manual adjust" (`scenes/manual-adjust.ts`, #791): correct the table by hand, over Pause. */
  manualAdjust: "ManualAdjustOverlay",
  /** "End your turn? You can still: …" (`scenes/end-turn-confirm.ts`), over the Board. */
  endTurnConfirm: "EndTurnConfirmOverlay",
  /** "Only one option" (`scenes/option-notice.ts`, #412): a choose-one that took its only option, over the Board. */
  optionNotice: "OptionNoticeOverlay",
  /** The replay transport (`scenes/replay-transport.ts`, #693): play, step, seek and exit, over the Board while a replay is watched. */
  replayTransport: "ReplayTransportOverlay",
  /** The menu of a replay watched on an upright phone (`scenes/replay-menu.ts`, #659), over the Board and its transport. */
  replayMenu: "ReplayMenuOverlay",
  /** The Mod Store's heads-up (`scenes/mod-notice.ts`): Deadpool and Spider-Man on mod risk, over the store. */
  /** "In-progress games" full screen (`scenes/games-list.ts`): the phone's version of the Title's list, over Title. */
  gamesList: "GamesListOverlay",
  /** "Resume the tutorial at lesson N?" (guided mode §3.12, `scenes/tutorial-resume-confirm.ts`), over Title. */
  tutorialResumeConfirm: "TutorialResumeConfirmOverlay",
  /** Guided mode's "Hold on!" safety net (`scenes/hold-on.ts`, docs/guided-mode.md §4 G9b), over the Board. */
  holdOn: "HoldOnOverlay",
  /** Dev-only click-through entry point for the "Hold on!" overlay (`scenes/hold-on-demo.ts`). */
  holdOnDemo: "HoldOnDemoScene",
  /** One Extras file or picture (`scenes/extras-viewer.ts`), launched over Extras. */
  extrasViewer: "ExtrasViewerOverlay",
  /** C04: a villain's stage flip told as a comic splash, launched over the Board in a campaign game. */
  campaignBeat: "CampaignBeatOverlay",
  /** A Team-Up's full picture, shown once over the Board the first time the pair is active (`scenes/team-up-splash.ts`). */
  teamUpSplash: "TeamUpSplashOverlay",
  /** A boost card turned faceup outside the villain phase, spotlit over the table (`scenes/turn-boost-spotlight.ts`, #1404). */
  turnBoostSpotlight: "TurnBoostSpotlightOverlay",
  /** What a Team-Up gives the table, opened from its badge (`scenes/team-up-info.ts`). */
  teamUpInfo: "TeamUpInfoOverlay",
  /** Baron Zemo's evidence: the envelopes, the faceup cards and the combination grid (`scenes/evidence.ts`), over the Board. */
  evidence: "EvidenceOverlay",
  /** A pile fanned out: every card in your discard (or the encounter discard) at once (`scenes/pile-view.ts`). */
  pileView: "PileViewOverlay",
  /** The cards left in your deck or the encounter deck, with counts and never in order (`scenes/deck-left.ts`). */
  deckLeft: "DeckLeftOverlay",
  /** Every scheme in play fanned out from the table's scheme stack (`scenes/scheme-fan.ts`, Stack schemes). */
  schemeFan: "SchemeFanOverlay",
  /** Every card in play on a table of loose cards (`scenes/board/loose/play-sheet.ts`). */
  playSheet: "PlaySheetOverlay",
  /** Background soundtrack controller running across screen transitions. */
  music: "MusicScene",
  /** "Report an issue" (#176, `scenes/report-issue.ts`): copy or download the log, a screenshot tip, a GitHub link. */
  reportIssue: "ReportIssueOverlay",
  /** The Report button (`scenes/report-button.ts`): a bug icon in a screen's top bar, drawn above every overlay. */
  reportButton: "ReportButton",
  /** The music button (#191, `scenes/music-button.ts`): a note beside the Report button, announcing each new song. */
  musicButton: "MusicButton",
  /** The card language button (#337, `scenes/language-button.ts`): a globe and "EN"/"ES", beside the music button. */
  languageButton: "LanguageButton",
  /** The dark mode toggle (#459, `scenes/theme-button.ts`): a moon or a sun at the top of every screen. */
  themeButton: "ThemeButton",
  /** What the language button opens (`scenes/language-popup.ts`): the language list, or "Other languages" on a native install. */
  languagePopup: "LanguagePopupOverlay",
  /** The music player (#191, `scenes/music-player.ts`), opened from the music button. */
  musicPlayer: "MusicPlayerOverlay",
  /** The note that drops in when power saving mode turns on or off (`scenes/power-saving-notice.ts`). */
  powerSavingNotice: "PowerSavingNotice",
  /** The "Achievement unlocked" popup (`scenes/achievement-toast.ts`), hidden except while one shows. */
  achievementToast: "AchievementToast",
  /** The "Controller connected" toast (`scenes/pad-toast.ts`): runs only while it shows. */
  padToast: "PadToast",
  /** The room's "joined" / "left" toasts (#880, `scenes/room-toast.ts`): runs only while one shows. */
  roomToast: "RoomToast",
  /** The room's ready check toast (#1490, `scenes/room-ready-toast.ts`): runs only while one shows. */
  roomReadyToast: "RoomReadyToast",
  /** The "Building your stats" toast (`scenes/backfill-toast.ts`, #529): runs only while older games are filled in. */
  backfillToast: "BackfillToast",
} as const;

/** Scenes that run above every screen but draw only an edge control, so they never count as covering a screen (`ui/widgets.ts`). */
export const CHROME_SCENES: ReadonlySet<string> = new Set([
  SCENES.reportButton,
  SCENES.musicButton,
  SCENES.languageButton,
  SCENES.themeButton,
  SCENES.powerSavingNotice,
  SCENES.achievementToast,
  SCENES.padToast,
  SCENES.roomToast,
  SCENES.roomReadyToast,
  SCENES.backfillToast,
  SCENES.syncPrompt,
  SCENES.syncSetupNotice,
]);

/**
 * What opens over a decision's sheet and owns its keys, pad and presses while up: nothing done then may answer the
 * decision underneath. A pile or a fan opens from a peek at the table; the boost spotlight (#1404) takes Enter and A.
 */
export const DECISION_COVERS: readonly string[] = [
  SCENES.inspect,
  SCENES.pause,
  SCENES.tableView,
  SCENES.missionGuide,
  SCENES.optionNotice,
  SCENES.replayMenu,
  SCENES.pileView,
  SCENES.deckLeft,
  SCENES.schemeFan,
  SCENES.turnBoostSpotlight,
];

export type SceneKey = (typeof SCENES)[keyof typeof SCENES];
