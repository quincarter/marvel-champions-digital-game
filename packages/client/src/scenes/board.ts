/**
 * The Board: the table itself.
 *
 * This scene draws `BoardModel` and `Highlights` and nothing else. It holds no
 * game state, makes no legality decision, and computes no stat — it subscribes
 * to the store, asks the view models what to show, and sends every command back
 * through the store's single `dispatch` (PLAN.md Phase 4, "Phaser is a view,
 * never an authority").
 *
 * Interaction follows the design: tapping an action-bar button with targets
 * enters target-select mode (the button inverts to red), the valid targets
 * pulse, and everything not targetable drops to 35–42% rather than being
 * hidden, so the board never reflows mid-decision.
 *
 * This file is the scene's lifecycle, its overlays and the order of a draw.
 * The pieces live in `scenes/board/`:
 *  - `controller.ts` — target-select and payment modes, and every dispatch;
 *  - `selection.ts` — the selection type and the plain rules for reading it;
 *  - `context.ts` — what each draw hands the zone modules;
 *  - `chrome.ts`, `schemes.ts`, `zones.ts`, `character-panel.ts`, `hand.ts`,
 *    `payment-bar.ts`, `action-bar.ts` — one zone each;
 *  - `motion.ts` — beats and traveling cards;
 *  - `input.ts`, `tap-target.ts` — keyboard, gamepad and the card gesture.
 */

import { ownArt } from "./board/card-lift.js";
import { askerPicture } from "./asked-box/asker.js";
import type { HeldHandInput } from "../view/held-hand.js";
import { isPhoneSetup } from "../view/setup-table-places.js";
import { ASKER_SIZE, askedFrame, pickCorner } from "../view/asked-box-layout.js";
import type { AskedAnchor } from "../view/asked-box-layout.js";
import { cardsChangedBetween, cardsTouchedBy } from "../view/cards-touched.js";
import { focusOnTop } from "../view/loose-play-stacks.js";
import { lessMotion } from "./board/loose/card-group.js";
import { groupMotionOf } from "./board/loose/group-motion.js";
import { isHitSound } from "../view/motion-sounds.js";
import { onlySent } from "../view/motion-picture-rules.js";
import {
  boardQuestion,
  choiceNeedsPlaySheet,
  playSheetMayOpen,
  PLAY_GROUPS,
  playSheetAnswering,
  playSheetCovering,
  playSheetPeeking,
  type PlayGroup,
} from "../view/play-sheet.js";
import Phaser from "phaser";
import { withoutDefeats } from "../view/loose-villain-motion.js";
import { overlays } from "../services/overlays.js";
import { POOL_CARDS } from "../content/pool.js";
import { gameScenarios } from "../content/game-deps.js";
import { gameDeps, gameCardsById } from "../content/game-deps.js";
import { lossCalloutsFrom } from "../view/loss-callout.js";
import { attackBarTagOf, attackBarTagsOf } from "../view/attack-bar-tag.js";
import { HeldRefusal, REFUSAL, refusalWords, type RefusalNote } from "../view/card-refusal.js";
import type { IllegalReason } from "../view/highlights.js";
import { cardName } from "../view/names-shown.js";
import { handTagWord } from "../view/hand-reason.js";
import { drawRefusalNote } from "./board/refusal-note.js";
import type { AbilityId } from "@mc/content";
import type { CardId } from "@mc/content";
import {
  cardOf,
  type GameEvent,
  type GameState,
  type InstanceId,
  type PlayerId,
  type ZoneId,
  type PendingChoice,
  lossCountdowns,
  locateCard,
} from "@mc/engine";
import type { VillainPhaseLaunchData, VillainPhaseOverlay } from "./villain-phase.js";
import { NO_REFILL, trackRefill, type EndOfTurnDraws, type RefillTracker } from "../view/villain-end-of-turn.js";
import { arrivalConcerns, cardArt, type CardArt } from "../art/card-art.js";
import { appSession, holdGameArt } from "../session.js";
import { burstsSettled } from "../art/printed-bursts.js";
import { statIconsLoading } from "../art/stat-icons/stat-icons.js";
import { onArtChange, onLanguageChange } from "../language-change.js";
import { activeReplay, enterReplay, leaveReplay } from "../replay/replay-mode.js";
import {
  answerRequest,
  dismissAsk,
  giveBackSeat,
  onRejoinGame,
  claimHost,
  declineHost,
  chatPopoutOpen,
  onRoomState,
  releasePod,
  roomState,
  takeOverSeat,
  talkedAnswer,
  observeTablePhase,
} from "../platform/room.js";
import type { RoomState } from "../platform/room.js";
import { activeSeat, enterSeatGame, leaveSeatGame, playRoomGame } from "../platform/seat-play.js";
import { followAsGuest, mustFollowAsGuest, resumeAsHost } from "./host-takeover.js";
import { watchReplay } from "./replay-entry.js";
import { resumeLocalSave } from "./resume-save.js";
import { seatContext, seatNoRewind } from "../view/seat-context.js";
import {
  chromeRowsOf,
  epicStripOf,
  POD_LINE,
  podStuckIn,
  restingLayoutOptions,
  roomViewOf,
  sidesStripOf,
  type RoomView,
} from "../view/board-layout-options.js";
import { actingOf, inRoomGame } from "../view/whose-turn.js";
import { boardMustFollowSeat } from "../view/seat-move-model.js";
import { showSeatNotices } from "./seat-notice.js";
import { hostPromptPress } from "../view/room-prompts.js";
import { hostPromptEntry, onHostPromptEntry } from "../view/room-host-prompt.js";
import { heldElsewhere, seatsHere } from "../view/seat-gate.js";
import { inPlayCostTitle } from "../view/in-play-cost-choice.js";
import { handVisibleTo, perilHidesHandsOf } from "../view/hand-privacy.js";
import { markChatRead, resetChatRead, unreadChatCount } from "../view/room-chat-unread.js";
import { justFlipped, type PodStrip } from "../view/pod-strip.js";
import { choosingSidesOf } from "../view/choosing-sides.js";
import { type CompetitiveStrip } from "../view/competitive-strip.js";
import { gameCardsById as epicCardsById } from "../content/game-deps.js";
import { askToConfirm } from "./end-turn-confirm.js";
import {
  REPLAY_READING_KEYS,
  onReplayInspectChange,
  replayInspectChangedIn,
  replayInspectRoute,
  replayInspecting,
  setReplayInspecting,
} from "../replay/replay-inspect.js";
import type { ReplayHost } from "../replay/replay-host.js";
import { accent, dotGrid, hit, signal, surface, typeRole } from "../tokens.js";
import { frameStill } from "../ui/idle-render.js";
import { addPressShield } from "../ui/press-shield.js";
import { cssOf, textStyle } from "../ui/theme.js";
import { McButton, McSelectionRing, McTabs, fitTight, paintDotGrid } from "../ui/widgets.js";
import {
  topOfDiscard,
  boardModel,
  type BoardModel,
  type SchemePanel,
  type CharacterPanel,
} from "../view/board-model.js";
import { boardReadOnly, type BoardInputHold } from "../view/board-read-only.js";
import { highlights, legalEntriesOf, type Highlights } from "../view/highlights.js";
import { settledActions } from "../view/pending-targets.js";
import { withAttackBarWording } from "../view/attack-bar.js";
import { withThwartBarWording } from "../view/thwart-bar.js";
import { withForcedActions } from "../view/forced-actions.js";
import { withDefenseLockout } from "../view/defense-lockout.js";
import { appendCardHistory, emptyCardHistoryLog, type CardHistoryLog } from "../view/card-history.js";
import { blindRevealOf, eventsForBlindLog } from "../view/civil-war-blind.js";
import { appendEvents, withSeedLine, emptyLog, type LogState } from "../view/log-lines.js";
import { cardNamesReady, loadCardNames } from "../view/card-names.js";
import { artLanguageNow } from "../art/art-source.js";
import { turnSpotlightsOfCommand } from "../view/turn-spotlights.js";
import type { PaymentView } from "../view/payment-model.js";
import { tabKeysTouchedBy } from "../view/tab-badges.js";
import { playerName, shortPlayerName } from "../view/names.js";
import { QuestionRing } from "../view/question-ring.js";
import { directionOf, GAMEPAD_BUTTON, linearIntent, type GamepadIntent } from "../view/gamepad.js";
import { reachStep, spatialStep, type FocusDirection } from "../view/spatial-nav.js";
import {
  firstBarStop,
  heldBarStop,
  type BarHeld,
  primaryPressOf,
  questionStartFocus,
  sameTarget,
  stepFocus,
  turnKeyOf,
  turnStartFocus,
  focusAfterStory,
  isPassingStop,
  type FocusTarget,
} from "../view/focus.js";
import {
  rowScrollOf,
  scrollTargetOf,
  tabOfStop,
  tableCardsOf,
  type TableCards,
  zoneJump,
  type ZoneMembers,
} from "../view/board-zones.js";
import { abilityInSlot, abilitySlotsOf } from "../view/ability-slots.js";
import { boardKeyActionOf, choiceSlotOf, typingInTextField } from "../view/keyboard-intent.js";
import { eventOnce } from "../view/event-once.js";
import {
  CHROME_TICKER_ROW,
  PHONE_RAIL_TABS,
  REPLAY_BAR_HEIGHT,
  REPLAY_BAR_TOP_RESERVE,
  formFactorFor,
  isSmallScreen,
  scrollLayout,
  type BoardLayout,
  type LayoutOptions,
  type PhoneTab,
  type Rect,
} from "../view/layout.js";
import { modelIsStale } from "../view/model-staleness.js";
import { cardHoverFactor, cardSizeFactor, layoutOptionsOf, type Settings } from "../settings.js";
import { onTap, setTapOccluders } from "../ui/tap.js";
import { TableDrag, clampScroll, cutToWindow, fullyInWindow, revealScroll, wheelPixels } from "../view/table-scroll.js";
import { choiceDock } from "../view/choice-dock.js";
import { replayCovers } from "../view/replay-cover.js";
import { choicePeeking, noteTableLogShut, peekBanner, setPeekTableDock, setTableLogLine } from "../view/choice-peek.js";
import {
  villainDockRects,
  villainBandOptions,
  villainPanelOn,
  type VillainDockRects,
  type VillainDockRequest,
} from "../view/villain-dock.js";
import { sameSeatNote, type VillainSeatNote } from "../view/villain-seat-note.js";
import { drawCompactIdentity } from "./board/compact-identity.js";
import { sameHandTags, type VillainHandTag } from "../view/villain-hand-tags.js";
import {
  REVIEW_HANDLE_WIDTH,
  handleWords,
  SIDE_HANDLE_ROOM,
  handleBandAbove,
  reviewHandleBand,
  reviewHandleRect,
  showReviewHandle,
} from "../view/villain-review.js";
import {
  eventsBeforePhase,
  sameFacedown,
  withDeclaredDefender,
  withFacedownHeld,
  withSpentDiscarded,
  type TableHold,
} from "../view/villain-replay.js";
import { campaignChanges, type CampaignChange } from "../view/loose-campaign-changes.js";
import { VillainStepMemory } from "../view/loose-villain-step.js";
import { SPELL_TINT } from "../view/loose-campaign-motion.js";
import { holdTableGame, tableGame } from "../view/table-game.js";
import type { SessionState } from "../store/session-store.js";
import type { VillainPhaseSeed } from "../engine/host.js";
import {
  readVillainPhaseMarker,
  splitResumedHistory,
  villainPhaseToRebuild,
  writeVillainPhaseMarker,
} from "../view/villain-phase-resume.js";
import { CHROME_SCENES, SCENES } from "./keys.js";
import { musicStopOf, setAskingStrip } from "../ui/music-slot.js";
import { onReadyBarShowing, readyBarRect, readyBarShowing, setReadyBarSlot } from "../view/ready-bar-slot.js";
import { coveringRect } from "../view/music-player.js";
import {
  barHoldsRoom,
  hasOneRowBar,
  isPhoneBar,
  roomPromptKey,
  shortTurnKey,
  upReachesQuestion,
  withRoomLine,
} from "../view/loose-online.js";
import { BarNews, fileRoomLine } from "./board/loose/bar-news.js";
import type { MusicButtonScene } from "./music-button.js";
import type { ThemeButtonScene } from "./theme-button.js";
import { themeSlotBeside } from "../view/theme-button.js";
import { shownThemeButton } from "../ui/theme-slot.js";
import { languageSlotBeside } from "../view/language-button.js";
import { cardsSounded, tableSoundsOf, type CardSoundInfo } from "../view/sound-effects.js";
import { HoverPreview, isMousePointer } from "../ui/card-hover-preview.js";
import { clipHoverRect, hoverArea } from "../view/card-hover.js";
import { zoomCardOf } from "../view/inspect-hold.js";
import { choiceSheetKey, sheetIsCovered } from "../view/choice-sheet-sync.js";
import type { PlaySheetData } from "./board/loose/play-sheet.js";
import { heroSideCards, withoutForms } from "../view/hero-side-cards.js";
import { ownCardStops } from "../view/own-cards.js";
import { playSheetItems } from "../view/play-sheet-cards.js";
import { syncSceneClock } from "../ui/scene-clock.js";
import { replayReturnTarget } from "./replay-entry.js";
import { fadeScreenIn, goToScreen } from "../ui/transitions.js";
import { askToAdjustGame, askToEndTurn } from "./end-turn-confirm.js";
import type { OptionNoticeData, OptionNoticeOverlay } from "./option-notice.js";
import { optionNoticesOf, unofferedNoticesOf, type OptionNotice } from "../view/option-notice.js";
import { showHoldOn } from "./hold-on.js";
import { markAspectLessonDone, silenceWarning } from "../guide/guide-prefs.js";
import { tutorialRecord } from "../guide/tutorial-record.js";
import { guidePrefs, setGuidePrefs, setGuideRunLevelOverride } from "../guide/guide-store.js";
import { aspectGuideOf } from "../guide/aspects.js";
import { ASPECT_TRYIT_LESSONS } from "../guide/aspect-lessons.js";
import { MECHANIC_TRYIT_LESSONS } from "../guide/mechanic-lessons.js";
import { MECHANIC_TRYITS, mechanicLessonDoneKey } from "../guide/mechanic-tryits.js";
import { drawActionBar } from "./board/action-bar.js";
import { drawBasicPowers, heroStatsElsewhere } from "./board/basic-powers.js";
import { specsForShortcuts, type CustomSpecs } from "../ui/glyph-hints.js";
import { abilityActionOfSlot, layerButtonGlyph, layerTriggerGlyph, type GlyphSpec } from "../view/input-glyph-model.js";
import { abilityPageCount, abilityPageOf, layerActionOf, type PadLayer } from "../view/pad-layers.js";
import type { LayerActionId } from "../view/pad-layer-bindings.js";
import { layerMarkerAmong, layerMarkerSpot } from "../view/layer-marker.js";
import { nextPlayAreaOrder } from "../view/play-area-order.js";
import { nextSettingsAfterHandOrder, nextSettingsAfterPlayAreaOrder } from "../view/settings-rows.js";
import { nextAbilityPage } from "../view/pad-layer-hold.js";
import { drawDealtPile } from "./board/dealt-pile.js";
import { dealtCaption, dealtReasonsOf } from "../view/dealt-pile.js";
import { drawChrome, drawPhoneTabs } from "./board/chrome.js";
import { liveStatus, onLiveStatus } from "../platform/live-watch.js";
import { onPasswordWait, setPasswordWait, watchPasswordWait } from "../platform/room-password.js";
import type { SoleTargetOutcome } from "../view/sole-target-answer.js";
import { TableAnswerer } from "../view/table-answer.js";
import { PAUSE_SHEETS } from "./scene-order.js";
import { lostInPlace } from "./board/lost-in-place.js";
import { showOutcome } from "./show-outcome.js";
import { watchBadgeOf, watchToastOf, type WatchShareOutcome } from "../view/live-watch-ui.js";
import { livePillKey, livePillOf } from "../view/live-pill.js";
import { deliverReplayLink } from "../replay/replay-share.js";
import { t } from "../i18n/translate.js";
import { onPreviewAnswers, releasePreviews } from "../engine/preview-service.js";
import { BoardFirstPlayerToken } from "./board/first-player-token.js";
import { handAsideOf } from "../view/hand-aside.js";
import { firstPlayerFallbackOn } from "../view/first-player-fallback.js";
import { GlyphHints, type LegendAround } from "../ui/glyph-hints.js";
import type { AnchorTable } from "../view/guide-anchor.js";
import { glyphsFitTable, glyphsOnCorners, legendKeepClear, raisedOver } from "../view/glyph-placement.js";
import {
  KEY_PICK_SLOTS,
  PAD_PICK_SLOTS,
  padPickSlotOf,
  pickIndexOfSlot,
  pickSlotOfDigit,
  pickWindow,
} from "../view/pick-assign.js";
import {
  seatActSlot,
  seatPeekSlot,
  seatShortcutAllowed,
  seatShortcutOfPad,
  shownHandVisibility,
  type SeatShortcut,
} from "../view/seat-peek.js";
import { escapeMeaning } from "../view/escape-meaning.js";
import { openGroupOf } from "../view/open-group.js";
import { splitCaptives } from "../view/loose-captives.js";
import { withoutSchemesOwn } from "./board/loose/beside-schemes.js";
import { guideHintText } from "../view/guide-hint.js";
import { inputDevice, onInputDeviceChange } from "../platform/input-device.js";
import { looseExtras, villainSideSplit, withCampaignCards } from "./board/table-extras.js";
import { looseMarks } from "../view/loose-marks.js";
import { emptyFrame, pileKey, type BoardDrawContext, type BoardFrame } from "./board/context.js";
import { BoardController, type SourceChoiceView } from "./board/controller.js";
import type { GuideGate } from "./board/guide-gate.js";
import { BoardGuideMount } from "./board/guide-mount.js";
import { BoardTipMount } from "./board/tip-mount.js";
import { tipStripRect } from "../view/tip-toast-model.js";
import { peekTopClear, setPeekBarGrowth } from "../view/peek-banner.js";
import { boardLayout, standardZonesOf, tableScaleOf } from "../table-layouts/board-layout.js";
import { chooseTableLayout, currentTableLayout, looseTableInUse, tableLayoutInUse } from "../table-layouts/index.js";
import { replayStandsOnFoot } from "../table-layouts/phone-shape.js";
import type { TableCast, TableCharacter, TablePart } from "../table-layouts/table-layout.js";
import { tableLayoutFor, tableViewOffered } from "../view/table-view-model.js";
import { villainPictureScenario } from "../view/villain-picture.js";
import { prefersLessMotion } from "../components/campaign/shared/entrance.controller.js";
import { TableSwap } from "./board/table-swap.js";
import { layoutPicksLanded } from "./table-view/layout-pick.js";
import { tableCanAsk, type BoxAsk } from "../view/ask-surface.js";
import { rectContains } from "../view/card-hover.js";
import type { ChoiceOverlay } from "./choice.js";
import { museumGallery } from "./board/scenery/museum-mount.js";
import { sceneriesFor } from "./board/scenery/scenery-for.js";
import type { Sceneries } from "./board/scenery/sceneries.js";
import { devicePlayers } from "./device-players.js";
import { missionGuideNow } from "./mission-guide/running-game.js";
import type { MissionGuideData } from "./mission-guide/page-model.js";
import { BoardMissionCard } from "./board/mission-card-mount.js";
import { BoardStoryMount } from "./board/story-mount.js";
import {
  CARD_WEIGHT,
  storyTakesEscape,
  tellsStory,
  visiblePicture,
  type Weighted,
} from "../view/story-bubble-model.js";
import type { GuideStripContent } from "../ui/guide-strip.js";
import { TUTORIAL_LESSONS } from "../guide/tutorial-lessons.js";
import { wordTutorialLesson } from "../guide/tutorial-text.js";
import type { LessonObservation } from "../view/lesson-model.js";
import { drawHand, drawPulledCard, HandScroll, shortReason } from "./board/hand.js";
import { askerAfter, askerOf, shufflesShownOf, type Asker } from "../view/deck-shuffles.js";
import { foundStaysOf, type FoundCard } from "../view/found-cards.js";
import { drawGapMs, drawHeldHand, type HeldCard, type HeldHandDrawn } from "./setup-table/held-hand.js";
import type { RowDrag } from "../view/hand-scroll.js";
import { cardAlong, fingerReaches, leanAt, PeekSlide } from "../view/peek-slide.js";
import { StackState, pressHeading, hostOfGroup, villainPlaceOf } from "../view/stack-state.js";
import { PlayAreaScroll, readyOutOfViewText } from "../view/play-area-row.js";
import { LiveStatus } from "../dom/live-status.js";
import {
  bindGamepad,
  bindKeyboard,
  inputOwnedElsewhere,
  currentKeyboardHand,
  type IntentBinding,
} from "./board/input.js";
import { seatOfPlayerIn } from "../live/room-state.js";
import { BoardMotion, type OpeningTable } from "./board/motion.js";
import type { LooseLanding } from "./board/loose/motion.js";
import { releasePowers } from "./board/loose/power.js";
import { VillainMotion } from "./board/loose/villain-motion.js";
import type { VillainMotionPlan } from "../view/loose-villain-motion.js";
import { HAND_SORT, PlayAreaShuffle } from "../view/play-area-shuffle.js";
import { SchemeScrollState } from "./board/schemes.js";
import { settleCounted } from "./board/loose/counted.js";
import { drawSide, drawVillainSides } from "./board/side-panel.js";
import { forgetPayerPage, payingRoom } from "./board/payer-row.js";
import type { LargeSchemeShape } from "../view/scheme-list-layout.js";
import { scenarioAreaPile } from "../view/scenario-area-pile.js";
import { drawTargetingPanel, TargetingScrollState, type TargetingHover } from "./board/targeting-panel.js";
import {
  drawTableTargeting,
  forgetTableTargeting,
  planPhoneTargeting,
  planTableTargeting,
  withOutcomesShown,
  type PhoneTargetPlace,
  type TableAsk,
  type TableTargetMarks,
  type TableTargetPlan,
} from "./board/table-targeting.js";
import { drawTargetPrompt } from "./board/prompt-box.js";
import { aboveBox, cardUnder, mostlyUnder, picksOnTable, sideAbove } from "../view/table-targeting.js";
import { formBoxCover } from "../view/form-box-layout.js";
import { asksWhichForm } from "../view/form-panels.js";
import { highestOverDrawn, villainSides } from "../view/shared-side.js";
import { askedCard } from "../view/table-question.js";
import { localChoice, setLocalChoice } from "../view/local-choice.js";
import { drawSearchedPickSheet } from "./board/searched-pick-sheet.js";
import type { SearchedPickView } from "../view/play-aim.js";
import { focusKey, identityNotesIn, tapAnswersFor } from "./board/selection.js";
import { landingSound, type LandingSound } from "../audio/landing-sound.js";
import { yieldWhy } from "./board/basic-button.js";
import { focusNeedsDraw, focusReader, greyedReader, inputSignature } from "../view/focus-redraw.js";
import { addTapTarget } from "./board/tap-target.js";
import { DragAimLayer } from "./board/drag-aim.js";
import type { AimTable } from "./board/drag-table.js";
import { HandDragLayer } from "./board/hand-drag.js";
import type { PowerKind } from "../view/attacker-choice.js";
import { sourcePanelOf } from "../view/attacker-choice.js";
import { sourceFocusKey } from "../view/guide-source-override.js";
import { drawSourceBar } from "./board/controller-bar.js";
import { aimedAt, basicPowerOf, dragAxisOf, exhaustedWords, type LabelRoom } from "../view/drag-aim.js";
import { drawTableMark, type VillainCardMark } from "../ui/loose-villain-mark.js";
import { sideMarkPlace, type Point } from "../view/side-panel-layout.js";
import { LogPanel, logCardInspect } from "./board/log.js";
import { playerPickOnTable, type PlayerPick } from "../view/player-pick.js";
import { logDockWidthFor, logTickerOf, logTypeFor, openLogRect } from "../view/log-dock.js";
import { undoLinesOf } from "../view/table-log.js";
import { commandPoints, takeHandOver } from "../view/resumed-log.js";
import { TEAM_UP_ART, teamUpArtFor } from "../art/team-up-art.js";
import { evidenceInputOf } from "../view/evidence-model.js";
import type { PileViewData } from "./pile-view.js";
import type { ReplayTransportOverlay } from "./replay-transport.js";
import type { AreaFanEntry, SchemeFanData } from "./scheme-fan.js";
import type { DeckLeftData } from "./deck-left.js";
import { deckLeftTabsOf, type DeckLeftTab } from "../view/deck-left-model.js";
import type { TeamUpSplashData } from "./team-up-splash.js";
import type { TurnBoostSpotlightData, TurnBoostSpotlightOverlay, TurnSpotlight } from "./turn-boost-spotlight.js";
import { rpsVersusOf } from "../view/rps-versus.js";
import { gridSpotlightOf } from "../view/tic-tac-toe-placed.js";
import { cardsSeenKey, handVisibleHere } from "./hand-privacy-here.js";
import { tableScenePlaysHere } from "../view/seat-gate.js";
import { boostSpotlightShows, followsHost } from "../view/villain-pacing.js";
import type { TeamUpInfoData } from "./team-up-info.js";
import type { TeamUpBadge, TeamUpRings } from "./board/team-up-badge.js";
import {
  presentTeamUps,
  teamUpWaitingSeats,
  observeTeamUps,
  resumedGame,
  teamUpDetail,
  teamUpProviders,
  teamUpRoleOf,
  poolTeamUpPairs,
  seatLabel,
  type TeamUpRole,
  teamUpPairsOf,
  type TeamUpPair,
  type TeamUpWatch,
} from "../view/team-up-model.js";
import { LOOSE_DRAWERS } from "./board/loose/index.js";
import { TILE_DRAWERS } from "./board/loose/tiles/index.js";
import { PANEL_DRAWERS } from "./board/zone-drawers.js";
import { planFormBox, readyFormBox } from "./board/form-box.js";
import { drawPlayArea, drawScenarioPlayAreas, railAwaitsDraw } from "./board/zones.js";
import { avatarSwapAnnouncements } from "../view/avatar-swap-banner.js";
import { levelUpCaptions } from "../view/level-up-banner.js";
import { referenceCardViews, type ReferenceCardView } from "../view/reference-cards.js";
import { destroyChildren } from "../ui/destroy-children.js";
import { campaignBeatFor } from "../view/campaign-beat-model.js";
import { forgetCameoPlans } from "./cameo-game-plans.js";
import type { CampaignBeatData } from "./campaign/routes.js";
import type { AchievementToastScene } from "./achievement-toast.js";

/** Every Team-Up pair the card pool names; built once, since the pool never changes under a running game. */
const TEAM_UP_PAIRS = teamUpPairsOf(POOL_CARDS);

/** The villain-phase review handle: over the table, under the round band (`motion.ts`, 1150). */
const HANDLE_DEPTH = 950;

/** Emitted on the Board's own `events` on every step of a dock resize (and when it snaps), with the current `VillainDockRects`. */
export const VILLAIN_DOCK_CHANGED = "villain-dock-changed";
const VILLAIN_DOCK_TWEEN_MS = 280;
/** Loose cards: the table narrows as the panel comes in beside it, and widens again once the panel has gone. */
const VILLAIN_DOCK_SLIDE_MS = 480;
/** The form cards' fan-out and fold beside the play area (issue #308). */
const FORM_FAN_TWEEN_MS = 280;

/** A villain phase a reload brought back (issue #989): what the walkthrough is launched with. */
interface ResumedPhase {
  readonly seed: VillainPhaseSeed;
  /** The log as it stood before the command that began the phase. */
  readonly logBefore: LogState;
  readonly endOfTurn: EndOfTurnDraws | null;
}

/**
 * The seat whose side the table draws: a looked-at teammate's (`SessionState.peekSeat`), else the board's own. In a
 * two-team game on a device that holds seats (a Competitive room), the board follows whoever must act only while that
 * seat is one of this device's: a decision for the other team's seat never turns this device's board into their side
 * (their hand, their "your turn" line); the device's own seat stays on screen, with no actions of its own to take.
 */
function shownSeat(state: SessionState): PlayerId | null {
  if (state.peekSeat) return state.peekSeat;
  const local = devicePlayers();
  if (state.game?.teams && state.perspectiveId !== null && local.length > 0 && !local.includes(state.perspectiveId)) {
    return local[0] ?? state.perspectiveId;
  }
  return state.perspectiveId;
}

/** A card's name and traits, for its sound (`view/sound-effects.ts`). An identity's traits sit on its faces and never count. */
function soundInfoOfCard(cardId: CardId): CardSoundInfo | null {
  const card = gameCardsById().get(cardId as string) as
    | { readonly name: string; readonly traits?: readonly string[] }
    | undefined;
  return card ? { name: card.name, traits: card.traits ?? [] } : null;
}

/** The games (and sides) the Choosing Sides reward sheet already opened for: once each, kept across a scene's reuse (#883). */
const choosingSidesOpened = new Set<string>();

/** Dev/QA padding (`__mcBoardDebug.setBoardPad`): how many cards each region shows, and which padded play area cards are exhausted. */
interface BoardPad {
  readonly sideSchemes?: number;
  readonly minions?: number;
  readonly environments?: number;
  readonly playArea?: number;
  /** Indexes into the padded play area row drawn exhausted; every other card ready (issue #1519). */
  readonly playAreaExhausted?: readonly number[];
}

/**
 * Every sheet, splash and notice that opens over the table, but for the villain phase, the decision sheet and the boost
 * spotlight, which the Board asks about on their own. The one list for what blocks the table's keys, what stops it
 * scrolling, and what a table moment waits out: a new overlay goes here.
 */
const TABLE_OVERLAYS: readonly string[] = [
  SCENES.inspect,
  SCENES.pileView,
  SCENES.deckLeft,
  SCENES.schemeFan,
  SCENES.evidence,
  SCENES.pause,
  SCENES.tableView,
  SCENES.rules,
  SCENES.missionGuide,
  SCENES.settings,
  SCENES.roundDebrief,
  SCENES.campaignBeat,
  SCENES.campaignLost,
  SCENES.teamUpSplash,
  SCENES.teamUpInfo,
  SCENES.holdOn,
  SCENES.optionNotice,
  SCENES.replayMenu,
  SCENES.endTurnConfirm,
  SCENES.roomChat,
  SCENES.roomGive,
  SCENES.epicSheet,
  SCENES.choosingSides,
  SCENES.roomAsk,
  SCENES.seatMove,
  SCENES.roomServer,
  SCENES.roomText,
  SCENES.syncConflict,
  SCENES.reportIssue,
];

const beginsVillainPhase = (events: readonly GameEvent[]): boolean =>
  events.some(
    (event) => event.type === "stepChanged" && event.to.phase === "villain" && event.to.kind === "placeThreat",
  );

/** Above the first player token (900), under what moves over the table (990 and up). */
const TIP_DEPTH = 950;
/** Over the discard banner (`board/loss-callout.ts`), which would cover what the guide says to do next. */
const GUIDE_WORDS_DEPTH = 1005;
/** Under the card a peek shows (2000), over all else. */
const PEEK_DEPTH = 1990;
/** The room its Inspect button takes at the foot of the screen. */
const PEEK_FOOT = 64;

/** What moved on the table as a step of the villain phase showed. */
interface StepMoved {
  readonly before: GameState;
  readonly after: GameState;
  readonly changes: readonly CampaignChange[];
  readonly landing: LooseLanding;
}

/** What a press may still do while the log covers the table: read the log, shut it, and open the recap or Pause. */
const WHOLE_LOG_INTENTS: ReadonlySet<GamepadIntent> = new Set<GamepadIntent>([
  "up",
  "down",
  "left",
  "right",
  "next",
  "previous",
  "activate",
  "inspect",
  "cancel",
  "view",
  "recap",
  "pause",
  "toggleGuide",
]);

export class BoardScene extends Phaser.Scene {
  /** Team-Ups present in the latest state (relevant to this game, both characters in play in any form). */
  #teamUps: readonly TeamUpPair[] = [];
  /** Each present pair, by key, and who of it still needs hero form: nobody where its cards can be played now. */
  #teamUpMissing: ReadonlyMap<string, readonly string[]> = new Map();
  /** Seats showing an alter-ego that holds a present pair up (they carry the yellow blurb). */
  #teamUpWaiting: ReadonlySet<string> = new Set();
  /** Which Team-Up pairs have had their splash this game (`view/team-up-model.ts#observeTeamUps`). Null before the first state. */
  #teamUpWatch: TeamUpWatch | null = null;
  /** Splashes waiting for a clear moment: not over the villain-phase walkthrough or a campaign beat. */
  #pendingSplashes: TeamUpPair[] = [];
  /** The badge the mouse is over, whose short label is showing. */
  #teamUpHover: string | null = null;
  #unsubscribe: (() => void) | null = null;
  #model: BoardModel | null = null;
  #marks: Highlights | null = null;
  #layout: BoardLayout | null = null;
  #log: LogState = emptyLog();
  /**
   * "This card, this game" (Inspect, `view/card-history.ts`): a second, wider fold of the same event stream `#log`
   * folds, kept for as long as this scene is alive — the whole session, since overlays launch on top of Board
   * rather than replacing it. Deliberately not merged into `#log`: that log is the shared table log and drops the
   * bookkeeping (a card drawn, a card discarded to pay) a single card's own history wants back — see that
   * module's own header.
   */
  #cardHistory: CardHistoryLog = emptyCardHistoryLog();
  /** What the last draw left behind: hit rects, focus rects, and the widgets to destroy before the next one. */
  #frame: BoardFrame = emptyFrame();
  /** The key and button glyphs, kept current in place between redraws. */
  #hints!: GlyphHints;
  #version = -1;
  /** How much of the command trail the table's sounds have played; -1 until the first state, which is never played. */
  #soundTrail = -1;
  /** The game from the previous fresh state; handed to the villain phase scene as its recap's "before". */
  #previousGame: GameState | null = null;
  /** The store update heard before this one (`onlySent`). */
  #heardState: SessionState | null = null;
  /**
   * The table log and card history as they stood at each command version, so a Back out (`SessionStore.rewindTo`)
   * restores them exactly instead of keeping lines for the play it undid.
   */
  #logAt = new Map<
    number,
    { readonly log: LogState; readonly cardHistory: CardHistoryLog; readonly refill: RefillTracker }
  >();
  #choiceOpen = false;
  /** Sole-target picks sent, answered or refused, so a redraw or a refusal's republish never sends one twice. */
  #soleTarget = new TableAnswerer(
    () => {
      if (!this.#leaving && this.sys.isActive()) this.#syncChoiceOverlay(appSession().store.state);
    },
    (choice, local) => this.#controller.droppedAnswer(choice, local) ?? talkedAnswer(choice, local),
  );
  /** The hold layer LT / RT has the pad in (`view/pad-layers.ts`), its ability page, and the sheet drawn for it. */
  #padLayer: PadLayer | null = null;
  #layerPage = 0;
  /** The page's abilities by card, for the RT layer's glyphs on the cards; rebuilt when the layer, page or table changes. */
  #layerAssign: ReadonlyMap<InstanceId, readonly LayerActionId[]> | null = null;
  /** The "page n/m" word beside the paging glyph, rewritten as the page turns. */
  #pageWord: Phaser.GameObjects.Text | null = null;
  /** Set by `#openVillainWalkthrough`'s launch until the walkthrough is actually running (`#tableCoveredForBand`). */
  #walkthroughLaunching = false;
  /**
   * The boost spotlight over the table (#1404) launched but not created yet (Phaser starts a launched scene on its next
   * step), with the flips of any later command that came in meanwhile: they join its queue once it is up.
   */
  #turnSpotlightLaunch: { spots: TurnSpotlight[] } | null = null;
  /** Flips waiting for a Team-Up splash to close: one overlay holds the table at a time (`#tryOpenTurnSpotlight`). */
  #turnSpotsWaiting: TurnSpotlight[] = [];
  /**
   * The draw up to hand size that ends the player phase, folded across commands: it stops for a drawn card's ability
   * and resumes once that resolves (`view/villain-end-of-turn.ts`). `#refillEnded` is the whole refill when this
   * command began the villain phase, for the walkthrough's launch.
   */
  #refill: RefillTracker = NO_REFILL;
  #refillEnded: EndOfTurnDraws | null = null;
  #saveFailureAnnounced = false;
  /** Which zone the phone board is showing. Ignored on wider layouts. */
  #activeTab: PhoneTab = "me";
  /** Changes that landed on a tab the player isn't looking at, per tab. */
  #tabBadges = new Map<PhoneTab, number>();
  /** The distinct cards behind each badge (`view/tab-badges.ts`). */
  #tabChanged = new Map<PhoneTab, Set<string>>();
  #tabs: McTabs | null = null;
  /** The input device the last draw read, and what it put just under the focus ring (`#redrawFocus`). */
  #drawnInput = "";
  #ringAnchor: Phaser.GameObjects.GameObject | undefined;
  /** Full-size scans the last draw wanted: another one landing (the hover popover's) changes nothing here. */
  readonly #fullAsks = new Set<string>();
  /** Keyboard focus: what is focused, not where — the "where" is re-derived each draw. */
  #focus: FocusTarget | null = null;
  #costPromptSerial = 0;
  #focusRing: McSelectionRing | null = null;
  /**
   * The game log has focus (View on a pad, L on a keyboard): the log is a scroll panel with no stops of its own, so this is
   * what the right stick scrolls and what the ring is drawn round. Any move of the board's own focus ends it.
   */
  #logFocused = false;
  /** The open log covers the whole table, which then has nothing in sight to focus or press. */
  #logWhole = false;
  /** Whether a decision had stepped aside for its banner at the last draw. */
  #drawnPeeking = false;
  /** A decision sheet peeking beside the open log has its controller: its card names stay marked (issue #1516). */
  #decisionLogCue = false;
  /** The game log is open: docked beside the table, or in the table's place on a small screen (`view/log-dock.ts`). */
  #logOpen = false;
  /** What holds the open log's panel off the table just now (`setLogUnderPick`). */
  readonly #logUnderPick = new Set<"asked" | "flying">();
  /** Where the table was scrolled when the log or the mission card took the tab area, which clamps it away; else null. */
  #scrollUnderPanel: number | null = null;
  /** Where the open log or the mission card was drawn last, or null while neither is up. */
  #sidePanelRect: Rect | null = null;
  /** Where the title bar's log line was drawn last, for the e2e specs. */
  #logTickerRect: Rect | null = null;
  /** Where the whose-turn row's free band was drawn last (the ready check bar's slot), or null with no such row. */
  #turnBandRect: Rect | null = null;
  /**
   * Which surface keyboard/pad focus is currently in (§3.10, §7 accessibility fix — guided mode's rail/callout
   * and opportunistic tip toast were unreachable by keyboard/pad). "G"/the pad's X toggles between them
   * (`#actOnIntent`'s own `"toggleGuide"` case); the board's own focus ring (`#drawFocusRing`) only draws while
   * this is `"board"`, and `#syncGuideFocusRegion` self-heals it back to `"board"` the moment whichever guide
   * surface owned it stops having anything focusable (the tutorial stopped, a tip was dismissed, …).
   */
  #focusRegion: "board" | "guide" = "board";
  /** Which mount actually owns focus while `#focusRegion === "guide"` — `#guide` (the rail/callout) is preferred
   * over `#tip` (an opportunistic toast) when both happen to have something focusable, though in practice the two
   * are mutually exclusive on screen (`#tipBlocked()`). */
  #guideFocusOwner: "guide" | "tip" | null = null;
  /** Card scans, shared with every overlay above this scene. */
  #artCache: CardArt | null = null;
  #artUnsubscribe: (() => void) | null = null;
  #inspectUnsubscribe: (() => void) | null = null;
  /** The targeting panel's own hovered tile (docs/phase4-screen-gaps.md §3 "W5") — separate from `#focus`, since a mouse player hovers without ever taking keyboard focus. */
  #targetingHoverId: InstanceId | null = null;
  /**
   * A villain-stage flip the current command's events named, waiting for a clear moment to show (C04's own splash,
   * `scenes/campaign/beat.ts`) — never opened the instant it's detected, or it would land on top of the villain-
   * phase walkthrough that is narrating that very flip, or steal a pending choice's own overlay. Cleared the moment
   * it launches, so a later redraw of the same command never queues (and therefore never shows) it twice.
   */
  #pendingCampaignBeat: CampaignBeatData | null = null;
  /** The guide's board-side mount (guided mode G5c, `docs/guided-mode.md` §4) — only built for a guided run
   * (`appSession().guidedRun`), lazily on the first state that has a game, since `GuideController` needs an
   * initial `LessonObservation` to start from. Desktop/tablet-landscape only in this part; see
   * `scenes/board/guide-mount.ts`'s own header. */
  #guide: BoardGuideMount | null = null;
  /** The opportunistic-tip mount (guided mode G10e part 2, `docs/guided-mode.md` §4 G10e) — unlike `#guide`, built
   * for *every* game with a perspective player, not only a guided tutorial run: an opportunistic tip at the Full
   * guide level is "the main use" in an ordinary game (`scenes/board/tip-mount.ts`'s own header). */
  #tip: BoardTipMount | null = null;
  /** The battle's story bubble (#1681), in the tip's spot and ahead of it. */
  #story: BoardStoryMount | null = null;
  /** What the mission does differently, as a campaign battle opens (#1681); null on a replay. */
  #missionCard: BoardMissionCard | null = null;
  /** This game's table scenery (#1682), picked from its first state; null when it has none. */
  #scenery: Sceneries | null = null;
  /** The last stop the focus ring stood on that was not the story line, to go back to when the line goes. */
  #focusBeforeStory: FocusTarget | null = null;
  /** The hand card the ring was put on as the turn began: it lies in the fan until the player moves. */
  #handResting: InstanceId | null = null;
  /** Focus was on the Table view button when the room's news covered it: it goes back once the button does. */
  #tableViewCovered = false;
  /** Make the Call's or Hunted's list was up at the last draw, and what the ring was on when it opened. */
  #sheetUp = false;
  #focusBeforeSheet: FocusTarget | null = null;
  /** The card the focused bar stop shows (a payment tile), which takes the ring when that stop goes. */
  #barStopCard: InstanceId | null = null;
  /** The places of characters whose ring is on their button in the bar (`#seatHiddenSources`). */
  readonly #onButton = new WeakSet<Rect>();
  /** The bar stop the ring was last on: its place and its name, to find it again when the bar's stops change. */
  #barHeld: BarHeld | null = null;
  #hover: HoverPreview | null = null;
  /** True while Inspect is held past the tap: the focused card shows enlarged (`#setZoom`). */
  #zoomOn = false;
  /** A peek its finger let go of (`#peekStays`), open until the next press of anything. */
  #heldOpen: InstanceId | null = null;
  /** The finger holding a table card while long-press Peek shows it (`#startPeek`, #1117), until that finger lifts. */
  #peek: {
    readonly pointer: Phaser.Input.Pointer;
    readonly downTime: number;
    /** The card shown and the finger it stands clear of. */
    readonly shown: { id: InstanceId; at: { readonly x: number; readonly y: number } };
    /** The finger's way along the hand, for a hold that began on a hand card (#1856). */
    readonly slide: PeekSlide | null;
  } | null = null;
  /** Whose turn (and which round) focus was last put at the start of the hand for (`turnStartFocus`). */
  #turnFocusKey: string | null = null;

  /** What the last draw handed the zone modules (`playSheetBase`). */
  #drawContext: BoardDrawContext | null = null;
  /** Cards a change named that no scrolling row held yet. */
  #toView: readonly InstanceId[] = [];
  /** A card's motion that ended the game has landed, and Game Over is on its way. */
  #toGameOver = false;
  readonly #refusal = new HeldRefusal<RefusalNote & { readonly id: InstanceId }>();
  /** Whether the last draw was of a table the villain phase was holding back. */
  #drawnHeld = false;
  #revealing = false;
  /** The choice the sheet of cards in play was opened for, so it opens once. */
  #playSheetFor: string | null = null;
  /** True while an overlay or another scene owns the board's input (`create()` sets it from the input binding). */
  #inputBlocked: () => boolean = () => false;

  readonly #controller = new BoardController({
    model: () => this.#model,
    marks: () => (this.#controller.readOnly ? null : this.#marks),
    smallScreen: () => this.#layout?.smallScreen ?? false,
    redraw: () => this.#draw(),
    inspect: (id) => this.#inspect(id),
    usesCardsInBox: () => this.#asksInBox(),
    refused: (id, reason) => this.#refuse(id, reason),
    refusalWords: (id, reason) => this.#refusalWordsOf(id, reason),
    inputBlocked: () => this.#inputBlocked(),
    cardActivate: (id) => this.#frame.cardActivate.get(id),
    basicDrawn: (action) =>
      !this.#layout?.looseCards || this.#frame.focusRects.has(focusKey({ kind: "basic", action })),
    hasTile: (id) => this.#frame.focusRects.has(focusKey({ kind: "card", instanceId: id })),
    tableCards: () => {
      if (!this.#model) return [];
      const table = this.#tableCardsOf(this.#model);
      return [...table.playArea, ...table.villain, ...table.team];
    },
    // A ring on the tab being shown is a stop at the end of the focus route; Enter opens its panel.
    teamUpKeys: () =>
      [...this.#frame.focusRects.keys()].filter((key) => key.startsWith("teamUp:")).map((key) => key.slice(7)),
    underPromptBox: (id) => this.#underPromptBox(id),
    barStops: () => ({ count: this.#frame.barStops.length, cancel: this.#frame.focusRects.has("cancel") }),
    hasStoryStop: () => this.#frame.focusRects.has(focusKey({ kind: "story" })),
    pressStory: () => this.#story?.press(),
    hasStoryGuideStop: () => this.#frame.focusRects.has(focusKey({ kind: "storyGuide" })),
    openStoryGuide: () => this.#story?.openGuide(),
    missionCardStops: () => [...(this.#missionCard?.stops().keys() ?? [])],
    pressMissionCard: (button) => this.#missionCard?.press(button),
    hasMusicStop: () => this.#frame.focusRects.has(focusKey({ kind: "music" })),
    openMusic: () => (this.scene.manager.getScene(SCENES.musicButton) as MusicButtonScene | null)?.togglePlayer(),
    hasWatchStop: () => this.#frame.focusRects.has(focusKey({ kind: "watch" })),
    hasPlayAreaSortStop: () => this.#frame.focusRects.has(focusKey({ kind: "playAreaSort" })),
    hasHandSortStop: () => this.#frame.focusRects.has(focusKey({ kind: "handSort" })),
    stepHandOrder: () => this.#stepHandOrder(),
    identityNotesStop: () => identityNotesIn(this.#frame.focusRects.keys()),
    openIdentityNotes: (id) => this.#inspect(id),
    stepPlayAreaOrder: () => this.#stepPlayAreaOrder(),
    hasPlayAreaHintStop: () => this.#frame.focusRects.has(focusKey({ kind: "playAreaHint" })),
    hidePlayAreaHint: () => this.#hidePlayAreaHint(),
    playGroupStops: () =>
      PLAY_GROUPS.filter((group) => this.#frame.focusRects.has(focusKey({ kind: "playGroup", group }))),
    pressPlayGroup: (group) =>
      pressHeading(this.#layout?.cardGroups, this.#stacks, group, () => this.#openPlaySheet(group, true)),
    promptStops: () => [...this.#frame.focusRects.keys()].filter((key) => key.startsWith("prompt:")).length,
    pressPrompt: (index) => this.#pressPrompt(index),
    shareWatchLink: () => this.#shareWatchLink(),
    hasTableViewStop: () => this.#frame.focusRects.has(focusKey({ kind: "tableView" })),
    openTableView: () => this.#openTableView(),
    hasThemeStop: () => this.#frame.focusRects.has(focusKey({ kind: "theme" })),
    toggleTheme: () => (this.scene.manager.getScene(SCENES.themeButton) as ThemeButtonScene | null)?.toggle(),
    hasDiscardStop: () => this.#frame.focusRects.has(focusKey({ kind: "discard" })),
    openDiscard: () => this.#openMyDiscard(),
    hasEncounterDeckStop: () => this.#frame.focusRects.has(focusKey({ kind: "encounterDeck" })),
    openEncounterTop: () => this.#inspectFocus(),
    hasVictoryDisplayStop: () => this.#frame.focusRects.has(focusKey({ kind: "victoryDisplay" })),
    openVictoryDisplay: () => {
      if (this.#model) this.#openPile(t("board.pile.victoryDisplay"), this.#model.victoryDisplay);
    },
    scenarioAreaStops: () =>
      (this.#model?.scenarioAreas ?? [])
        .map((area) => area.name)
        .filter((name) => this.#frame.focusRects.has(focusKey({ kind: "scenarioArea", name }))),
    openScenarioArea: (name) => this.#openScenarioArea(name),
    stripStops: () => [...this.#frame.stripStops.keys()],
    targetPanelUp: () => this.#targetingPanelUp,
    powersAlly: () => this.#frame.powersAlly,
    pressStrip: (key) => this.#frame.stripStops.get(key)?.activate(),
    pressBarStop: (index) => {
      const stop = this.#frame.barStops[index];
      if (stop?.enabled) stop.press();
    },
    openTeamUp: (pairKey) => {
      const pair = this.#teamUps.find((candidate) => candidate.key === pairKey);
      if (pair) this.#openTeamUpInfo(pair);
    },
    confirmEndTurn: (sentence, onConfirm, title = t("confirm.title")) =>
      this.#asksInBox()
        ? this.#controller.askInBox({
            title,
            sentence,
            confirmLabel: t("confirm.endTurn"),
            cancelLabel: t("confirm.keepPlaying"),
            onConfirm,
          })
        : askToEndTurn(this, sentence, onConfirm, title),
    // Like "Hold on!", an active guide step wins: its instruction goes out without the exhaust warning.
    confirmExhaust: (title, sentence, confirmLabel, onConfirm, onCancel) =>
      this.#guide?.hasCurrentStep()
        ? onConfirm()
        : this.#askAboutDrop(() =>
            this.#asksInBox()
              ? this.#controller.askInBox({
                  title,
                  sentence,
                  confirmLabel,
                  cancelLabel: t("confirm.cancel"),
                  onConfirm,
                  onCancel,
                })
              : askToConfirm(this, title, sentence, confirmLabel, onConfirm, onCancel),
          ),
    guideStepActive: () => this.#guide?.hasCurrentStep() ?? false,
    confirmAdjustGame: (sentence, confirmLabel, onConfirm, onCancel) =>
      askToAdjustGame(this, sentence, confirmLabel, onConfirm, onCancel),
    // A "Hold on!" warning never second-guesses an active guide step: while a lesson is telling the player what to
    // do (e.g. an aspect Try-it lesson's stacked payment), the guide's own instruction wins and the command goes out.
    holdOn: (hint, actions) =>
      this.#guide?.hasCurrentStep()
        ? actions.onAnyway()
        : showHoldOn(this, {
            hint,
            schemeRect: this.#mainSchemeRect(),
            schemeName: this.#mainSchemeName(),
            onSafe: actions.onSafe,
            onAnyway: actions.onAnyway,
            onSilence: () => setGuidePrefs(silenceWarning(guidePrefs(), hint.key)),
          }),
  });
  /** Dev/QA padding of the schemes column, minions, environments and play area (`__mcBoardDebug.setBoardPad`); null in every real game. */
  #debugPad: BoardPad | null = null;
  /** The schemes column's scroll position, which has to survive the whole-board redraw that rebuilds its region. */
  readonly #schemeScroll = new SchemeScrollState();
  /** The targeting panel's tiles' scroll, when they outrun it (a phone with many cards to choose from). */
  readonly #targetingScroll = new TargetingScrollState();
  /** Whether this draw put the targeting panel up: its tiles, not the table's cards, carry the target rings. */
  #targetingPanelUp = false;
  /** The focus ring around the table's own questions: where it goes back to, and a doubled press held off. */
  readonly #questionRing = new QuestionRing();
  /** The top bar's foot as last drawn: the key legend stays under it. */
  #barBottom = 0;
  /** Set while targets are picked on the table itself (`board/table-targeting.ts`): its dim and burst. */
  #tableTargets: TableTargetMarks | null = null;
  /** The arrow a hero or an ally is dragged by, onto an enemy or a scheme (issue #1341). */
  #aim: DragAimLayer | null = null;
  /** The card being pulled out of the hand, onto the table (issue #1800). */
  #pull: HandDragLayer | null = null;
  /** Over a pulled card's own picture in a flat hand, which has no container of its own to dim. */
  #pullShade: Phaser.GameObjects.Graphics | null = null;
  /** The cards a press answers an open question on, as drawn (`#makeTapTarget`). */
  readonly #pressAnswers = new Set<InstanceId>();
  /** The cards pointed at that say something in the box: the legal targets and the barred cards. */
  #tablePointable: readonly InstanceId[] = [];
  /** The targets the box has to tell apart (`TableTargetPlan.readFirst`). */
  #tableReadFirst: ReadonlySet<InstanceId> = new Set();
  /** The question the table last asked, so its first focus is placed once. */
  #tableQuestion: string | null = null;
  /** The engine's decision put on the table (`askOnTable`), and whether the last draw had room for it. */
  #tableAsk: TableAsk | null = null;
  #askShown: "table" | "box" | null = null;
  /** The yellow box up beside the asking card (`scenes/choice.ts`): its decision, that card and where the box lies. */
  #boxAsk: BoxAsk | null = null;
  /** The decision whose asking card the table has scrolled to, until it is answered. */
  #boxRevealed: string | null = null;
  /** A hand held large for a decision: its row's scroll, the lift that brings it up, and the pose still to play. */
  readonly #liftScroll = new HandScroll(() => this.#draw());
  #lift: {
    readonly key: string;
    readonly at: number;
    readonly from: ReadonlyMap<InstanceId, Rect>;
    /** Cards that lay faceup over the table already: they do not turn. */
    readonly stayed: ReadonlySet<InstanceId>;
    /** They were just turned over: all of them lay as backs. */
    readonly uncovers: boolean;
    /** They come out of a deck, one after the other. */
    readonly draws: boolean;
  } | null = null;
  #liftPose: HeldHandDrawn | null = null;
  /** The window the lifted cards scroll in; null where they all show, and with none lifted. */
  #liftRow: Rect | null = null;
  /** Where found cards wait for the next question about them, between it and the last. */
  #foundStay: { readonly key: string; readonly lay: ReadonlyMap<InstanceId, Rect> } | null = null;
  /**
   * The cards the lift holds out of their piles (`TableAsk.hand.found`), and where each lies: they fly back from there.
   */
  #foundUp: {
    readonly key: string;
    readonly asker: Asker | null;
    readonly cards: readonly FoundCard[];
    lay(): ReadonlyMap<InstanceId, Rect>;
    /** The window they scroll in, if they do. */
    readonly row: Rect | null;
  } | null = null;
  /** The effect that asked about found cards and is not over yet: another question came up before its end. */
  #searching: Asker | null = null;
  /** The decision `askOnTable` was last told of or turned down, so the sheet of cards in play may offer itself. */
  #askRefused: string | null = null;
  /** The decision that did not fit on the table, and in what room (`#askRoom`): not drawn again to find out. */
  #noRoomFor: string | null = null;
  /** The pulsing rings on the valid targets: redrawn alone when the schemes column scrolls under them. */
  #targetRings: McSelectionRing[] = [];
  readonly #hand = new HandScroll(() => this.#draw());
  /** What a screen reader hears of the play area's "N ready" counts on its scroll chevrons (issue #1519). */
  readonly #readyStatus = new LiveStatus("play-area-ready");
  /** The play area row's scroll: a crowded row keeps its cards readable and scrolls sideways, on every layout. */
  readonly #playAreaScroll = new PlayAreaScroll(
    () => this.#draw(),
    (counts) => this.#readyStatus.say(readyOutOfViewText(counts)),
  );
  readonly #environmentScroll = new PlayAreaScroll(() => this.#draw());
  readonly #stacks = new StackState(
    () => {
      this.#scrollDirty = true;
    },
    (open) => appSession().music?.playAnimationSound(open ? "stack-fan" : "stack-fold"),
  );
  /** Every row of cards that scrolls sideways (`board/card-strip.ts`). */
  readonly #rowScrolls = [this.#playAreaScroll, this.#environmentScroll, this.#schemeScroll.across];
  /** The form cards' fan beside the play area (issue #308): where it is going, and how far the animation has got. */
  #formFanOpen = false;
  #formFanT = 0;
  #formFanTween: Phaser.Tweens.Tween | null = null;
  /** Stays shown under the replay bar, which covers only the action bar's place (`DomRegion`'s `shownUnder`). */
  readonly #logPanel = new LogPanel(() => this.#draw(), {
    shownUnder: [SCENES.replayTransport],
    hoverRect: () => this.#hover?.shownRect ?? null,
    onInspectCard: (cardId, face) => this.scene.launch(SCENES.inspect, logCardInspect(cardId, face)),
  });
  readonly #motion = new BoardMotion(this);
  readonly #playAreaShuffle = new PlayAreaShuffle();
  readonly #handShuffle = new PlayAreaShuffle();
  readonly #firstPlayerToken = new BoardFirstPlayerToken();
  /** The rows under the title bar's own (`chromeExtra`), whether the whose-turn row is one, and whether it carries Chat. */
  #chromeExtra = 0;
  #turnRowShown = false;
  /** A table of loose cards online: what the title bar's strip tells (`view/loose-online.ts`). */
  readonly #news = new BarNews();
  #newsTimer: Phaser.Time.TimerEvent | null = null;
  #onBar = false;
  #chatShown = false;
  /** Dev e2e hook only: who the token is drawn for in place of the game's first player, to see a pass without a round. */
  #debugFirstPlayer: PlayerId | null = null;
  /**
   * How far the table is scrolled at a Card size above Standard (`LayoutOptions.cardScale`): the offset the next draw lays
   * the table's zones out at. 0 at Standard, where nothing scrolls. Clamped to the layout's extent on every draw.
   */
  #tableScroll = 0;
  /** A scroll (wheel, drag, reveal) asked for a redraw: `update` does it once a frame, however many events came. */
  #scrollDirty = false;
  readonly #tableDrag = new TableDrag();
  /** The settings the last draw used: a change (Settings opened from Pause) redraws the table under them. */
  #drawnSettings: Settings | null = null;
  /** The saved table layout this table shows or is switching to (`tableLayoutFor`). */
  #tableLayout: string | null = null;
  /** The Table density the places on the table were last told of: any draw in between already uses the new one. */
  #tableDensity: Settings["tableDensity"] = "desktop";
  #layoutPicks = 0;
  readonly #swap = new TableSwap({
    scene: this,
    reducedMotion: () => prefersLessMotion(appSession().settings.reducedMotion),
    // A step may have landed on the old table while the new layout's code was loading: it ends before the new one draws.
    draw: () => {
      this.#villainMotion?.stop();
      this.#controller.dropBoxQuestion();
      this.#redrawLaidOut();
    },
    redraw: () => this.#draw(),
    drawn: () =>
      this.#layout && {
        layout: this.#layout,
        parts: this.#parts,
        sideCards: this.#frame.sideCards,
        grouped: this.#grouped,
        above: this.#aboveSides,
      },
    endGlide: () => groupMotionOf(this.#stacks).finish(),
    options: () => layoutOptionsOf(appSession().settings, tableLayoutInUse()),
  });
  /** What was drawn after the sides, in a part of the table or not, but for the cards between them. */
  readonly #aboveSides = (): readonly Phaser.GameObjects.GameObject[] => {
    const all = this.children.list;
    const drawn = (...names: TablePart[]) => names.flatMap((name) => this.#parts.get(name) ?? []);
    const sides = new Set(drawn("me", "villain"));
    const last = all.reduce((at, object, index) => (sides.has(object) ? index : at), -1);
    const between = new Set(drawn("threat", "enemies", "encounter", "myPiles", "playArea"));
    return all.slice(last + 1).filter((object) => !between.has(object));
  };

  /** Whether the motion of the card groups moves an object of the table itself. */
  readonly #grouped = (object: object): boolean => groupMotionOf(this.#stacks).has(object);
  /** What the last draw put on the table, piece by piece (`TableLayout.enter`). */
  readonly #parts = new Map<TablePart, readonly Phaser.GameObjects.GameObject[]>();
  /** The target set a reveal last ran for, so a target prompt scrolls its first target into view once, not every draw. */
  #revealedTargets: string | null = null;
  #revealedGroup: string | null = null;

  get #art(): CardArt {
    this.#artCache ??= cardArt(this);
    return this.#artCache;
  }

  /** Built fresh each draw: a live view onto `#targetingHoverId` for `drawTargetingPanel`. */
  get #targetingHover(): TargetingHover {
    return {
      hoveredId: this.#targetingHoverId,
      setHovered: (id) => {
        if (this.#targetingHoverId === id) return;
        this.#targetingHoverId = id;
        this.#draw();
      },
    };
  }

  /** The replay being watched (#693), or null for a game: the table is then read-only and the transport runs over it. */
  #replay: ReplayHost | null = null;
  /** The room this board plays in (#881): the whose-turn line, the room prompts and who may act read it. */
  #room: RoomState = roomState();
  /** Epic (#882): Loki's last seen flip state, and until when the flip banner shows. */
  #flipSeen: boolean | null = null;
  #flipUntil = 0;
  /** Seats the host chose to wait on, so their "disconnected" prompt stays away until the seat changes. */
  readonly #waiting = new Set<string>();
  /** The line the top bar's watch control shows for a moment after a press (#876). */
  #watchToast: string | null = null;
  #replayBarTop = false;

  constructor() {
    super(SCENES.board);
  }

  /** The transport's bar: where the action bar zone is on this draw (null before the first one). */
  replayBarRect(onTop = false): Rect | null {
    const zones = this.#layout?.zones;
    if (!zones?.actionBar) return null;
    // On top (a phone's choice) it sits under the title bar, in the room the layout keeps for it (`setReplayBarTop`).
    if (onTop && zones.chrome) {
      return {
        x: zones.chrome.x,
        y: zones.chrome.y + zones.chrome.height,
        width: zones.chrome.width,
        height: REPLAY_BAR_HEIGHT,
      };
    }
    return zones.actionBar;
  }

  /**
   * The replay is paused to look around the table (#735), and the press that started it has been taken: the transport
   * set it this frame, so a press the Board sees in the same frame is the transport's.
   */
  #lookingAround(): boolean {
    return replayInspecting() && !replayInspectChangedIn(this.game.loop.frame);
  }

  /** Back to the replay bar: the table gives the keyboard and the pad back to the transport. */
  #stopLookingAround(): void {
    // The change clears the ring and the zoom (`onReplayInspectChange` in `create`).
    setReplayInspecting(false, this.game.loop.frame);
  }

  /** A phone's replay bar is on top: the tab rail and the table under it start below the bar and its banner. */
  setReplayBarTop(top: boolean): void {
    const on = top && this.#replay !== null;
    if (this.#replayBarTop === on) return;
    this.#replayBarTop = on;
    this.#draw();
  }

  /** A phone's title bar row, where the replay's play and step buttons go; null where they stay in the bar. */
  replayTitleBar(): Rect | null {
    const layout = this.#layout;
    const chrome = layout?.zones.chrome;
    if (!layout || !chrome || layout.formFactor !== "phone" || layout.looseCards) return null;
    return { ...chrome, height: chrome.height - CHROME_TICKER_ROW };
  }

  /** An upright phone's table of loose cards: the replay's bar is its "foot" layout, and the menu holds the rest (#659). */
  replayOnFoot(): boolean {
    return this.#layout !== null && replayStandsOnFoot(this.#layout, this.scale.gameSize);
  }

  /** Where the menu button is drawn, for the transport's glyph on it. */
  replayMenuRect(): Rect | null {
    return this.#frame.menuRect;
  }

  /**
   * Whether autoplay may play the next command: the last one's band and travels are done and the villain-phase
   * walkthrough, which narrates a phase at its own pace, has shown everything it has and closed. A walkthrough paused on
   * a decision the replay is about to answer does not hold it (the next command is the answer).
   */
  replayIdle(): boolean {
    if (this.#walkthroughLaunching || this.#motion.loose.running) return false;
    // While the walkthrough is up the round band waits for it (`#tableCoveredForBand`), so only the walkthrough decides.
    if (this.scene.isActive(SCENES.villainPhase)) {
      return !(this.scene.get(SCENES.villainPhase) as VillainPhaseOverlay).replayHolds();
    }
    return !this.#motion.isTransitioning();
  }

  /** The hand's flick coasts frame by frame; everything else on the table moves by tween or by redraw. */
  override update(_time: number, deltaMs: number): void {
    this.#motion.update(deltaMs);
    // A sheet opening over the table draws nothing here, so the line's cover is looked for each frame.
    if (this.#refusal.note && this.#overlayUp()) this.#refusal.end();
    if (this.#toView.length > 0) {
      this.#bringIntoView(this.#toView);
      this.#toView = [];
    }
    // An attachment that changed hands, or a card removed from the game (#1655): read once a frame, after every
    // subscriber has had its say, so a draw made before the villain phase set its beat is never taken for the table.
    if (
      this.#model &&
      this.#drawnGame &&
      !this.#walkthroughLaunching &&
      this.#motion.observeTable(this.#drawnGame, {
        open: this.#villainReplay !== null,
        behind: this.#villainReplay?.hold != null,
      })
    )
      this.#draw();
    // A decision stepped aside for the open log, or came back: the log makes room for its banner, or has the screen.
    if (this.#model && choicePeeking() !== this.#drawnPeeking) {
      if (this.#logOpen) this.#draw();
      else {
        // The banner has the keys and the pad: the table's ring goes while it is up.
        this.#drawnPeeking = choicePeeking();
        this.#drawFocusRing(this.#ringAnchor?.active ? this.#ringAnchor : undefined);
      }
    }
    this.#swap.update();
    // A finger that rests on a card it holds moves nothing, and is about to.
    const moving = this.#swap.playing || this.#villainMotion?.running || this.#motion.moving;
    this.#motion.loose.tick({
      still: frameStill(),
      free: !this.input.activePointer.isDown && !moving,
      opening: this.#scenery?.opening ?? false,
      drew: this.#drewTable,
    });
    this.#drewTable = false;
    this.#aim?.tick();
    this.#pull?.tick();
    // A layout picked anywhere (Table view, Settings, another device) plays the same switch here.
    const tableLayout = this.#layoutAsked();
    if (this.#model && (tableLayout !== this.#tableLayout || this.#layoutPicks !== layoutPicksLanded())) {
      this.#placesMove();
      // Nor does an arrow over places that are about to move.
      this.#aim?.destroy();
      this.#pull?.destroy();
      this.#tableLayout = tableLayout;
      this.#layoutPicks = layoutPicksLanded();
      void this.#swap.to(tableLayout);
    }
    const density = appSession().settings.tableDensity;
    const denser = this.#model !== null && this.#tableDensity !== density;
    this.#tableDensity = density;
    // Asked first: ending a motion draws, with the settings as they are now.
    const stale = this.#model !== null && modelIsStale(this.#drawnSettings, appSession().settings);
    if (denser) this.#placesMove();
    // Settings can be opened over the board from Pause and change what it draws and wires (Card size, the piles' Cards
    // left taps, #575) under it; a wheel or drag asked for a scroll.
    if (stale) {
      // Play area order (#768), Peril hiding hands (#1237) and the language its words are in (#1579) are baked into the
      // model: rebuild it, not just redraw.
      this.#model = this.#modelOf(appSession().store.state) ?? this.#model;
      this.#draw();
    } else if (denser || this.#scrollDirty || (this.#model && appSession().settings !== this.#drawnSettings))
      this.#draw();
    // A drawn card's ghost starting or landing: the ghost is redrawn from its own clock, so something has to ask.
    else if (this.#model && this.#motion.needsRedraw()) this.#draw();
    // The play area's cards sliding to their places after a Sort step (#1584).
    else if (this.#model && (this.#playAreaShuffle.running(this.time.now) || this.#handShuffle.running(this.time.now)))
      this.#draw();
    // The first player token passed while the table was covered: its flight starts the moment the table is back.
    else if (
      this.#model &&
      this.#firstPlayerToken.waiting(this.#debugFirstPlayer ?? this.#model.firstPlayerId) &&
      !this.#tokenCovered()
    )
      this.#draw();
    // Table density can move the docked villain phase from the foot to the side, as a layout does.
    if (denser) this.#tellPlacesMoved();
    this.#hand.tick(deltaMs);
    this.#liftScroll.tick(deltaMs);
    if (this.#lift && this.#liftPose?.pose(this.time.now - this.#lift.at)) this.#liftPose = null;
    // Before those below: one just launched is only up from the next frame, and the card waits for a waiting splash.
    this.#missionCard?.tryOpen(
      () => !this.#tableCovered() && this.#pendingSplashes.length === 0 && !(this.#scenery?.opening ?? false),
    );
    // Checked every frame, not only on a store update: the villain-phase walkthrough and the pending-choice
    // overlay each close themselves (Skip, Continue, an answered decision) without dispatching a command, so a
    // beat queued behind either would otherwise wait for the *next* command instead of opening the moment the way
    // is actually clear.
    // Not over a finished game's result: that stays up on the table for a lost campaign issue.
    if (!this.#toGameOver) {
      this.#tryOpenCampaignBeat();
      this.#tryOpenTeamUpSplash();
      this.#tryOpenTurnSpotlight();
    }
    // Same reasoning as the campaign beat above, for the guide's own spotlight — see `BoardGuideMount.pollBanner`'s
    // own doc comment.
    this.#guide?.pollBanner();
    // Same reasoning again, for a tip held back while an overlay/lesson-step was covering it — see
    // `BoardTipMount.pollBlocked`'s own doc comment.
    this.#tip?.pollBlocked(this.#tipHidden());
    this.#scenery?.tick(
      deltaMs,
      () => this.#tableBusy(),
      () => this.#draw(),
    );
    this.#story?.tick(
      deltaMs,
      // The battle's first line waits for the alarm.
      () => this.#storyCovered() || (this.#scenery?.opening ?? false),
      () => this.#tip?.speaking ?? false,
      () => this.#villainReplay !== null || this.scene.isActive(SCENES.villainPhase),
    );
  }

  create(): void {
    // Taken once: Phaser keeps a scene's start data, and a restart of this table must not read it again.
    const handOver = this.sys.settings.data as { logFrom?: number } | undefined;
    this.#logFrom = handOver?.logFrom ?? null;
    delete handOver?.logFrom;
    this.#villainMotion = new VillainMotion(this);
    this.#villainMotion.redraw = () => this.#draw();
    this.#villainMotion.onCue = (sound) => void appSession().music?.playAnimationSound(sound);
    this.#villainMotionOwed = false;
    // A slide cut off by the scene stopping leaves no half-taken room behind.
    this.#dockSlide = null;
    this.#boxRevealed = null;
    this.#boxAsk = null;
    this.#askShown = null;
    holdGameArt(this);
    this.#replay = activeReplay();
    this.#visit = new AbortController();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#visit.abort();
      this.#stacks.reset();
      groupMotionOf(this.#stacks).reset();
      setPeekTableDock(null);
      setTableLogLine(null);
      setPeekBarGrowth(0);
      this.#decisionLogCue = false;
      forgetCameoPlans();
    });
    // The log's lines are worded as they are drawn, in the app language with the card names it has loaded (#1560): a
    // switch from Pause, or the names arriving after the first lines, only needs a draw.
    this.#loadLogNames();
    const offLanguage = onLanguageChange(() => this.#loadLogNames());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, offLanguage);
    this.#leaving = false;
    this.#toGameOver = false;
    this.#motion.loose.droppedCard = () => this.#pull?.dropped ?? null;
    this.#motion.loose.redraw = () => {
      if (this.#model && !this.#leaving) this.#draw();
    };
    this.#motion.loose.clean = () =>
      this.#controller.selection.kind === "idle" &&
      this.#controller.targetingPanel() === null &&
      this.#controller.searchedPick() === null &&
      this.#villainReplay === null &&
      this.#layout?.maxScroll === 0 &&
      !this.#zoomOn &&
      this.#peek === null;
    // In use already when its code was fetched at boot (`main.ts`); one arriving later is drawn as it comes.
    this.#tableLayout = this.#layoutAsked();
    this.#tableDensity = appSession().settings.tableDensity;
    this.#layoutPicks = layoutPicksLanded();
    const [opened, saved, picks] = [currentTableLayout(), this.#tableLayout, this.#layoutPicks];
    void chooseTableLayout(saved).then(() => {
      // A layout picked since has its own switch, which this redraw would cut short.
      if (this.#tableLayout !== saved || this.#layoutPicks !== picks) return;
      if (currentTableLayout() !== opened && this.#model && this.scene.isActive()) this.#redrawLaidOut();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.#swap.stop());
    this.#motion.loose.onCue = ({ name }) =>
      isHitSound(name) ? appSession().music?.playEffect(name) : appSession().music?.playAnimationSound(name);
    this.#swap.onCue = (sound) => appSession().music?.playAnimationSound(sound) ?? (() => {});
    // Loaded ahead, because a sound still on its way when its moment comes stays silent.
    if (tableViewOffered()) appSession().music?.prepareAnimationSounds();
    this.#villainPhaseOpen = false;
    this.#replayBarTop = false;
    // A scene is reused from game to game: each game shows its own first "not offered" notices.
    this.#unofferedShown = new Set();
    this.#soleTarget.clear();
    this.#controller.resetGuardWarnings();
    this.#hints = new GlyphHints(this, () => [
      ...this.#frame.hitRects.values(),
      ...this.#frame.focusRects.values(),
      ...this.#frame.pileRects.values(),
      // The villain phase lies over the table: a hint half under it would show as a scrap at its edge.
      ...(this.#villainDockRects?.panel ? [this.#villainDockRects.panel] : []),
    ]);
    // The board's own keys are held by the transport in a replay, so its glyphs would promise what does nothing.
    this.#hints.setMuted(this.#replay !== null);
    this.#watchGuideHint();
    this.#walkthroughLaunching = false;
    // Dev only: `?padhold=lt|rt` (`boot-dev-jump.ts`) shows a layer's sheet with no real trigger, for screenshots.
    const devHold = __MC_TEST_HOOKS__ ? (globalThis as { __devPadHold?: unknown }).__devPadHold : undefined;
    this.#padLayer = devHold === "lt" || devHold === "rt" ? devHold : null;
    this.#layerPage = 0;
    this.#layerAssign = null;
    this.#pageWord = null;
    this.#hints.setLayer(this.#padLayer);
    this.#outcomeHeld = false;
    this.#drawnGame = null;
    this.#villainReplay = null;
    this.#steps.forget();
    holdTableGame(null);
    // The last game's table is gone: nothing may scroll, or fly from, a place it drew.
    for (const mask of this.#frame.masks) mask.destroy();
    this.#frame = emptyFrame();
    this.#layout = null;
    this.#toView = [];
    this.#drawnHeld = false;
    this.#refusal.redrawn();
    this.#refusal.end();
    for (const scroll of this.#rowScrolls) {
      scroll.beginDraw();
      scroll.endDraw();
    }
    // Phaser reuses this one instance for every game — "Run it back" and
    // "Continue" start this same scene again — so everything about *a game*
    // starts over here. The log didn't, and a rematch was dealt under the
    // previous game's "The villain is defeated. You win."
    // Before anything is timed: the store delivers the first state synchronously below, and the opening band is
    // timed from it (`ui/scene-clock.ts`).
    syncSceneClock(this);
    this.#motion.reset();
    this.#motion.loose.attach();
    this.#firstPlayerToken.reset();
    this.#debugFirstPlayer = null;
    this.#log = emptyLog();
    this.#cardHistory = emptyCardHistoryLog();
    this.#logOpen = false;
    this.#logUnderPick.clear();
    appSession().gameLog = this.#log;
    // A fresh game has no villain phase to look back on yet.
    appSession().villainReview = null;
    this.#logPanel.reset();
    this.#tableScroll = 0;
    this.#scrollUnderPanel = null;
    this.#scrollDirty = false;
    this.#revealedTargets = null;
    this.#revealedGroup = null;
    this.#version = -1;
    this.#soundTrail = -1;
    this.#previousGame = null;
    this.#logAt.clear();
    this.#refill = NO_REFILL;
    this.#refillEnded = null;
    this.#tabBadges.clear();
    this.#tabChanged.clear();
    this.#focus = null;
    this.#handResting = null;
    this.#sheetUp = false;
    this.#focusBeforeSheet = null;
    this.#questionRing.reset();
    this.#turnFocusKey = null;
    this.#zoomOn = false;
    this.#endPeek();
    this.#controller.setUndoFocus(false);
    // Nothing done on a replay reaches a game: every input mode and dispatch is a no-op (the host refuses commands too).
    this.#controller.setReadOnly(this.#replay !== null);
    this.#focusRegion = "board";
    this.#guideFocusOwner = null;
    this.#saveFailureAnnounced = false;
    this.#pendingCampaignBeat = null;
    this.#teamUps = [];
    this.#teamUpMissing = new Map();
    this.#teamUpWaiting = new Set();
    this.#teamUpWatch = null;
    this.#pendingSplashes = [];
    this.#teamUpHover = null;
    this.#guide?.destroy();
    this.#guide = null;
    // Fresh scheduler state for a fresh game (guided mode G10e part 2) — "Run it back"/"Continue" reuse this same
    // scene instance, and the opening-turn hold/one-per-turn cap must reset the same way `#guide` does above.
    this.#tip = new BoardTipMount(this);
    // A replay tells no story: the lines are for the game being played.
    this.#story = tellsStory(this.#replay)
      ? new BoardStoryMount(this, (note) => {
          const guide = missionGuideNow();
          return guide && (() => this.#openMissionGuide({ ...guide, section: "differences", note }));
        })
      : null;
    this.#missionCard = this.#replay
      ? null
      : new BoardMissionCard(this, {
          story: () => this.#story,
          redraw: () => this.#draw(),
          hoverRect: () => this.#hover?.shownRect ?? null,
          openGuide: (guide) => this.#openMissionGuide({ ...guide, section: "differences" }),
          inspect: (cardId, face) => this.scene.launch(SCENES.inspect, logCardInspect(cardId, face)),
          // A log opened while the battle was still opening stood in its place.
          onOpen: () => this.#shutLog(),
          seats: (game) => this.#seatsHere(game),
        });
    this.#scenery?.destroy();
    this.#scenery = null;
    // A fresh game starts with its form cards folded.
    this.#formFanOpen = false;
    this.#formFanT = 0;
    this.#formFanTween = null;
    const dragTable: AimTable = {
      view: () => this.#layout?.viewport ?? { x: 0, y: 0, ...this.scale.gameSize },
      labels: () => this.#labelRoom(),
      rectOf: (id) => this.#shownRect(id),
      shapeOf: (id) => this.#frame.sideShapes.get(id),
      standIns: (targets) => {
        const game = this.#drawnGame;
        if (!game) return [];
        return [...new Set([...this.#frame.hitRects.keys(), ...targets.keys()])].flatMap((id) => {
          const target = aimedAt(game, { targets }, id);
          return target === null ? [] : [[id, target] as const];
        });
      },
      reduced: () => appSession().settings.reducedMotion,
    };
    this.#aim = new DragAimLayer(this, dragTable, () => this.#aim?.cancel());
    this.#pull = new HandDragLayer(
      this,
      {
        ...dragTable,
        hand: () => this.#layout?.zones.hand ?? null,
        // Not on a log that has the table's place.
        drops: () => (this.#layout?.zones.log ? null : (this.#layout?.tableWindow ?? null)),
        slotOf: (id) => this.#handSlot(id),
        dimSlot: (id, alpha) => this.#dimHandSlot(id, alpha),
        face: (id, size) => this.#pulledFace(id, size),
      },
      () => this.#pull?.cancel(),
    );
    // The card hover popover, a mouse's: one listener set on the scene's pointer, not one per card.
    this.#hover = new HoverPreview(this, {
      cards: () => this.#frame.hitRects,
      sizeRects: () => this.#frame.hoverSizeRects,
      facedown: () => this.#frame.facedownHovers,
      // A card name in the game log (issue #1340).
      // And a card the table's scenery drew, like one coming back out of the Collector's museum (#1682).
      cardIds: () =>
        new Map([
          ...this.#logPanel.hoveredCards(),
          ...(this.#scenery?.hoverCards() ?? []),
          // The speaker's portrait on a story line (#1681).
          ...(this.#story?.hoverCards() ?? []),
          ...(this.#missionCard?.hoverCards() ?? []),
          // The small cards in a payment's box and a tucked card's edge.
          ...this.#frame.cardHovers,
        ]),
      covers: () => [...replayCovers(), peekBanner(), this.#boxAsk?.rect ?? null, ...this.#villainPhaseCovers()],
      // A payer's or a form's card is read beside the others it is picked from.
      keepClear: () => (this.#frame.payersShown || this.#controller.formChoice() ? this.#frame.promptBoxes : []),
      avoid: () => this.#targetsToKeepInSight(),
      area: (pointer) => (this.#dragging ? null : this.#hoverArea(isMousePointer(pointer) ? "mouse" : "finger")),
    });
    // When the villain phase closes, the table draws again without it: its review handle (`#drawVillainReviewHandle`)
    // only shows once the phase is gone, and nothing else redraws the Board at that moment.
    const villainPhase = this.scene.get(SCENES.villainPhase);
    const afterVillainPhase = (): void => {
      this.#villainMarks = [];
      this.#draw();
      // A question about cards waited for the phase to be gone.
      if (this.asksCardsItself() && this.scene.isActive(SCENES.choice))
        (this.scene.get(SCENES.choice) as ChoiceOverlay).refresh();
    };
    villainPhase.events.on(Phaser.Scenes.Events.SHUTDOWN, afterVillainPhase);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      villainPhase.events.off(Phaser.Scenes.Events.SHUTDOWN, afterVillainPhase),
    );
    this.cameras.main.setBackgroundColor(cssOf(surface.ink.hex));
    this.#tableTargets = null;
    this.#lift = null;
    this.#liftPose = null;
    this.#foundUp = null;
    this.#searching = null;
    this.#foundStay = null;
    this.#tableQuestion = null;
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.#pointAtTarget, this);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.#pointAtTarget, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off(Phaser.Input.Events.POINTER_MOVE, this.#pointAtTarget, this);
      this.input.off(Phaser.Input.Events.POINTER_DOWN, this.#pointAtTarget, this);
    });
    // A room game (#881): who may act, the whose-turn line and the prompts follow the room's own state. Read before the
    // store subscription below, whose first call gates the table on it: the instance's own value is the room as it was
    // when the scene was made (the idle preload can make it on Play online, before a reloaded guest has its seat back),
    // and a gate taken on that stayed read-only, since the room listener re-gates only when the room changes after this.
    this.#room = roomState();
    const { store } = appSession();
    this.#unsubscribe = store.subscribe((state) => this.#onState(state));
    this.#waiting.clear();
    if (!this.#replay) resetChatRead();
    let roomShown = this.#roomKey();
    const redrawRoom = (): void => {
      const key = this.#roomKey();
      if (key === roomShown) return;
      roomShown = key;
      if (!this.#model || !this.sys.isActive()) return;
      this.#motion.loose.finish();
      const state = appSession().store.state;
      // A seat taken over or given back changes whose hand is face up (#887).
      this.#model = this.#modelOf(state) ?? this.#model;
      this.#applyGate(state);
      this.#syncChoiceOverlay(state);
      this.#draw();
      this.#villainOverlay()?.seatsChanged();
    };
    this.#news.reset();
    const readyOff = onReadyBarShowing(() => {
      if (this.#onBar && this.#model && this.sys.isActive()) this.#draw();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, readyOff);
    const roomOff = onRoomState((room) => {
      // On the title bar a line read in the popped-out chat window is neither unread nor news.
      const popped = chatPopoutOpen();
      if (this.#onBar && !this.#replay && (popped || !this.scene.isActive(SCENES.roomChat)))
        this.#news.heard(this.#room, room, popped);
      this.#room = room;
      // (The host notice's own changes come through `hostOff` below.)
      const flipped = room.epic?.pod?.shared.villainFlipped ?? null;
      if (justFlipped(this.#flipSeen, flipped === true)) {
        this.#flipUntil = this.time.now + 12_000;
        this.time.delayedCall(12_100, () => {
          if (this.sys.isActive()) this.#refreshRoomPart();
        });
      }
      this.#flipSeen = flipped;
      for (const id of [...this.#waiting]) {
        const seat = room.seats.find((s) => s.id === id);
        if (!seat || (!seat.away && seat.holder !== null)) this.#waiting.delete(id);
      }
      redrawRoom();
    });
    // The host notice (#884) changes on its own clock (the claim countdown): the board draws again when its words do.
    const hostOff = onHostPromptEntry(redrawRoom);
    // The Epic clock counts down in minutes: look again every 20 seconds.
    // Only an Epic room has a clock: a game anywhere else is not drawn again for it.
    const clockTimer = this.time.addEvent({
      delay: 20_000,
      loop: true,
      callback: () => {
        if (this.#room.epic) this.#refreshRoomPart();
      },
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      roomOff();
      hostOff();
      clockTimer.remove();
    });
    const config = store.state.config;
    // A replay plays its scenario's music too, so it is in the mood of the game it shows (#858).
    if (config?.scenarioId) {
      const scenario = gameScenarios().find((s) => s.id === config.scenarioId);
      appSession().music?.playBattle({ scenarioId: config.scenarioId, packCode: scenario?.packCode });
    }
    const onResize = (): void => {
      // A card in motion was placed on the old sizes.
      this.#placesMove();
      this.#draw();
    };
    /**
     * The resize listener MUST be removed on shutdown.
     *
     * `this.scale` is the *game's* emitter, not the scene's, so it outlives
     * every scene and keeps whatever is registered on it. An overlay that is
     * launched and stopped on every decision therefore added a listener per
     * open, each closure retaining a dead scene and, through it, the game
     * state, the view models and the card-art textures — a heap that reached
     * 3.5 GB in one session. It also crashed: a resize would eventually reach
     * a torn-down scene and draw into systems that no longer exist.
     */
    this.scale.on("resize", onResize, this);
    // A scan arrives after the frame that asked for it, so the board redraws
    // once per batch rather than holding the table back on the network.
    this.#artUnsubscribe = this.#art.onArrived((_why, onlyFull) => {
      if (!arrivalConcerns(onlyFull, this.#fullAsks)) return;
      this.#swap.drawWhenStill(() => this.#draw());
    });
    // Target outcomes arrive after the panel is up: one redraw a batch, and a card in flight draws them as it lands.
    const previewsOff = onPreviewAnswers(() => {
      // A dragged arrow says them too, with no need of the table being drawn.
      if (this.#aim?.live) this.#renderAim();
      if (this.#pull?.live) this.#renderPull();
      if (this.#controller.selection.kind === "targeting" && !this.#motion.loose.running)
        this.#swap.drawWhenStill(() => this.#draw());
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, previewsOff);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, releasePreviews);
    // However looking around a replay ends (B here, or the bar's "Back to replay"), no ring or zoom stays on the table.
    this.#inspectUnsubscribe = onReplayInspectChange((on) => {
      if (on) return;
      this.#setZoom(false);
      if (this.#focus !== null) this.#setFocus(null);
    });
    // A community pack's picture URL can land after the model asked for it (`art/pack-art.ts`): the model carries each
    // card's picture source, so it is built again, not only redrawn. Otherwise a card stays blank until the next command
    // (#738).
    const artSourcesOff = onArtChange(() => this.#refreshArtSources());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, artSourcesOff);
    // The watcher badge on the top bar (#876): drawn again only when its count changes, not on every status post.
    const badgeKey = (status: ReturnType<typeof liveStatus>): string => {
      const badge = watchBadgeOf(status);
      return badge ? String(badge.count) : "";
    };
    let badgeShown = badgeKey(liveStatus());
    const liveOff = onLiveStatus((status) => {
      const key = badgeKey(status);
      if (key === badgeShown) return;
      badgeShown = key;
      if (this.#model && !this.#replay) this.#draw();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, liveOff);
    // A host the room demotes (#884): the game this board runs is a fork now, so it follows the room from its own seat.
    if (inRoomGame(this.#room) && this.#room.role === "host" && !this.#replay && !activeSeat()) {
      this.#followWhen((room) => mustFollowAsGuest(room, true));
    }
    // A guest the room makes its host (#884): the swap saved the claimed game and named it, so this board lets go of the
    // guest's view and opens on that save, as a reloading host's does (`host-takeover.ts`).
    if (
      inRoomGame(this.#room) &&
      this.#room.role === "guest" &&
      (activeSeat() !== null || this.#replay?.live != null)
    ) {
      const takeoverOff = onRejoinGame((gameId) => void this.#takeOverAsHost(gameId));
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, takeoverOff);
    }
    // The player's seat moved between their devices (#886), or the host gave a watcher one: this board shows the right view.
    if (
      inRoomGame(this.#room) &&
      this.#room.role === "guest" &&
      (activeSeat() !== null || this.#replay?.live != null)
    ) {
      this.#followWhen((room) => boardMustFollowSeat(room, activeSeat() ? "seat" : "watch"));
    }
    if (inRoomGame(this.#room)) {
      showSeatNotices(this, (room) => boardMustFollowSeat(room, activeSeat() ? "seat" : "watch"));
    }
    // A watcher's pill (#876): drawn again only when its words change (the host leaving, the feed failing, the end).
    if (this.#replay) {
      const pill = () => livePillOf(this.#replay?.live ?? null, watchPasswordWait() !== null);
      let pillShown = livePillKey(pill());
      const drawPill = (): void => {
        const key = livePillKey(pill());
        if (key === pillShown) return;
        pillShown = key;
        if (this.#model) this.#draw();
      };
      // A guest without a seat watches over the room's own connection, so the room's wait counts too.
      const lockOff = onPasswordWait(drawPill);
      const pillOff = this.#replay.onLiveState((state) => {
        setPasswordWait("watch", state?.locked ?? null);
        drawPill();
      });
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        lockOff();
        pillOff();
        setPasswordWait("watch", null);
      });
    }
    // A cost pick left on the choice sheet goes with the table (`#syncLocalChoice`).
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => setLocalChoice(null));
    this.#endMotionWhenAway();
    const binding: IntentBinding = {
      // A decision overlay, the villain-phase walkthrough, or Pause (and
      // whatever Pause itself launched) owns the keyboard and the pad while it
      // is up — the walkthrough used to leave arrows walking the board unseen
      // underneath it, and Pause's own Escape must not also reopen itself.
      blocked: () =>
        // A replay's transport owns the keyboard and the pad (Space, arrows, Escape, A, B ...), unless the replay is
        // paused to look around the table (#735): then they are the table's, read-only.
        (this.#replay !== null && !this.#lookingAround()) ||
        this.#choiceOpen ||
        this.#toGameOver ||
        this.scene.isActive(SCENES.villainPhase) ||
        // Every sheet over the table owns the keys and the pad: a press that closes it must not also act on the table.
        this.#overlayUp() ||
        // The opened achievements list owns B (it collapses on it): the same press must not also reach the table. The
        // toast scene itself runs all the time (boot.ts), so it is the open list that counts, not the scene.
        (this.scene.get(SCENES.achievementToast) as AchievementToastScene | null)?.listOpen === true,
      onIntent: (intent, source) => this.#actOnIntent(intent, source),
      onScroll: (dx, dy) => {
        if (this.#pressSpent()) return;
        this.#motion.loose.finish();
        this.#scrollFocused(dx, dy);
      },
      // A replay has no actions or abilities to use: its triggers raise no layer.
      onLayer: (layer) => this.#setPadLayer(this.#replay || this.logCoversTable() ? null : layer),
      onViewTap: () => this.#actOnIntent("recap"),
      onInspectZoom: (zooming) => {
        if (!zooming || !(this.#pressSpent() || this.#dragging)) this.#setZoom(zooming);
      },
      // Card hover size "off" turns the zoom off with the mouse popover: a hold is then a tap.
      zoomEnabled: () => cardHoverFactor(appSession().settings.cardHoverScale) !== null,
      // Under a held trigger a replay's face buttons do nothing (no layer to press, and not their own meaning either).
      onLayerPress: (layer, index) => {
        if (this.#pressTaken()) return;
        if (this.logCoversTable()) return;
        appSession().store.cancelSeatTake();
        if (!this.#replay) this.#pressLayer(layer, index);
      },
      // With one layout there is nothing to open, and View under a trigger is the recap and the log, as it is alone.
      onLayerView: (layer) => {
        if (this.#pressTaken() || this.logCoversTable()) return true;
        if (layerActionOf(layer, GAMEPAD_BUTTON.view) !== "tableView" || !tableViewOffered()) return false;
        appSession().store.cancelSeatTake();
        this.#openTableView();
        return true;
      },
      // While a direct pick is open LB / RB are modifiers too, and a quick tap of one keeps its zone jump on release.
      // The team rail's View buttons make LB one as well: LB + a face button views that seat (`view/seat-peek.ts`), and
      // its Act buttons make RB one: RB + the seat's face button acts for it (#1079).
      pickModifiers: (bumper) => {
        if (this.#controller.pickIds() !== null) return true;
        const views = this.#frame.seatViews.size > 0;
        const acts = this.#frame.seatActs.size > 0;
        if (bumper === "lb") return views;
        if (bumper === "rb") return acts;
        return views || acts;
      },
      pickOpen: () => this.#controller.pickIds() !== null,
      onBumper: (bumper) => this.#hints.setBumper(bumper),
      onBumperPick: (bumper, index) => {
        if (this.#pressTaken() || this.logCoversTable()) return;
        if (this.#controller.pickIds() !== null) {
          appSession().store.cancelSeatTake();
          const slot = padPickSlotOf(bumper, index);
          if (slot !== null) this.#pickSlot(slot, PAD_PICK_SLOTS);
          return;
        }
        const shortcut = seatShortcutOfPad(bumper, index);
        if (shortcut) this.#pressSeatShortcut(shortcut);
      },
    };
    this.#inputBlocked = () => binding.blocked() || inputOwnedElsewhere(this);
    this.#endMotionOnPress();
    bindKeyboard(this, binding);
    this.#bindBoardShortcuts(binding);
    bindGamepad(this, binding);
    // A wheel/trackpad gesture over the hand scrolls it, on any layout that
    // needs scrolling at all — a small screen's is the only one that ever
    // does (`drawHand`), so this is a no-op everywhere else.
    this.input.on("wheel", this.#hand.onWheel, this.#hand);
    this.input.on("wheel", this.#liftScroll.onWheel, this.#liftScroll);
    // At a larger Card size the table scrolls: a wheel over it (where no scroll region of its own takes the gesture) and a
    // touch drag. Both only move `#tableScroll`; the next frame redraws.
    this.input.on("wheel", this.#onTableWheel, this);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.#onTableDown, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.#onTableMove, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.#onTableUp, this);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.#onTableUp, this);
    // The Inspect overlay's "Play it" comes back here, because playing a card
    // is the board's job: the overlay only ever reports what the engine said.
    this.game.events.on("mc-play-card", this.#onInspectPlay, this);
    // Same pattern for the ability picker Inspect opens when a card offers
    // more than one usable ability (see `BoardController.onCharacterTap`): the
    // sheet reports which one was picked, and only the board ever dispatches.
    this.game.events.on("mc-use-ability", this.#onInspectUseAbility, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#zoomOn = false;
      this.#endPeek();
      this.#hover?.destroy();
      this.#hover = null;
      this.#aim?.destroy();
      this.#aim = null;
      this.#pull?.destroy();
      this.#pull = null;
      this.scale.off("resize", onResize, this);
      this.#controller.dispose();
      this.#unsubscribe?.();
      this.#unsubscribe = null;
      this.#artUnsubscribe?.();
      this.#artUnsubscribe = null;
      this.#inspectUnsubscribe?.();
      this.#inspectUnsubscribe = null;
      this.game.events.off("mc-play-card", this.#onInspectPlay, this);
      this.game.events.off("mc-use-ability", this.#onInspectUseAbility, this);
      this.input.off("wheel", this.#hand.onWheel, this.#hand);
      this.input.off("wheel", this.#liftScroll.onWheel, this.#liftScroll);
      this.#playAreaScroll.forgetReady();
      this.#readyStatus.dispose();
      this.input.off("wheel", this.#onTableWheel, this);
      this.input.off(Phaser.Input.Events.POINTER_DOWN, this.#onTableDown, this);
      this.input.off(Phaser.Input.Events.POINTER_MOVE, this.#onTableMove, this);
      this.input.off(Phaser.Input.Events.POINTER_UP, this.#onTableUp, this);
      this.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.#onTableUp, this);
      /**
       * The overlays this scene launches run in parallel over it, so stopping
       * the Board doesn't stop them. When the game ends `#onState` hands off to
       * Game Over before `#syncChoiceOverlay` gets its turn, which left the
       * choice sheet running — invisibly, holding its store subscription —
       * behind the game-over screen. The Board owns them, so it closes them.
       * `#choiceOpen` resets too, or the next Board would think the sheet was
       * already up and never relaunch it.
       */
      this.#closeSheets();
      if (this.scene.isActive(SCENES.replayTransport)) this.scene.stop(SCENES.replayTransport);
      // However the replay was left, the game's own host and store come back and the replay closes.
      if (this.#replay) {
        this.#replay = null;
        // Puts back the game's own log and villain review too (a bug report after the replay reads them).
        leaveReplay();
      }
      this.#guide?.destroy();
      this.#guide = null;
      this.#tip = null;
      this.#story = null;
      this.#missionCard = null;
      this.#scenery?.destroy();
      this.#scenery = null;
    });
    // A table set up on its own ground (#659) is already where this draw puts it: no second entrance.
    if ((this.sys.settings.data as { seated?: boolean } | undefined)?.seated !== true) fadeScreenIn(this);
    else {
      // Nor are the last setup command's cards flown in again.
      this.#motion.seat();
      this.#draw();
    }
    if (this.#replay) this.scene.launch(SCENES.replayTransport);

    // Headless click-through hook only (never referenced by product code) — mirrors every other `?screen=…demo`
    // scene's own `__mc*Debug` accessor (`scenes/guide-panel-demo.ts`, `scenes/guide-callout-demo.ts`, …), so a
    // real guided game can be driven with real pointer coordinates instead of hardcoded pixel guesses.
    if (__MC_TEST_HOOKS__) {
      (window as unknown as { __mcBoardDebug?: unknown }).__mcBoardDebug = {
        focusRect: (key: string) => this.#frame.focusRects.get(key) ?? null,
        focusRingShown: () => this.#focusRing !== null,
        // The stat icons and a scan's printed stats come in on their own and draw the table again too.
        artSettled: () => this.#art.settled && burstsSettled() && !statIconsLoading(this.textures),
        legendRect: () => this.#hints.legendAt,
        logTickerRect: () => this.#logTickerRect,
        // Whether the table takes game input now (`view/board-read-only.ts`).
        readOnly: () => this.#controller.readOnly,
        logOpen: () => this.#logOpen,
        // The box the table takes the decision sheet to ask in now; null where it asks in none, or is hidden.
        boxAsk: () => this.#boxAsk?.rect ?? null,
        logRect: () => (this.#logOpen ? this.#sidePanelRect : null),
        missionCard: () =>
          this.#missionCard?.open ? { rect: this.#sidePanelRect, stops: [...this.#missionCard.stops()] } : null,
        hitRect: (id: string) => this.#frame.hitRects.get(id as InstanceId) ?? null,
        villainFooter: () => this.#villainDockRects?.footer ?? null,
        hoverShown: () => this.#hover?.shownKey ?? null,
        // The side a plain card's hover is told to show (`HoverCardIdRect.face`); null where none was noted.
        cardHoverFace: (slot: string) => this.#frame.cardHovers.get(slot)?.face ?? null,
        // Where the popover is drawn (the long-press Peek's sits above the finger, #1117), null while none shows or it
        // is still fading in (#1138).
        hoverRect: () => this.#hover?.shownRect ?? null,
        // The focus ring's key (keyboard or pad moved it), null when nothing is focused.
        focusedKey: () => (this.#focus ? focusKey(this.#focus) : null),
        // Where the focus ring and the hand's tag layer sit in the display list, and each hand tag's lines (#1126).
        handTagOrder: () => {
          const layer = this.#frame.handTagLayer[0];
          return {
            ring: this.#focusRing ? this.children.getIndex(this.#focusRing.graphics) : -1,
            tagLayer: layer ? this.children.getIndex(layer) : -1,
            tags: this.#frame.handTags.map((tag) => tag.getWrappedText()),
          };
        },
        // The hand cards standing up out of a fanned hand, for the mouse or the ring.
        handLifted: () => [...this.#frame.handTurns.keys()].filter((id) => this.#frame.hoverSizeRects.has(id)),
        // A mill reveal of `discarded` real cards from the top of the first seat's deck, the first `toHand` of them
        // returned to hand (a long mill the engine's cards rarely make): draws the strip and its "+N more" tile.
        millReveal: (discarded: number, toHand: number) => {
          const game = appSession().store.state.game;
          const playerId = game?.players[0]?.playerId;
          if (!game || !playerId) return 0;
          const picked = Object.keys(game.instances).slice(0, discarded) as InstanceId[];
          const deck = { kind: "deck", playerId } as ZoneId;
          const discard = { kind: "discard", playerId } as ZoneId;
          const hand = { kind: "hand", playerId } as ZoneId;
          const move = (instanceId: InstanceId, from: ZoneId, to: ZoneId): GameEvent =>
            ({ type: "cardMoved", instanceId, cardId: game.instances[instanceId]!.cardId, from, to }) as GameEvent;
          this.#motion.queueMills([
            ...picked.map((id) => move(id, deck, discard)),
            ...picked.slice(0, toHand).map((id) => move(id, discard, hand)),
          ]);
          this.#draw();
          return picked.length;
        },
        // The discard strips queued or showing (#1655: none for a card the versus scene shows).
        millStrips: () => this.#motion.millStrips,
        shuffles: () => this.#motion.shufflesPlayed,
        flights: () => this.#motion.flights,
        // Queues the warning each loss countdown would make had its counted cards just gone in, for the warnings strip.
        lossWarning: () => {
          const game = appSession().store.state.game;
          if (!game) return 0;
          const after = lossCountdowns(game, gameDeps());
          const before = after.map((each) => ({ ...each, members: [], current: each.current - each.members.length }));
          const from = { kind: "discard", playerId: game.players[0]!.playerId } as ZoneId;
          const events = after.flatMap((each) =>
            each.members.map(
              (instanceId) =>
                ({
                  type: "cardMoved",
                  instanceId,
                  cardId: game.instances[instanceId]!.cardId,
                  from,
                  to: from,
                }) as GameEvent,
            ),
          );
          const callouts = lossCalloutsFrom(events, before, after);
          this.#motion.lossCallouts.queue(callouts, game);
          this.#draw();
          this.#draw();
          return callouts.length;
        },
        // Issue #1343: the loss callouts queued so far, as their lines read, and what the one on screen hovers by.
        lossCalloutLog: () => this.#motion.lossCallouts.debugLog(),
        lossCalloutHovers: () => this.#motion.lossCallouts.debugHovers(),
        // Dev/QA only: opens a real "Remove how many counters?" question as if the card held `max` (#1821): no official
        // card's cost offers more than 4. Nothing is sent until Confirm. False when no ability asks for a number now.
        costCounters: (max: number) => {
          const { store } = appSession();
          const legal = store.state.legal;
          if (!legal || legal.actions.kind !== "turn") return false;
          const entry = legal.actions.legal.find((e) => e.costCounters && e.action.kind === "useAbility");
          if (entry?.action.kind !== "useAbility") return false;
          const patched = { ...entry, costCounters: { min: 1, max } };
          (store.state as { legal: typeof legal }).legal = {
            ...legal,
            actions: { ...legal.actions, legal: legal.actions.legal.map((e) => (e === entry ? patched : e)) },
          };
          this.#controller.useAbilityById(entry.action.instanceId, entry.action.abilityId);
          return this.#controller.costChoiceView() !== null;
        },
        costStepValue: () => this.#controller.costStepValue(),
        // Puts every basic attack and thwart back to waiting on its targets (#1365), as the engine lists them for a
        // moment after each update, and fills them in for real after `delayMs` (failing the first `failures` tries), so
        // the loading spinner can be looked at and pressed. From a fresh board it first passes the open choices (the
        // mulligan) and changes to hero form, so there are powers to hold. Without a delay they stay held for a minute.
        holdTargets: async (options: { delayMs?: number; failures?: number } = {}) => {
          const { store } = appSession();
          const settle = async () => {
            for (let guard = 0; guard < 20 && store.state.legal?.actions.kind === "choice"; guard++) {
              const { choice } = store.state.legal.actions;
              await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o) => o.optionId));
            }
          };
          await settle();
          const toHero = store.state.legal ? legalEntriesOf(store.state.legal.actions) : [];
          const change = toHero.find((e) => e.action.kind === "changeForm");
          const me = store.state.game?.players.find((p) => p.playerId === store.state.legal?.playerId);
          if (change && me?.identity.form === "alterEgo") {
            await store.dispatch(change.example);
            await settle();
          }
          return store.holdTargetsForTest({ delayMs: options.delayMs ?? 60_000, failures: options.failures ?? 0 });
        },
        // The action bar's state for one basic action, and the board's selection kind (#1365's e2e).
        basicButton: (action: string) => this.#marks?.basics.find((basic) => basic.action === action) ?? null,
        selectionKind: () => this.#controller.selection.kind,
        /** True while an Attack or Thwart press waits for its targets (#1365). */
        queuedPress: () => this.#controller.hasQueuedPress(),
        allFocusRects: () => [...this.#frame.focusRects.entries()],
        /** The play area's cards in the order they are drawn (`Settings.playAreaOrder`, #1584). */
        playAreaDrawn: () => this.#model?.myPlayArea.map((panel) => panel.instanceId) ?? [],
        playAreaSlides: () => ({
          started: this.#playAreaShuffle.slidesStarted,
          running: this.#playAreaShuffle.running(this.time.now),
          firstDraw: Object.fromEntries(this.#playAreaShuffle.firstDraw),
        }),
        /** The hand's cards in the order they are drawn (`Settings.handOrder`, #1584), and its Sort slides. */
        handDrawn: () => this.#model?.hand.map((card) => card.instanceId) ?? [],
        handSlides: () => ({
          started: this.#handShuffle.slidesStarted,
          running: this.#handShuffle.running(this.time.now),
          firstDraw: Object.fromEntries(this.#handShuffle.firstDraw),
        }),
        allPileRects: () => [...this.#frame.pileRects.entries()],
        handStrip: () => this.#frame.handStrip[0] ?? null,
        /** The hero's and the villain's own cards on their sides, where the layout draws them. */
        characterCards: () => [...this.#frame.characterCards.values()],
        // Where those cards are this moment, one on its way off included: each by its picture.
        characterCardsNow: () =>
          [...this.#frame.sideCards.values()].flatMap(({ drawn }) => {
            const part = drawn?.parts[1] ?? drawn?.parts[0];
            return part ? [{ x: part.x, y: part.y, alpha: part.alpha }] : [];
          }),
        paymentView: () => this.paymentView(),
        // The open choice's direct-pick candidates and the page showing (`view/pick-assign.ts`), null when none is open.
        pickView: () => {
          const ids = this.#controller.pickIds();
          return ids === null ? null : { ids, offset: this.#controller.pickOffset() };
        },
        // Issue #1655: the last attachment hand-over and the last removed-from-game reveal the table queued.
        lastHandOver: () => this.#motion.tableChanges.lastHandOver,
        lastRemovedReveal: () => this.#motion.tableChanges.lastRemoved,
        // The last motion planned for loose cards, and whether it is still playing (#659).
        looseMotion: () => this.#motion.loose.debug(),
        openingTurn: () => this.#motion.debugOpeningTurn(),
        tableSwapping: () => this.#swap.playing,
        // The arrow a hero, an ally, an upgrade or a support is being dragged by, and what it says (#1341).
        dragAim: () => this.#aim?.debug() ?? null,
        // The card being pulled out of the hand, and what letting go would do (#1800).
        handDrag: () => this.#pull?.debug() ?? null,
        // The same arrow where a target is picked on the table.
        tableAim: () => this.#tableTargets?.debug() ?? null,
        phaseBand: () => this.#motion.debugPhaseBand(),
        phaseBandLog: () => this.#motion.debugPhaseBandLog(),
        pendingChoice: () => appSession().store.state.game?.pendingChoice ?? null,
        // The Board's own question on the choice sheet (`view/local-choice.ts`): an action's cost picked from cards in play.
        localChoiceOptions: () => localChoice()?.choice.options.map((option) => option.optionId) ?? [],
        // The game the table draws: the villain phase replay's beat while it is behind the engine (#386), else live.
        tableGame: () => this.#villainReplay?.hold?.game ?? appSession().store.state.game,
        guideStepId: () => this.#guide?.debugStepId() ?? null,
        guideStopped: () => this.#guide?.stopped ?? false,
        guideNudge: () => this.#guide?.debugNudge() ?? null,
        guidePanelRects: () => this.#guide?.debugPanelRects() ?? null,
        guideCalloutRects: () => this.#guide?.debugCalloutRects() ?? null,
        guideWaitingStripRects: () => this.#guide?.debugWaitingStripRects() ?? null,
        guideAnchorRect: () => this.#guide?.debugAnchorRect() ?? null,
        guideHighlightRect: () => this.guideHighlightRect(),
        guideHighlightAlpha: () => this.#guide?.debugHighlightAlpha() ?? null,
        tipDisplayed: () => this.#tip?.displayed?.id ?? null,
        tipRects: () => this.#tip?.debugRects() ?? null,
        story: () => this.#story?.debug() ?? null,
        scenery: () => this.#scenery?.debug() ?? null,
        activeTab: () => this.#activeTab,
        // The first player token: where it is and who holds it; `passFirstPlayerToken` draws it for another seat.
        firstPlayerToken: () => this.#firstPlayerToken.debugState(),
        seatIds: () =>
          this.#model ? [this.#model.perspectiveId, ...this.#model.team.map((seat) => seat.playerId)] : [],
        // The hand as drawn: whose side, face up or down (and whether Peril put it down), and the play area's size.
        handShown: () => {
          const m = this.#drawnModel;
          return m
            ? {
                seat: m.perspectiveId,
                hidden: m.handHidden,
                peril: m.handHiddenByPeril === true,
                faces: m.hand.length,
                count: m.handLimit,
                playArea: m.myPlayArea.length,
              }
            : null;
        },
        // The team rail's View (or Back) buttons as drawn, by the seat each one shows.
        seatViewRects: () => [...this.#frame.seatViewRects.entries()],
        passFirstPlayerToken: (playerId: string) => {
          this.#debugFirstPlayer = playerId as PlayerId;
          this.#draw();
        },
        // Each Team-Up ring's click target and whether its hover label is showing (dev e2e hook).
        teamUpRings: () =>
          this.children.list
            .filter((o) => o.name.startsWith("teamUpRing:"))
            .map((o) => {
              const b = (o as Phaser.GameObjects.Zone).getBounds();
              const label = this.children.list.find((l) => l.name === `teamUpRingLabel:${o.name.slice(11)}`) as
                | Phaser.GameObjects.Text
                | undefined;
              return {
                key: o.name.slice(11),
                x: b.x,
                y: b.y,
                width: b.width,
                height: b.height,
                labelShown: !!label?.visible,
                labelText: label?.text ?? null,
              };
            }),
        // The ready cards out of view past each edge of the play area row, counted without telling the screen reader, and
        // what each chevron's tab reads as drawn (dev e2e hook, #1519).
        playAreaReady: () => ({
          ...this.#playAreaScroll.peekReady(),
          tabs: {
            left: this.#frame.readyTabs.get("left") ?? null,
            right: this.#frame.readyTabs.get("right") ?? null,
          },
        }),
        // The play area row's scroll position and how far it can go (dev e2e hook).
        playAreaScroll: () => ({
          scrollX: this.#playAreaScroll.row.scrollX,
          maxScroll: this.#playAreaScroll.row.maxScroll,
        }),
        // The phone's environment strip's scroll position, how far it can go, where it is and whether a flick is
        // carrying it (dev e2e hook, issue #1310).
        environmentScroll: () => ({
          scrollX: this.#environmentScroll.row.scrollX,
          maxScroll: this.#environmentScroll.row.maxScroll,
          area: this.#environmentScroll.row.area,
          coasting: this.#environmentScroll.row.coasting,
        }),
        // Dev/QA only: pads the schemes column, the minion row, the environments or the play area to N by cloning
        // under fake ids (they render and scroll like real ones, but are not targetable: the engine knows nothing
        // of them).
        setSideSchemeCount: (count: number | null) => this.#setDebugPad(count === null ? null : { sideSchemes: count }),
        setBoardPad: (pad: BoardPad | null) => this.#setDebugPad(pad),
        zoneRect: (name: string) => (this.#layout?.zones as Record<string, Rect | null> | undefined)?.[name] ?? null,
      };
    }
  }

  /** A replay's jump to a position: everything the last position queued or accumulated is dropped; the history rebuilds the log. */
  #resetForSeek(): void {
    this.#log = emptyLog();
    this.#cardHistory = emptyCardHistoryLog();
    this.#logAt.clear();
    this.#refill = NO_REFILL;
    this.#refillEnded = null;
    this.#logBeforePhase = null;
    this.#motion.reset();
    this.#pendingCampaignBeat = null;
    this.#pendingSplashes = [];
    this.#tabChanged.clear();
    this.#tabBadges.clear();
    this.#walkthroughLaunching = false;
    this.#turnSpotlightLaunch = null;
    this.#turnSpotsWaiting = [];
    this.#villainReplay = null;
    this.#steps.forget();
    this.#outcomeHeld = false;
    holdTableGame(null);
    this.#drawnHeld = false;
    // The villain phase walkthrough told the phase the replay has now left.
    if (this.scene.isActive(SCENES.villainPhase)) this.scene.stop(SCENES.villainPhase);
    // The next step's walkthrough compares against what this seek shows, not a position from before it.
    this.#previousGame = null;
  }

  #onState(state: SessionState): void {
    const sent = onlySent(this.#heardState, state);
    this.#heardState = state;
    if (!state.game || state.perspectiveId === null) return;
    this.#scenery ??= sceneriesFor(this, state.config, this.#replay !== null);
    // The table's sounds (`view/sound-effects.ts`): a card played, then its attack or thwart, then the end-of-turn
    // refill. Read off the command trail, which the store appends a beat after the command's state lands, so a back out
    // or a resumed game's past plays nothing.
    const trail = state.commandTrail;
    const played = this.#soundTrail >= 0 ? trail.slice(this.#soundTrail) : [];
    this.#soundTrail = trail.length;
    const replay = this.#replay;
    // Rock, Paper, Scissors, as a versus scene (#1655). Off the trail, not `forward` below: only the command names the
    // card picked. A catch-up of several commands plays none. Its own scene shows the discard, so the strip does not.
    const versus =
      !replay && played.length === 1
        ? rpsVersusOf(trail, state.game, { deps: gameDeps(), seesHand: handVisibleHere })
        : null;
    this.#applyGate(state);
    if (!replay) this.#syncGuide(state);

    // Fold this command's events onto the log before the state replaces it.
    const previousVersion = this.#version;
    const fresh = state.version !== previousVersion;
    /** A new command played forward (not an undo, a seek or a redraw): its boost card flips may be spotlit (#1404). */
    const forward = fresh && state.version > this.#version;
    // Undo rewinds the engine's choice ids: an answer to a choice asked after the version it went back to is gone.
    if (fresh && state.version < this.#version) {
      this.#soleTarget.rewoundTo(state.version);
      // Also an Undo past a reload, which has no log to go back to below: nothing it takes back is told as a change.
      this.#motion.tableChanges.reset();
    }
    // A catch-up brings several commands at once: none is told as a change. An open villain phase still steps through
    // them, so whose doing each removal was comes from their own events.
    if (fresh && state.resumedHistory.length > 0) {
      this.#motion.tableChanges.reset();
      const missed = trail.slice(Math.max(0, this.#version)).flatMap((entry) => entry.events);
      this.#motion.tableChanges.catchUp(missed, state.game);
      // Its events are not told below, and it may close one phase and begin the next.
      if (beginsVillainPhase(missed)) this.#motion.forgetWaitingMoves();
    }
    // A replay seek (its update carries the history up to there and no events; position 0 has an empty one) starts the
    // log, the refill and the table's motion over from that history, not on top of wherever the replay was before.
    if (replay && fresh && (state.resumedHistory.length > 0 || replay.position === 0)) this.#resetForSeek();
    // The game as it stood before this command, for the villain phase recap's "what changed" tiles.
    const previousGame = this.#previousGame;
    if (fresh) this.#previousGame = state.game;
    // Back out rewound the game: put the log back as it was at that version, and skip this update's replay events.
    const rewound = fresh && state.version < this.#version ? this.#logAt.get(state.version) : undefined;
    // A names table that failed to load is asked for again with each command, rather than never.
    if (!cardNamesReady(artLanguageNow())) this.#loadLogNames();
    /** The log as it stood before this command's lines, for a villain phase this command begins (`#logBeforePhase`). */
    let logBefore = this.#log;
    /** A reload mid-phase: the phase the walkthrough comes back with (`view/villain-phase-resume.ts`). */
    let resumedPhase: ResumedPhase | null = null;
    if (rewound) {
      this.#log = rewound.log;
      this.#cardHistory = rewound.cardHistory;
      appSession().gameLog = this.#log;
      for (const version of [...this.#logAt.keys()]) if (version > state.version) this.#logAt.delete(version);
      this.#version = state.version;
      this.#controller.reset();
      // Whatever the undone commands queued never happened (a Nevermind after End turn rewinds a whole villain phase,
      // `view/end-turn-takeback.ts`): no hero-down, avatar or level-up banner, campaign beat, team-up splash, band or
      // tab count may carry over onto the restored turn.
      this.#motion.reset();
      // The loss callouts compare the next command against the restored turn, not against nothing.
      if (state.game) this.#motion.lossCallouts.rebase(state.game);
      this.#pendingCampaignBeat = null;
      this.#pendingSplashes = [];
      this.#tabChanged.clear();
      this.#tabBadges.clear();
      this.#logBeforePhase = null;
      this.#drawnHeld = false;
      // Back out may land inside a refill that waits on a drawn card's ability: its cards so far come back with it.
      this.#refill = rewound.refill;
      this.#refillEnded = null;
    } else if (fresh) {
      // A resumed game arrives mid-round with no events saying which round, so
      // an empty log starts counting from the state's round rather than "R0".
      if (this.#log.round === 0) this.#log = { ...this.#log, round: state.game.round };
      // The log opens on the game's seed, so a bug report or a replay can name it.
      if (state.config) this.#log = withSeedLine(this.#log, state.config.seed);
      // A resumed game's first state carries the whole game so far: fold it first, so the panel opens on the recent lines.
      // A blind game's log never names the hidden stage 2 (`eventsForBlindLog`).
      const blind = blindRevealOf(state.config, state.game);
      // A reload with the walkthrough open (issue #989): the history splits where the villain phase began, so the log
      // and the refill as they stood just before it are known. Not a replay's seek, not a finished game.
      const seed =
        !replay && !state.game.outcome && this.#ownsVillainPhase()
          ? villainPhaseToRebuild(readVillainPhaseMarker(state.gameId), state.gameId, state.resumedVillainPhase)
          : null;
      // What ran while the setup screen still held the table is folded as it would have been played here.
      const history = state.resumedHistory;
      const from = history.length > 0 ? null : this.#logFrom;
      this.#logFrom = null;
      /** The newest command's events, for the log, the cards' history and the refill. */
      let newest = state.lastEvents;
      if (from !== null) {
        const handed = takeHandOver({
          trail: state.commandTrail,
          from,
          version: state.version,
          lastEvents: state.lastEvents,
          log: this.#log,
          cardHistory: this.#cardHistory,
          logAt: this.#logAt,
          append: (log, events) =>
            appendEvents(log, eventsForBlindLog(events, blind), state.game!, state.perspectiveId!, gameDeps()),
        });
        this.#log = handed.log;
        this.#cardHistory = handed.cardHistory;
        this.#refill = handed.refill;
        newest = handed.latest;
      }
      if (history.length > 0) {
        const parts = seed
          ? splitResumedHistory(history, seed)
          : { before: history, phase: [] as readonly GameEvent[], endOfTurn: null };
        const phase = eventsForBlindLog(parts.phase, blind);
        const latest = eventsForBlindLog(state.lastEvents, blind);
        const before = eventsForBlindLog(parts.before, blind);
        // Undo reaches back past the reload, so the log is kept as it was at each command it can go back to.
        const points = commandPoints(
          before.length + phase.length + latest.length,
          state.commandTrail.map(({ events }) => eventsForBlindLog(events, blind)),
        );
        const cardHistory = this.#cardHistory;
        const keep = (log: LogState, at: number): void => {
          for (const { version, start, refill } of points)
            if (start === at) this.#logAt.set(version, { log, cardHistory, refill });
        };
        this.#log = appendEvents(
          this.#log,
          before,
          state.game,
          state.perspectiveId,
          gameDeps(),
          undefined,
          undefined,
          [...phase, ...latest],
          points.map(({ start }) => start),
          keep,
        );
        if (seed) resumedPhase = { seed, logBefore: this.#log, endOfTurn: parts.endOfTurn };
        this.#log = appendEvents(
          this.#log,
          phase,
          state.game,
          state.perspectiveId,
          gameDeps(),
          undefined,
          undefined,
          latest,
          points.map(({ start }) => start - before.length),
          (log, at) => keep(log, at + before.length),
        );
      }
      const latest = eventsForBlindLog(newest, blind);
      logBefore = this.#log;
      this.#log = appendEvents(this.#log, latest, state.game, state.perspectiveId, gameDeps());
      // A resumed game's past stays out of the cards' history: it would stand there as one command.
      this.#cardHistory = appendCardHistory(this.#cardHistory, newest);
      // A game resumed mid-refill has the refill's earlier draws only in its history.
      if (history.length > 0) this.#refill = trackRefill(NO_REFILL, history).tracker;
      const refill = trackRefill(this.#refill, newest);
      this.#refill = refill.tracker;
      this.#refillEnded = refill.ended;
      // Mirrored for Pause's "Jump to a moment" (`session.ts`'s own doc comment on `gameLog`). `#logBeforePhase` is set
      // by `#openVillainWalkthrough` below, so the mirror is repeated there: while the rail holds the phase back the
      // engine's lines about it stay out of Pause and the report.
      appSession().gameLog = this.#log;
      this.#noteTabChanges(state);
      const { instances } = state.game;
      // A table about to be held back, or already so, scrolls as each held change is drawn (`#viewHeldChange`).
      const held = resumedPhase !== null || beginsVillainPhase(state.lastEvents) || this.#villainReplay?.hold != null;
      if (this.#layout?.looseCards && !held)
        this.#bringIntoView(cardsTouchedBy(state.lastEvents, (id) => Object.hasOwn(instances, id)));
      // The table a villain phase begins from, for what its first step changes (`#moveStep`).
      if (held && this.#layout?.looseCards) this.#steps.held(this.#drawnGame);
      else if (!this.#villainReplay) this.#steps.forget();
      // Loose cards move only for a command just played on the table in view (`board/loose/motion.ts`).
      const moves =
        forward &&
        this.#layout?.looseCards === true &&
        state.resumedHistory.length === 0 &&
        this.#villainReplay === null &&
        !this.scene.isActive(SCENES.villainPhase);
      // A phase may begin with the last one's recap still up.
      if (beginsVillainPhase(state.lastEvents)) this.#motion.forgetWaitingMoves();
      // On loose cards a villain phase's own motion shows each change at its step.
      const own = this.#layout?.looseCards
        ? eventsBeforePhase(
            state.lastEvents,
            state.game,
            resumedPhase || this.#villainReplay?.hold ? "behind" : this.#villainReplay ? "telling" : null,
          )
        : state.lastEvents;
      this.#motion.land(
        state.lastEvents,
        state.game,
        moves ? { frame: this.#frame, model: this.#drawnModel, game: this.#drawnGame } : null,
        own,
      );
      // One asked inside a search that is not over ends with that search.
      const asked = this.#searching ?? this.#foundUp?.asker ?? null;
      if (forward && this.#layout?.looseCards)
        this.#motion.shuffle(
          shufflesShownOf(state.lastEvents, moves ? own : null, state.game, state.perspectiveId, asked),
        );
      this.#searching = forward ? askerAfter(state.lastEvents, asked) : null;
      if (this.#villainReplay !== null || this.scene.isActive(SCENES.villainPhase)) this.#motion.awaitRail();
      if (resumedPhase) this.#motion.tableChanges.muteUntilCaughtUp();
      // A hero going down is the one change nobody may miss. The last one
      // standing falling is the game ending instead, and Game Over says that.
      if (!state.game.outcome) {
        // A seat that sits a scenario out is eliminated with no defeat; its `playerSatOut` follows in the same batch.
        const satOut = new Set(
          state.lastEvents.flatMap((event) => (event.type === "playerSatOut" ? [event.playerId] : [])),
        );
        for (const event of state.lastEvents) {
          if (event.type !== "playerEliminated" || satOut.has(event.playerId)) continue;
          this.#motion.announce(
            `${playerName(state.game, event.playerId)} is down`,
            "Defeated — out of the game. The rest of the team fights on",
          );
        }
      }
      // An Avatar of Loki shattering and another taking the villain slot: the panel would change its name unexplained.
      for (const swap of avatarSwapAnnouncements(state.lastEvents, state.game)) {
        this.#motion.announce(swap.title, swap.detail);
      }
      // A progressing identity's Level Up!: her card, stats and abilities change at once, so it gets its own moment.
      for (const caption of levelUpCaptions(state.lastEvents, state.game)) this.#motion.announceLevelUp(caption);
      // Saving failing is silent otherwise — the game plays on — and a refresh
      // would then lose it. Said once, loudly; the chrome chip keeps saying it.
      if (state.saveError !== null && !this.#saveFailureAnnounced) {
        this.#saveFailureAnnounced = true;
        this.#motion.announce("Game not saving", "It may not survive a refresh");
      }
      this.#version = state.version;
      this.#logAt.set(state.version, { log: this.#log, cardHistory: this.#cardHistory, refill: this.#refill });
      // A new state invalidates any half-made selection: the engine may have
      // changed what is legal, and a stale target would just be rejected.
      this.#controller.reset();
    }

    // Once the command's motion is planned: it plays what it shows itself. A teammate's command comes with its trail.
    if (played.length > 0) {
      const game = state.game;
      const effects = tableSoundsOf(
        played,
        soundInfoOfCard,
        (command) => cardOf(game, command.cardInstanceId)?.name ?? null,
      );
      const cards = cardsSounded(played.flatMap((entry) => entry.events));
      const answers = played.every((entry) => entry.command?.type === "resolveChoice");
      appSession().music?.playEffects(this.#motion.loose.share(effects, cards, answers));
    }
    this.#controller.dropOtherSeatsQuestion();
    this.#model = this.#modelOf(state);
    // A looked-at seat (`peekSeat`) is read-only: the acting seat's legal moves light nothing on its side of the table.
    this.#marks =
      state.legal && state.peekSeat === null
        ? withDefenseLockout(
            withForcedActions(
              // The bars' wording reads targets and blocks, so only from kinds with nothing pending (#1365).
              withThwartBarWording(
                withAttackBarWording(
                  highlights(state.legal.actions),
                  settledActions(state.legal.actions),
                  state.game,
                  gameDeps(),
                ),
                settledActions(state.legal.actions),
                state.game,
                gameDeps(),
              ),
              state.legal.actions,
              state.game,
              gameDeps(),
            ),
            state.game,
            state.perspectiveId,
            gameDeps(),
          )
        : null;
    this.#focusTurnStart(turnKeyOf(state.game));
    const present = presentTeamUps(state.game, TEAM_UP_PAIRS);
    this.#teamUps = present.map((entry) => entry.pair);
    this.#teamUpMissing = new Map(present.map((entry) => [entry.pair.key, entry.missing]));
    this.#teamUpWaiting = teamUpWaitingSeats(state.game, present);
    const seen = observeTeamUps(this.#teamUpWatch, this.#teamUps, { resumed: resumedGame(state) });
    this.#teamUpWatch = seen.watch;
    this.#pendingSplashes.push(...seen.announce.filter((pair) => teamUpArtFor(TEAM_UP_ART, pair.names)?.splash));

    // A replay never hands off to Game over: it ends where the game did, on the table, and the transport says so.
    if (state.game.outcome && !replay) {
      // The engine finished the game inside the command; the rail may still be replaying the beats that ended it, so the
      // outcome waits for it (`releaseOutcome`). A command that ran the whole villain phase to the end opens it too.
      if (fresh) this.#openVillainWalkthrough(state.lastEvents, previousGame, logBefore, state, null);
      // An attack on a player's turn that ended the game: its boost card is spotlit before Game over (#1404).
      if (forward) this.#openTurnBoostSpotlight(state, previousGame);
      if (this.#villainReplayHoldsOutcome() || this.#turnSpotlightUp()) {
        this.#outcomeHeld = true;
        this.#draw();
        return;
      }
      // The winning blow is seen to land first.
      if (this.#motion.loose.wait(() => this.#afterMotion())) {
        if (this.#choiceOpen) {
          this.#choiceOpen = false;
          this.scene.stop(SCENES.choice);
        }
        this.#draw();
        return;
      }
      this.#showOutcome();
      return;
    }
    // Only a *new* command can start a villain phase; a plain redraw re-reads
    // the same `lastEvents` and must not re-open a walkthrough the player skipped.
    if (fresh) this.#openVillainWalkthrough(state.lastEvents, previousGame, logBefore, state, resumedPhase);
    if (fresh && !replay) this.#queueCampaignBeat(state);
    // Guided mode G8 part 2: only a *new* command's own events ever get folded into the round debrief's
    // accumulator — same reasoning as the villain-phase walkthrough just above (`fresh`'s own doc comment on
    // `#version`), and `#syncGuide` above has already fed this same batch to `onObservation`, so a lesson this
    // batch just finished is already reflected in the controller's state by the time this runs.
    if (fresh) this.#guide?.noteRoundEvents(state.lastEvents);
    // A replay answers no decision: a pending choice is shown on the table as it stood, and the next command is the answer.
    if (!replay) this.#syncChoiceOverlay(state);
    if (forward && !replay) this.#openGridSpotlight(state, previousGame);
    // A boost card turned faceup outside the villain phase, over the table and any decision it opened (#1404).
    if (forward && !replay) this.#openTurnBoostSpotlight(state, previousGame);
    // Dropped here, once `land` has queued it: another device's command brings its state and its trail in one update.
    if (versus && tableScenePlaysHere(seatContext(), versus.playerId)) {
      this.#motion.dropMillOf(versus.discarded);
      this.#queueTurnSpots([versus]);
    }
    // A choose-one that took its only option says what the others were and why they could not be chosen (#412).
    // In an online room only this device's seats' own choices do: the log tells everyone else.
    if (fresh && !replay)
      this.#openOptionNotices(optionNoticesOf(state.lastEvents, state.game, this.#seatsHere(state.game), gameDeps()));
    // An interrupt or response that answered but could not be used says why, the first time for each card (#431).
    if (fresh && !replay) this.#openOptionNotices(this.#firstUnofferedNotices(state.lastEvents, state.game));
    this.#tryOpenCampaignBeat();
    // Guided mode G10e part 2: fed *after* the choice/campaign-beat overlays above have had their own chance to
    // open this frame, so `#tipBlocked()` already sees this command's own overlay, not last frame's. Gated on
    // `fresh` the same way `#guide?.noteRoundEvents` is just above — a plain redraw must not re-run the scheduler
    // against the same `lastEvents` a second time (it would auto-hide a tip the instant it was shown).
    // Before the tip, which waits while the story has something to say.
    this.#story?.observe(state, previousGame);
    if (fresh) this.#scenery?.observe(state, previousGame);
    // Not for an undo, nor for coming back to the Board.
    if (forward && previousGame) this.#missionCard?.played(previousVersion, this.#layout?.smallScreen ?? false);
    if (fresh && !replay) {
      const observation: LessonObservation = {
        game: state.game,
        lastEvents: state.lastEvents,
        perspectiveId: state.perspectiveId,
      };
      this.#tip?.onObservation(observation, this.#tipBlocked(), appSession().guidedRun);
    }
    // A command on its way changes nothing on a table of loose cards: it moves as soon as the engine answers.
    if (sent && this.#layout?.looseCards && this.#motion.loose.drawnAsIs) return;
    this.#draw();
  }

  /** Over the table: Back returns to it as it was. */
  #openMissionGuide(data: MissionGuideData): void {
    if (this.#overlayUp()) return;
    this.scene.launch(SCENES.missionGuide, data);
  }

  /** The open log or the mission card: both stand in the log's place, one at a time. */
  #sidePanelOpen(): boolean {
    // Under a pick on a small screen the log gives the table back its own tab; beside the table it keeps its room, so
    // the table does not move under the cards.
    const small = isSmallScreen(formFactorFor(this.scale.width, this.scale.height));
    const log = this.#logOpen && !(small && this.#logUnderPick.size > 0);
    return log || (this.#missionCard?.open ?? false);
  }

  /** No opportunistic tip (guided mode G10e part 2) may show while any of these own the screen: the usual overlay
   * list `create()`'s own keyboard/pad `binding.blocked` already checks, plus a scripted lesson step's own
   * callout/panel (`BoardGuideMount#hasCurrentStep`) — the two surfaces would otherwise collide on the same board. */
  #tipBlocked(): boolean {
    return (
      // A tip would lie on what the arrow or the card is dragged to.
      this.#dragging ||
      this.#choiceOpen ||
      this.#motion.loose.awaited ||
      this.scene.isActive(SCENES.villainPhase) ||
      this.#overlayUp() ||
      (this.#guide?.hasCurrentStep() ?? false) ||
      (this.#story?.wantsSpot ?? false) ||
      (this.#missionCard?.holdsStory ?? false) ||
      // On a small screen an open panel takes the table's place, the tip's with it.
      (this.#sidePanelOpen() && (this.#layout?.smallScreen ?? false))
    );
  }

  /**
   * A tip that is up also waits out a card on its way across the table, which would pass under it and burst over it, and
   * on a small screen a choice of target or payment, whose list takes the table's place.
   */
  #tipHidden(): boolean {
    const choosing = this.#controller.selection.kind !== "idle" && (this.#layout?.smallScreen ?? false);
    return choosing || this.#motion.loose.running || this.#tipBlocked();
  }

  /** What the story bubble (#1681) should stand clear of: cards in play most of all, then the other controls. */
  #storyCardRects(): Weighted[] {
    const game = appSession().store.state.game;
    // A pile's top card has a hit rect too: a deck or a discard is not a card in play.
    const piled = new Set(
      [...Object.values(game?.encounterDecks ?? {}), ...(game?.players ?? [])].flatMap((pile) => [
        ...pile.deck,
        ...pile.discard,
      ]),
    );
    // A panel or a row is a tap target too and mostly bare ground: where one holds a card's picture, the picture is the
    // card (`visiblePicture`).
    const card = (rect: Rect): boolean => rect.height > rect.width;
    return [
      ...[...this.#frame.hitRects].flatMap(([id, rect]) => {
        const picture = visiblePicture(rect, this.#frame.hoverSizeRects.get(id));
        return piled.has(id) || !picture ? [] : [{ rect: picture, weight: CARD_WEIGHT }];
      }),
      ...[...this.#frame.focusRects.values()].flatMap((rect) =>
        card(rect) || rect.height <= 60 ? [{ rect, weight: 1 }] : [],
      ),
    ];
  }

  /** A story line also waits for the mission card, which tells the first one itself. */
  #storyCovered(): boolean {
    const card = this.#missionCard;
    return this.#tableBusy() || (card !== null && (card.pending || card.holdsStory));
  }

  /** While anything covers the table or the player is picking targets or paying, nothing new is said (#1681). */
  #tableBusy(): boolean {
    // A docked log stands beside the table; only a small screen's takes its place.
    return this.#tableCovered() || (this.#sidePanelOpen() && (this.#layout?.smallScreen ?? false));
  }

  /** The same without the log and the mission card, which stand in one place. */
  #tableCovered(): boolean {
    return (
      !this.#tableInSight() ||
      this.scene.isActive(SCENES.villainPhase) ||
      this.#villainReplay !== null ||
      this.#pendingCampaignBeat !== null ||
      this.#controller.selection.kind !== "idle" ||
      !!appSession().store.state.game?.pendingChoice ||
      this.#motion.bandShowing() ||
      this.#motion.banner() !== null
    );
  }

  /**
   * Feeds this state to the guide's board mount (guided mode G5c, `docs/guided-mode.md` §4): builds it, lazily,
   * on the first state a guided run sees (a `GuideController` needs an initial `LessonObservation` to start
   * from), then keeps it fed on every later state. A no-op for a plain, non-guided game
   * (`appSession().guidedRun` false) — most games never allocate a `BoardGuideMount` at all.
   *
   * **Which run** (guided mode G10d, `docs/guided-mode.md` §4 G10d): `appSession().guidedRunKind` tells this the
   * tutorial (`TUTORIAL_LESSONS`) from a one-lesson aspect "Try it" run (`ASPECT_TRYIT_LESSONS`) —
   * `undefined` (every tutorial call site predates this field) reads as tutorial, same as `{ kind: "tutorial" }`.
   * An aspect run has no "How to win" pre-game lesson to mark already-done, no round debrief and no Log lock
   * (`BoardGuideMount`'s own `lockLog`/`roundDebrief` options, both `false` here), and its own completion writes
   * `markAspectLessonDone` instead of the tutorial's `markTutorialFinished`.
   */
  /** The table's view model of `state`, for the seat shown. */
  /**
   * The play area's Sort button, by pointer or focus (#1584): this device's play area steps to its next order. Only the
   * table's layout changes; `update` sees the setting change and rebuilds the model (`modelIsStale`).
   */
  #stepPlayAreaOrder(): void {
    const session = appSession();
    if (!session.settings.reducedMotion) this.#playAreaShuffle.start(this.time.now);
    session.settings = nextSettingsAfterPlayAreaOrder(
      session.settings,
      nextPlayAreaOrder(session.settings.playAreaOrder),
    );
  }

  /** The × beside the empty play area's text: off until Settings turns it on again. The next frame draws without it. */
  #hidePlayAreaHint(): void {
    // The × goes: the keys carry on from the hero beside it, not from the first card in hand.
    const hero = this.#model?.me.instanceId;
    if (this.#focus?.kind === "playAreaHint" && hero) this.#setFocus({ kind: "card", instanceId: hero });
    const session = appSession();
    session.settings = { ...session.settings, playAreaHint: false };
  }

  /** The hand's Sort button (#1584): the hand's next order, the cards sliding there. Only this device's table changes. */
  #stepHandOrder(): void {
    const session = appSession();
    if (!session.settings.reducedMotion)
      this.#handShuffle.start(this.time.now, this.#layout?.looseCards ? HAND_SORT : undefined);
    session.settings = nextSettingsAfterHandOrder(session.settings, nextPlayAreaOrder(session.settings.handOrder));
  }

  #modelOf(state: SessionState): BoardModel | null {
    if (!state.game || state.perspectiveId === null) return null;
    // A looked-at teammate's side (`peekSeat`) is drawn with no legal actions: it is there to read.
    const shown = shownSeat(state);
    const mine =
      state.legal?.playerId === state.perspectiveId && shown === state.perspectiveId ? state.legal.actions : null;
    return this.#withDebugSideSchemes(
      boardModel(
        state.game,
        shown ?? state.perspectiveId,
        gameDeps(),
        mine,
        appSession().settings.playAreaOrder,
        appSession().store.state.config?.localSeats ?? null,
        this.#handVisible(shown ?? state.perspectiveId, state),
        appSession().settings.handOrder,
      ),
    );
  }

  /**
   * Whether the shown seat's hand is drawn face up (#887): a room game shows a device only the hands of the seats it
   * acts for (`view/hand-privacy.ts`), and a live watch of a room's game shows none (the host's "Host sees every hand" is the host's alone).
   */
  #handVisible(playerId: PlayerId, state: SessionState): boolean | "peril" {
    const visible = handVisibleTo(
      {
        room: this.#room,
        watching: this.#replay?.live != null,
        handsHidden: state.config?.roomHandsHidden === true,
      },
      playerId,
    );
    // A Peril decision open for another seat keeps this one's hand face down (#1237): no table talk. Only on the device
    // deciding: another device's own hand is its player's to read, and room hand privacy already keeps it from them.
    // Judged against the live decision: while the rail still replays the beats before it, the hands are already down.
    const seatGame = activeSeat() !== null;
    return shownHandVisibility(state.game, playerId, {
      privacyVisible: visible,
      replay: this.#replay !== null,
      decidesHere: (decider) => !heldElsewhere(this.#room, decider, seatGame),
      perilHides: inRoomGame(this.#room) ? perilHidesHandsOf(this.#room) : appSession().settings.perilHidesHands,
    });
  }

  /**
   * A pack's pictures landed after the model asked for them (#738): only the model is built again, since it carries
   * each card's picture source, and the table redraws. Not `#onState`: that feeds the state's `lastEvents` to the
   * guide again, which would count the last command's events twice.
   */
  #refreshArtSources(): void {
    if (!this.#model) return;
    const model = this.#modelOf(appSession().store.state);
    if (!model) return;
    this.#model = model;
    this.#swap.drawWhenStill(() => this.#draw());
  }

  #syncGuide(state: SessionState): void {
    if (!appSession().guidedRun || !state.game) return;
    const observation = { game: state.game, lastEvents: state.lastEvents, perspectiveId: state.perspectiveId };
    if (this.#guide) {
      this.#guide.onObservation(observation);
      return;
    }
    const kind = appSession().guidedRunKind ?? { kind: "tutorial" };
    if (kind.kind === "aspect") {
      const { aspect } = kind;
      const label = aspectGuideOf(aspect)?.name ?? aspect;
      this.#guide = new BoardGuideMount(
        this,
        {
          lessons: [ASPECT_TRYIT_LESSONS[aspect]],
          runLabel: () => `${label} · Try it`,
          onComplete: () => setGuidePrefs(markAspectLessonDone(guidePrefs(), aspect)),
          completeTitle: `${label} complete`,
          completeBody: "Nice work. Find the other aspects any time in How to play.",
          completePrimaryLabel: "Keep playing",
          completeLeaveShortLabel: "Lessons",
          onLeave: () => this.#leaveLesson({ scene: SCENES.aspectLesson, data: { aspect, backTo: "howToPlay" } }),
        },
        observation,
        { lockLog: false, roundDebrief: false, holdGate: false },
      );
      return;
    }
    if (kind.kind === "mechanic") {
      const { mechanic } = kind;
      const label = MECHANIC_TRYITS.find((l) => l.id === mechanic)?.title ?? mechanic;
      this.#guide = new BoardGuideMount(
        this,
        {
          lessons: [MECHANIC_TRYIT_LESSONS[mechanic]],
          runLabel: () => `${label} · Try it`,
          onComplete: () => setGuidePrefs(markAspectLessonDone(guidePrefs(), mechanicLessonDoneKey(mechanic))),
          completeTitle: "Try it complete",
          completeBody: "Nice work. More under New in this box, in How to play.",
          completePrimaryLabel: "Keep playing",
          completeLeaveShortLabel: "Lessons",
          onLeave: () => this.#leaveLesson({ scene: SCENES.howToPlay, data: {} }),
        },
        observation,
        { lockLog: false, roundDebrief: false, holdGate: false },
      );
      return;
    }
    this.#guide = new BoardGuideMount(
      this,
      {
        lessons: TUTORIAL_LESSONS,
        alreadyDone: appSession().guidedRunAlreadyDone ?? ["how-to-win"],
        runLabel: () => t("lesson.firstGame"),
        wordLesson: wordTutorialLesson,
        ...tutorialRecord(appSession().store.state.gameId),
      },
      observation,
    );
  }

  /**
   * "Back to lessons" on a finished Try-it: leave the lesson game for the screen it was opened from. Not a
   * concession: nothing is dispatched, so no result is recorded, and the lesson save is filtered out of every result
   * reader (`SaveMeta.guided`; `engine/previous-game-facts.ts`, `progression/`).
   */
  #leaveLesson(to: { readonly scene: string; readonly data: object }): void {
    appSession().guidedRun = false;
    appSession().guidedRunKind = undefined;
    setGuideRunLevelOverride(null);
    goToScreen(this, to.scene, to.data);
  }

  /**
   * The whole of this scene's side of C04's contract (`scenes/campaign/beat.ts`): notice a villain stage flip this
   * command's events named, in a campaign game the story has something to say about, and remember it —
   * `#tryOpenCampaignBeat` is what actually launches it, once a clear moment comes. Pure detection lives in
   * `view/campaign-beat-model.ts` so "only a campaign game, only a stage the story has a line for" is Vitest-tested
   * without a scene.
   */
  #queueCampaignBeat(state: SessionState): void {
    if (!state.game || !state.config) return;
    const beat = campaignBeatFor(state.lastEvents, state.game, state.config);
    if (beat) this.#pendingCampaignBeat = beat;
  }

  /** The cards and abilities whose "not offered" notice was shown this game (`unofferedNoticesOf`): once each. */
  #unofferedShown = new Set<string>();

  /** The heroes this device plays: every one outside an online room, else its own and any it has taken over. */
  #seatsHere(game: GameState): readonly PlayerId[] {
    const seats = game.players.map(({ playerId }) => playerId);
    return seatsHere(seats, this.#room, activeSeat() !== null);
  }

  #firstUnofferedNotices(events: readonly GameEvent[], game: GameState): OptionNotice[] {
    // Turned off in Settings, or by a notice's "Don't show again": the log and Inspect still say it.
    if (!appSession().settings.notOfferedNotices) return [];
    return unofferedNoticesOf(events, game, this.#seatsHere(game), gameDeps()).flatMap(({ key, notice }) => {
      if (this.#unofferedShown.has(key)) return [];
      this.#unofferedShown.add(key);
      return [notice];
    });
  }

  /**
   * "Only one option" (`scenes/option-notice.ts`, #412): over whatever this command opened, until dismissed. Notices
   * arriving while one is up join it.
   */
  #openOptionNotices(notices: readonly OptionNotice[]): void {
    if (notices.length === 0) return;
    if (this.scene.isActive(SCENES.optionNotice)) {
      (this.scene.get(SCENES.optionNotice) as OptionNoticeOverlay).queueNotices(notices);
      return;
    }
    this.scene.launch(SCENES.optionNotice, { notices } satisfies OptionNoticeData);
  }

  /**
   * Opens the queued beat, but never on top of the villain-phase walkthrough that is narrating the very flip it's
   * about, never a second copy of itself, and never over an open pending choice — the beat is flavor, not a
   * decision, and must not be the thing between a player and something the engine is actually waiting on.
   */
  #tryOpenCampaignBeat(): void {
    if (this.#replay) return;
    if (!this.#pendingCampaignBeat) return;
    if (appSession().store.state.game?.pendingChoice) return;
    if (this.scene.isActive(SCENES.villainPhase) || this.scene.isActive(SCENES.campaignBeat)) return;
    const data = this.#pendingCampaignBeat;
    this.#pendingCampaignBeat = null;
    this.scene.launch(SCENES.campaignBeat, data);
  }

  /**
   * Spotlights the boost cards this command turned faceup outside the villain phase (#1404), with the villain phase's
   * own setting: an event that makes the villain attack on a player's turn, a treachery revealed then, a villainous
   * minion's Quickstrike. The encounter cards it revealed play too, in order with the flips, under their own setting
   * (#1531). The villain phase's flips and reveals are its walkthrough's (#1388), so a command that was in it, or began
   * it, is left to it, as is everything under reduced motion or with the settings off.
   */
  #openTurnBoostSpotlight(state: SessionState, previousGame: GameState | null): void {
    if (this.#replay || !state.game || !previousGame) return;
    // A guest whose screen follows the host's pacing plays no spotlight of its own, as in the villain phase: the host
    // is not waiting on it, and a decision of the guest's must not wait under it (`view/villain-pacing.ts`).
    if (followsHost(seatContext())) return;
    const spots = turnSpotlightsOfCommand(
      appSession().settings,
      state.lastEvents,
      state.game,
      previousGame,
      state.perspectiveId,
      state.version,
    );
    this.#queueTurnSpots(spots);
  }

  /**
   * Tic-Tac-Toe's three in a line (#1655), queued as the line is made: the damage it deals is the next command (the
   * enemy is always asked for), and a game that ends waits for this scene before Game over (`releaseOutcome`).
   */
  #openGridSpotlight(state: SessionState, previousGame: GameState | null): void {
    if (!previousGame) return;
    const spot = gridSpotlightOf(state.lastEvents, previousGame, state.commandTrail, state.version);
    if (spot && tableScenePlaysHere(seatContext(), spot.playerId)) this.#queueTurnSpots([spot]);
  }

  #queueTurnSpots(spots: readonly TurnSpotlight[]): void {
    if (spots.length === 0) return;
    // A command that also opened the villain phase: its flips wait for the walkthrough, even with a spotlight up now.
    if (this.#walkthroughLaunching || this.scene.isActive(SCENES.villainPhase)) {
      this.#turnSpotsWaiting.push(...spots);
      return;
    }
    if (this.#turnSpotlightLaunch) {
      this.#turnSpotlightLaunch.spots.push(...spots);
      return;
    }
    if (this.scene.isActive(SCENES.turnBoostSpotlight)) {
      (this.scene.get(SCENES.turnBoostSpotlight) as TurnBoostSpotlightOverlay).enqueue(spots);
      return;
    }
    this.#turnSpotsWaiting.push(...spots);
    this.#tryOpenTurnSpotlight();
  }

  /**
   * Opens the boost spotlight over the table with the flips waiting for it, once no Team-Up splash or villain phase is up
   * (the splash in turn never opens over the spotlight: `#tryOpenTeamUpSplash`). Checked every frame, since those close
   * themselves.
   */
  #tryOpenTurnSpotlight(): void {
    if (this.#turnSpotsWaiting.length === 0 || this.#turnSpotlightLaunch !== null) return;
    if (this.scene.isActive(SCENES.teamUpSplash)) return;
    // A command that turned a card over in the hero phase and then went on into the villain phase (ending the turn):
    // its walkthrough has the table, and the flips before it play once it has closed, never over it.
    if (this.#walkthroughLaunching || this.scene.isActive(SCENES.villainPhase)) return;
    const spots = this.#turnSpotsWaiting;
    this.#turnSpotsWaiting = [];
    const launch = { spots: [] as TurnSpotlight[] };
    this.#turnSpotlightLaunch = launch;
    this.scene.launch(SCENES.turnBoostSpotlight, { spots } satisfies TurnBoostSpotlightData);
    const overlay = this.scene.get(SCENES.turnBoostSpotlight) as TurnBoostSpotlightOverlay | null;
    overlay?.events.once(Phaser.Scenes.Events.CREATE, () => {
      if (this.#turnSpotlightLaunch !== launch) return;
      this.#turnSpotlightLaunch = null;
      overlay.enqueue(launch.spots);
    });
  }

  /** Whether the boost spotlight over the table is up, or launched and about to be (`#turnSpotlightLaunch`). */
  #turnSpotlightUp(): boolean {
    return this.#turnSpotsWaiting.length > 0 || this.#spotlightCovers();
  }

  /** The spotlight itself, not flips waiting for a docked villain phase to close: the table beside it stays live. */
  #spotlightCovers(): boolean {
    return this.#turnSpotlightLaunch !== null || this.scene.isActive(SCENES.turnBoostSpotlight);
  }

  /**
   * Opens the next queued Team-Up splash once the way is clear: never on top of the villain-phase walkthrough or a
   * campaign beat (they narrate their own moment), never a second one over a running splash. It may sit over a pending
   * choice, but it dismisses itself after `TEAM_UP_SPLASH_MS`, and takes the choice's input only for that long.
   */
  #tryOpenTeamUpSplash(): void {
    if (this.#replay) return;
    const pair = this.#pendingSplashes[0];
    if (!pair) return;
    if (
      this.scene.isActive(SCENES.teamUpSplash) ||
      this.scene.isActive(SCENES.villainPhase) ||
      this.scene.isActive(SCENES.campaignBeat) ||
      this.scene.isActive(SCENES.roundDebrief) ||
      // Not over a boost spotlight either: one overlay holds the table at a time.
      this.#turnSpotlightUp()
    )
      return;
    if (this.#walkthroughLaunching) return;
    // Not over a round/phase band still playing: the band slides across the table and would show through the splash's
    // scrim as a dim red and black stripe. The splash follows the band; it is queued, not dropped.
    if (this.#motion.isTransitioning()) return;
    // Held through setup and the mulligan: the splash opens at the start of the first turn, not over the opening hand.
    if (appSession().store.state.game?.step.phase === "setup") return;
    this.#pendingSplashes.shift();
    const picture = teamUpArtFor(TEAM_UP_ART, pair.names)?.splash;
    if (!picture) return;
    this.scene.launch(SCENES.teamUpSplash, { label: pair.label, picture } satisfies TeamUpSplashData);
  }

  /**
   * The rings for this draw: each active Team-Up that has a closeup, on every seat providing one of its characters.
   * Null with none, so a game without a Team-Up draws exactly as before.
   */
  #teamUpRings(smallScreen: boolean): TeamUpRings | undefined {
    const game = tableGame(appSession().store.state.game);
    if (!game || this.#teamUps.length === 0) return undefined;
    const byPlayer = new Map<string, TeamUpBadge[]>();
    for (const pair of this.#teamUps) {
      const picture = teamUpArtFor(TEAM_UP_ART, pair.names)?.badge;
      if (!picture) continue;
      for (const player of teamUpProviders(game, pair)) {
        byPlayer.set(player, [
          ...(byPlayer.get(player) ?? []),
          {
            key: pair.key,
            label: pair.label,
            picture,
            missing: this.#teamUpMissing.get(pair.key) ?? [],
          },
        ]);
      }
    }
    if (byPlayer.size === 0) return undefined;
    return {
      byPlayer,
      waiting: this.#teamUpWaiting,
      smallScreen,
      hoverId: this.#teamUpHover,
      onHover: (id) => {
        this.#teamUpHover = id;
      },
      onOpen: (key) => {
        const pair = this.#teamUps.find((candidate) => candidate.key === key);
        if (pair) this.#openTeamUpInfo(pair);
      },
      onReady: () => this.#draw(),
      onFocusRect: (pairKey, rect) => {
        const key = focusKey({ kind: "teamUp", pairKey });
        if (!this.#frame.focusRects.has(key)) this.#frame.focusRects.set(key, rect);
      },
    };
  }

  /** The Team-Up role of each card in this seat's hand, for the tag on it. */
  #teamUpRoles(model: BoardModel): ReadonlyMap<InstanceId, TeamUpRole> {
    const game = tableGame(appSession().store.state.game);
    const roles = new Map<InstanceId, TeamUpRole>();
    if (!game) return roles;
    const pairs = poolTeamUpPairs(game);
    for (const card of model.hand) {
      const role = teamUpRoleOf(game, card.instanceId, pairs);
      if (role) roles.set(card.instanceId, role);
    }
    return roles;
  }

  /** A hand card pressed that cannot be played: on a table of loose cards it hops and the reason shows. */
  #refuse(id: InstanceId, reason: IllegalReason): void {
    const game = tableGame(appSession().store.state.game);
    const model = this.#model;
    if (!this.#layout?.looseCards || !game || !model) return;
    const words = this.#refusalWordsOf(id, reason);
    const refusal = { id, name: cardName(game, id), words, at: this.time.now, version: this.#version };
    const note = { ...refusal, seat: model.perspectiveId };
    this.#refusal.show(note);
    // Only its own objects go: the table is not drawn again, which would drop a press already under way.
    this.time.delayedCall(REFUSAL.noteMs, () => this.#refusal.end(note));
    this.#draw();
  }

  /** Why a hand card cannot be played, naming the card that bars it where one does. */
  #refusalWordsOf(id: InstanceId, reason: IllegalReason): string {
    const game = tableGame(appSession().store.state.game);
    const tag = shortReason(reason, null);
    const barred = game !== null && this.#model !== null && this.#attackBarTags(this.#model).has(id);
    const barredBy = barred ? attackBarTagOf(game, gameDeps(), this.#model!.perspectiveId, id, reason) : null;
    return refusalWords(reason.message, tag && handTagWord(tag), barredBy);
  }

  /** Gone once the game has moved on, another seat is shown or something is over the table. */
  #drawRefusal(layout: BoardLayout): void {
    this.#refusal.redrawn();
    const covered = !layout.looseCards || this.#overlayUp() || appSession().store.state.peekSeat !== null;
    const refusal = this.#refusal.stands(this.#version, this.#model?.perspectiveId ?? null, covered);
    if (!refusal) return;
    const hand = (this.#model?.hand ?? []).flatMap((card) => this.#frame.hitRects.get(card.instanceId) ?? []);
    const clear = [...hand, ...this.#frame.pileRects.values()];
    this.#refusal.drew(drawRefusalNote(this, layout, refusal, clear, () => this.#refusal.end(refusal)));
  }

  /** What bars each "no target" attack event in hand, by card name (`view/attack-bar-tag.ts`, issue #1241). */
  #attackBarTags(model: BoardModel): ReadonlyMap<InstanceId, string> {
    const game = tableGame(appSession().store.state.game);
    const unplayable = this.#marks?.unplayable;
    if (!game || !unplayable || unplayable.size === 0) return new Map();
    const hand = model.hand.map((card) => card.instanceId);
    return attackBarTagsOf(game, gameDeps(), model.perspectiveId, hand, unplayable);
  }

  /** Whether this game gathers evidence (Baron Zemo): its piles or faceup evidence are in the state. */
  #hasEvidence(): boolean {
    const game = appSession().store.state.game;
    return game !== null && evidenceInputOf(game) !== null;
  }

  /** Table view, from its button at the top of the table or its shortcut. */
  #openTableView(): void {
    if (!tableViewOffered() || this.scene.isActive(SCENES.tableView)) return;
    this.#controller.dropQueuedPress();
    this.scene.launch(SCENES.tableView);
  }

  /** The Evidence view (`scenes/evidence.ts`), over the table. */
  #openEvidence(): void {
    if (this.scene.isActive(SCENES.evidence)) return;
    this.scene.launch(SCENES.evidence, { from: SCENES.board });
  }

  /** The Team-Up panel for `pair`, over the table. */
  #openTeamUpInfo(pair: TeamUpPair): void {
    const game = appSession().store.state.game;
    if (!game || this.scene.isActive(SCENES.teamUpInfo)) return;
    this.#teamUpHover = null;
    const seat = (id: PlayerId): string => seatLabel(game, id);
    const detail = teamUpDetail(game, pair, POOL_CARDS, seat);
    const art = teamUpArtFor(TEAM_UP_ART, pair.names);
    const picture = art?.badge ?? art?.splash ?? null;
    this.scene.launch(SCENES.teamUpInfo, { detail, picture, from: SCENES.board } satisfies TeamUpInfoData);
  }

  /**
   * Opens the villain-phase walkthrough when a villain phase begins.
   *
   * This is the whole of the Board's side of the contract documented at the top
   * of `scenes/villain-phase.ts`: one launch carrying the game as it stood before the command that began the
   * phase (the recap's "what changed" tiles read it) and who drew what as the player phase ended (`#refill`). The overlay subscribes to the store itself, accumulates the
   * phase's beats across the several commands one phase can span, and shows its recap when the phase ends.
   *
   * `placeThreat` is villain-phase step one, so this fires exactly once per
   * phase and never on the later within-phase step changes — which is what lets
   * a player who skipped the walkthrough stay skipped for the rest of that phase.
   *
   * The `isActive` guard is load-bearing. `launch` is NOT a no-op on an
   * already-running scene in Phaser 4.3: it queues `SceneManager.start`, which
   * for a scene in RUNNING..SLEEPING calls `sys.shutdown()` then `sys.start()` —
   * a restart that would throw away the overlay's accumulated beats and its
   * reveal cursor mid-phase. (`run()` is no safer: a RUNNING scene falls through
   * its sleeping/paused branches to the same `start()`.)
   */
  #openVillainWalkthrough(
    events: readonly GameEvent[],
    before: GameState | null,
    logBefore: LogState,
    state: SessionState,
    resumed: ResumedPhase | null,
  ): void {
    if (this.scene.isActive(SCENES.villainPhase)) return;
    const begins = beginsVillainPhase(events);
    if (!begins && !resumed) return;
    // A reload brought the phase back (issue #989): the log, the table before it and the refill are the ones from just
    // before the command that began it, and the overlay starts with that phase's beats.
    const phaseLog = resumed?.logBefore ?? logBefore;
    this.#logBeforePhase = phaseLog;
    appSession().gameLog = this.#tableLog();
    // Noted for a reload while the walkthrough is open; the overlay clears it as it closes. A replay or a game that is
    // not saved has nothing to come back to.
    if (begins && !this.#replay && state.gameId && this.#ownsVillainPhase()) {
      writeVillainPhaseMarker({ gameId: state.gameId, commandCount: Math.max(0, state.version - 1) });
    }
    this.scene.launch(SCENES.villainPhase, {
      before: resumed ? (resumed.seed.before as GameState) : before,
      ...(phaseLog.surgeDealt ? { surgeDealt: phaseLog.surgeDealt } : {}),
      ...(phaseLog.dealtBefore ? { dealtBefore: phaseLog.dealtBefore } : {}),
      endOfTurn: resumed ? resumed.endOfTurn : this.#refillEnded,
      ...(resumed ? { seed: resumed.seed } : {}),
    } satisfies VillainPhaseLaunchData);
    this.#walkthroughLaunching = true;
    // Cleared when the walkthrough has been created, not only when a draw happens to see it active: the Board's time
    // does not run while the walkthrough is up, so on a slow machine no draw may have seen it, and the flag then
    // stayed set after it closed and held ROUND N · PLAYER PHASE back forever.
    this.scene.get(SCENES.villainPhase)?.events.once(Phaser.Scenes.Events.CREATE, () => {
      this.#walkthroughLaunching = false;
    });
  }

  /** What the first turn's stamp needs of this table (`motion.ts#drawPhaseWipe`). */
  #openingTable(game: GameState, seat: PlayerId): OpeningTable {
    const acting = game.step.phase === "player" && game.step.kind === "turn" ? game.step.activePlayerId : seat;
    const theirs = acting !== seat || seatOfPlayerIn(roomState(), acting)?.mine === false;
    return {
      buttons: [...(this.#parts.get("basics") ?? []), ...(this.#parts.get("actionBar") ?? [])],
      words: {
        title: t("board.opening.round", { round: game.round }),
        under: theirs
          ? t("board.opening.theirTurn", { name: shortPlayerName(game, acting) })
          : t("board.opening.yourTurn"),
      },
    };
  }

  /**
   * Whether an overlay covers the table for the round/phase band (`motion.ts#drawPhaseWipe`). Phaser only marks a
   * launched scene active on its next step, so the draw that follows `#openVillainWalkthrough`'s own launch would
   * otherwise see an uncovered table and start the band underneath the walkthrough about to open over it — on a
   * slow runner, far enough to finish unseen (CI, 2026-09-29).
   */
  #tableCoveredForBand(): boolean {
    const walkthrough = this.scene.isActive(SCENES.villainPhase);
    if (walkthrough) this.#walkthroughLaunching = false;
    // The Team-Up splash covers the table too: a band that played under its scrim showed as a red and black stripe
    // behind the picture, and was spent before the splash closed. It is held, and plays once the splash is gone.
    return (
      walkthrough ||
      this.#walkthroughLaunching ||
      this.scene.isActive(SCENES.roundDebrief) ||
      this.scene.isActive(SCENES.teamUpSplash)
    );
  }

  /**
   * Whether the player can see the table now, for the hand-over and removed-card moments (#1655): no sheet or
   * full-screen overlay over it, and a villain phase only where it is docked beside the table (the rail) or peeked
   * past.
   */
  #tableInSight(): boolean {
    const beside = this.#dockedClear() || this.#villainDock?.request === "peek";
    if (this.#choiceOpen || this.#walkthroughLaunching) return false;
    if (this.scene.isActive(SCENES.villainPhase) && !beside) return false;
    // Boost flips waiting for the phase to close cover nothing: only the spotlight itself does. The top bar's own
    // popups take their keys themselves, so they are not on the shared list, but they do cover the table.
    return (
      !this.#spotlightCovers() &&
      ![...TABLE_OVERLAYS, SCENES.musicPlayer, SCENES.languagePopup].some((key) => this.scene.isActive(key))
    );
  }

  /** Closes whatever the table has open over it. */
  #closeSheets(): void {
    for (const overlay of [
      ...PAUSE_SHEETS,
      SCENES.choice,
      SCENES.pileView,
      SCENES.deckLeft,
      SCENES.schemeFan,
      SCENES.playSheet,
      SCENES.villainPhase,
      SCENES.campaignBeat,
      SCENES.roundDebrief,
      SCENES.teamUpSplash,
      SCENES.turnBoostSpotlight,
      SCENES.teamUpInfo,
    ]) {
      if (this.scene.isActive(overlay) || this.scene.isSleeping(overlay)) this.scene.stop(overlay);
    }
    this.#choiceOpen = false;
  }

  /** Whether a sheet, splash or notice other than the villain phase and the decision sheet is over the table. */
  #overlayUp(): boolean {
    return this.#turnSpotlightUp() || playSheetCovering() || TABLE_OVERLAYS.some((key) => this.scene.isActive(key));
  }

  /**
   * Counts what happened on the tabs the player isn't looking at, so a phone
   * board never changes silently off screen. Only meaningful on phone, but the
   * counting is cheap and keeps the badge correct if the window is narrowed
   * mid-game.
   */
  #noteTabChanges(state: SessionState): void {
    if (!state.game || state.perspectiveId === null) return;
    for (const [tab, keys] of tabKeysTouchedBy(state.lastEvents, state.game, state.perspectiveId)) {
      if (tab === this.#activeTab) continue;
      // Distinct cards across commands too: the same villain hit every round is still one changed card.
      const seen = this.#tabChanged.get(tab) ?? new Set<string>();
      for (const key of keys) seen.add(key);
      this.#tabChanged.set(tab, seen);
      this.#tabBadges.set(tab, seen.size);
    }
  }

  /**
   * The pending-choice overlay runs in parallel over this scene, so the board
   * stays visible underneath while a decision is open.
   */
  #syncChoiceOverlay(state: SessionState): void {
    // A seat being put away takes no more input: no automatic answer, and no sheet opens over the teardown.
    if (this.#leaving) return;
    if (this.#sheetWaitsForMotion(state)) return;
    const outcome = this.#answerSoleTarget(state);
    if (outcome === "hold") return;
    if (outcome === "sent" || outcome === "wait") {
      // The sheet of an earlier choice may still be up: close it rather than flash a one-option sheet.
      if (this.#choiceOpen) this.#closeChoice();
      return;
    }
    // A decision addressed to another seat is theirs: its sheet does not open here (#881). The sheet also asks the Board's
    // own questions (`view/local-choice.ts`): an action's cost that picks cards in play, always this device's own.
    const open = this.#question(state) !== null;
    if (open && !this.#choiceOpen) {
      this.#choiceOpen = true;
      // A decision another player's command raised looks at the table, whose tab the mission card may still have.
      if (this.#layout?.smallScreen) this.#missionCard?.close();
      this.scene.launch(SCENES.choice);
      // A table of loose cards looks at what it drew, with this choice up, to see whether it shows every answer.
      if (this.#layout?.looseCards) this.#scrollDirty = true;
    } else if (!open && this.#choiceOpen) this.#closeChoice();
  }

  #closeChoice(): void {
    this.#choiceOpen = false;
    // The ring may have moved while the question was open: the A that answered it, doubled, is not for its stop.
    this.#questionRing.uncovered(Date.now());
    this.scene.stop(SCENES.choice);
  }

  /**
   * A mandatory target pick with one candidate, made by a seat this device plays, is answered with it
   * (`view/sole-target-answer.ts`). The answer goes through `resolveChoice` like a sheet's, so the engine checks and
   * logs the pick; a guided run, another seat's decision and the open villain-phase walkthrough (which controls when its
   * own decision shows) keep the sheet, and a leave or a replay sends nothing. "manual" means the sheet decides.
   */
  #answerSoleTarget(state: SessionState): SoleTargetOutcome {
    // Counts a player phase that began, for The Merc with the Mouth's online answer (`view/talked-online.ts`).
    observeTablePhase();
    const choice = state.game?.pendingChoice;
    if (!choice || localChoice() !== null) return "manual";
    if (this.#guide?.hasCurrentStep()) return "manual";
    const seatGame = activeSeat() !== null;
    // The owner's call (2026-12-02, #1135): picked even right after the play, where Back out would show; Undo still
    // takes it back where Undo is on, and the engine's log names the pick.
    return this.#soleTarget.answer(
      state,
      {
        leaving: this.#leaving,
        replay: this.#replay !== null,
        villainPhaseOpen: this.#villainPhaseOpen,
        local: !this.#held(state) && !heldElsewhere(this.#room, choice.playerId, seatGame),
        guidedRun: this.guidedRunActive(),
      },
      gameDeps(),
      appSession().store,
    );
  }

  #setDebugPad(pad: BoardPad | null): void {
    this.#debugPad = pad;
    const state = appSession().store.state;
    if (state.game && state.perspectiveId) {
      this.#model = this.#withDebugSideSchemes(
        boardModel(
          state.game,
          shownSeat(state)!,
          gameDeps(),
          null,
          appSession().settings.playAreaOrder,
          appSession().store.state.config?.localSeats ?? null,
          this.#handVisible(shownSeat(state)!, state),
          appSession().settings.handOrder,
        ),
      );
    }
    this.#draw();
  }

  #withDebugSideSchemes(model: BoardModel): BoardModel {
    const pad = this.#debugPad;
    if (!__MC_TEST_HOOKS__ || !pad) return model;
    let padded = model;
    const firstSide = model.sideSchemes[0];
    if (pad.sideSchemes !== undefined && firstSide) {
      const sideSchemes = Array.from(
        { length: pad.sideSchemes },
        (_unused, index) =>
          model.sideSchemes[index] ?? {
            ...firstSide,
            instanceId: `pad-${index}` as InstanceId,
            name: `Side scheme ${index + 1}`,
          },
      );
      padded = { ...padded, sideSchemes };
    }
    if (pad.minions !== undefined) {
      const minions = Array.from(
        { length: pad.minions },
        (_unused, index) =>
          model.minions[index] ?? {
            ...(model.villain ?? model.me),
            instanceId: `padm-${index}` as InstanceId,
            name: `Minion ${index + 1}`,
          },
      );
      padded = { ...padded, minions };
    }
    if (pad.playArea !== undefined) {
      // The player's own cards over again (the identity when nothing is in play yet), so a crowded row can be drawn.
      const real = model.myPlayArea.length > 0 ? model.myPlayArea : [model.me];
      const myPlayArea = Array.from(
        { length: pad.playArea },
        (_unused, index) =>
          model.myPlayArea[index] ?? { ...real[index % real.length]!, instanceId: `padp-${index}` as InstanceId },
      ).map((panel, index) =>
        pad.playAreaExhausted ? { ...panel, exhausted: pad.playAreaExhausted.includes(index) } : panel,
      );
      padded = { ...padded, myPlayArea };
    }
    const firstEnv = model.environments[0];
    if (pad.environments !== undefined && firstEnv) {
      const environments = Array.from(
        { length: pad.environments },
        (_unused, index) =>
          model.environments[index] ?? {
            ...firstEnv,
            instanceId: `pade-${index}` as InstanceId,
            name: `Environment ${index + 1}`,
          },
      );
      padded = { ...padded, environments };
    }
    return padded;
  }

  /** The table was drawn since the last frame's tick of the motion. */
  #drewTable = false;

  /** False where the draw was put off. */
  #draw(): boolean {
    // A row scrolled by `#viewHeldChange` asks for a draw from inside this one.
    if (this.#revealing) return false;
    // While cards move nothing builds the table: the draw is made as the motion ends (`board/loose/motion.ts`).
    if (this.#villainReplay === null && this.#motion.loose.defer()) return false;
    this.#drewTable = true;
    this.#drawnInput = inputSignature(inputDevice());
    this.#fullAsks.clear();
    this.#art.tableDrawing();
    const stopNoting = this.#art.noteFullAsks(this.#fullAsks);
    this.#schemeScroll.drawn = false;
    this.#followQuestion();
    this.#followCardSheet();
    const focused = this.#focusedCard();
    try {
      this.#drawTable();
    } finally {
      stopNoting();
    }
    // The focus it was drawn for: where the draw itself moved it, the next one still has to bring that into view.
    this.#noteRowFocus(focused);
    return true;
  }

  /** `model` as its groups are drawn: without what the last draw showed by the schemes, the campaign's cards yours. */
  #groupedModel(model: BoardModel, last: BoardFrame): BoardModel {
    const shown = withoutSchemesOwn(model, last.drawnBySchemes);
    return this.#drawnGame ? withCampaignCards(this.#drawnGame, shown) : shown;
  }

  #drawTable(): void {
    const hold = this.#villainReplay?.hold ?? null;
    const live = this.#heldModel(hold);
    if (!live) return;
    this.#viewHeldChange(hold);
    this.#swap.redrawn();
    groupMotionOf(this.#stacks).drawing();
    // The table's chrome says the phase the rail is on, not the one the engine has already reached.
    // Until a moving card hits, loose cards keep showing the table it set out from.
    const upTo: BoardModel = hold
      ? { ...live, round: hold.round, phase: "villain", stepLabel: hold.stepLabel }
      : this.#motion.loose.heldModel(live);
    // A villain phase's lunge shows the old numbers until it strikes.
    const struck = this.#villainMotion?.heldGame(upTo) ?? null;
    let model = this.#villainMotion?.heldModel(upTo) ?? upTo;
    const held = struck ?? hold?.game;
    // The rail is behind the engine, or the last beat's blow has not landed.
    this.#tableHeld = hold !== null || struck !== null;
    this.#drawnGame =
      (held && this.#replayTable(held)) ??
      this.#motion.loose.heldGame(model.perspectiveId) ??
      appSession().store.state.game ??
      null;
    // A picked card on its way to a discard pile is not on the pile yet.
    const shownGame = this.#drawnGame;
    model = this.#motion.tableChanges.chosen.heldModel(model, this.#layout?.looseCards === true, (pile) =>
      shownGame ? topOfDiscard(shownGame, pile) : null,
    );
    // A captive is not a minion: split before anything counts or lays out the enemies.
    if (looseTableInUse()) model = splitCaptives(model);
    this.#drawnModel = model;
    for (const scroll of this.#rowScrolls) scroll.beginDraw();

    // The positions cards held under whatever was drawn last — the only place
    // "where a card came from" can still be read once this redraw rebuilds
    // the hit rects for where cards are now (`view/travel.ts`).
    const previous = this.#frame;
    for (const button of previous.buttons) button.destroy();
    for (const ring of previous.rings) ring.destroy();
    for (const mask of previous.masks) mask.destroy();
    for (const region of previous.regions) region.destroy();
    this.#targetRings = [];
    this.#tableTargets = null;
    const askWasShown = this.#askShown === "table";
    if (this.#boxAsk && !this.#asksStill(this.#boxAsk.key)) this.#boxAsk = null;
    if (this.#boxRevealed !== null && !this.#asksStill(this.#boxRevealed)) this.#boxRevealed = null;
    this.#askShown = this.#boxAsk ? "box" : null;
    if (this.#tableAsk && !this.#asksStill(this.#tableAsk.key)) this.#tableAsk = null;
    this.#pressAnswers.clear();
    this.#tabs?.destroy();
    this.#tabs = null;
    this.#frame = emptyFrame();
    this.#hints.reset();
    destroyChildren(this);

    const { width, height } = this.scale.gameSize;
    const viewport: Rect = { x: 0, y: 0, width, height };
    // Asked before laying out the rest of the table, so nothing the guide rail covers is also a drop target
    // underneath it (guided mode G5c, `scenes/board/guide-mount.ts`'s own header).
    const guideRail = this.#guide?.railOptionFor(viewport) ?? undefined;
    const dock = this.#villainDock;
    // The Card size setting: above Standard the table is laid out taller than its window and scrolls (`scrollLayout`
    // moves the table's zones to the current offset, so every rect below is a screen rect, scrolled or not).
    this.#drawnSettings = appSession().settings;
    const cardSize = this.#drawnSettings.cardSize;
    const cardScale = cardSizeFactor(cardSize);
    this.#scrollDirty = false;
    const roomView = this.#roomView();
    // Civil War Competitive (#883): the whose-turn line is the bar's own row on every device, naming the active side and
    // saying when this side is inactive, so a phone never truncates it beside the round chip.
    this.#maybeShowChoosingSides(model);
    const podStrip = this.#podStrip() ?? this.#competitiveStrip(model);
    // A table of loose cards tells the room on the bar itself; Competitive's long line keeps the panel table's rows.
    const online = inRoomGame(this.#room) || watchBadgeOf(liveStatus()) !== null;
    // Which places have a tile by the schemes, and the chips beside them, are part of the layout.
    const marks = looseTableInUse() && this.#drawnGame ? looseMarks(this.#drawnGame, gameDeps()) : null;
    const onBar =
      online &&
      !model.competitive &&
      barHoldsRoom(
        boardLayout(
          viewport,
          restingLayoutOptions({
            model,
            chromeExtra: 0,
            storyRow: this.#story?.rowFor(viewport) ?? 0,
            cardScale,
            marks,
          }),
        ),
        online,
      );
    this.#onBar = onBar;
    const { competitiveTurn, stuckPrompt, turnRow, chromeExtra } = chromeRowsOf({
      roomView,
      competitive: model.competitive,
      podStrip,
      podStuck: this.#podStuck(),
      onBar,
    });
    this.#turnRowShown = turnRow;
    this.#chatShown = roomView.chatOn;
    this.#chromeExtra = chromeExtra;
    // Kept out of `#chromeExtra`, which is the rows under the bar: this one is the bar itself grown.
    const storyRow = this.#story?.rowFor(viewport) ?? 0;
    setPeekBarGrowth(storyRow);
    // A card being paid for or a target being picked needs the tab the mission card stands in.
    if (isSmallScreen(formFactorFor(width, height)) && this.#controller.selection.kind !== "idle")
      this.#missionCard?.close(false);
    // The phase's room is still partly taken while the table widens again.
    // An open log or mission card takes the side at once, and is never laid out for a panel on its way out.
    const room = dock ?? (this.#sidePanelOpen() ? null : (this.#dockSlide?.leaving ?? null));
    if (!this.#controller.paymentView() && !this.#tableAsk?.hand?.payment) forgetPayerPage(this);
    this.#stacks.asks(this.#askedCards(), model.perspectiveId);
    const openGroup = openGroupOf(this.#groupedModel(model, previous), this.#stacks.opened);
    // The villain phase's log stands there too, while its dock is along the foot (#1803).
    const sideOpen = this.#sidePanelOpen() || dock?.request === "log";
    const layoutOptions: LayoutOptions = {
      ...restingLayoutOptions({ model, chromeExtra, storyRow, guideRail, cardScale, marks }),
      ...(openGroup ? { openGroup } : {}),
      minionLayout: appSession().settings.minionLayout,
      // The open log or mission card takes the tab area; the tab under it comes back when it shuts.
      activeTab: sideOpen ? "log" : this.#activeTab,
      ...(room?.request === "rail"
        ? this.#slidIn({ villainDock: this.#dockShown.width })
        : sideOpen && !isSmallScreen(formFactorFor(width, height))
          ? { villainDock: logDockWidthFor(width, looseTableInUse()) }
          : room?.request === "log" && !isSmallScreen(formFactorFor(width, height))
            ? this.#slidIn({ villainDock: logDockWidthFor(width, looseTableInUse()) })
            : {}),
      ...(room?.request === "band" ? this.#slidIn(villainBandOptions(viewport, this.#dockShown.grow)) : {}),
      ...(this.#reviewHandleShown() ? { reviewHandle: REVIEW_HANDLE_WIDTH } : {}),
      ...(this.#replay ? { replay: true } : {}),
      ...(this.#replayBarTop ? { replayBar: REPLAY_BAR_TOP_RESERVE } : {}),
    };
    this.#layoutOptions = layoutOptions;
    const atRest = boardLayout(viewport, layoutOptions);
    if (atRest.smallScreen && sideOpen) this.#scrollUnderPanel ??= this.#tableScroll;
    else if (this.#scrollUnderPanel !== null) {
      this.#tableScroll = this.#scrollUnderPanel;
      this.#scrollUnderPanel = null;
    }
    // No card left to fan out, a villain phase in its place, a group of the villain's with nothing more to show,
    // or a table that fans nothing (the window turned or resized): it is folded, and stays so after.
    const groups = atRest.cardGroups;
    const stays = villainPlaceOf(this.#stacks.opened);
    const stay = hostOfGroup(this.#stacks.opened) === null && stays !== null && groups?.stays?.includes(stays) === true;
    // An open log or mission card takes a small screen's table: the group waits under it.
    const underPanel = atRest.smallScreen && sideOpen;
    // Environments the schemes took beside them leave nothing to open.
    const taken = openGroup?.group === "environments" && !atRest.opened;
    if (!underPanel && (!openGroup || !groups?.opens || stay || taken)) this.#stacks.fold();
    const layout = scrollLayout(atRest, this.#tableScroll);
    this.#tableScroll = layout.scrollY;
    const scrolling = layout.maxScroll > 0;
    // Held sideways a replay has no menu of its own, so its title bar keeps every button.
    const oneRow = this.#replay ? replayStandsOnFoot(layout, viewport) : hasOneRowBar(layout);
    // Cards scrolled up under the bar must not show in it.
    const seeThrough = oneRow && !scrolling;
    this.#layout = layout;
    const ahead = this.#swap.ahead(layout);
    // The cards in play glide along with the rest.
    if (ahead.slides === "cards") this.#stacks.shift();
    this.#revealOpened(layout);
    // The panel is given its whole place while it slides in: only the table makes room by degrees.
    const full =
      dock && this.#dockSlide
        ? boardLayout(viewport, {
            ...layoutOptions,
            ...(dock.request === "rail" ? { villainDock: dock.width } : {}),
            ...(dock.request === "band" ? villainBandOptions(viewport, this.#dockShown.grow) : {}),
          })
        : layout;
    // Where the table comes to rest: `full` as a panel comes in, the whole table as one goes.
    const { villainDock: _rail, villainBand: _band, ...freed } = layoutOptions;
    const settled = this.#dockSlide?.leaving && !dock ? boardLayout(viewport, freed) : full;
    this.#villainDockRects = dock
      ? dock.request === "log"
        ? {
            panel: openLogRect(full, logDockWidthFor(width, looseTableInUse()), this.#replay !== null),
            footer: null,
            peekArea: null,
          }
        : villainDockRects(dock.request, full, this.#dockShown.width)
      : null;

    if (layout.looseCards && this.#drawnGame) this.#drawnModel = model = withCampaignCards(this.#drawnGame, model);

    const ctx: BoardDrawContext = {
      scene: this,
      zones: layout.zones,
      game: this.#drawnGame,
      art: this.#art,
      // Nothing reads as playable while the villain phase holds the table (`setVillainPhaseOpen`).
      marks: this.#controller.readOnly ? null : this.#marks,
      tabbed: layout.tabbed,
      smallScreen: layout.smallScreen,
      glyphsFit: glyphsFitTable(layout),
      cornerGlyphs: glyphsOnCorners(layout),
      lowTable: layout.lowTable === true,
      looseCards: layout.looseCards === true,
      table: layout.tableWindow,
      ...(layout.sides
        ? { sidesFoot: Math.max(...[layout.sides.hero, layout.sides.villain].map(({ info }) => info.y + info.height)) }
        : {}),
      myPiles: layout.looseCards ? layout.zones.myPiles : null,
      standardZones: standardZonesOf(viewport, layoutOptions, layout),
      settledZones: settled.zones,
      scrollsOn: layout.maxScroll - layout.scrollY,
      cardScale,
      tableScale: tableScaleOf(layout, cardScale),
      formFactor: layout.formFactor,
      largeSchemes: this.#drawnSettings.largeSchemes,
      schemeStack: this.#drawnSettings.schemeStack,
      cardLabels: this.#drawnSettings.cardLabels,
      villainLabels: this.#drawnSettings.villainLabels,
      threatMeterStyle: this.#drawnSettings.threatMeterStyle,
      requestDraw: () => {
        this.#scrollDirty = true;
      },
      ...(layout.looseCards && this.#drawnGame
        ? looseExtras(
            this.#drawnGame,
            model,
            this.#referenceCards(),
            {
              openEvidence: () => this.#openEvidence(),
              openAreaFan: (title, entries) => this.#openAreaFan(title, entries),
            },
            marks,
          )
        : {}),
      openSchemeFan: (schemes, onPick) => this.#openSchemeFan(schemes, onPick),
      controller: this.#controller,
      hand: this.#hand,
      schemeScroll: this.#schemeScroll,
      focusedAmong: focusReader(this.#cardInFocus(model), this.#frame.focusBound),
      handResting: this.#handResting !== null && this.#handResting === this.#focusedCard(),
      focusedGreyed: greyedReader(this.#focusRegion === "board" ? this.#focus : null, this.#frame.greyedWhy),
      playAreaScroll: this.#playAreaScroll,
      environmentScroll: this.#environmentScroll,
      stacks: this.#stacks,
      formFan: { open: this.#formFanOpen, t: this.#formFanT, setOpen: (open) => this.#setFormFan(open) },
      stepPlayAreaOrder: () => this.#stepPlayAreaOrder(),
      playAreaHint: this.#drawnSettings.playAreaHint,
      hidePlayAreaHint: () => this.#hidePlayAreaHint(),
      ...(layout.sides ? { leavingCards: ahead.leaving } : {}),
      ...(layout.cardGroups ? { cardGroups: layout.cardGroups } : {}),
      ...(layout.opened ? { opened: layout.opened } : {}),
      ...(layout.minions ? { minions: layout.minions } : {}),
      ...(layout.looseCards ? { openPlaySheet: (group: PlayGroup) => this.#openPlaySheet(group) } : {}),
      playAreaShuffle: this.#playAreaShuffle,
      stepHandOrder: () => this.#stepHandOrder(),
      handShuffle: this.#handShuffle,
      handAside: this.#handAside(model, layout.looseCards === true),
      handAsk:
        this.#tableAsk && !this.#tableAsk.hand?.lift && this.#handAsks(this.#tableAsk, model) ? this.#tableAsk : null,
      scrollsAway: (id) => layout.maxScroll > 0 || this.#scrollRowOf(id)?.scrolls(id) === true,
      onRegionScroll: () => {
        this.#refreshRings();
        // The RT layer's glyphs sit on cards: they follow a scrolled row.
        if (this.#padLayer === "rt") this.#hints.refresh();
      },
      frame: this.#frame,
      hints: this.#hints,
      motion: this.#motion,
      teamUpRings: this.#teamUpRings(layout.smallScreen),
      teamUpRoles: this.#teamUpRoles(model),
      attackBarTags: this.#attackBarTags(model),
      villainHandTags: this.#villainHandTags,
      actionsHeld: this.#villainReplay !== null,
      waitingOnTurn: onBar && this.#replay === null && this.#held(appSession().store.state),
      replay: this.#replay !== null,
      makeTapTarget: (rect, id, onTap, drag, onHover, clip, modeTap, host) =>
        this.#makeTapTarget(rect, id, onTap, drag, onHover, clip, modeTap, host),
      dealtCaptionOf: (ids) => {
        const game = tableGame(appSession().store.state.game);
        return dealtCaption(ids.length, game ? dealtReasonsOf(this.#cardHistory, ids, game) : []);
      },
      inspect: (id, siblings) => this.#inspect(id, siblings),
      opensTeammate: (open) => void this.#swap.peek(open),
      hopOf: (id) =>
        this.#refusal.note?.id === id && !prefersLessMotion(appSession().settings.reducedMotion)
          ? this.time.now - this.#refusal.note.at
          : null,
      openPile: (name, ids) => this.#openPile(name, ids),
      openScenarioArea: (name) => this.#openScenarioArea(name),
      deckLeftTabs: () => deckLeftTabsOf(appSession().settings),
      openDeckLeft: (tab) => this.#openDeckLeft(tab),
      inspectReference: (reference) => this.scene.launch(SCENES.inspect, { reference }),
    };

    this.#drawContext = ctx;

    // The table felt, then whatever the layout and the scenario lay on it.
    this.#drawTableGround(layout, { x: 0, y: 0, width, height });
    this.#scenery?.drawUnder(viewport, this.#drawnGame);

    const { zones } = layout;
    this.#parts.clear();
    const part = (name: TablePart, draw: () => void): void => {
      const from = this.children.list.length;
      draw();
      this.#parts.set(name, this.children.list.slice(from));
    };
    const drawTopBand = (): void => {
      this.#turnBandRect = null;
      // A line too narrow to draw reports no rect: none is left from an earlier draw for a sheet over the table to take.
      this.#logTickerRect = null;
      const notice = onBar
        ? this.#news.notice({
            prompt: roomView.prompt,
            readyCheck: readyBarShowing(),
            now: this.time.now,
            press: (index) => this.#pressPrompt(index),
            openChat: () => this.#openChat(),
          })
        : null;
      let strip: Rect | null = null;
      const answers: Rect[] = [];
      if (onBar) this.#followNews();
      drawChrome(this, zones.chrome, model, {
        ...(layout.looseCards ? { quiet: true } : {}),
        ...(onBar
          ? {
              onBar: {
                notice,
                readyCheck: readyBarShowing(),
                onNoticeRect: (index: number, rect: Rect) => {
                  answers.push(rect);
                  this.#frame.focusRects.set(`prompt:${index}`, rect);
                },
                onStrip: (rect: Rect) => (strip = rect),
              },
            }
          : {}),
        notSaving: appSession().store.state.saveError !== null,
        ...(competitiveTurn
          ? { turn: competitiveTurn }
          : roomView.turn
            ? {
                turn: {
                  text: t(onBar ? shortTurnKey(roomView.turn.key) : roomView.turn.key, roomView.turn.params),
                  tone: roomView.turn.tone,
                },
              }
            : {}),
        ...(roomView.chatOn
          ? {
              chat: {
                label: t("chat.open"),
                unread: unreadChatCount(this.#room.chat),
                onPress: () => this.#openChat(),
              },
            }
          : {}),
        ...(podStrip
          ? {
              podStrip: {
                lines: podStrip.lines.map((l) => ({
                  text: l.text,
                  alert: l.tone === "alert",
                  ...(l.continued ? { continued: true } : {}),
                })),
                lineHeight: POD_LINE,
                button: {
                  label:
                    "leaderId" in podStrip
                      ? t("comp.strip.leader")
                      : podStrip.targets > 0
                        ? t("epic.strip.buttonTargets", { count: podStrip.targets })
                        : t("epic.strip.button"),
                  onPress: () =>
                    "leaderId" in podStrip
                      ? podStrip.leaderId && this.#inspect(podStrip.leaderId as InstanceId)
                      : this.#openEpicSheet(),
                  onRect: (rect: Rect) => this.#frame.focusRects.set("podStrip", rect),
                },
              },
            }
          : {}),
        ...(stuckPrompt
          ? {
              prompt: {
                text: t("epic.stuck.text"),
                detail: null,
                actions: [{ label: t("epic.stuck.go"), primary: true, onPress: () => this.#releasePod() }],
                onRect: (index: number, rect: Rect) => this.#frame.focusRects.set(`prompt:${index}`, rect),
              },
            }
          : {}),
        ...(roomView.prompt && !onBar
          ? {
              prompt: {
                text:
                  t(roomView.prompt.titleKey, roomView.prompt.params) +
                  (roomView.prompt.more > 0 ? ` (+${roomView.prompt.more})` : ""),
                detail: roomView.prompt.detail,
                actions: roomView.prompt.actions.map((action, index) => ({
                  label: t(action.labelKey),
                  primary:
                    index === roomView.prompt!.actions.length - 1 ||
                    action.id === "take-over" ||
                    action.id === "host-claim",
                  onPress: () => this.#pressPrompt(index),
                })),
                onRect: (index: number, rect: Rect) => this.#frame.focusRects.set(`prompt:${index}`, rect),
              },
            }
          : {}),
        ...(this.#replay
          ? // On the foot bar the transport says it (`footSigns`).
            { live: oneRow ? null : livePillOf(this.#replay.live, watchPasswordWait() !== null) }
          : {
              watchers: watchBadgeOf(liveStatus()),
              onWatch: () => this.#shareWatchLink(),
              watchToast: this.#watchToast,
              onWatchRect: (rect: Rect) => this.#frame.focusRects.set(focusKey({ kind: "watch" }), rect),
            }),
        ...(storyRow > 0 ? { storyRow } : {}),
        oneRow,
        seeThrough,
        onMenu: () => this.#openPause(),
        onMenuRect: (rect: Rect) => (this.#frame.menuRect = rect),
        ...(this.#hasEvidence() ? { onEvidence: () => this.#openEvidence() } : {}),
        ...(tableViewOffered()
          ? {
              onTableView: () => this.#openTableView(),
              onTableViewRect: (rect: Rect) => this.#frame.focusRects.set(focusKey({ kind: "tableView" }), rect),
            }
          : {}),
        buttons: this.#frame.buttons,
        motion: this.#motion,
        ...(glyphsFitTable(layout) || glyphsOnCorners(layout)
          ? {
              hints: this.#hints,
              hintsOnFoot: glyphsOnCorners(layout),
              menuHintWhen: (set: "keyboard" | "pad") => set === "pad" || this.#escapeMeaning() === "pause",
            }
          : {}),
        log: {
          ...logTickerOf(this.#tableLog(), this.#guide?.logGate() ?? { locked: false, reason: null }),
          open: this.logShown(),
          onPress: () => this.toggleLog(),
        },
        onLogRect: (rect) => {
          this.#logTickerRect = rect;
        },
        onTurnBand: (rect) => {
          this.#turnBandRect = rect;
        },
      });
      if (zones.tabs) this.#drawTabs(zones.tabs, model);
      // Where the room's ready check prompt stands over this layout: a strip of chrome, never a card (#1490).
      // On a table of loose cards the ready check takes the log's place too, unless a host is waiting to be claimed
      // there: its toast then stands in its column, so neither is hidden.
      const logPlace = strip as Rect | null;
      // "Now playing" stays off a question's buttons and the ready check, which take the log's place.
      const asks = logPlace !== null && (answers.length > 0 || readyBarShowing());
      setAskingStrip(this.scene.key, asks ? coveringRect(logPlace, answers) : null);
      setReadyBarSlot(
        this.scene.key,
        onBar
          ? notice?.urgent
            ? null
            : logPlace
          : readyBarRect(layout.formFactor, this.#turnBandRect, this.#logTickerRect),
      );
      const focus = onBar ? this.#news.focusFor(this.#focus, this.time.now) : undefined;
      if (focus !== undefined) this.#focus = focus;
      // A decision sheet over the table keeps its press over the line (issue #1514).
      setTableLogLine(this.#logTickerRect);
      // The top bar's music note is a stop at the end of the focus route, so a pad can open the player (Pause has Music too).
      const music = musicStopOf(this.scene.key, this.#replay !== null);
      if (music) this.#frame.focusRects.set(focusKey({ kind: "music" }), music);
      // The dark mode button (#735), two slots left of the note past the language button, where
      // `scenes/theme-button.ts` draws it: a stop only while it is drawn there.
      const theme = shownThemeButton();
      if (music && theme)
        this.#frame.focusRects.set(focusKey({ kind: "theme" }), themeSlotBeside(languageSlotBeside(music)));
    };
    // Scrolled content runs under the chrome and the tab row, so on a scrolling table they are drawn after it, over a
    // ground; at Standard the order is what it always was.
    if (!scrolling && !seeThrough) drawTopBand();
    const references = this.#referenceCards();
    const draw = layout.pictureTiles ? TILE_DRAWERS : layout.looseCards ? LOOSE_DRAWERS : PANEL_DRAWERS;
    const split = villainSideSplit(zones, model, { tabbed: ctx.tabbed, looseCards: layout.looseCards === true });
    const { neutralTab, neutralAreas, stripAreas, mission: missionSplit, setAside } = split;
    if (zones.threat) {
      const threat = zones.threat;
      part("threat", () => {
        draw.schemes(ctx, neutralTab ? neutralTab.schemes : threat, model, { across: layout.schemesAcross === true });
        if (neutralTab && neutralTab.area.height > 0)
          drawScenarioPlayAreas(ctx, neutralTab.area, neutralAreas, references, "stack");
      });
    }
    const { sides } = layout;
    // Of two villains the other has the top of their side, where both faces fit (`view/shared-side.ts`).
    const onSide = sides ? villainSides(sides, model) : null;
    if (missionSplit.enemies || missionSplit.area)
      part("enemies", () => {
        if (missionSplit.enemies)
          draw.enemies(ctx, missionSplit.enemies, onSide?.rowModel ?? model, {
            villain: zones.villain,
            villainAside: sides !== undefined,
          });
        if (missionSplit.area) drawScenarioPlayAreas(ctx, missionSplit.area, stripAreas, references);
      });
    const { encounter, me, playArea, team, myPiles } = zones;
    // A target question's box is sized before the table is drawn, so the sides stand clear of it.
    const plan = layout.prompt ? this.#planTableTargets(ctx, layout.prompt, height) : null;
    const promptRect = plan?.rect ?? layout.prompt;
    // Forms shown as pictures stand taller than the place they are asked at.
    const askedAt = layout.prompt ?? layout.targetFoot?.box;
    this.#frame.formBox = askedAt ? planFormBox(ctx, askedAt, highestOverDrawn(sides, model)) : null;
    const asked = this.#boxAsk?.forms ? this.#boxAsk.rect : null;
    const forms = this.#frame.formBox ? formBoxCover(this.#frame.formBox.layout) : asked;
    // What stands over the sides' feet (their lower halves: `clearOfFoot`), which take no press there.
    const covers = [zones.actionBar, layout.basics, forms ?? promptRect].filter((rect) => rect !== undefined);
    if (encounter)
      part("encounter", () => draw.encounter(ctx, setAside?.encounter ?? encounter, model, setAside?.footer ?? null));
    const compactRow = layout.compactPlayerRow === true;
    settleCounted(ctx, draw, layout, model);
    if (me)
      part("me", () => {
        if (compactRow) {
          drawCompactIdentity(ctx, me, model.me, this.#villainSeatNote);
          drawDealtPile(ctx, me, "compact", model.perspectiveId, model.myDealt);
        } else if (sides) {
          const over = plan?.rect ?? forms;
          const side = over ? sideAbove(sides.hero, over) : sides.hero;
          drawSide(ctx, side, withoutForms(model, ctx.frame.countedInPlay), {
            inPlay: new Set(model.myPlayArea.map((panel) => panel.instanceId)),
            kind: "hero",
            playerId: model.perspectiveId,
            statsElsewhere: heroStatsElsewhere(ctx, model, layout, this.#asking()),
            covers,
            dealt: model.myDealt,
            aside: heroSideCards(model, layout),
          });
        } else draw.identity(ctx, me, model);
      });
    if (sides && onSide && model.villain) {
      // Beside the play area he holds the handle that reopens the last villain phase (`reviewHandleBand`), which
      // gives way to his words over the tall box of forms.
      const beside = playArea !== null && sides.villain.rect.y + sides.villain.rect.height > playArea.y;
      const keepPicture = beside && !forms && this.#reviewHandleShown() ? SIDE_HANDLE_ROOM : 0;
      // A payment's box stands over this side's foot and grows with its row of cards: his words move up by it.
      const paying = !plan && layout.prompt ? (ctx.handAsk?.hand?.payment ?? this.#controller.paymentView()) : null;
      const under = plan?.rect ?? forms ?? (paying && payingRoom(layout.prompt!, paying));
      const main = under ? sideAbove(onSide.main, under) : onSide.main;
      part("villain", () => drawVillainSides(ctx, { ...onSide, main }, model, { covers, keepPicture }));
    }
    if (myPiles) part("myPiles", () => draw.myPiles?.(ctx, myPiles, model));
    if (playArea)
      part("playArea", () => {
        if (compactRow) drawPlayArea(ctx, playArea, model, { compact: true });
        else draw.playArea(ctx, playArea, model);
      });
    if (team) part("team", () => draw.team(ctx, team, model, layout.teamStacked === true));
    this.#focus = focusOnTop(this.#focus, this.#frame.stackedUnder);
    if (scrolling) {
      this.#drawScrollBands(layout);
      drawTopBand();
    } else {
      setTapOccluders(this, []);
      if (seeThrough) drawTopBand();
    }
    // A hand held large has left its own place, and one under the question about cards out of a pile waits for it.
    const lifts = this.#tableAsk?.hand?.lift !== undefined && this.#handAsks(this.#tableAsk, model);
    // The yellow box in its corner asks about cards out of a pile, and leaves the hand where it is.
    const cornered = lifts && this.#foundCorner(layout) !== undefined;
    const handLifted = lifts && !cornered;
    // One of its own that is out with them is not in it meanwhile.
    const out = new Set(lifts ? this.#tableAsk?.hand?.found?.map((card) => card.instanceId) : []);
    const handModel = handLifted
      ? { ...model, hand: [] }
      : out.size > 0
        ? { ...model, hand: model.hand.filter((card) => !out.has(card.instanceId)) }
        : model;
    // Put down again (answered, peeked past, backed out), the hand glides home from where it was held.
    if (!lifts && this.#lift && !this.#foundUp) {
      for (const { instanceId } of model.hand) {
        const rect = previous.hitRects.get(instanceId);
        if (rect) this.#frame.handReturns.set(instanceId, rect);
      }
    }
    if (!lifts && this.#foundUp) {
      const lay = this.#foundUp.lay();
      const inHand = new Set(model.hand.map((card) => card.instanceId));
      // One that came out of the hand. One out of a pile that is in it now flies there (`foundLeave`).
      for (const { instanceId, pile } of this.#foundUp.cards)
        if (pile.kind === "hand" && inHand.has(instanceId) && lay.has(instanceId))
          this.#frame.handReturns.set(instanceId, lay.get(instanceId)!);
    }
    // Its caption and row would only peek out from under the cards. The piles it draws where the table has none stay.
    if (handLifted && ctx.myPiles) this.#hand.release();
    else
      part("hand", () =>
        drawHand(ctx, zones.hand, handModel, promptRect ?? layout.targetFoot?.box, layout.targetFoot !== undefined),
      );
    // The box is sized once the cards are placed; until then its row is claimed, so the bar under it says nothing.
    if (layout.targetFoot && (this.#tableAsk?.panel || this.#picksCharacter()))
      this.#frame.promptBox = layout.targetFoot.box;
    // A box that spread over the ringed card takes the ring to an answer, or by touch to its first button.
    if (this.#frame.promptBox && this.#focus?.kind === "card") {
      const first = this.#frame.barStops.findIndex((stop) => stop.enabled);
      if (first >= 0 && this.#underPromptBox(this.#focus.instanceId))
        this.#focus = this.#focusInstead(this.#focus) ?? { kind: "bar", index: first };
    }
    if (askedAt) readyFormBox(ctx);
    const { basics } = layout;
    // A question's box at the foot lies over them.
    if (basics && !handLifted && !(layout.targetFoot && this.#frame.promptBox))
      part("basics", () => drawBasicPowers(ctx, basics, model, sides?.hero));
    // Its buttons and messages answer nothing while a hand held large asks, and would show round the edges of it.
    if (!lifts)
      part("actionBar", () => drawActionBar(ctx, zones.actionBar, model, { powersElsewhere: basics !== undefined }));
    // After the pinned bands: on a scrolling table they run the full width of the screen, under the docked log.
    const logWidth = logDockWidthFor(width, looseTableInUse());
    const sideRect = this.#sidePanelOpen() ? openLogRect(layout, logWidth, true) : null;
    // The new tables' log takes a small screen whole, under the bar, as they draw it (#659). A replay keeps its
    // controls, and a decision that stepped aside for the log keeps its banner under it (`update` hears it do so).
    this.#drawnPeeking = choicePeeking();
    const wholeScreen = layout.looseCards === true && layout.smallScreen && !this.#replay && !this.#drawnPeeking;
    const underPick = this.#logUnderPick.size > 0;
    const logRect = !this.#logOpen || !sideRect || underPick ? null : openLogRect(layout, logWidth, !wholeScreen);
    this.#logWhole = wholeScreen && logRect !== null;
    if (logRect) {
      this.#logPanel.draw(this, logRect, this.#tableLog(), {
        type: logTypeFor(layout.formFactor),
        closeLabel: t("log.close"),
        onClose: () => this.toggleLog(),
        action:
          this.#reviewInMenu() && this.villainReviewRound() !== null
            ? {
                label: t("board.reviewHandle", { round: this.villainReviewRound()! }),
                run: () => this.openVillainReview(),
              }
            : null,
        glyphIds: glyphsFitTable(layout) ? ["log"] : null,
        ...(layout.looseCards
          ? {
              table: {
                undo: this.#undoLines(),
                onUndo: (target: number) => void this.undoTo(target),
                phone: layout.smallScreen,
              },
            }
          : {}),
      });
      this.#frame.innerScroll.push(logRect);
    } else this.#logPanel.hide();
    if (sideRect && !logRect && this.#missionCard?.open) {
      this.#missionCard.draw(sideRect, glyphsFitTable(layout), !!layout.looseCards);
      this.#frame.innerScroll.push(sideRect);
      for (const [button, rect] of this.#missionCard.stops())
        this.#frame.focusRects.set(focusKey({ kind: "missionCard", button }), rect);
    } else this.#missionCard?.hide();
    this.#sidePanelRect = logRect ?? sideRect;
    // A decision sheet peeking at the table lays its banner out clear of the open log (issue #1511) or mission card.
    setPeekTableDock(sideRect);
    // Every zone is laid out: a scrolling row this draw left off the table (the phone's other tabs) stops coasting and
    // stops counting as drawn, before the RT layer's glyphs and pages are worked out from what is drawn.
    for (const scroll of this.#rowScrolls) scroll.endDraw();
    this.#layerAssign = null;
    this.#registerLayerHints(layout);
    // Both sheets lay out below the top bar, where the chrome buttons (Report, music, language, dark mode) stay drawn
    // over them (#515).
    const barBottom = layout.zones.chrome ? layout.zones.chrome.y + layout.zones.chrome.height : 0;
    this.#barBottom = barBottom;
    const sheetUp = this.#drawTargetingPanel(ctx, { x: 0, y: 0, width, height }, barBottom, layout.prompt, plan);
    const searchedPick = this.#searchedSheet();
    // The sheet covers the table under the top bar, so the table's glyphs go with it: MENU's stays.
    if (searchedPick) {
      this.#hints.dropFrom(barBottom);
      drawSearchedPickSheet(ctx, { x: 0, y: 0, width, height }, searchedPick, barBottom);
    }
    // Both take the whole table, and the card, which opened by itself, would lie over the sheet's Cancel.
    if (sheetUp || searchedPick) this.#missionCard?.hide();
    // Over the table and its bars; under the marks, so the first player token knows the cards are there.
    // A deck still being shuffled is under them, and the ones drawn from it wait until it is whole.
    if (layout.looseCards && lifts) this.#motion.renderShuffles(this.#frame, true);
    this.#drawLiftedHand(ctx, model, layout, previous);
    let onCards: readonly Phaser.GameObjects.GameObject[] = [];
    part("marks", () => {
      const from = this.children.list.length;
      this.#drawTargetRings();
      this.#seatHiddenSources();
      // Marks the ring's place among what is drawn: one made between draws goes back to it, under all that follows.
      this.#ringAnchor = this.add.zone(0, 0, 1, 1);
      this.#drawFocusRing();
      this.#villainMarkObjects = [];
      this.#villainMarksCovered = sheetUp || searchedPick !== null;
      this.#drawVillainMarks();
      onCards = this.children.list.slice(from);
      // The token draws above the table's panels, so it would sit on top of a sheet over the table: it waits under one.
      if (!sheetUp && !searchedPick) this.#drawFirstPlayerToken(model, layout);
    });
    const groupMotion = groupMotionOf(this.#stacks);
    if (layout.cardGroups)
      groupMotion.drawn(
        this,
        this.#stacks.version,
        (id) => this.#frame.hitRects.get(id as InstanceId),
        onCards,
        lessMotion(),
      );
    else groupMotion.reset();
    this.#revealTargets();
    // A controller's ring given back to a card the question scrolled away: into view, as a step onto it would bring it.
    if (this.#questionRing.takeReturned() && inputDevice().mode === "pad") this.#revealFocus();
    // Turns the moves of a fresh state (if any landed) into travels, now that
    // this frame holds where every card ended up. A no-op on every other redraw.
    const replaying =
      this.#villainReplay !== null || this.#walkthroughLaunching || this.scene.isActive(SCENES.villainPhase);
    const heldTable = this.#tableHeld ? this.#drawnGame : null;
    const behind =
      !layout.looseCards || !(heldTable || this.#walkthroughLaunching)
        ? null
        : { zoneNow: heldTable && !this.#walkthroughLaunching ? (id: InstanceId) => locateCard(heldTable, id) : null };
    // Cards found in a pile and no longer asked about go where they belong.
    const found = lifts ? null : this.#foundUp;
    if (found) {
      this.#foundUp = null;
      const lay = found.lay();
      // One the next question asks about again waits where it lies (discard one, then order the rest).
      const { game } = appSession().store.state;
      // Another player's own device asks theirs: here the cards go home.
      const next = this.#question(appSession().store.state);
      // A phase being told comes back before it asks again, and the sheet holds cards of its own.
      const atOnce = !replaying && next !== null && this.asksCardsItself();
      const stays =
        game && atOnce && choiceSheetKey(next) !== found.key ? foundStaysOf(game, next, found.cards, gameDeps()) : [];
      const waiting = new Map(stays.map((card) => [card.instanceId, lay.get(card.instanceId)!]));
      this.#foundStay = next ? { key: choiceSheetKey(next), lay: waiting } : null;
      const leaves = found.cards.filter(
        (card) => !stays.includes(card) && !this.#frame.handReturns.has(card.instanceId),
      );
      this.#motion.foundLeave(leaves, lay, layout, this.#frame, found.row);
    }
    this.#motion.startTravels(previous, this.#frame, layout, {
      replaying,
      behind,
      spotlit: (card) => this.#boostSpotlit(card),
    });
    // Last, so beats and traveling ghosts float above the table rather than
    // under a later panel.
    this.#motion.drawBeats(
      new Map([
        ...[...this.#frame.focusRects].flatMap(([key, chip]): [InstanceId, Rect][] =>
          key.startsWith("card:") ? [[key.slice(5) as InstanceId, chip]] : [],
        ),
        ...this.#frame.hitRects,
      ]),
    );
    this.#motion.renderTravels(this.#frame);
    if (layout.looseCards && !lifts) this.#motion.renderShuffles(this.#frame);
    if (!layout.looseCards) releasePowers(this);
    else if (this.#drawnGame) this.#motion.loose.preload(this.#drawnGame, model.perspectiveId);
    this.#motion.loose.render(this.#frame, layout.tableWindow, layout.formFactor);
    if (layout.looseCards)
      this.#villainMotion?.render(this.#frame, this.#drawnGame, layout.tableWindow, isPhoneBar(layout.formFactor));
    else this.#villainMotion?.stop();
    this.#renderAim();
    this.#renderPull();
    // Held while the villain-phase walkthrough or the round debrief covers the table: the walkthrough stays up
    // into the next player phase until the player continues or skips it, and every round after the first the
    // ROUND N · PLAYER PHASE band used to spend itself behind it (owner report, 2026-09-29).
    //
    // Guided mode follow-up to G7c: the band is drawn at a depth above everything else in this scene
    // (`motion.ts#drawWipeBand`'s `setDepth(1150)`), including the guide rail's own panel — a plain depth-0
    // container, so add-order alone can't put the rail back on top of it. Left full-width, the band crossed
    // straight over the rail and hid whatever step copy was under it (found in browser verification: the lesson's
    // "WHO TAKES THE HIT?" body, at the round-1 villain phase's own band). So on a rail form factor the band's
    // own area starts after the rail instead, the same inset `boardLayout` already gave every other zone.
    const bandArea: Rect = guideRail
      ? { x: guideRail.width, y: 0, width: width - guideRail.width, height }
      : { x: 0, y: 0, width, height };
    this.#motion.drawPhaseWipe(
      bandArea,
      () => this.#tableCoveredForBand(),
      layout.looseCards && this.#drawnGame ? this.#openingTable(this.#drawnGame, model.perspectiveId) : undefined,
    );
    // They wait out the phase band too, which would cross them and use up their time.
    const visible = this.#tableInSight() && !this.#motion.bandShowing();
    const changeView = {
      frame: this.#frame,
      layout,
      seat: this.#model?.perspectiveId ?? null,
      visible,
      redraw: () => this.#draw(),
    };
    // An announcement ("Spider-Man is down") dims the whole table. A card on the move is let finish before one starts;
    // the removed-card strip waits until it is over.
    const announces = !this.#choiceOpen && !this.#motion.loose.awaited && !this.scene.isActive(SCENES.villainPhase);
    const banner = announces ? this.#motion.banner() : null;
    const moving = this.#motion.tableChanges.drawHandOvers({ ...changeView, visible: visible && banner !== "up" });
    // A picked card also waits out a command's own motion, such as the event thrown with the same pick.
    this.#motion.tableChanges.chosen.draw({
      ...changeView,
      visible: visible && banner === null,
      moving: () => this.#motion.loose.running,
    });
    const revealUp = this.#motion.tableChanges.drawReveal(
      { x: layout.tableWindow.x, y: 0, width: layout.tableWindow.width, height },
      { ...changeView, visible: visible && banner === null },
    );
    // Worked out before the sceneries stand: the handle is drawn after them, on ground they must leave to it.
    const reviewHandle = this.#reviewHandleRect(layout, viewport);
    this.#scenery?.drawOver({
      slot: this.#warningSlot(layout),
      viewport,
      focusRects: this.#frame.focusRects,
      airborne: this.#motion.loose.airborne(),
      // Every card, pile and control drawn, the hand, the bars and a warning on screen.
      taken: () =>
        [
          ...this.#frame.hitRects.values(),
          ...this.#frame.focusRects.values(),
          ...this.#frame.pileRects.values(),
          ...this.#frame.taken,
          zones.chrome,
          zones.actionBar,
          zones.tabs,
          zones.hand,
          // The other heroes' column, heading and all (a phone keeps it on its own tab).
          layout.tabbed ? null : zones.team,
          this.#logTickerRect,
          this.#motion.lossCallouts.panel,
          this.#frame.promptBox,
        ].flatMap((rect) => (rect ? [rect] : [])),
      visible: visible && banner === null && !revealUp,
      redraw: () => this.#draw(),
      seat: this.#model?.perspectiveId ?? null,
      ground: () => ({
        panels: Object.values(zones).flatMap((zone) => (zone ? [zone] : [])),
        // Rows that scroll under a mark without a redraw, the side panel, and a sheet over the whole table.
        reserved: [
          ...this.#frame.innerScroll,
          ...this.#scrollingRows(zones.playArea),
          this.#sidePanelRect,
          reviewHandle,
          sheetUp || searchedPick ? viewport : null,
        ].flatMap((rect) => (rect ? [rect] : [])),
        scrollY: layout.scrollY,
        sliding: this.#dockTween !== null,
        tab: layout.tabbed ? this.#activeTab : null,
      }),
    });
    // Held back while an overlay covers the table, so it isn't spent unseen.
    this.#motion.drawBanners(
      { x: 0, y: 0, width, height },
      announces,
      () => this.#draw(),
      revealUp,
      moving,
      // Beside a docked panel (the log, the mission card) the warnings keep to the table: the card is a page element
      // over the canvas and would cut them off.
      layout.warnings ??
        (this.#sidePanelRect && !layout.smallScreen
          ? { x: 0, y: peekTopClear(viewport), width: this.#sidePanelRect.x, height: 0 }
          : undefined),
    );
    // Last of all, so the guide's spotlight/tag/panel sit above everything else this draw put on the table
    // (guided mode G5c, `scenes/board/guide-mount.ts`).
    const underGuide = this.children.length;
    // A guide that switched tabs had the whole board drawn again, and that draw raised its own parts.
    const guideDrawn = this.#guide?.draw(layout, viewport) ?? false;
    // Over the first player token, which stands above the table (as the tip below).
    if (guideDrawn)
      for (const part of this.children.list.slice(underGuide) as Phaser.GameObjects.Graphics[])
        if (part.depth === 0) part.setDepth(TIP_DEPTH);
    this.#guide?.raiseWords(GUIDE_WORDS_DEPTH);
    // The opportunistic-tip toast (guided mode G10e part 2) — after the guide's own lesson surface, so a step's
    // callout (when one happens to be up, though `#tipBlocked()` normally keeps a tip from arming at all then)
    // never sits under it.
    const underTip = this.children.length;
    // On a phone's one title row it waits folded over the row, as far as the row's first button.
    const firstButton = this.#frame.focusRects.get(focusKey({ kind: "tableView" }));
    const tipStrip = hasOneRowBar(layout)
      ? tipStripRect(zones.chrome, firstButton?.x ?? zones.chrome.x + zones.chrome.width - 52)
      : null;
    // Another player's question stands on that row, and goes first.
    const rowAsked = tipStrip !== null && (roomView.prompt !== null || readyBarShowing());
    const remarking = tipStrip !== null && (this.#story?.remarkOnBar(layout.talk ?? null) ?? false);
    this.#tip?.draw(viewport, layout.smallScreen, zones, this.#tipHidden() || rowAsked || remarking, tipStrip);
    // Over the first player token, which stands above the table.
    for (const part of this.children.list.slice(underTip) as Phaser.GameObjects.Graphics[])
      if (part.depth === 0) part.setDepth(TIP_DEPTH);
    this.#story?.draw({
      viewport,
      smallScreen: layout.smallScreen,
      tab: layout.activeTab,
      handRect: zones.hand,
      playAreaRect: zones.playArea,
      logRect: this.#logTickerRect,
      talk: layout.talk ?? null,
      barRect: rowAsked ? null : tipStrip,
      sides: this.#frame.sideHeads,
      menuRect: this.#frame.menuRect,
      // The bars, the tabs, and a warning or a returning card just drawn: each may come with a line.
      keepClear: [
        zones.chrome,
        zones.actionBar,
        zones.tabs,
        this.#frame.promptBox,
        this.#motion.lossCallouts.panel,
        ...(this.#scenery?.passingRects ?? []),
        this.#sidePanelRect,
      ].flatMap((zone) => (zone ? [zone] : [])),
      cards: () => this.#storyCardRects(),
      // Nothing new is said over a hand held large: it would lie on the cards.
      covered: () => this.#storyCovered() || (this.#scenery?.opening ?? false) || this.#lift !== null,
    });
    this.#syncGuideFocusRegion();
    const storyStop = this.#story?.focusRect();
    const guideStop = this.#story?.guideRect();
    if (storyStop) this.#frame.focusRects.set(focusKey({ kind: "story" }), storyStop);
    if (guideStop) this.#frame.focusRects.set(focusKey({ kind: "storyGuide" }), guideStop);
    if (this.#focus && isPassingStop(this.#focus)) {
      // The line or the card has gone: back to where the keyboard or pad was before it.
      if (!this.#frame.focusRects.has(focusKey(this.#focus)))
        this.#focus = focusAfterStory(
          this.#focusBeforeStory,
          this.#model?.hand.map((card) => card.instanceId) ?? [],
          this.#controller.focusOrder(),
        );
      this.#drawFocusRing();
    }
    if (reviewHandle) this.#drawVillainReviewHandle(reviewHandle);
    this.#hover?.onDraw();
    this.#drawHeldPeek(viewport);
    const unasked = this.#tableAsk && !this.#tableAskUp() ? this.#tableAsk : null;
    if (unasked) {
      this.#tableAsk = null;
      // One that was up goes back to its own scene, which may only have to wait for the log to shut.
      this.#askRefused = askWasShown ? null : unasked.key;
    }
    this.#drawRefusal(layout);
    this.#offerPlaySheet();
    // The box has the keys and the glyphs: the table's own step aside, the title bar's stay.
    if (this.#askShown === "box") this.#hints.dropFrom(barBottom);
    this.#swap.drawn(this.#frame.hitRects);
    // Last, so that all the table shows has been asked for.
    this.#art.makeRoom(this.textures);
    if (askWasShown) unasked?.lost();
  }

  /** The clip rects of the play area and environment rows that can scroll: a card may slide anywhere in them. */
  #scrollingRows(playArea: Rect | null): (Rect | null)[] {
    const environments = this.#environmentScroll.row;
    const strip = environments.canScroll ? environments.area : null;
    return [
      this.#playAreaScroll.row.canScroll ? playArea : null,
      strip && { ...strip, x: strip.x - 3, width: strip.width + 6 },
    ];
  }

  /**
   * Self-heals `#focusRegion` back to `"board"` the moment whichever guide surface owned keyboard/pad focus no
   * longer has anything focusable this frame (§3.10, §7 accessibility fix) — the tutorial stopped mid-focus, a
   * step's controls all disappeared, or a tip toast was dismissed by some other means. Without this, "G" would
   * silently do nothing (routed to a mount with no live widget to move focus on), and the board's own focus ring
   * would stay hidden with no way back short of a second, seemingly no-op "G" press.
   */
  #syncGuideFocusRegion(): void {
    if (this.#focusRegion !== "guide") return;
    const available =
      this.#guideFocusOwner === "guide"
        ? (this.#guide?.focusAvailable() ?? false)
        : this.#guideFocusOwner === "tip"
          ? (this.#tip?.focusAvailable() ?? false)
          : false;
    if (available) return;
    this.#guide?.exitFocus();
    this.#tip?.exitFocus();
    this.#focusRegion = "board";
    this.#guideFocusOwner = null;
    this.#drawFocusRing();
  }

  /** The first player token, on the first player's identity card (or the top bar while that card is on another tab). */
  #drawFirstPlayerToken(model: BoardModel, layout: BoardLayout): void {
    // On a phone the first player's card can be on another tab: the token then sits on that tab (Me or Team).
    const chrome = layout.zones.chrome;
    const tabs = layout.zones.tabs;
    // With no tabs, the log lies over the whole table, the token with it.
    const log = layout.smallScreen && layout.looseCards ? layout.zones.log : null;
    const tabIds = PHONE_RAIL_TABS.filter((tab) => tab !== "team" || model.team.length > 0);
    const holderTab = tabIds.indexOf(
      (this.#debugFirstPlayer ?? model.firstPlayerId) === model.perspectiveId ? "me" : "team",
    );
    const fallback: Rect =
      tabs && holderTab >= 0
        ? {
            x: tabs.x + ((holderTab + 1) * tabs.width) / tabIds.length - 22,
            y: tabs.y - 11,
            width: 24,
            height: 30,
          }
        : log
          ? log
          : chrome
            ? firstPlayerFallbackOn(chrome, this.#chromeExtra, this.#turnRowShown, this.#chatShown)
            : { x: 8, y: 8, width: 40, height: 40 };
    const from = this.children.list.length;
    this.#firstPlayerToken.draw(
      this,
      this.#debugFirstPlayer ?? model.firstPlayerId,
      (playerId) => {
        if (playerId === model.perspectiveId) {
          const { hitRects, tokenSpots } = this.#frame;
          return tokenSpots.get(model.me.instanceId) ?? hitRects.get(model.me.instanceId) ?? null;
        }
        const seat = model.team.find((row) => row.playerId === playerId);
        if (!seat) return null;
        const { hitRects, tokenSpots } = this.#frame;
        return tokenSpots.get(seat.identityInstanceId) ?? hitRects.get(seat.identityInstanceId) ?? null;
      },
      fallback,
      this.#tokenCovered(),
      [log, this.#frame.askStrip, this.#frame.promptBox, this.#frame.raisedHand].flatMap((rect) =>
        rect ? [rect] : [],
      ),
    );
    // The token lies on its hero, and goes with it while a motion has the card away.
    const first = this.#debugFirstPlayer ?? model.firstPlayerId;
    const holder =
      first === model.perspectiveId
        ? model.me.instanceId
        : model.team.find((row) => row.playerId === first)?.identityInstanceId;
    if (layout.looseCards && holder) ownArt(this.#frame, this, holder, from);
  }

  /**
   * Whether the token's pass should wait: while the villain phase replays its steps on the docked table (the engine has
   * already passed it; the replay shows it at its own last step), or while something covers the table outright.
   */
  #tokenCovered(): boolean {
    if (this.#villainReplay !== null) return true;
    const docked = this.#villainDock !== null && this.scene.isActive(SCENES.villainPhase);
    return !docked && this.#tableCoveredForBand();
  }

  #drawTabs(rect: Rect, model: BoardModel): void {
    this.#tabs = drawPhoneTabs(this, rect, model, {
      activeTab: this.#sidePanelOpen() ? "log" : this.#activeTab,
      badges: this.#tabBadges,
      onSelect: (tab) => {
        const shutting = this.#logOpen;
        this.#shutLog();
        this.#missionCard?.close(false);
        if (tab !== this.#activeTab) {
          this.#tableScroll = 0;
          this.#scrollUnderPanel = null;
        }
        this.#activeTab = tab;
        // Looking at a tab is what clears its badge.
        this.#tabBadges.delete(tab);
        this.#tabChanged.delete(tab);
        this.#draw();
        if (shutting) noteTableLogShut("tab");
      },
    });
  }

  /**
   * The targeting panel (docs/phase4-screen-gaps.md §3 "W5"): drawn over the whole table whenever the controller is
   * in target-select mode, so the "Choose a target" title bar, each option's outcome, "why not the others?" and the
   * tablet inspector rail sit over the same board a plain pulsing ring used to be the only affordance for. With a
   * layout's prompt `box`, the targets are picked on the table instead where `plan` allows it. True when the panel
   * was drawn.
   */
  #drawTargetingPanel(
    ctx: BoardDrawContext,
    viewport: Rect,
    top: number,
    box: Rect | undefined,
    plan: TableTargetPlan | null,
  ): boolean {
    // A hand held large is drawn after everything else, and asks for nothing here.
    if (this.#tableAsk?.hand?.lift) {
      this.#targetingPanelUp = false;
      return false;
    }
    const asked = this.#controller.selection;
    if (box && asked.kind === "targeting") {
      if (plan && this.#drawTableTargetingIfShown(ctx, viewport, top, plan)) {
        this.#targetingPanelUp = false;
        this.#targetingScroll.forget();
        return false;
      }
      // The panel covers the box, which still asks under its scrim (`hand.ts` left it to this draw).
      drawTargetPrompt(ctx, box, asked.prompt);
    } else if (box && plan && this.#tableAsk?.panel && this.#drawTableTargetingIfShown(ctx, viewport, top, plan)) {
      // The engine's pick at a wide table's own prompt box.
      this.#askShown = "table";
      this.#targetingPanelUp = false;
      this.#targetingScroll.forget();
      return false;
    } else if ((this.#tableAsk || this.#picksCharacter()) && this.#drawPhoneTargeting(ctx, viewport, top)) {
      this.#targetingPanelUp = false;
      this.#targetingScroll.forget();
      return false;
    } else this.#tableQuestion = null;
    // Not every character it offers could be shown on a phone's table: the box names them.
    const { targetFoot } = this.#layout ?? {};
    const sources = targetFoot ? this.#controller.sourceChoice() : null;
    if (targetFoot && sources) drawSourceBar(ctx, targetFoot.box, sources, "box");
    if (asked.kind !== "targeting") forgetTableTargeting(this);
    this.#targetingPanelUp = this.#drawTargetingPanelIfAsked(ctx, viewport, top);
    if (this.#targetingPanelUp && !box) this.#tableQuestion = null;
    // A closed panel's scroll goes with it: the next question starts at the top, even with the same cards (PR #992).
    if (!this.#targetingPanelUp) this.#targetingScroll.end();
    return this.#targetingPanelUp;
  }

  #drawTargetingPanelIfAsked(ctx: BoardDrawContext, viewport: Rect, top: number): boolean {
    const kind = this.#controller.selection.kind;
    // A cost that picks cards in play is asked on the choice sheet, as the engine asks an interrupt's cost: full card
    // faces, the source card, Peek at table and Back out (issue #991).
    if (this.#syncLocalChoice()) return false;
    // The same panel carries two more questions: which cards pay a cost with a range, and whose play area a card goes to.
    if (
      kind !== "targeting" &&
      kind !== "choosingInPlayCost" &&
      kind !== "choosingController" &&
      kind !== "dividingPower"
    ) {
      return false;
    }
    const panel = this.#controller.targetingPanel();
    if (!panel) return false;
    const focused = this.#focus?.kind === "card" ? this.#focus.instanceId : null;
    // On loose cards the panel covers the table under the top bar, so the table's glyphs go with it: MENU's stays.
    if (ctx.looseCards) this.#hints.dropFrom(top);
    this.#targetingScroll.openOn = this.#guide?.pickTargetId() ?? null;
    drawTargetingPanel(ctx, viewport, panel, this.#targetingHover, focused, top, this.#targetingScroll);
    return true;
  }

  /** Each card drawn from a deck is heard as it leaves it. */
  #soundDraws(lifted: { readonly at: number }, count: number): void {
    const wait = lifted.at - this.time.now;
    for (let index = 0; index < count; index++)
      this.time.delayedCall(wait + index * drawGapMs(count), () => {
        if (this.#lift === lifted) appSession().music?.playAnimationSound("card-dealt");
      });
  }

  /** The hand lifted over the table for a decision that asks it so (`TableAsk.hand.lift`). */
  #drawLiftedHand(ctx: BoardDrawContext, model: BoardModel, layout: BoardLayout, previous: BoardFrame): void {
    const ask = this.#tableAsk;
    this.#liftPose = null;
    this.#liftRow = null;
    const lift = ask?.hand?.lift;
    if (!ask?.hand || !lift || !this.#handAsks(ask, model)) {
      this.#lift = null;
      this.#liftScroll.release();
      return;
    }
    const { found } = ask.hand;
    // The whole hand is held: the cards the question does not offer are greyed among the others.
    const lifts: readonly (HeldCard | FoundCard)[] = found
      ? found
      : model.hand.filter((card) => ask.cards.includes(card.instanceId) || lift.blocked.has(card.instanceId));
    let lifted = this.#lift;
    // Facedown cards turned over are up already: they turn where they lie.
    const key = lift.reveal ? `${ask.key} facedown` : ask.key;
    if (lifted?.key !== key) {
      const stay = this.#foundStay?.key === ask.key ? this.#foundStay.lay : null;
      const uncovers = lifted?.key === `${key} facedown`;
      const lying = uncovers ? this.#foundUp?.lay() : stay;
      this.#foundStay = null;
      const from = lifts.flatMap(({ instanceId }, index) => {
        const rect = found
          ? (lying?.get(instanceId) ??
            (model.hand.some((card) => card.instanceId === instanceId) ? previous.hitRects.get(instanceId) : null) ??
            this.#motion.homeOf(found[index]!, layout, this.#frame))
          : previous.hitRects.get(instanceId);
        return rect ? [[instanceId, rect] as const] : [];
      });
      const draws = !uncovers && !stay?.size && found?.some((card) => card.facedown) === true;
      lifted = {
        key,
        at: this.time.now + (draws ? this.#motion.shuffleLeft : 0),
        from: new Map(from),
        stayed: new Set(lift.reveal ? [] : stay?.keys()),
        uncovers,
        draws,
      };
      // Turned over, the cards are the same row: it stays where the player scrolled it.
      if (!uncovers) this.#liftScroll.reset();
      if (found) this.#motion.foundRise(found);
      if (draws && !appSession().settings.reducedMotion) this.#soundDraws(lifted, lifts.length);
    }
    this.#lift = lifted;
    // Under the cover every card lay as a back, one from a faceup pile too.
    const { stayed, uncovers } = lifted;
    const cards = lifts.map((card): HeldCard => {
      if (!("back" in card)) return card;
      const turns = !stayed.has(card.instanceId) && (card.facedown || lift.reveal || uncovers);
      return {
        ...card,
        ...(card.place?.caption.length ? { caption: card.place.caption } : {}),
        ...(turns ? { turnsFrom: card.back } : {}),
      };
    });
    const { width, height } = this.scale.gameSize;
    const { hitRects, sideHealth } = this.#frame;
    // Someone who is a whole side of the table is kept in sight by the health bar, anyone else by the card.
    const healthOf = (ids: readonly InstanceId[]): Rect[] =>
      ids.flatMap((id) => sideHealth.get(id) ?? hitRects.get(id) ?? []);
    const others = [...model.minions, ...(model.captives ?? [])].map((panel) => panel.instanceId);
    const side = layout.smallScreen ? null : this.#sidePanelRect;
    const drawn = drawHeldHand(ctx, {
      title: ask.hand.title,
      words: ask.question,
      refused: appSession().store.state.error,
      lift,
      cards,
      picked: ask.hand.picked,
      viewport: { x: 0, y: 0, width: side?.x ?? width, height },
      hero: this.#frame.hitRects.get(model.me.instanceId) ?? null,
      piles: layout.zones.myPiles,
      sides: layout.sides ? { hero: layout.sides.hero.info, villain: layout.sides.villain.info } : null,
      inSight: healthOf([...others, ...(model.villain ? [model.villain.instanceId] : [])]),
      inSightIfRoom: healthOf([model.me.instanceId]),
      corner: this.#foundCorner(layout),
      scroll: this.#liftScroll,
      from: lifted.from,
      still: appSession().settings.reducedMotion,
      draws: lifted.draws,
      moved: () => ask.moved(),
    });
    this.#liftRow = drawn.row;
    this.#liftPose = drawn.pose(this.time.now - lifted.at) ? null : drawn;
    const { game } = appSession().store.state;
    this.#foundUp = found
      ? {
          key: ask.key,
          asker: game?.pendingChoice ? askerOf(game, game.pendingChoice) : null,
          cards: lift.reveal ? found.map((card) => ({ ...card, art: card.back, facedown: false })) : found,
          lay: drawn.slots,
          row: drawn.row,
        }
      : null;
    this.#askShown = "table";
  }

  /** The targets picked on a phone's own table, each with its outcome on it; false when the panel is to ask. */
  #drawPhoneTargeting(ctx: BoardDrawContext, viewport: Rect, top: number): boolean {
    const foot = this.#layout?.targetFoot;
    const ask = this.#tableAsk;
    if (ask?.hand && (foot || ask.hand.payment)) {
      const can = this.#model !== null && this.#handAsks(ask, this.#model);
      if (can) this.#askShown = "table";
      return can;
    }
    const selection = this.#controller.selection;
    const choice = ask ? null : this.#controller.sourceChoice();
    const { game } = appSession().store.state;
    const sources = choice && game ? sourcePanelOf(game, choice.power, choice.sources) : null;
    const panel = foot ? (ask?.panel ?? sources?.panel ?? this.#controller.targetingPanel()) : null;
    const question = ask?.question ?? sources?.question ?? (selection.kind === "targeting" ? selection.prompt : null);
    // Who attacks is no card's own question: its title opens none.
    const buttons = sources
      ? { cancel: { label: t("common.cancel"), onClick: () => this.#controller.cancel() }, onTitle: undefined }
      : ask?.buttons;
    if (!foot || !panel || question === null) return false;
    const placeOf = (id: InstanceId) => this.#phoneTargetPlace(id);
    const byTable = (id: InstanceId): boolean => this.#outOfWindow(id);
    // Who attacks or thwarts is no card's own question, and keeps its box as it is.
    const played = !ask && selection.kind === "targeting" && !basicPowerOf(selection.action);
    const asker =
      ctx.looseCards && (ask?.panel || played) && panel
        ? askerPicture(ctx, panel.source, ASKER_SIZE.foot.width)
        : undefined;
    const plan = planPhoneTargeting(ctx, foot.box, foot.cap, panel, question, placeOf, byTable, buttons, asker);
    if (plan !== null && this.#drawTableTargetingIfShown(ctx, viewport, top, plan)) {
      if (ask !== null) this.#askShown = "table";
      // The guide points at the character it suggests by this name, wherever it is asked.
      for (const { instanceId } of choice?.sources ?? []) {
        const at = this.#cardRect(instanceId);
        if (at) this.#frame.focusRects.set(sourceFocusKey(instanceId), at);
      }
      return true;
    }
    this.#frame.promptBox = null;
    return false;
  }

  /**
   * The corner the yellow box asks from about cards found in a pile; a phone has no room for one beside its hand. An
   * upright tablet, whose other questions take the whole foot, has it at the right end of that.
   */
  #foundCorner(layout: BoardLayout): HeldHandInput["corner"] {
    const { gameSize } = this.scale;
    const { hand } = layout.zones;
    const phone = isPhoneSetup({ x: 0, y: 0, width: gameSize.width, height: gameSize.height });
    const anchor = this.#tableAsk?.hand?.found && !phone ? this.askBoxAnchor() : null;
    if (!anchor || !hand) return undefined;
    const { corner } = anchor;
    const right = { ...corner, x: corner.x + corner.width, width: 0 };
    const { x, width, bottom } = askedFrame(
      layout.smallScreen || anchor.foot ? { ...anchor, foot: false, corner: right } : anchor,
      gameSize,
    );
    return { x, width, bottom, floor: hand.y - 12 };
  }

  /** The decision's focus moved: a glyph on the hand held large may show or hide with it. */
  askFocusMoved(): void {
    this.#hints.refresh();
  }

  /** Whether the hand on show can ask `ask`: every card offered is in it, face up, or pays from where it is in play. */
  #handAsks(ask: TableAsk, model: BoardModel): boolean {
    if (ask.hand?.found) return true;
    if (!ask.hand || model.handHidden) return false;
    const shown = new Set(model.hand.map((card) => card.instanceId));
    for (const source of ask.hand.payment?.tableSources ?? []) shown.add(source.instanceId);
    return ask.cards.every((id) => shown.has(id));
  }

  /** Whether the decision `key` names is still to be made: the engine's, or a cost of a play under way. */
  #asksStill(key: string): boolean {
    const pending =
      appSession().store.state.game?.pendingChoice ??
      this.#controller.inPlayCostDecision() ??
      this.#controller.searchedDecision()?.choice ??
      null;
    return pending !== null && choiceSheetKey(pending) === key;
  }

  /**
   * Where the box that asks beside the asking card stands (#659): on a table of loose cards, its prompt box above the
   * hand, or across a phone's foot. Null on any other table, and in a replay.
   */
  askBoxAnchor(): AskedAnchor | null {
    const layout = this.#layout;
    // The table as drawn: a second villain still on it has his part of the side.
    const model = this.#drawnModel ?? this.#model;
    if (!layout?.askedCorner || !model || this.#replay) return null;
    return {
      ...layout.askedCorner,
      top: this.titleBarBottom(),
      keepClear: layout.questionKeepClear ?? null,
      formsTop: highestOverDrawn(layout.sides, model),
    };
  }

  /**
   * Puts a decision on a phone's own table, its cards lit and its words in the box at the foot; false when they do not
   * fit there, and the decision sheet asks. With no `ask`, the decision `key` names is the sheet's.
   */
  askOnTable(key: string, ask: TableAsk | null): boolean {
    const shown = this.#askShown === "table";
    this.#tableAsk = null;
    const lifts = ask?.hand?.lift !== undefined;
    // A pick among cards in play is asked on any table of loose cards, the wide ones included (#659).
    const picks = ask !== null && (ask.hand ? ask.hand.payment !== undefined : ask.panel !== null);
    if (!ask || !(this.takesTableAsk(key, lifts) || (picks && this.takesPickAsk(key)))) {
      this.#askRefused = key;
      if (shown) this.#draw();
      // Any other table offers it by itself, after each draw.
      else if (this.#layout?.targetFoot) this.#offerPlaySheet();
      return false;
    }
    this.#askRefused = null;
    this.#tableAsk = ask;
    // Refused, a new ask goes back to its caller here, never to the one before it.
    this.#askShown = null;
    if (!this.#draw()) {
      // Asked again once the cards are at rest (`#afterMotion`): until then no popup is to open for it.
      this.#askShown = "table";
      return true;
    }
    const up = this.#tableAsk === ask && this.#tableAskUp();
    if (!up) this.#noRoomFor = this.#askRoom(key, lifts);
    return up;
  }

  /**
   * Whether `askOnTable` is worth asking, where this decision has not failed to fit before: a small screen's table, or
   * with `lifts` (the hand held large) any table of loose cards.
   */
  takesTableAsk(key: string, lifts = false): boolean {
    const layout = this.#layout;
    const room = lifts ? layout?.looseCards === true && layout.zones.hand !== null : layout?.targetFoot !== undefined;
    return room && !this.#replay && this.#noRoomFor !== this.#askRoom(key, lifts);
  }

  /** Whether a pick among cards in play can be asked at a wide table's own prompt box. */
  takesPickAsk(key: string): boolean {
    const layout = this.#layout;
    const room = layout?.looseCards === true && layout.prompt !== undefined;
    return room && !this.#replay && this.#noRoomFor !== this.#askRoom(key, false);
  }

  /** Where the table's question pictures the card that asks; null with none. */
  askerRect(): Rect | null {
    return this.#askShown === "table" ? this.#frame.askerRect : null;
  }

  /** A decision and the room the table has for it. */
  #askRoom(key: string, lifts: boolean): string {
    const room = lifts
      ? [this.#layout?.viewport, this.#layout?.zones.hand]
      : (this.#layout?.targetFoot ?? this.#layout?.prompt);
    return `${key} ${JSON.stringify(room)}`;
  }

  /**
   * The decision sheet asks in its yellow box beside the asking card, or no longer does (null): the table under it
   * stays the player's to read, with that card ringed and the hand set back. Told every frame, so the table lets go of
   * a box that is hidden and takes up one that is back.
   */
  boxAsks(asked: BoxAsk | null): void {
    const before = this.#boxAsk;
    if (asked === before) return;
    // One already answered is only on its way out.
    const ask = asked && this.#asksStill(asked.key) ? asked : null;
    this.#boxAsk = ask;
    if (JSON.stringify(before) === JSON.stringify(ask)) return;
    if (!this.sys.isActive()) return;
    this.#draw();
    // On a table that scrolls (large cards) the asking card comes into view as its question does: once, so a box that
    // was hidden for a moment does not take back a scroll of the player's.
    if (!ask || ask.key === this.#boxRevealed) return;
    this.#boxRevealed = ask.key;
    const layout = this.#layout;
    const { source } = ask;
    const rect = source ? this.#cardRect(source) : undefined;
    if (layout && source && rect && this.#outOfWindow(source))
      this.#scrollTableTo(revealScroll(layout.scrollY, rect, layout.tableWindow, layout.maxScroll));
  }

  /** Whether the table's own question is up, read after a draw. */
  #tableAskUp(): boolean {
    return this.#askShown === "table";
  }

  /** The table is shown for itself while the decision waits (Peek, the log): its question comes off. */
  dropTableAsk(): void {
    if (!this.#tableAsk) return;
    this.#tableAsk = null;
    if (this.#tableAskUp() && this.sys.isActive()) this.#draw();
  }

  /** A phase band is crossing the table, the round's or the villain phase's own: cards set flying wait for it. */
  phaseBandShowing(): boolean {
    return this.#motion.bandShowing() || (this.#villainMotion?.bannerUp ?? false);
  }

  /** The foot of the table's title bar: a screen over the table keeps below it. */
  titleBarBottom(): number {
    const chrome = this.#layout?.zones.chrome;
    return chrome ? chrome.y + chrome.height : 0;
  }

  /** Where a card was last drawn and everything drawn of it, for a screen that takes it off the table for a moment. */
  drawnCard(id: InstanceId): { rect: Rect | null; parts: readonly Phaser.GameObjects.GameObject[] } {
    const { characterCards, hitRects, cardArt: parts } = this.#frame;
    return { rect: characterCards.get(id)?.out ?? hitRects.get(id) ?? null, parts: parts.get(id) ?? [] };
  }

  /** The window the cards held large scroll in; null with nothing scrolled out of sight. */
  heldRow(): Rect | null {
    return this.#liftRow;
  }

  /** Where an offered card is now, the hidden part of a half-hidden one included. */
  askedCardRect(id: InstanceId): Rect | null {
    if (this.#askShown !== "table") return null;
    // One that pays from a tile beside the hand is pressed there, not where it lies on the table.
    const paying = this.#tableAsk?.hand?.payment?.sources.find((source) => source.instanceId === id);
    const tile = paying && this.#frame.focusRects.get(`payment:${paying.optionId}`);
    return tile ?? this.#phoneTargetPlace(id)?.full ?? null;
  }

  /**
   * The hand steps back while a question is not about it: the yellow box's, or a pick among the cards on a table of
   * loose cards. The card that asks keeps its place.
   */
  #handAside(model: BoardModel, looseCards: boolean): BoardDrawContext["handAside"] {
    const { selection } = this.#controller;
    const action = selection.kind === "targeting" ? selection.action.action : null;
    const played = action?.kind === "playCard" ? action.instanceId : null;
    return handAsideOf({
      box: this.#askShown === "box" ? { source: this.#boxAsk?.source ?? null } : null,
      looseCards,
      hand: model.hand.map((card) => card.instanceId),
      asked: this.#askedTargets(),
      byHand: this.#tableAsk?.hand !== undefined && !this.#tableAsk.hand.found,
      asker: this.#tableAsk ? (this.#tableAsk.panel?.source.instanceId ?? null) : played,
    });
  }

  /** The cards asked for on the table now, by a play of the player's or by the engine. */
  #askedTargets(): readonly InstanceId[] {
    if (this.#tableAsk) return this.#tableAsk.cards;
    const selection = this.#controller.selection;
    if (selection.kind === "choosingSource") return selection.sources.map((source) => source.instanceId);
    return selection.kind === "targeting" ? selection.action.targets : [];
  }

  /**
   * The focused card, for the rows that bring it into view. Not one of the hand while the table is what is asked: it
   * would stand raised over the cards to pick from.
   */
  #cardInFocus(model: BoardModel): InstanceId | null {
    const focused = this.#focusedCard();
    const asksTable = this.#tableAsk
      ? !this.#tableAsk.hand || this.#tableAsk.hand.found !== undefined
      : this.#layout?.targetFoot !== undefined && this.#picksCharacter();
    return asksTable && model.hand.some((card) => card.instanceId === focused) ? null : focused;
  }

  /** Whether a question is up, or a play half made, which may stand over the row of basic powers. */
  #asking(): boolean {
    const asked = this.#tableAsk ?? this.#boxAsk ?? this.#frame.formBox;
    return asked !== null || this.#controller.selection.kind !== "idle";
  }

  /** A pick among cards on the table: a target, or on a phone who attacks or thwarts. */
  #picksCharacter(): boolean {
    const { kind } = this.#controller.selection;
    return kind === "targeting" || (kind === "choosingSource" && this.#layout?.targetFoot !== undefined);
  }

  /** The card a tap on `id`, drawn over `host`, answers for (`tapAnswersFor`, or the engine's own offer). */
  #tapAnswers(id: InstanceId, host: InstanceId | undefined): InstanceId {
    if (this.#tableAsk) return askedCard(this.#askedTargets(), id, host) ?? id;
    return host ? tapAnswersFor(this.#controller.selection, id, host) : id;
  }

  /** Whether the table is scrolled so that this card is not all in its window. */
  #outOfWindow(id: InstanceId): boolean {
    const layout = this.#layout;
    const rect = this.#cardRect(id);
    return layout !== null && layout.maxScroll > 0 && rect !== undefined && !fullyInWindow(rect, layout.tableWindow);
  }

  #phoneTargetPlace(id: InstanceId): PhoneTargetPlace | undefined {
    const shown = this.#cardRect(id);
    // A whole side's hover grows from a card of its middle: the side itself is what has to be in view.
    const full = this.#frame.sideShapes.has(id) ? shown : (this.#frame.hoverSizeRects.get(id) ?? shown);
    if (!full) return undefined;
    return { full, inView: shown !== undefined && shown.width >= full.width - 2 && !this.#outOfWindow(id) };
  }

  /**
   * A target whose outcome is not seen yet, only partly in view or looking like another: a finger's press brings it in
   * and has the box say it, and the next one picks it.
   */
  #readsBeforePick(id: InstanceId): boolean {
    if (inputDevice().mode !== "touch") return false;
    const moved = this.revealAsked(id);
    return (this.#tableReadFirst.has(id) && this.#readAsked(id)) || moved;
  }

  /** Has the box say what `id` is and takes; false when it does already. */
  #readAsked(id: InstanceId): boolean {
    if (!this.#tableTargets || this.#targetingHoverId === id) return false;
    this.#targetingHoverId = id;
    this.#scrollDirty = true;
    return true;
  }

  /** Scrolls an offered card that is only partly in view all the way in; false when there was nothing to do. */
  revealAsked(id: InstanceId): boolean {
    const layout = this.#layout;
    if (this.#askShown === "table" && this.#tableAsk?.hand?.lift) {
      const slot = this.#cardRect(id);
      if (slot && this.#liftScroll.canScroll) this.#liftScroll.scrollIntoView(slot);
      return false;
    }
    if (this.#askShown === "table" && this.#tableAsk?.hand) {
      const inHand = !this.#tableAsk.hand.payment?.tableSources.some((source) => source.instanceId === id);
      const slot = inHand ? this.#cardRect(id) : undefined;
      if (slot) this.#hand.scrollIntoView(slot);
      return false;
    }
    const tableAsks = layout?.targetFoot !== undefined || (layout?.looseCards === true && this.#tableAsk !== null);
    if (!layout || !tableAsks || !this.#tableTargets || !this.#askedTargets().includes(id)) return false;
    // The decision scene's focus is on it, moved there by keys or a pad.
    if (this.#tableAsk && this.#tableReadFirst.size > 0 && inputDevice().mode !== "touch") this.#readAsked(id);
    if (this.#phoneTargetPlace(id)?.inView !== false) return false;
    const rect = this.#cardRect(id);
    if (rect && this.#outOfWindow(id)) {
      const next = clampScroll(
        revealScroll(layout.scrollY, rect, layout.tableWindow, layout.maxScroll),
        layout.maxScroll,
      );
      if (next === layout.scrollY) return false;
      this.#scrollTableTo(next);
      return true;
    }
    if (this.#scrollRowOf(id)?.revealCard(id) !== true) return false;
    this.#scrollDirty = true;
    return true;
  }

  /** A target question's prompt box, sized for everything it may say; null when the panel is to ask it. */
  #planTableTargets(ctx: BoardDrawContext, box: Rect, height: number): TableTargetPlan | null {
    const selection = this.#controller.selection;
    const ask = this.#tableAsk;
    const anchor = this.askBoxAnchor();
    // With the asking card pictured, the box keeps clear of what the one beside a card does.
    const pictured = anchor && !anchor.foot ? pickCorner(anchor, this.scale.gameSize) : null;
    if (ask) {
      if (!ask.panel || !pictured) return null;
      return planTableTargeting(ctx, pictured.corner, pictured.cap, ask.panel, ask.question, {
        buttons: ask.buttons,
        asker: askerPicture(ctx, ask.panel.source, ASKER_SIZE.wide.width),
      });
    }
    if (selection.kind !== "targeting") return null;
    const panel = this.#controller.targetingPanel();
    if (!panel) return null;
    if (pictured && !basicPowerOf(selection.action))
      return planTableTargeting(ctx, pictured.corner, pictured.cap, panel, selection.prompt, {
        asker: askerPicture(ctx, panel.source, ASKER_SIZE.wide.width),
      });
    const cap = Math.max(box.height, Math.round(height * 0.36));
    return planTableTargeting(ctx, box, cap, panel, selection.prompt);
  }

  /** The targets picked on the table, under a layout's prompt box; false when this question needs the panel. */
  #drawTableTargetingIfShown(ctx: BoardDrawContext, viewport: Rect, top: number, planned: TableTargetPlan): boolean {
    const ids = this.#askedTargets();
    if (ids.length === 0) return false;
    const byFinger = inputDevice().mode === "touch" && planned.tags === undefined;
    const plan = byFinger ? withOutcomesShown(ctx, planned, (id) => this.#cardRect(id)) : planned;
    // Takes down a choice sheet an earlier question of this play put up.
    if (!this.#tableAsk) this.#syncLocalChoice();
    const covered = (id: InstanceId): boolean => {
      const rect = this.#cardRect(id);
      return rect !== undefined && mostlyUnder(rect, plan.rect);
    };
    const onTable = picksOnTable({
      hasPromptBox: true,
      kind: "targeting",
      inputMode: inputDevice().mode,
      outcomesShown: plan.tags !== undefined,
      targets: ids,
      pressableOnTable: (id) => this.#pressAnswers.has(id) && this.#cardRect(id) !== undefined && !covered(id),
      inScrollingRow: (id) => this.#scrollRowOf(id) !== null && !covered(id),
    });
    if (!onTable) return false;
    const { panel } = plan;
    const targets = panel.options.map((option) => option.instanceId);
    this.#tablePointable = [...targets, ...(panel.refusals ?? []).map((entry) => entry.instanceId)];
    this.#tableReadFirst = plan.readFirst ?? new Set();
    const key = `${panel.source.instanceId}:${targets.join(",")}`;
    if (key !== this.#tableQuestion) {
      this.#tableQuestion = key;
      this.#targetingHoverId = null;
      // A card the player can see now: drawn, and not scrolled out of the table's window.
      const seen = (id: InstanceId): boolean => {
        const rect = this.#cardRect(id);
        const scroll = this.#layout;
        return rect !== undefined && (!scroll || scroll.maxScroll <= 0 || fullyInWindow(rect, scroll.tableWindow));
      };
      const first = targets.find(seen) ?? targets[0]!;
      // Nothing to pick in view: a scrolling row brings the first one in (a scrolling table, `#revealTargets`).
      if (!targets.some((id) => this.#cardRect(id))) {
        this.#scrollRowOf(first)?.revealCard(first);
        this.#scrollDirty = true;
      }
      const mode = inputDevice().mode;
      // The engine's question is walked by the decision scene, which has the keys and the pad.
      if (!this.#tableAsk && (mode === "keyboard" || mode === "pad")) {
        const focus = this.#focus;
        const held = focus?.kind === "card" && targets.includes(focus.instanceId) && seen(focus.instanceId);
        // A pad always starts on a target. A mouse counts as the keyboard's side, so with nothing focused there is no
        // ring until the first key.
        if (!held && (mode === "pad" || focus !== null)) {
          this.#focus = { kind: "card", instanceId: first };
          // An enemy takes the second of two quick presses, as it always has; who attacks is a question of its own.
          if (this.#controller.selection.kind !== "targeting") this.#questionRing.moved(this.#focus, Date.now());
        }
      }
    }
    const focused = !this.#tableAsk && this.#focus?.kind === "card" ? this.#focus.instanceId : null;
    const hovered = this.#targetingHoverId;
    const active =
      hovered !== null && this.#tablePointable.includes(hovered)
        ? hovered
        : focused !== null && targets.includes(focused)
          ? focused
          : null;
    const selection = this.#controller.selection;
    // A card with its outcome written on it needs no arrow to say it; nor is an event's own question a basic power.
    const power = this.#tableAsk || plan.tags || selection.kind !== "targeting" ? null : basicPowerOf(selection.action);
    this.#tableTargets = drawTableTargeting(
      ctx,
      { x: viewport.x, y: top, width: viewport.width, height: viewport.height - top },
      plan,
      active,
      (id) => this.#cardRect(id),
      (id) => this.#shownRect(id),
      power && { power, room: this.#labelRoom() },
    );
    return true;
  }

  /**
   * While the table asks for a target, or for who acts, what the hover popover stays off: every card that can be
   * chosen, the words on the arrow and the question's box. Loose cards only.
   */
  #targetsToKeepInSight(): readonly Rect[] {
    const whoActs = this.#controller.selection.kind === "choosingSource" && !this.#targetingPanelUp;
    if (!this.#layout?.looseCards || !(this.#tableTargets || whoActs)) return [];
    const cards = this.#askedTargets().map((id) => this.#shownRect(id));
    return [...cards, this.#tableTargets?.label(), this.#frame.promptBox].filter((rect) => !!rect);
  }

  /** Pointing at or pressing a card while the table asks for a target: the box says what it would do, or why not. */
  #pointAtTarget(pointer: Phaser.Input.Pointer): void {
    if (!this.#tableTargets || pointer.wasTouch) return;
    const cards = this.#tablePointable.flatMap((id): [InstanceId, Rect][] => {
      const rect = this.#cardRect(id);
      return rect ? [[id, rect]] : [];
    });
    const box = this.#frame.promptBox;
    // Over the box the last answer stays, to be read on the way to Cancel.
    if (box && cardUnder(pointer, [["box" as InstanceId, box]]) !== null) return;
    this.#targetingHover.setHovered(cardUnder(pointer, cards));
  }

  /**
   * Puts the controller's own pick of cards (an in-play cost, or a card off the board on a table of loose cards) on the
   * choice screen while it asks one, and takes it off once it doesn't. True while it is up.
   */
  #syncLocalChoice(): boolean {
    const searched = this.#replay || this.#searchedSheet() ? null : this.#controller.searchedDecision();
    const current = localChoice();
    if (searched) {
      if (current?.choice.choiceId === searched.choice.choiceId) return true;
      setLocalChoice({
        ...searched,
        namesCard: true,
        outcome: () => null,
        canConfirm: (ids) => ids.length === 1,
        answer: async ([id]) => id !== undefined && (await this.#controller.answerSearched(id as InstanceId)),
        backOut: () => this.#controller.cancel(),
      });
      this.#syncChoiceOverlay(appSession().store.state);
      return true;
    }
    const decision = this.#replay ? null : this.#controller.inPlayCostDecision();
    if (!decision) {
      if (current) {
        setLocalChoice(null);
        this.#syncChoiceOverlay(appSession().store.state);
      }
      return false;
    }
    if (current?.choice.choiceId !== decision.choiceId) {
      const view = this.#controller.inPlayCostViewFor([]);
      const many = decision.maxSelections > 1;
      setLocalChoice({
        choice: decision,
        title: view ? inPlayCostTitle(view.slot, view.step, many) : t("choice.title.costChoose"),
        namesCard: false,
        note: (ids) => {
          const now = this.#controller.inPlayCostViewFor(ids);
          if (!now) return null;
          const parts = [now.preview, now.canConfirm ? null : now.reason].filter((part) => part);
          return parts.length > 0 ? parts.join(" · ") : null;
        },
        // Only the last card to pick settles the amount: a total without the others would be wrong.
        outcome: (id) => {
          const now = this.#controller.inPlayCostViewFor([id]);
          return now && now.step.index + 1 >= now.step.total ? now.preview : null;
        },
        canConfirm: (ids) => this.#controller.inPlayCostViewFor(ids)?.canConfirm ?? false,
        answer: (ids) => this.#controller.answerInPlayCost(ids),
        backOut: () => this.#controller.cancel(),
      });
      this.#syncChoiceOverlay(appSession().store.state);
    }
    return true;
  }

  /** The table on screen is one of loose cards, whose docked villain phase has its own step panel. */
  looseCardsShown(): boolean {
    return this.#layout?.looseCards === true;
  }

  /** The step panel's answers that are cards on this table: ringed here, and pressed on the card itself. */
  #villainMarks: readonly VillainCardMark[] = [];
  #villainMarkObjects: Phaser.GameObjects.GameObject[] = [];
  /** A sheet over the table: the marks wait under it, as the target rings' token does. */
  #villainMarksCovered = false;

  setVillainMarks(marks: readonly VillainCardMark[]): void {
    if (marks.length === 0 && this.#villainMarks.length === 0) return;
    this.#villainMarks = marks;
    this.#drawVillainMarks();
  }

  /** Where the marks stand now: they follow a scrolled row, and a card scrolled out of its window has none. */
  #drawVillainMarks(): void {
    for (const object of this.#villainMarkObjects) object.destroy();
    const marks = this.#villainMarksCovered ? [] : this.#villainMarks;
    // The hand runs under a dock along the foot, and past the foot of the screen: no words go with it.
    const dock = marks.length > 0 ? this.villainDockRects()?.panel : null;
    const foot = dock && dock.x <= 0 && dock.y > 0 ? dock.y : this.scale.gameSize.height;
    this.#villainMarkObjects = marks.flatMap((mark) => {
      const rect = this.tableCardRect(mark.instanceId);
      // A sliver of a card at a row's edge has no room for a mark: it shows once the row is scrolled to it.
      const shape = this.#frame.sideShapes.get(mark.instanceId);
      const written = this.#frame.sideStackTops.get(mark.instanceId);
      const side = rect && shape && written !== undefined ? sideMarkPlace(rect, shape, written) : null;
      return rect && (side || rect.width >= rect.height * 0.45)
        ? drawTableMark(
            this,
            rect,
            mark.label,
            mark.selected,
            foot,
            side,
            this.#frame.tagRooms.get(mark.instanceId),
            this.#frame.handBoxes.has(mark.instanceId),
          )
        : [];
    });
  }

  /** Pulsing rings on the valid targets while a target is being chosen. */
  /**
   * Where a card is on the table this draw: its own tile, or, for an attachment (Encased in Ice is a target of attacks),
   * the chip that stands for it on its host. Rings and damage numbers go here.
   */
  #cardRect(id: InstanceId): Rect | undefined {
    return this.#frame.hitRects.get(id) ?? this.#frame.focusRects.get(focusKey({ kind: "card", instanceId: id }));
  }

  /**
   * Where a table card is on screen this draw, for a scene over the Board to point at (the boost spotlight's flight to
   * the enemy's ATK or the main scheme, #1388): its `stat` badge when one is asked for and drawn. Null when the card is
   * not drawn (another tab on a phone) or is scrolled out of the table's window.
   */
  tableCardRect(id: InstanceId, stat?: "ATK" | "SCH"): Rect | null {
    const rect = this.#cardRect(id);
    if (!rect || this.#hiddenByScroll(id, rect)) return null;
    return (stat ? this.#frame.statRects.get(`${id}:${stat}`) : undefined) ?? rect;
  }

  /**
   * Where the encounter deck, or a seat's pile of facedown dealt encounter cards, is on screen this draw: where the
   * encounter card spotlight (#1531) flies a card out of. Null when it has no place; an empty dealt pile may have one.
   */
  tablePileRect(pile: "encounterDeck" | "dealt", playerId?: PlayerId): Rect | null {
    return this.#frame.pileRects.get(pile === "dealt" ? pileKey("dealt", playerId) : pileKey("encounterDeck")) ?? null;
  }

  #drawTargetRings(): void {
    for (const ring of this.#targetRings) {
      ring.destroy();
      const at = this.#frame.rings.indexOf(ring);
      if (at >= 0) this.#frame.rings.splice(at, 1);
    }
    this.#targetRings = [];
    this.#tableTargets?.place();
    if (this.#askShown === "table") this.#tableAsk?.moved();
    this.#drawAskerRing();
    const reduced = appSession().settings.reducedMotion;
    // A hand question lights its own cards.
    for (const target of this.#tableAsk?.hand ? [] : this.#askedTargets()) {
      // Over the targeting panel a target's ring goes on its tile, and only on the part of it on screen: a tile scrolled
      // out of the list keeps a focus stop past the list's edge, which is no place for a ring (PR #992).
      const found = this.#targetingPanelUp ? this.#frame.hitRects.get(target) : this.#cardRect(target);
      if (!found || this.#onButton.has(found)) continue;
      const rect = this.#tableTargets ? aboveBox(found, this.#frame.promptBox) : found;
      if (!rect) continue;
      // A target scrolled under the chrome or the hand has no ring: it would be drawn over them.
      if (this.#hiddenByScroll(target, rect)) continue;
      // A layout that asks on the table lights its answers gold, as the drawings do; the panel's tiles keep their red.
      // The one of several alike that the box is saying looks like a focused card: a finger leaves no ring of its own.
      const read = this.#tableTargets !== null && this.#tableReadFirst.has(target) && this.#targetingHoverId === target;
      const ring = new McSelectionRing(this, this.#tableTargets && !read ? signal.caution.hex : undefined, read);
      ring.show(rect, read ? "static" : "pulse", reduced);
      this.#frame.rings.push(ring);
      this.#targetRings.push(ring);
    }
  }

  /** The card the yellow box asks for, ringed gold where the table shows it. */
  #drawAskerRing(): void {
    const source = this.#askShown === "box" ? this.#boxAsk?.source : null;
    const rect = source ? this.#cardRect(source) : null;
    if (!source || !rect || this.#hiddenByScroll(source, rect)) return;
    const ring = new McSelectionRing(this, signal.caution.hex);
    ring.show(rect, "static", appSession().settings.reducedMotion);
    this.#frame.rings.push(ring);
    this.#targetRings.push(ring);
  }

  /** The schemes column or the play area row scrolled without a redraw: the rings that follow its cards follow them. */
  #refreshRings(): void {
    this.#drawVillainMarks();
    this.#drawTargetRings();
    this.#seatHiddenSources();
    this.#drawFocusRing();
    this.#aim?.render();
    this.#pull?.render();
  }

  /**
   * A new turn on the board (the board's first state, the next hero's turn, the next round): focus goes back to the first
   * card in that player's hand, far left, or nowhere when that card isn't a stop (`view/focus.ts#turnStartFocus`).
   * Not for touch, which has no ring to move. Sets the focus only; the state's own redraw follows.
   */
  #focusTurnStart(key: string | null): void {
    // Keyed on the active player's turn (`turnKeyOf`), not the viewer: a pending choice or a seat tab moves that.
    if (key === null || key === this.#turnFocusKey) return;
    this.#turnFocusKey = key;
    if (inputDevice().mode === "touch" || this.#focusRegion !== "board") return;
    this.#focus = turnStartFocus(this.#model?.hand.map((card) => card.instanceId) ?? [], this.#controller.focusOrder());
    this.#questionRing.reset();
    // Read off the focus itself: the villain phase that has just ended still holds the board's, and the card would lift.
    this.#handResting = this.#focus?.kind === "card" ? this.#focus.instanceId : null;
    this.#logFocused = false;
    this.#controller.setUndoFocus(false);
  }

  /** L3 / 5 and a press on the discard stop: the pile view, as a click on the pile opens it. */
  #openMyDiscard(): void {
    if (this.#model) this.#openPile(t("board.pile.discardPile"), this.#model.myDiscard);
  }

  /** What one `GamepadIntent` does, shared by the keyboard and gamepad bindings; `source` as in `IntentBinding`. */
  #actOnIntent(intent: GamepadIntent, source?: "key"): void {
    if (this.#shutHeldPeek()) return;
    // Escape, or any other key or button the table answers to, lets go of a card being dragged and does nothing else.
    if (this.#letGoOfDrag()) return;
    // While the table is changing layout a press only ends the change. Pause ends it too, and still opens: straight
    // away, since what Start presses first here (a payment's Confirm) is not to be pressed unseen.
    if (this.#swap.press()) {
      if (intent !== "pause") return;
      appSession().store.cancelSeatTake();
      return this.#openPause();
    }
    // Likewise while the first turn is stamped on the table.
    if (this.#motion.skipOpening() && intent !== "pause") return;
    // A held stick ends a card's motion too. A decision or Game Over it was holding opens, and takes the press.
    if (this.#motion.loose.finish() && (this.#choiceOpen || this.#toGameOver)) return;
    // A seat take still waiting on the host (#1079 review): Back cancels it (and does nothing else), and any other press
    // that acts on the table drops it, so the seat never switches under a menu or a pick begun meanwhile. The table's
    // own keys, the hold layers and a direct pick drop it where they are handled.
    const store = appSession().store;
    if (store.seatTakePending && directionOf(intent) === null) {
      store.cancelSeatTake();
      if (intent === "cancel") return;
    }
    if (this.#replay) {
      // Looking around a paused replay (#735): moving and reading pass, acting is dropped, and backing out returns to
      // the bar, once nothing on the table (the log) is still open to back out of first.
      const route = replayInspectRoute(intent);
      if (route === "drop") return;
      if (route === "leave") {
        if (intent === "cancel" && (this.#logFocused || this.#logOpen)) {
          this.toggleLog();
          return;
        }
        this.#stopLookingAround();
        return;
      }
    }
    const inWholeLog = this.logCoversTable();
    if (inWholeLog && !WHOLE_LOG_INTENTS.has(intent)) return;
    if (inWholeLog && !this.#logFocused) {
      this.#logFocused = true;
      this.#drawFocusRing();
    }
    switch (intent) {
      case "next":
        if (this.#focusRegion === "guide") this.#moveGuideFocus(1);
        else if (inWholeLog) this.#logPanel.moveCueRow(1);
        else this.#moveFocus(1);
        break;
      case "previous":
        if (this.#focusRegion === "guide") this.#moveGuideFocus(-1);
        else if (inWholeLog) this.#logPanel.moveCueRow(-1);
        else this.#moveFocus(-1);
        break;
      case "up":
      case "down":
      case "left":
      case "right":
        // The guide surface is a short list of its own controls: the arrows step it like Tab does.
        if (this.#focusRegion === "guide") this.#moveGuideFocus(linearIntent(intent) === "next" ? 1 : -1);
        // With the log focused, left and right step the marked card name (issue #1340); past either end they leave.
        else if (this.#logFocused && (intent === "left" || intent === "right")) {
          if (!this.#logPanel.moveCue(intent === "left" ? -1 : 1) && !inWholeLog) this.#moveFocusToward(intent);
        }
        // On the new tables' log, up and down step from row to row; past either end they leave.
        else if (this.#logFocused && this.#logPanel.moveCueRow(intent === "up" ? -1 : 1)) break;
        else if (!inWholeLog) this.#moveFocusToward(intent);
        break;
      case "activate":
        if (this.#focusRegion === "guide") this.#activateGuideFocus();
        // A replay's discard pile opens to read, as its click does; the read-only controller holds every other stop back.
        else if (this.#replay && this.#focus?.kind === "discard" && !this.#logFocused) this.#openMyDiscard();
        else if (this.#focus && !this.#logFocused) {
          // A doubled A is not for a stop the ring has moved to by itself.
          if (
            !this.#news.swallows(this.#focus, this.time.now) &&
            !this.#questionRing.swallows(this.#focus, Date.now(), source === "key")
          )
            this.#controller.activate(this.#focus);
        } else if (this.#focus === null && !this.#logFocused) this.#focusPrimary();
        // The log has no stop of its own: with its ring up, the press takes the "newer" chip when it is showing, else
        // opens the card name marked in view (issue #1340).
        else if (this.#logFocused) {
          this.#logPanel.pressCued();
        }
        break;
      case "inspect":
        this.#inspectFocus();
        break;
      case "undo":
        // The Undo button's own press (and Z): greyed with a reason, or a no-op, exactly as there.
        if (this.#actionBarLive()) void this.#controller.undo();
        break;
      case "endTurn":
        // The End turn button's own press, so its "You can still…" confirm and the guide gate apply unchanged.
        if (this.#actionBarLive()) this.#controller.activate({ kind: "basic", action: "endTurn" });
        break;
      case "pause":
        // With a mode bar's forward action on the table (Pay, Play it, Confirm), Start presses it; Pause is for the idle table.
        if (inWholeLog || !this.#pressPrimary()) this.#openPause();
        break;
      case "recap":
        this.openVillainReview();
        break;
      case "view":
        if (this.#focusRegion === "board") this.toggleLog(true);
        break;
      case "discard":
        // Read-only holds it back, except on a replay, where reading the pile is the point (#735).
        if (this.#focusRegion === "board" && (!this.#controller.readOnly || this.#replay)) this.#openMyDiscard();
        break;
      case "expand":
        // On the table R3 lists the cards left: the decision popups that Expand belongs to own the pad while up.
        if (this.#focusRegion === "board") {
          const first = deckLeftTabsOf(appSession().settings)[0];
          if (first) this.#openDeckLeft(first);
        }
        break;
      case "pageNext":
      case "pagePrevious": {
        const step = intent === "pageNext" ? 1 : -1;
        // The page keys read the mission card while the focus is on it; a pad has its right stick.
        if (source === "key" && this.#focus?.kind === "missionCard" && this.#missionCard?.shown)
          this.#missionCard.page(step);
        else this.#jumpZone(step);
        break;
      }
      case "toggleGuide":
        this.#toggleGuideFocus();
        break;
      case "cancel":
        // Escape/B always releases a guided-mode gate first (§3.10, guided mode G4c, "no one should ever feel
        // locked into a tutorial") — checked ahead of everything below, since a gated step can be open at the same
        // time as an ordinary selection (paying, targeting) and Escape's release must win over `cancel()`'s own
        // "back out of the mode" behavior, not queue behind it.
        if (this.#controller.releaseGuideGate()) {
          // The gate's own `onGateReleased` (guided mode G5c, `guide/guide-controller.ts#onGateReleased`) mutates
          // the guide controller's state synchronously but triggers no redraw of its own — unlike
          // `BoardController#cancel()` below, which always redraws itself. Without this, Escape would release the
          // gate and skip the lesson, but the stale panel/spotlight from the step just skipped would sit on
          // screen until some *other* input happened to redraw the board (found in browser verification).
          this.#draw();
          break;
        }
        // A zone/choice-anchored step never sets a board gate at all (nothing to release above), but §3.10
        // still promises Escape always works there too — see `BoardGuideMount.handleEscape`'s own doc comment.
        if (this.#guide?.handleEscape()) break;
        // Backing out of the log comes before Pause, like backing out of any other mode.
        if (this.#logFocused || (this.#logOpen && this.#controller.selection.kind === "idle")) {
          this.toggleLog();
          break;
        }
        // The mission card and a story line close on Escape, ahead of the tip waiting behind it. A mode, a press still
        // waiting for its targets and a look at a teammate are backed out of first.
        if (this.#storyTakesEscape() && (this.#missionCard?.close() || this.#story?.handleEscape())) break;
        // A visible tip toast dismisses on Escape, like its own "Got it" (guided mode G10e).
        if (this.#tip?.handleEscape()) break;
        // Escape/B backs out of a mode first, same as everywhere else in this
        // app; with no mode open, it's the keyboard/pad route to Pause
        // (docs/phase4-screen-gaps.md §3 "W4": "Escape when no mode/overlay is
        // open"). `binding.blocked()` already keeps this from firing while an
        // overlay owns input, so reaching here means the board itself is idle.
        if (this.#controller.selection.kind !== "idle") {
          this.#questionRing.backingOut();
          this.#controller.cancel();
        }
        // An Attack or Thwart pressed while its targets load is a mode too: Escape takes it back (#1365).
        else if (this.#controller.dropQueuedPress()) this.#draw();
        // A fanned-out group folds first.
        else if (this.#groupOut() && this.#stacks.close()) break;
        // Looking at a teammate's side (the team rail's View): back to the seat that acts.
        else if (appSession().store.state.peekSeat !== null) appSession().store.endSeatPeek();
        else this.#openPause();
        break;
    }
  }

  /**
   * A with nothing focused (the card was picked with the mouse, then the pad picked up): the ring lands on the mode bar's
   * forward button (Pay, Play it, Approve), so the next A presses it. A never commits on its own from no focus, as on the
   * confirm sheets; Start still presses it at once.
   */
  #focusPrimary(): void {
    const index = this.#frame.barStops.findIndex((stop) => stop.primary && stop.enabled);
    if (index >= 0) this.#setFocus({ kind: "bar", index });
    // Nothing is ready to press: a controller picked up with a question open gets its ring (`#focusInstead`).
    else {
      const start = this.#focusInstead(null);
      if (start) this.#setFocus(start);
    }
  }

  /**
   * Start / Menu (and the keyboard's Confirm key) while a decision is open: presses the bar's forward button (Pay, Play
   * it, Approve, Confirm), or the targeting panel's Confirm. False when there is nothing ready to press (no decision
   * open, or its forward button is greyed), so Start opens Pause.
   */
  #pressPrimary(): boolean {
    // The searched list's sheet: its Confirm, once a card is picked. Nothing under the sheet is pressed.
    const searched = this.#searchedSheet();
    if (searched) {
      if (!searched.chosen) return false;
      void this.#controller.confirmSearched();
      return true;
    }
    // A greyed forward button (Pay before the cost is met) leaves Start to open Pause, as on an idle table.
    const confirmReady = this.#controller.targetingPanel()?.multi?.canConfirm ?? false;
    const press = primaryPressOf(this.#controller.selection.kind, this.#frame.barStops, confirmReady);
    if (press === null) return false;
    if (press.kind === "bar") this.#frame.barStops[press.index]!.press();
    else void this.#controller.confirmPick();
    return true;
  }

  /**
   * True while the action bar's buttons are on the table to press: no villain phase replay is holding the table, the seat
   * is still in the game and it is the active hero's own turn (`drawActionBar` draws them under exactly these conditions).
   */
  #actionBarLive(): boolean {
    return (
      this.#model !== null &&
      !this.#model.meOut &&
      this.#villainReplay === null &&
      appSession().store.state.offTurnSeat === null
    );
  }

  #tableCardsOf(model: BoardModel): TableCards {
    return tableCardsOf(model, this.looseCards ? ownCardStops(model) : []);
  }

  /** The cards each zone holds right now, for the zone jumps and the right stick (`view/board-zones.ts`). */
  #zoneMembers(): ZoneMembers | null {
    // The table as drawn: a card moved to another side of it (a campaign card) is jumped to where it lies.
    const model = this.#drawnModel ?? this.#model;
    if (!model) return null;
    const table = this.#tableCardsOf(model);
    return {
      hand: new Set(model.hand.map((card) => card.instanceId)),
      playArea: new Set(table.playArea),
      villain: new Set(table.villain),
      threat: new Set(table.threat),
      loose: this.#layout?.looseCards === true,
    };
  }

  /** LB / RB and [ / ]: focus lands on the first stop of the next (or previous) zone, switching the phone tab to it. */
  #jumpZone(step: 1 | -1): void {
    if (this.#focusRegion !== "board") return;
    const members = this.#zoneMembers();
    if (!members) return;
    // From the log, the jump starts over from the top (or bottom) of the table.
    const from = this.#logFocused ? null : this.#focus;
    // A phone draws only the tab it shows, so the other tab's cards count as drawn here: the jump switches to that tab.
    const onTable = (id: InstanceId): boolean => members.playArea.has(id) || members.villain.has(id);
    const stop = zoneJump(this.#controller.focusOrder(onTable), members, from, step);
    if (!stop) return;
    const tab = tabOfStop(stop, members);
    if (tab && this.#layout?.tabbed) this.switchToTab(tab);
    else if (tab && this.#layout?.smallScreen && this.#sidePanelOpen()) {
      // No tab to switch to, but the open log or mission card stands where the stop is.
      this.#shutLog();
      this.#missionCard?.close(false);
      this.#draw();
    }
    this.#setFocus(stop.target);
  }

  /**
   * The log's key, holding View, or a press of the title bar's line: opens the log or shuts it. Opened from a key or a
   * pad it takes focus, with the ring round it. Inside a villain phase the toggle is the phase's: it has the screen.
   */
  toggleLog(focus = false): void {
    const phase = this.#villainOverlay();
    if (phase) {
      phase.toggleLog();
      return;
    }
    if (!this.#model || (!this.#logOpen && this.logLocked())) return;
    this.#missionCard?.close(false);
    const shutting = this.#logOpen;
    if (shutting) this.#shutLog();
    else {
      this.#logOpen = true;
      this.#logFocused = focus;
    }
    this.#draw();
    // After the draw: a decision that stepped aside for this log may come back over the table (issue #1514).
    if (shutting) noteTableLogShut("control");
  }

  /** The right stick over the open log, from a decision sheet peeking beside it (its input holds the table's). */
  scrollLog(dy: number): void {
    if (this.#logOpen) this.#logPanel.onPadScroll(dy);
  }

  /**
   * Hero cards are out over the table for a pick of a player (`scenes/players-pick/`), while asked and while they fly
   * home: an open log keeps its place as the player's but draws no panel, which on a small screen is the whole table.
   */
  setLogUnderPick(holder: "asked" | "flying", on: boolean): void {
    const before = this.#logUnderPick.size > 0;
    if (on) this.#logUnderPick.add(holder);
    else this.#logUnderPick.delete(holder);
    if (before !== this.#logUnderPick.size > 0 && this.#logOpen && this.sys.isActive()) this.#draw();
  }

  /** Whether the open log's panel is on the table now (e2e hook). */
  tableLogDrawn(): boolean {
    return this.#logPanel.drawn();
  }

  /** Whether a log is up: the table's own, or the villain phase's over it. */
  logShown(): boolean {
    return this.#logOpen || this.#villainOverlay()?.logShown() === true;
  }

  /** Whether the table's own log is open (the villain phase's log view is the phase's). */
  tableLogOpen(): boolean {
    return this.#logOpen;
  }

  /**
   * A decision sheet peeking beside the open log has the controller (its input holds the table's), so the log's card
   * names are marked for it as they are for a focused log (issue #1516). Kept across the Board's draws, which reset the mark.
   */
  setDecisionLogCue(on: boolean): void {
    if (this.#decisionLogCue === on) return;
    this.#decisionLogCue = on;
    this.#logPanel.cueCards(on || this.#logFocused);
    // The table's ring and legend step aside for the marked log, and come back with the decision (`#placeFocusRing`).
    if (this.#model && this.scene.isActive()) this.#drawFocusRing();
  }

  /** Whether the open log marks a card name for a decision peeking beside it (none while no name is in view). */
  logCueShown(): boolean {
    return this.#logOpen && this.#logPanel.hasCue();
  }

  /** Left / right from a decision peeking beside the open log: the marked card name steps (true when it moved). */
  moveLogCue(step: 1 | -1): boolean {
    return this.#logOpen && this.#logPanel.moveCue(step);
  }

  /** Up / down from there, on the new tables' log: the mark steps to the row above or below (true when it moved). */
  moveLogCueRow(step: 1 | -1): boolean {
    return this.#logOpen && this.#logPanel.moveCueRow(step);
  }

  /**
   * Enter / A (`activate`) or Inspect / Y from a decision peeking beside the open log, as on a focused log: A takes the
   * "newer" chip while it shows, else opens the marked card name; Inspect only opens it. On the new tables A presses the
   * marked control, a row's undo included, and takes the chip when none is marked. False when nothing happened.
   */
  pressLogCue(activate: boolean): boolean {
    if (!this.#logOpen) return false;
    return activate ? this.#logPanel.pressCued() : this.#logPanel.inspectCued();
  }

  /** Over the whole table the log has every press until it is shut: nothing under it is played unseen. */
  logCoversTable(): boolean {
    return this.#logWhole && this.#focusRegion === "board";
  }

  /** A guided run keeps the log locked until "Threat & thwarting" (`view/log-gate-model.ts`). */
  logLocked(): boolean {
    return this.#guide?.logGate().locked === true;
  }

  /** The tab under the log is back (a tab press), or the villain phase has the screen. */
  #shutLog(): void {
    this.#logOpen = false;
    this.#logFocused = false;
  }

  /** The villain phase running over this table, or null. */
  #villainOverlay(): VillainPhaseOverlay | null {
    if (!this.scene.isActive(SCENES.villainPhase)) return null;
    return this.scene.get(SCENES.villainPhase) as VillainPhaseOverlay;
  }

  /** The villain phase toggled its log: the title bar's line says so. */
  refreshChrome(): void {
    this.#draw();
  }

  /** The log as the table has it, for the view the villain phase opens. */
  tableLog(): LogState {
    return this.#tableLog();
  }

  /** The log as the engine has it, ahead of a villain phase still being shown (`logWithShownBeats`). */
  liveLog(): LogState {
    return this.#log;
  }

  /** The table's log is waiting where the phase began, behind the rail (`#tableLog`). */
  logHeldBehindPhase(): boolean {
    return this.#tableLog() !== this.#log;
  }

  /**
   * The right stick: scrolls the log, the hand or play area row focus is in, a sideways push the play area row while it
   * is on screen, or else the table (`view/board-zones.ts`).
   */
  #scrollFocused(dx: number, dy: number): void {
    const members = this.#zoneMembers();
    if (!members) return;
    const cardHasStick =
      (this.#missionCard?.shown ?? false) && (!!this.#layout?.smallScreen || this.#focus?.kind === "missionCard");
    // Off screen on another tab, and under a panel that takes the table's place.
    const rowShown = this.#layout?.zones.playArea !== null;
    switch (
      scrollTargetOf(
        this.#logOpen || cardHasStick,
        this.#focus,
        members,
        {
          hand: this.#hand.canScroll,
          playArea: this.#playAreaScroll.row.canScroll,
          row:
            this.#focus?.kind === "card" &&
            this.#environmentScroll.has(this.#focus.instanceId) &&
            this.#environmentScroll.row.canScroll,
        },
        rowShown && Math.abs(dx) > Math.abs(dy),
      )
    ) {
      case "log":
        if (this.#logOpen) this.#logPanel.onPadScroll(dy);
        else this.#missionCard?.onPadScroll(dy);
        break;
      case "hand":
        this.#hand.padScroll(rowScrollOf(dx, dy));
        break;
      case "playArea":
        this.#playAreaScroll.row.padScroll(rowScrollOf(dx, dy));
        break;
      case "row":
        this.#environmentScroll.row.padScroll(rowScrollOf(dx, dy));
        break;
      case "table": {
        const layout = this.#layout;
        if (layout) this.#scrollTableTo(layout.scrollY + dy);
        break;
      }
    }
  }

  /**
   * The shortcuts that are not a pad intent too (`view/keyboard-intent.ts` over the table in `view/input-shortcuts.ts`,
   * by physical key for the keyboard hand in use): the basic actions press that button, Shift+Space / Shift+Enter End
   * turn, Ctrl+Z Undo, the zone jumps, the log, Team-Up, Evidence, and the numbered abilities; digits 1-3 answer a small
   * choice bar first. All held while `binding.blocked()`, and never while typing in a text field.
   */
  #bindBoardShortcuts(binding: IntentBinding): void {
    const firstDelivery = eventOnce();
    this.input.keyboard?.on("keydown", (event: KeyboardEvent) => {
      // Phaser replays a frame's queue on every key event, so a chord (Shift+Enter) arrives more than once.
      if (!firstDelivery(event)) return;
      // F1 to F4 are the team rail's seat keys (#1079): never the browser's Help or Find over the table, a popup or a replay.
      if (/^F[1-4]$/.test(event.code) && !event.ctrlKey && !event.altKey && !event.metaKey) event.preventDefault();
      if (binding.blocked() || inputOwnedElsewhere(this) || typingInTextField(event)) return;
      const hand = currentKeyboardHand();
      // Every key the table answers to here, the digits that answer a choice bar or pick a target included.
      const tableKey =
        boardKeyActionOf(event, hand) !== null ||
        choiceSlotOf(event, hand) !== null ||
        pickSlotOfDigit(event.code) !== null;
      if (tableKey && this.#pressTaken()) return void event.preventDefault();
      // A replay answers nothing and plays nothing: only the keys that read the table work while looking around it.
      if (this.#replay) {
        const reading = boardKeyActionOf(event, hand);
        if (!reading || !REPLAY_READING_KEYS.has(reading.kind)) return;
      }
      if (this.logCoversTable()) {
        const reading = boardKeyActionOf(event, hand)?.kind;
        if (reading !== "log" && reading !== "recap") return;
      }
      const slot = choiceSlotOf(event, hand);
      if (slot !== null && this.#answerChoiceBar(slot)) {
        event.preventDefault();
        return;
      }
      // The digits pick an open choice's candidates outright (who attacks, which target); never with a modifier held.
      const pickSlot = pickSlotOfDigit(event.code);
      if (
        pickSlot !== null &&
        !event.shiftKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !event.repeat &&
        this.#controller.pickIds() !== null
      ) {
        event.preventDefault();
        this.#pickSlot(pickSlot, KEY_PICK_SLOTS);
        return;
      }
      const shortcut = boardKeyActionOf(event, hand);
      if (!shortcut) return;
      // Any table key but another seat shortcut drops a seat take still waiting on the host (#1079 review).
      if (shortcut.kind !== "seatAct" && shortcut.kind !== "seatView") appSession().store.cancelSeatTake();
      switch (shortcut.kind) {
        case "basic":
          if (this.#actionBarLive()) this.#pressBasic(shortcut.action);
          break;
        case "endTurn":
          event.preventDefault();
          this.#actOnIntent("endTurn");
          break;
        case "confirm":
          event.preventDefault();
          this.#pressPrimary();
          break;
        case "undo":
          event.preventDefault();
          // The same press as LT + LB and the Undo button: greyed with its reason, or a no-op, exactly as there.
          this.#actOnIntent("undo");
          break;
        case "recap":
          this.#actOnIntent("recap");
          break;
        case "zone":
          // Past nine candidates the zone keys turn the page of picks instead of jumping zones.
          if (this.#pagePicks(shortcut.step, KEY_PICK_SLOTS)) break;
          this.#actOnIntent(shortcut.step > 0 ? "pageNext" : "pagePrevious");
          break;
        case "log":
          this.toggleLog(true);
          break;
        case "teamUp":
          // The keyboard route to the badge's click: the first active pair's panel.
          if (this.#teamUps.length > 0) this.#openTeamUpInfo(this.#teamUps[0]!);
          break;
        case "discard":
          this.#actOnIntent("discard");
          break;
        case "deckLeft":
          this.#actOnIntent("expand");
          break;
        case "evidence":
          // Baron Zemo's Evidence view, the keyboard route to the chrome's EVIDENCE button.
          if (this.#hasEvidence()) this.#openEvidence();
          break;
        case "tableView":
          this.#openTableView();
          break;
        case "ability":
          this.#useAbilityInSlot(shortcut.slot);
          break;
        case "seatView":
          this.#pressSeatShortcut({ kind: "view", seat: shortcut.seat });
          break;
        case "seatAct":
          this.#pressSeatShortcut({ kind: "act", seat: shortcut.seat });
          break;
      }
    });
  }

  /**
   * The team rail's View or Act on a seat, from LB / RB + a face button or F1-F4 / Shift+F1-F4 (#1079): one path for
   * both devices. The rule (`seatShortcutAllowed`) gives an open direct pick the press and keeps a replay read-only;
   * the button must be on the rail as drawn now, and the store checks the seat again when it acts.
   */
  #pressSeatShortcut(shortcut: SeatShortcut): void {
    if (
      !seatShortcutAllowed(shortcut, { pickOpen: this.#controller.pickIds() !== null, replay: this.#replay !== null })
    )
      return;
    const slot = shortcut.kind === "view" ? seatPeekSlot(shortcut.seat) : seatActSlot(shortcut.seat);
    if (slot === null) return;
    (shortcut.kind === "view" ? this.#frame.seatViews : this.#frame.seatActs).get(slot)?.();
  }

  /**
   * Digits 1-3 answer whichever small choice bar is open: "Which one?" (a played event with several usable Action
   * abilities), "Thwart with?" (THW or ATK against The Red House) or "Where does it go?" (an ally that may enter the
   * mission area as well as the player's own). True when a bar was open, so the digit is spent on it and is never also
   * an ability slot.
   */
  #answerChoiceBar(index: number): boolean {
    const ability = this.#controller.abilityChoice();
    if (ability) {
      const option = ability.options[index];
      if (option) void this.#controller.chooseEventAbility(option.abilityId);
      return true;
    }
    if (this.#controller.handUseChoice()) {
      void this.#controller.chooseHandUse(index);
      return true;
    }
    const thwart = this.#controller.thwartStatChoice();
    if (thwart) {
      const option = thwart.options[index];
      if (option) void this.#controller.chooseThwartStat(option.useAtk);
      return true;
    }
    const destination = this.#controller.destinationChoice();
    if (destination) {
      const option = destination.options[index];
      if (option) void this.#controller.chooseDestination(option);
      return true;
    }
    return false;
  }

  /**
   * The Nth usable ability on your cards in play, in focus-route order (`view/ability-slots.ts`, the ordering the pad's
   * RT layer shares). It goes through the same path as the Inspect sheet's ability button (targets, payment), and only
   * while the board is idle: a decision in progress owns the keys.
   */
  #useAbilityInSlot(slot: number, page = 0): void {
    const pick = abilityInSlot(this.#abilitySlots(), slot, page);
    if (pick) this.#controller.useAbilityById(pick.instanceId, pick.abilityId);
  }

  /** The usable abilities the numbered slots (and the pad's RT layer) pick from; none while a decision is in progress. */
  #abilitySlots(): readonly { readonly instanceId: InstanceId; readonly abilityId: AbilityId }[] {
    if (this.#controller.selection.kind !== "idle") return [];
    // A card scrolled out of the play area row still holds its slot: the pad's pages must not change as the row scrolls.
    return abilitySlotsOf(
      this.#controller.focusOrder((id) => this.#scrollRowOf(id) !== null),
      (id) =>
        this.#controller.usableAbilitiesFor(id).map((entry) => ({ instanceId: id, abilityId: entry.action.abilityId })),
    );
  }

  /**
   * LT / RT went down or up (`scenes/board/input.ts`): the hints move onto what the layer's buttons press, or back to the
   * base hints (`ui/glyph-hints.ts#setLayer`); the page starts over each hold.
   */
  #setPadLayer(layer: PadLayer | null): void {
    if (layer === this.#padLayer) return;
    this.#padLayer = layer;
    this.#layerPage = 0;
    this.#layerAssign = null;
    this.#syncPageWord();
    this.#hints.setLayer(layer);
    this.#revealLayerCard();
  }

  /**
   * Under RT on a row that scrolls (the phone's play area), brings the first card carrying one of the page's glyphs into
   * view, so the page never opens on glyphs the player cannot see. The row redraws itself when it moves.
   */
  #revealLayerCard(): void {
    if (this.#padLayer !== "rt") return;
    for (const id of this.#layerAssignment().keys()) {
      const row = this.#scrollRowOf(id);
      if (row) {
        row.revealCard(id);
        return;
      }
    }
  }

  /** The "page n/m" word by the play area: the current page of the abilities. */
  #syncPageWord(): void {
    const word = this.#pageWord;
    if (!word?.active) return;
    const count = abilityPageCount(this.#abilitySlots());
    word.setText(`page ${Math.min(this.#layerPage, count - 1) + 1}/${count}`);
  }

  /** The cards' RT glyphs: which of the four buttons does each card's abilities on the page showing. Cached until it changes. */
  #layerAssignment(): ReadonlyMap<InstanceId, readonly LayerActionId[]> {
    if (this.#layerAssign) return this.#layerAssign;
    const slots = this.#abilitySlots();
    const page = Math.min(this.#layerPage, abilityPageCount(slots) - 1);
    const map = new Map<InstanceId, LayerActionId[]>();
    abilityPageOf(slots, page).forEach((slot, index) => {
      const action = abilityActionOfSlot(index);
      if (action === null) return;
      map.set(slot.instanceId, [...(map.get(slot.instanceId) ?? []), action]);
    });
    this.#layerAssign = map;
    return map;
  }

  /**
   * A face button or bumper pressed under a held layer. LT is the basic actions, Undo and End turn by the very paths the
   * keyboard's keys take (so availability is the same); RT picks the Nth usable ability on the current page, and LB / RB
   * turn the page.
   */
  #pressLayer(layer: PadLayer, meaningIndex: number): void {
    // While the Board asks who attacks or which target, a trigger held with a face button picks that candidate outright
    // (`view/pick-assign.ts`; the bumper combos are `onBumperPick`). The bumpers under a trigger do nothing then.
    if (this.#controller.pickIds() !== null) {
      const slot = padPickSlotOf(layer, meaningIndex);
      if (slot !== null) this.#pickSlot(slot, PAD_PICK_SLOTS);
      return;
    }
    const action = layerActionOf(layer, meaningIndex);
    if (action === null) return;
    switch (action) {
      case "attack":
      case "thwart":
      case "recover":
      case "changeForm":
        if (this.#actionBarLive()) this.#pressBasic(action);
        return;
      case "undo":
        this.#actOnIntent("undo");
        return;
      case "endTurn":
        this.#actOnIntent("endTurn");
        return;
      case "pagePrevious":
      case "pageNext": {
        const count = abilityPageCount(this.#abilitySlots());
        this.#layerPage = nextAbilityPage(this.#layerPage, count, action === "pageNext" ? 1 : -1);
        this.#layerAssign = null;
        this.#syncPageWord();
        this.#revealLayerCard();
        this.#hints.refresh();
        return;
      }
      default: {
        const slot = Number(action.slice("ability".length)) - 1;
        const count = abilityPageCount(this.#abilitySlots());
        this.#useAbilityInSlot(slot, Math.min(this.#layerPage, count - 1));
      }
    }
  }

  /**
   * The open choice's candidate on a slot (a modifier and a face button on a pad, a digit on the keyboard), as a tap on
   * it.
   */
  #pickSlot(slot: number, size: number): boolean {
    const ids = this.#controller.pickIds();
    if (ids === null) return false;
    // A pad never pages (its size is every combo there is); the keyboard's page is where the zone keys left it.
    const offset = size === PAD_PICK_SLOTS ? 0 : this.#controller.pickOffset();
    const index = pickIndexOfSlot(pickWindow(ids.length, offset, size), slot);
    return index !== null && this.#controller.pickByIndex(index);
  }

  /** Turns the page of an open choice's candidates, and moves the glyphs onto it. False when everything fits one page. */
  #pagePicks(direction: 1 | -1, size: number): boolean {
    if (!this.#controller.pagePicks(direction, size)) return false;
    this.#hints.refresh();
    return true;
  }

  /** Where the headings over your cards, a fanned group's Close and their Sort button were drawn. */
  #playHeadings(): Rect[] {
    const { focusRects } = this.#frame;
    const words = PLAY_GROUPS.flatMap((group) => [
      focusKey({ kind: "playGroup", group }),
      focusKey({ kind: "strip", key: `close:${group}` }),
    ]);
    return [...words, focusKey({ kind: "playAreaSort" })].flatMap((key) => focusRects.get(key) ?? []);
  }

  /**
   * Registers the hold layers' own glyphs for this draw (the LT layer's A / X / Y / B / LB / RB are the action bar's own
   * hints, `scenes/board/action-bar.ts`). At rest one LT glyph sits inside the action bar's left end and one RT glyph
   * by the play area's caption; holding RT puts the page's four button glyphs on the cards that own those abilities, and
   * LB / RB with "page n/m" where the RT glyph was. All of it is pad-only and asked of the input set on every apply, so it
   * follows the same mode flips as the base hints.
   */
  #registerLayerHints(layout: BoardLayout): void {
    const triggerAtRest =
      (layer: PadLayer): CustomSpecs =>
      (set, snapshot, held): readonly GlyphSpec[] | null => {
        if (set !== "pad" || held !== null) return null;
        const spec = layerTriggerGlyph(layer, snapshot.state, snapshot.settings);
        return spec ? [spec] : null;
      };
    const play = layout.zones.playArea;
    if (!play) return;
    const height = 14;
    // Both sit in the zone's header row past its caption, or just above the zone where the scroll count is in the way
    // (`view/layer-marker.ts`): the long table and the phone's tabbed board share it. A table of picture tiles has no
    // caption, so there they find room among the headings.
    const spot = (width: number, shown: number) =>
      layout.pictureTiles
        ? layerMarkerAmong(play, { width, height: shown }, this.#playHeadings(), [
            layout.zones.me,
            layout.zones.myPiles,
          ])
        : layerMarkerSpot(play, {
            width,
            height: shown,
            headerRight: this.#frame.playAreaHeader.right,
            captionRight: this.#frame.playAreaHeader.captionRight,
          });
    this.#hints.custom(triggerAtRest("rt"), height, ({ full, height: shown }) => spot(full, shown));
    // Loose cards lie on a dark ground, and the word may stand over a scheme's yellow bar.
    const wordOn = layout.looseCards ? surface.paper.hex : surface.ink.hex;
    this.#pageWord = this.add.text(0, 0, "", textStyle(typeRole.label, wordOn)).setOrigin(0, 0.5);
    if (layout.looseCards) this.#pageWord.setStroke(cssOf(surface.ink.hex), 3);
    this.#syncPageWord();
    this.#hints.custom(
      (set, snapshot, held) => {
        if (set !== "pad" || held !== "rt" || abilityPageCount(this.#abilitySlots()) <= 1) return null;
        const previous = layerButtonGlyph("pagePrevious", snapshot.state, snapshot.settings);
        const next = layerButtonGlyph("pageNext", snapshot.state, snapshot.settings);
        return previous && next ? [previous, next] : null;
      },
      height,
      ({ full, height: shown }) => spot(full + 6 + (this.#pageWord?.width ?? 0), shown),
      { ground: "paper", word: this.#pageWord },
    );
    // One glyph per card that has a usable ability: shown only under RT, only for the cards on the page showing.
    for (const instanceId of new Set(this.#abilitySlots().map((slot) => slot.instanceId))) {
      this.#hints.custom(
        (set, snapshot, held) => {
          if (set !== "pad" || held !== "rt") return null;
          const specs = (this.#layerAssignment().get(instanceId) ?? []).flatMap((action) => {
            const spec = layerButtonGlyph(action, snapshot.state, snapshot.settings);
            return spec ? [spec] : [];
          });
          return specs.length > 0 ? specs : null;
        },
        18,
        ({ width, height: shown }) => {
          // Looked up as placed: a card scrolled out of the row has no rect, and the glyph waits for it.
          const rect = this.#frame.focusRects.get(focusKey({ kind: "card", instanceId }));
          if (!rect) return null;
          return { x: Math.max(rect.x + 2, rect.x + rect.width - width - 4), y: rect.y + rect.height - 5 - shown / 2 };
        },
        { ground: "ink" },
      );
    }
  }

  /**
   * Attack, Thwart, Recover, Change form: what Enter on that button does. A greyed button is a stop on the route as well, so focus moves onto it
   * (its reason is on the button) instead of the key doing nothing.
   */
  #pressBasic(action: "attack" | "thwart" | "recover" | "changeForm"): void {
    const target: FocusTarget = { kind: "basic", action };
    const onRoute = this.#controller.focusOrder().some((stop) => sameTarget(stop, target));
    if (onRoute && this.#focusRegion === "board" && !sameTarget(this.#focus, target)) this.#setFocus(target);
    this.#controller.activate(target);
  }

  /**
   * The top bar's watch control (#876): a phone with a share sheet offers it, anywhere else the link is copied; a
   * toast says so. A browser that refuses both shows the link itself to copy by hand.
   */
  #shareWatchLink(): void {
    const url = liveStatus().watchUrl;
    if (!url) return;
    const coarse = globalThis.matchMedia?.("(pointer: coarse)").matches === true;
    const share =
      coarse && typeof navigator.share === "function" ? { share: (data: ShareData) => navigator.share(data) } : {};
    void deliverReplayLink(url, t("live.shareTitle"), {
      ...share,
      copy: (text) => navigator.clipboard.writeText(text),
    }).then((outcome: WatchShareOutcome) => {
      const toast = watchToastOf(outcome, url);
      if (!toast || !this.sys.isActive()) return;
      this.#watchToast = toast;
      this.#draw();
      this.time.delayedCall(outcome === "manual" ? 8000 : 2500, () => {
        if (this.#watchToast !== toast) return;
        this.#watchToast = null;
        if (this.sys.isActive()) this.#draw();
      });
    });
  }

  /** The room game's view of the table (#881): the whose-turn line and the prompt under it; empty in single player. */
  #roomView(): RoomView {
    return roomViewOf({
      room: this.#room,
      game: appSession().store.state.game ?? null,
      replay: this.#replay !== null,
      waiting: this.#waiting,
      hostPrompt: hostPromptEntry(),
      passedOver: this.#onBar ? this.#news.passedOver(this.#room) : null,
    });
  }

  /** Civil War Competitive (#883): when this seat's team earns the Choosing Sides reward, the sheet opens once. */
  #maybeShowChoosingSides(model: BoardModel): void {
    if (!model.competitive) return;
    const { game, perspectiveId, gameId } = appSession().store.state;
    if (!game || !perspectiveId || !choosingSidesOf(game, perspectiveId)) return;
    const key = `${gameId ?? "game"}:${model.competitive.mySide}`;
    if (choosingSidesOpened.has(key) || this.scene.isActive(SCENES.choosingSides)) return;
    choosingSidesOpened.add(key);
    this.scene.launch(SCENES.choosingSides);
  }

  /** Civil War Competitive (#883): the other side's table in brief, as the strip under the bar; null in any other game. */
  #competitiveStrip(model: BoardModel): CompetitiveStrip | null {
    return sidesStripOf(model, this.scale.gameSize.width);
  }

  /** The Epic pod strip for this table's board (#882), or null outside an Epic game. */
  #podStrip(): PodStrip | null {
    return epicStripOf({
      room: this.#room,
      game: appSession().store.state.game ?? null,
      viewport: this.scale.gameSize,
      now: Date.now(),
      flipBanner: this.time.now < this.#flipUntil,
      nameOf: (id) => epicCardsById().get(id)?.name ?? id,
    });
  }

  /** A table host whose pod coordinator stopped answering (the connection side sets `podStuck`). */
  #podStuck(): boolean {
    return podStuckIn(this.#room);
  }

  #releasePod(): void {
    releasePod();
  }

  #openEpicSheet(): void {
    if (this.scene.isActive(SCENES.epicSheet)) return;
    this.scene.launch(SCENES.epicSheet, { kind: "tables" });
  }

  /** The room part of the board changed on a clock (the Epic timer, the flip banner): draw again when its words did. */
  #refreshRoomPart(): void {
    if (!this.#model || !this.sys.isActive()) return;
    this.#draw();
  }

  /** What the room part of the board shows, as a string: the board draws again only when it changes. */
  #roomKey(): string {
    const view = this.#roomView();
    const turn = view.turn ? `${view.turn.key}|${JSON.stringify(view.turn.params ?? {})}` : "";
    const prompt = view.prompt
      ? `${view.prompt.prompt.kind === "host" ? view.prompt.prompt.host.kind : ""}|${view.prompt.titleKey}|${JSON.stringify(view.prompt.params)}|${view.prompt.detail}|${view.prompt.more}|${view.prompt.actions.map((a) => a.id).join(",")}`
      : "";
    const strip =
      this.#podStrip()
        ?.lines.map((l) => l.text)
        .join("|") ?? "";
    const state = appSession().store.state;
    const shown = state.perspectiveId !== null ? this.#handVisible(shownSeat(state)!, state) : true;
    // Another seat's hand shown to the table opens the cards that seat alone may read (`handVisibleHere`).
    const seen = cardsSeenKey(state.game);
    // On the title bar two questions that read the same are still two.
    const bar = this.#onBar
      ? `${this.#news.chatKey(this.time.now)}#${view.prompt ? roomPromptKey(view.prompt.prompt) : ""}#`
      : "";
    return `${bar}${turn}#${prompt}#${strip}#${this.#podStuck()}#${view.chatOn ? unreadChatCount(this.#room.chat) : -1}#${this.#held(state)}#${shown}#${seen}`;
  }

  /** True while the hero who must act sits behind a seat this device does not act for (#881). */
  #held(state: SessionState): boolean {
    if (this.#replay) return false;
    const seatGame = activeSeat() !== null;
    // Acting off turn for a hero this device holds (Act): the table is this device's to use, whoever's turn it is.
    // Before, a guest's board stayed read-only through another seat's turn, so Act opened a table nothing could be
    // done on (GarethMagis, 2026-11-25).
    if (state.offTurnSeat !== null && !heldElsewhere(this.#room, state.offTurnSeat, seatGame)) return false;
    const acting = actingOf(state.game);
    return heldElsewhere(this.#room, acting?.playerId ?? null, seatGame);
  }

  /**
   * Epic (#882): a watcher moves to another table's game without leaving the board. The new replay host replaces the one
   * under the board (`enterReplay` puts the device's own session back, closes the old host and takes the new one; its
   * feed has its own id, so closing the old one does not close this one), then the board starts over on it. `#replay` is
   * cleared first, so the board's shutdown does not leave the replay it is now showing. Resolves false (the new host
   * disposed) when this board is not showing a replay or is being left.
   */
  async swapReplay(host: ReplayHost): Promise<boolean> {
    if (!this.#replay || this.#leaving || !this.sys.isActive()) {
      host.dispose();
      return false;
    }
    this.#replay = null;
    try {
      await enterReplay(host);
    } catch {
      // `enterReplay` already put the device's own session back and closed the old replay: nothing is left to show.
      host.dispose();
      goToScreen(this, replayReturnTarget(), {});
      return false;
    }
    this.scene.restart();
    return true;
  }

  /**
   * Aborts when this visit to the table ends, or when it starts to become the host's: an opening still under way then puts
   * away what it opened and touches nothing else. (`sys.isActive()` cannot tell: a restarted board is this same object.)
   */
  #visit = new AbortController();

  #visiting(visit: AbortSignal): boolean {
    return !visit.aborted && this.sys.isActive() && !this.sys.isSleeping();
  }

  /**
   * Follows the room as a guest once it calls for it. It listens from the moment the scene runs: during `create()` it does
   * not count as active, and a change that came before this board did (a seat that moved during the mulligan, or while the
   * last view was opening) has no later room message to bring it up again.
   */
  #followWhen(must: (room: RoomState) => boolean): void {
    let following = false;
    this.events.once(Phaser.Scenes.Events.CREATE, () => {
      const off = onRoomState((room) => {
        // (A board already on its way out, a Concede's, opens its own next view.)
        if (following || this.#leaving || !must(room)) return;
        following = true;
        void this.#followAsGuest().then((result) => {
          if (result === "skipped") following = false;
        });
      });
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
    });
  }

  /** The room demoted this device while the board ran its own host game, or the player's seat moved to or from it: open the room's game as a seat (or a watch). */
  async #followAsGuest(): Promise<"seat" | "watch" | "failed" | "skipped"> {
    const visit = this.#visit.signal;
    return followAsGuest({
      alive: () => this.#visiting(visit),
      hold: () => this.holdForLeave(),
      openRoomGame: async () => {
        const result = await playRoomGame();
        if (!result.ok) return null;
        if (!this.#visiting(visit)) {
          result.host.dispose();
          return null;
        }
        // The view the board had goes only now that the next one is ready (a demoted host's board had neither).
        if (activeSeat()) leaveSeatGame();
        if (this.#replay) {
          this.#replay = null;
          leaveReplay();
        }
        if (result.kind === "seat") {
          try {
            await enterSeatGame(result.host, undefined, undefined, {
              signal: visit,
              isCurrent: () => this.#visiting(visit),
            });
          } catch {
            return null;
          }
          return "seat";
        }
        try {
          await watchReplay(this, result.host, SCENES.title);
        } catch {
          return null;
        }
        return "watch";
      },
      restart: () => this.scene.restart(),
      toTitle: () => goToScreen(this, SCENES.title, {}),
    });
  }

  /** The room made this device its host while the board showed the guest's view: resume the claimed game as the host. */
  async #takeOverAsHost(gameId: string): Promise<void> {
    // A guest's view still opening (the seat came here, and hosting with it) is given up: the host's own game replaces it.
    this.#visit.abort();
    this.#visit = new AbortController();
    const visit = this.#visit.signal;
    await resumeAsHost(gameId, {
      alive: () => this.#visiting(visit),
      hold: () => this.holdForLeave(),
      leaveGuestView: () => {
        if (activeSeat()) leaveSeatGame();
        if (activeReplay()) {
          this.#replay = null;
          leaveReplay();
        }
      },
      resume: resumeLocalSave,
      open: (screen) => {
        if (screen === null) goToScreen(this, SCENES.title, {});
        else if (screen === SCENES.board) this.scene.restart();
        else goToScreen(this, screen, {});
      },
    });
  }

  /** Handed over by the setup screen: where this table's log starts (`commandsMissed`), until the first state. */
  #logFrom: number | null = null;

  /** A guest's seat is being put away (#881): the table takes no more input, so nothing reaches the device's own store. */
  #leaving = false;

  /** The signal aborts when this visit to the table is over, or another view has taken the board. */
  holdForLeave(): AbortSignal {
    this.#leaving = true;
    this.#controller.setReadOnly(true);
    // (Pause and the seat sheet: the seat moves while the code that moved it is still on screen, #886.)
    for (const key of [
      SCENES.choice,
      SCENES.playSheet,
      SCENES.villainPhase,
      SCENES.pause,
      SCENES.tableView,
      SCENES.seatMove,
    ]) {
      if (this.scene.isActive(key)) this.scene.stop(key);
    }
    this.#choiceOpen = false;
    return this.#visit.signal;
  }

  /**
   * Whether this device's villain phase is its own to bring back after a reload (#989): solo play, or a room's host. A
   * seated guest's walkthrough follows the host's (`villainPacing`), so a guest never writes or uses the marker.
   */
  #ownsVillainPhase(): boolean {
    return !inRoomGame(this.#room) || this.#room.role === "host";
  }

  /** The table is read-only while it is another seat's decision: no action, no choice sheet (#881). */
  #applyGate(state: SessionState): void {
    this.#controller.setReadOnly(boardReadOnly(this.#inputHold(state)));
  }

  #inputHold(state: SessionState): BoardInputHold {
    return {
      replay: this.#replay !== null,
      leaving: this.#leaving,
      heldElsewhere: this.#held(state),
      villainPhaseOpen: this.#villainPhaseOpen,
    };
  }

  /** The villain phase is open (`setVillainPhaseOpen`): every gate recomputation keeps the table still under it. */
  #villainPhaseOpen = false;

  #openChat(draft?: string): void {
    if (this.scene.isActive(SCENES.roomChat)) return;
    markChatRead(this.#room.chat);
    this.#news.read();
    this.scene.launch(SCENES.roomChat, draft === undefined ? {} : { draft });
  }

  /** After the strip's news is worked out: a line bound for the log, and a redraw for when what is shown leaves. */
  #followNews(): void {
    fileRoomLine(
      this.#news.takeLogLine(),
      {
        add: ({ id, words }) => void (this.#log = withRoomLine(this.#log, id, words)),
        shown: () => this.#tableLog(),
      },
      appSession(),
    );
    const expired = this.#news.takeExpired();
    if (expired === "dismiss") dismissAsk();
    // What was behind it takes the strip: the draw that found it out is still going.
    else if (expired === "passOver") this.time.delayedCall(0, () => this.#draw());
    this.#newsTimer?.remove();
    const wait = this.#news.expiresIn(this.time.now);
    this.#newsTimer = wait === null ? null : this.time.delayedCall(wait + 20, () => this.#draw());
  }

  /** The `index`th button of the room prompt (a click, Enter or A on it). */
  #pressPrompt(index: number): void {
    const own = this.#onBar ? this.#news.ownAction(index) : null;
    if (own) {
      own();
      return;
    }
    const view = this.#roomView().prompt;
    const action = view?.actions[index];
    if (!view || !action) return;
    const prompt = view.prompt;
    switch (action.id) {
      case "take-over":
        if (prompt.kind !== "away") return;
        askToConfirm(
          this,
          t(prompt.vacant ? "takeover.vacantTitle" : "takeover.title", { name: prompt.name, hero: prompt.hero }),
          t(prompt.vacant ? "takeover.vacantBody" : "takeover.body", { name: prompt.name, hero: prompt.hero }),
          t("takeover.confirm"),
          () => takeOverSeat(prompt.seat),
        );
        return;
      case "give-back":
        if (prompt.kind === "giveBack") giveBackSeat(prompt.seat);
        return;
      case "accept":
      case "decline":
        if (prompt.kind === "request") void answerRequest(prompt.id, action.id === "accept");
        return;
      case "host-claim":
      case "host-decline": {
        const press = hostPromptPress(prompt, action.id);
        if (!press) return;
        if (press.op === "claim") claimHost(press.slot, press.gen);
        else declineHost(press.slot, press.gen, "declined");
        return;
      }
      case "dismiss":
        dismissAsk();
        return;
      case "give":
        if (prompt.kind === "away" && !this.scene.isActive(SCENES.roomGive)) {
          this.scene.launch(SCENES.roomGive, { seat: prompt.seat, hero: prompt.hero });
        }
        return;
      case "message":
        this.#openChat(t("chat.stillThere"));
        return;
      case "wait":
        if (prompt.kind === "away") {
          this.#waiting.add(prompt.seat);
          this.#draw();
        }
        return;
    }
  }

  /** Opens Pause over the board — the MENU/≡ chrome button and Escape both land here. */
  #openPause(): void {
    // A replay has no game to save, concede or rewind: its menu is Settings alone, or what its bar has no room for.
    if (this.#replay) {
      if (this.replayOnFoot() && this.scene.isActive(SCENES.replayTransport)) {
        (this.scene.get(SCENES.replayTransport) as ReplayTransportOverlay).openMenu();
        return;
      }
      overlays.openSettings();
      return;
    }
    if (this.scene.isActive(SCENES.pause)) return;
    // A press waiting for its targets never goes ahead behind Pause.
    this.#controller.dropQueuedPress();
    this.scene.launch(SCENES.pause);
  }

  /**
   * "G"/pad-X (§3.10, §7 accessibility fix): moves keyboard/pad focus into whichever guide surface is showing
   * (the tutorial rail/callout first, else an opportunistic tip toast) and back out to the board. Prefers the
   * guide mount over the tip mount when both happen to have something focusable, though in practice the two never
   * both draw at once (`#tipBlocked()`). A press with nothing to focus on either surface is simply a no-op — the
   * board's own focus never moves, so there's nothing for the player to lose track of.
   */
  // A full redraw, not just the ring: the guide surface's own "Press G" hint shows only while it isn't focused.
  #toggleGuideFocus(): void {
    if (this.#focusRegion === "guide") {
      this.#guide?.exitFocus();
      this.#tip?.exitFocus();
      this.#focusRegion = "board";
      this.#guideFocusOwner = null;
      this.#draw();
      return;
    }
    if (this.#guide?.enterFocus()) {
      this.#focusRegion = "guide";
      this.#guideFocusOwner = "guide";
      this.#draw();
    } else if (this.#tip?.enterFocus()) {
      this.#focusRegion = "guide";
      this.#guideFocusOwner = "tip";
      this.#draw();
    }
  }

  #moveGuideFocus(direction: 1 | -1): void {
    if (this.#guideFocusOwner === "guide") this.#guide?.moveFocus(direction);
    else if (this.#guideFocusOwner === "tip") this.#tip?.moveFocus(direction);
  }

  #activateGuideFocus(): void {
    if (this.#guideFocusOwner === "guide") this.#guide?.activateFocused();
    else if (this.#guideFocusOwner === "tip") this.#tip?.activateFocused();
  }

  #moveFocus(delta: number): void {
    const order = this.#controller.focusOrder();
    const at = order.findIndex((target) => sameTarget(target, this.#focus));
    const next = stepFocus(order, at, delta);
    this.#setFocus(next >= 0 ? (order[next] ?? null) : null);
  }

  /** An arrow or D-pad press: the nearest focus stop drawn that way on the table (`view/spatial-nav.ts`). */
  #moveFocusToward(direction: FocusDirection): void {
    if ((direction === "left" || direction === "right") && this.#stepAlongPlayArea(direction === "left" ? -1 : 1)) {
      return;
    }
    const order = this.#controller.focusOrder();
    const keys = order.map(focusKey);
    const current =
      this.#focus && order.some((target) => sameTarget(target, this.#focus)) ? focusKey(this.#focus) : null;
    // Loose cards leave a mode's few stops far apart: there every direction with a stop that way moves.
    const step = this.#layout?.looseCards ? reachStep : spatialStep;
    let next = step(keys, (key) => this.#frame.focusRects.get(key), current, direction);
    // A box's buttons and its Cancel go round: with the cards under it off the route, nothing lies past either end.
    if (next === current && this.#frame.promptBox && keys.includes("cancel")) {
      const first = keys.find((key) => key.startsWith("bar:"));
      if (direction === "left" && current === first) next = "cancel";
      else if (direction === "right" && current === "cancel") next = first ?? next;
    }
    // A question on the title bar is one Up away from the top of the table.
    if (this.#onBar && direction === "up" && this.#news.asking && this.#focus?.kind !== "prompt" && current !== null) {
      const to = next !== null && next !== current ? (this.#frame.focusRects.get(next) ?? null) : null;
      const first = focusKey({ kind: "prompt", index: 0 });
      const kind = next === null ? null : order[keys.indexOf(next)]?.kind;
      const onTable = !(kind === "theme" || kind === "tableView" || kind === "watch" || kind === "music");
      if (keys.includes(first) && upReachesQuestion(to, this.#barBottom, kind === "prompt", onTable)) next = first;
    }
    this.#setFocus(next === null ? null : (order[keys.indexOf(next)] ?? null));
  }

  /**
   * Left or right from a card in a play area row that scrolls, onto the next stop along the row scrolled wholly off it:
   * that card has no rect this frame for `spatialStep` to find, so the row scrolls it in and focus moves onto it. A pad
   * then walks the whole row, the way the phone's hand already does; in a mode whose stops are only some of the row
   * (targets, payment) it skips the cards that are not stops, and those whose stop is a tile by the hand. False (nothing
   * done) when that stop is on screen, there is none, or focus is not on a card of the row (an attachment's strip: up or
   * down onto its card first; a tile by the hand).
   */
  #stepAlongPlayArea(step: 1 | -1): boolean {
    const focus = this.#focus;
    if (focus?.kind !== "card" || this.#focusRegion !== "board") return false;
    // The phone's environment strip scrolls the same way (issue #1310), so a pad walks it too.
    const row = this.#scrollRowOf(focus.instanceId);
    if (!row) return false;
    const inRow = (id: InstanceId): boolean | null => {
      const rect = this.#frame.focusRects.get(focusKey({ kind: "card", instanceId: id }));
      return rect ? row.lies(id, rect) : null;
    };
    if (inRow(focus.instanceId) === false) return false;
    const route = this.#controller.focusOrder((id) => this.#scrollRowOf(id) !== null);
    for (let at = row.neighbor(focus.instanceId, step); at !== null;) {
      const target: FocusTarget = { kind: "card", instanceId: at };
      const rect = this.#frame.focusRects.get(focusKey(target));
      // Off the row with its stop on a button in the bar: it is still the row's to scroll in.
      const there = rect && this.#onButton.has(rect) ? null : inRow(at);
      if (there !== false && route.some((stop) => sameTarget(stop, target))) {
        if (there) return false;
        // Scrolled in before the focus moves, so the card has its rect (and a place on the route) in the draw that
        // rings it.
        row.revealCard(at);
        this.#setFocus(target);
        return true;
      }
      at = row.neighbor(at, step);
    }
    return false;
  }

  /** Every card in play, large, opened on `group` (`board/loose/play-sheet.ts`). */
  #openPlaySheet(group: PlayGroup, keyed = false): void {
    if (!this.#layout?.looseCards || this.#overlayUp() || this.#choiceOpen) return;
    if (this.scene.isActive(SCENES.playSheet)) return;
    this.scene.launch(SCENES.playSheet, { group, keyed } satisfies PlaySheetData);
  }

  /** What the last draw handed the zone modules, for the sheet to draw the same cards from. */
  playSheetBase(): { ctx: BoardDrawContext; model: BoardModel; layout: BoardLayout; game: GameState } | null {
    // The table as drawn: a villain phase holds it back, and the live game would tell what happens later.
    const model = this.#drawnModel;
    const game = tableGame(this.#drawnGame);
    if (!this.#drawContext || !model || !this.#layout || !game) return null;
    // Read as the table has them now, not as they were on the draw that made the context.
    const marks = this.#controller.readOnly ? null : this.#marks;
    return { ctx: { ...this.#drawContext, marks }, model, layout: this.#layout, game };
  }

  /**
   * The decision the Board's own sheet is up for, or null: in a replay, on another seat's decision, while a card's
   * motion is waited out or a sole answer goes in, there is none for any other sheet to put either.
   */
  playSheetAsks(): PendingChoice | null {
    return this.#choiceOpen ? this.#question(appSession().store.state) : null;
  }

  /** The sheet has been started for the decision being asked. */
  playSheetOffered(): boolean {
    return this.#playSheetFor !== null;
  }

  #question(state: SessionState): PendingChoice | null {
    return boardQuestion(this.#inputHold(state), {
      pending: state.game?.pendingChoice ?? null,
      local: localChoice()?.choice ?? null,
    });
  }

  /**
   * The pick of players this device asks on the hero cards over the table (#659), or null: on a table of loose cards,
   * of the engine's own question, and only one this device may answer (not another seat's, a replay's or a lesson's).
   * The decision's sheet and the villain phase beside it both ask this.
   */
  pickOnHeroCards(): PlayerPick | null {
    const state = appSession().store.state;
    const question = this.#question(state);
    if (!question) return null;
    return playerPickOnTable(question, {
      looseCards: this.looseCardsShown(),
      local: question !== state.game?.pendingChoice,
      guided: this.guidedRunActive() || (this.guideRailWidth() ?? 0) > 0 || this.guideStripContent() !== null,
    });
  }

  /**
   * Whether the decision this device answers is made on the table's own cards (`view/found-cards.ts`): on a table of
   * loose cards, and not in a lesson. The villain phase steps off the table for it.
   */
  asksCardsItself(): boolean {
    const { game } = appSession().store.state;
    const question = this.#question(appSession().store.state);
    if (!game || !question || !this.looseCardsShown()) return false;
    return !this.#guided() && tableCanAsk(game, question, gameDeps());
  }

  #guided(): boolean {
    return this.guidedRunActive() || (this.guideRailWidth() ?? 0) > 0 || this.guideStripContent() !== null;
  }

  /** The list of cards off the board (Make the Call) where a sheet over the table asks it: Classic, and in a lesson. */
  #searchedSheet(): SearchedPickView | null {
    return this.looseCardsShown() && !this.#guided() ? null : this.#controller.searchedPick();
  }

  /** The villain phase is open and off the table, for a question the table asks itself. */
  phaseAside(): boolean {
    return this.#villainOverlay()?.asideForCards() === true;
  }

  /**
   * Opens the sheet of cards in play on a choice among them that the table cannot show whole. Asked after every draw,
   * since only the drawn table says what is out of sight; it opens once for a choice and never closes it from here.
   */
  #offerPlaySheet(): void {
    const asked = this.playSheetAsks();
    if (!asked) {
      this.#playSheetFor = null;
      return;
    }
    const model = this.#drawnModel;
    const game = tableGame(this.#drawnGame);
    if (!this.#layout?.looseCards || !model || !game) return;
    // The yellow box or the decision sheet shows the forms themselves (`askedForms`).
    if (asksWhichForm(game, asked)) return;
    // The log or the mission card has the table's place: nothing on it is out of sight for good.
    if (this.#layout.smallScreen && this.#sidePanelOpen()) return;
    // The villain phase's log shuts back to the whole table, which is asked then.
    if (this.#villainDock?.request === "log") return;
    // The cards come out over the table instead, where it has room for them (`view/found-cards.ts`).
    if (this.asksCardsItself() && this.takesTableAsk(choiceSheetKey(asked), true)) return;
    // A phone's table is asked first (`askOnTable`); in the villain phase the phase asks.
    if (this.#layout.targetFoot && !this.#villainPhaseOpen && this.#askRefused !== choiceSheetKey(asked)) return;
    const mayOpen = playSheetMayOpen({
      question: asked,
      guided: this.guidedRunActive(),
      answering: playSheetAnswering(),
      openedFor: this.#playSheetFor,
    });
    if (!mayOpen) return;
    const items = playSheetItems(game, model);
    const seen = items.map(({ id, ownPlace }) => ({ id, ownPlace }));
    if (!choiceNeedsPlaySheet(asked, seen, this.#frame.hitRects)) return;
    this.#playSheetFor = choiceSheetKey(asked);
    const first = asked.options[0]!.ref;
    const group = items.find((item) => first.kind === "card" && item.id === first.instanceId)?.group ?? "ally";
    this.scene.launch(SCENES.playSheet, { group, pick: true } satisfies PlaySheetData);
  }

  /**
   * Before a change to these cards is drawn: each scrolling row brings its own into view, so an animation starts and
   * ends on the card and never on an empty spot. The last to scroll wins, so the first card named goes last.
   */
  #bringIntoView(ids: readonly InstanceId[]): void {
    const unplaced: InstanceId[] = [];
    for (const id of [...ids].reverse()) {
      const card = this.#frame.stackedUnder.get(id) ?? id;
      const row = this.#scrollRowOf(card);
      if (row) row.revealCard(card);
      else unplaced.unshift(id);
    }
    // A card only now entering play has no place until the next draw; `update` tries it once more.
    this.#toView = unplaced;
  }

  /**
   * A change the villain phase held back is drawn beats after its events landed: the rows scroll to its cards as the
   * table that shows it is drawn, not before.
   */
  #viewHeldChange(hold: TableHold | null): void {
    const drawn = hold?.game ?? appSession().store.state.game ?? null;
    const before = this.#drawnGame;
    // An enemy about to lunge has changed nothing yet, and still has to be on screen to go.
    const going = this.#villainMotionOwed ? (this.#villainMotion?.lunging ?? []) : [];
    const changed = before && drawn && drawn !== before;
    if (this.#drawnHeld && this.#layout?.looseCards && (changed || going.length > 0)) {
      this.#revealing = true;
      try {
        this.#bringIntoView([...going, ...(changed ? cardsChangedBetween(before, drawn) : [])]);
      } finally {
        this.#revealing = false;
      }
    }
    this.#drawnHeld = hold !== null;
  }

  /** The scrolling row card `id` is in as last drawn (`#rowScrolls`), or null. */
  #scrollRowOf(id: InstanceId): PlayAreaScroll | null {
    return this.#rowScrolls.find((scroll) => scroll.has(id)) ?? null;
  }

  /** What the villain phase draws over a tabbed table: its answers along the foot, and its banner while peeking. */
  #villainPhaseCovers(): readonly (Rect | null)[] {
    const rects = this.#villainDockRects;
    return [rects?.footer ?? null, rects?.peekArea ? this.#villainPeekBanner : null];
  }

  /**
   * The area the card popover may use now, or null when it must not show. `by` is what asks: a pointer resting
   * ("mouse"; a "finger" never hovers, it has the long press), the held-Inspect key or button ("zoom"), which has no
   * pointer and follows the hover setting, or a long-press "peek" (#1117).
   */
  #hoverArea(by: "mouse" | "finger" | "zoom" | "peek"): Rect | null {
    const { width, height } = this.scale.gameSize;
    // A choice sheet the docked villain phase covers is hidden and inert (`sheetIsCovered`): it is no overlay.
    const manager = this.scene.manager;
    const sheetCovered = sheetIsCovered({
      coverActive: this.scene.isActive(SCENES.villainPhase),
      coverIndex: manager.getIndex(SCENES.villainPhase),
      sheetIndex: manager.getIndex(SCENES.choice),
    });
    const overlays = Object.values(SCENES).filter(
      (key) =>
        key !== SCENES.board &&
        // The replay transport is a bar over the action bar zone, not a sheet over the table.
        key !== SCENES.replayTransport &&
        key !== SCENES.music &&
        !CHROME_SCENES.has(key) &&
        // Peeking at the table, the phase is its banner and answers (`#villainPhaseCovers`), not a sheet.
        !(key === SCENES.villainPhase && this.#villainDockRects?.peekArea) &&
        // Docked in the villain phase's panel, the sheet leaves the table beside it to read (#231).
        !(
          key === SCENES.choice &&
          (sheetCovered || playSheetAnswering() || choiceDock() !== null || choicePeeking() || this.#askShown !== null)
        ) &&
        // Set aside to show the table, the sheet of cards in play leaves it to be read.
        !(key === SCENES.playSheet && playSheetPeeking()) &&
        this.scene.isActive(key),
    );
    return hoverArea({
      mouse: by !== "finger",
      // Long-press Peek is its own setting: the hover popover's being off does not turn it off.
      scale: by === "peek" ? "2.5x" : appSession().settings.cardHoverScale,
      overlays,
      villainPhaseKey: SCENES.villainPhase,
      dockPanel: this.#villainDockRects?.panel ?? (this.#layout?.smallScreen ? null : this.#sidePanelRect),
      viewport: { x: 0, y: 0, width, height },
    });
  }

  /** On loose cards a press already opens Inspect, so a hold is the quick look: it stays up, with Inspect a press away. */
  #peekStays(): boolean {
    return this.#layout?.looseCards === true && appSession().settings.longPressCard !== "peek";
  }

  /**
   * A finger held on a table card with Settings ▸ Long press on Peek (#1117), or on any table of loose cards: the card
   * shows enlarged just above the finger (`view/long-press-peek.ts`) until it lifts (`#onTableUp`), instead of Inspect
   * opening. False (Inspect opens as before) for a mouse, with the setting on Inspect, or while a sheet covers the table.
   */
  #startPeek(id: InstanceId, pointer: Phaser.Input.Pointer): boolean {
    const hover = this.#hover;
    const stays = this.#peekStays();
    if (!hover || isMousePointer(pointer) || !(stays || appSession().settings.longPressCard === "peek")) return false;
    // The finger already scrolled the table: the press is the scroll's, neither a peek nor Inspect.
    if (this.#tableDrag.scrolling) return true;
    if (!this.#hoverArea("peek")) return false;
    const shown = { id, at: { x: pointer.x, y: pointer.y } };
    const slide = this.handRowIds().includes(id) ? new PeekSlide(pointer.x) : null;
    this.#peek = { pointer, downTime: pointer.downTime, shown, slide };
    // Read on every Board draw: a card that leaves the table (or a sheet that opens over it) takes the popover down.
    hover.pin(() => {
      const rect = this.#cardRect(shown.id);
      const area = this.#hoverArea("peek");
      if (!rect || !area) return null;
      return { ...shown, rect, area: stays ? { ...area, height: area.height - PEEK_FOOT } : area };
    });
    // Nothing to show (a hidden card): the hold opens Inspect as it always did, rather than doing nothing.
    if (hover.shownKey === null) {
      this.#endPeek();
      return false;
    }
    // The peek owns this press now: the table does not scroll under it as the finger drifts.
    this.#tableDrag.up(pointer.id);
    this.events.on(Phaser.Scenes.Events.UPDATE, this.#watchPeek, this);
    return true;
  }

  /**
   * A scene drawn over the Board (a sheet that opened mid-hold, a chrome button) can take the lift, so the Board never
   * hears it: each frame, a finger that is no longer down (or is down on a new press) ends the peek too.
   */
  readonly #watchPeek = (_time: number, deltaMs: number): void => {
    const peek = this.#peek;
    if (!peek) return;
    if (!peek.pointer.isDown || peek.pointer.downTime !== peek.downTime) return this.#peekLifted();
    this.#slidePeek(deltaMs);
  };

  /** The finger that holds a hand card slides along the hand: the card it is over shows instead (#1856). */
  #slidePeek(deltaMs: number): void {
    const hover = this.#hover;
    if (!hover || !this.#peek?.slide) return;
    const { pointer, shown, slide } = this.#peek;
    if (!slide.move(pointer.x) || !this.#hoverArea("peek")) return;
    // The hand lifted over the table for a question scrolls by itself; the row under it is put away then.
    const row = [this.#liftScroll, this.#hand].find((scroll) => scroll.canScroll);
    if (row?.area) row.scrollBy(slide.scroll(pointer.x, row.area, deltaMs));
    const cards = this.handRowIds().flatMap((id) => {
      const slot = this.#handSlot(id);
      if (!slot) return [];
      const lean = leanAt(slot, this.#frame.handTurns.get(id)?.angle ?? 0, pointer.y);
      return [{ id, x: slot.x + lean, width: slot.width }];
    });
    // Past the sides of a row that scrolls lie cards that are cut off: the finger is at its end there.
    const along = row?.area ? Phaser.Math.Clamp(pointer.x, row.area.x, row.area.x + row.area.width) : pointer.x;
    const id = cardAlong(cards, along, shown.id);
    const reached = hover.shownRect !== null && fingerReaches(pointer, hover.shownRect);
    // With no room to read a card clear of the finger it is put away, and comes back as the finger finds some.
    const back = hover.shownKey === null && (pointer.x !== shown.at.x || pointer.y !== shown.at.y);
    if (id === shown.id && !reached && !back) return;
    shown.id = id;
    shown.at = { x: pointer.x, y: pointer.y };
    hover.repin();
  }

  /** The finger is off a card it held: the peek goes with it, or stays up for the next press. */
  #peekLifted(): void {
    const id = this.#hover?.shownKey ?? null;
    if (!this.#peek || !this.#peekStays() || id === null) return this.#endPeek();
    this.events.off(Phaser.Scenes.Events.UPDATE, this.#watchPeek, this);
    this.#peek = null;
    this.#heldOpen = id as InstanceId;
    this.#draw();
  }

  /** A key or button the decision asked on this table took: true when it only puts a held card's peek away. */
  spendAskedPress(): boolean {
    return this.#askShown === "table" && this.#shutHeldPeek();
  }

  /** A press that only ends what is up: a held peek, or the table changing layout. */
  #pressSpent(): boolean {
    return this.#shutHeldPeek() || this.#swap.press() || this.#motion.skipOpening();
  }

  /** `#pressSpent`, or a press that lets go of a card being dragged. Either way it does nothing else. */
  #pressTaken(): boolean {
    if (this.#pressSpent()) return true;
    return this.#letGoOfDrag();
  }

  /** An arrow or a hand card is following the pointer. */
  get #dragging(): boolean {
    return (this.#aim?.live ?? false) || (this.#pull?.live ?? false);
  }

  /** Lets go of whatever is being dragged, with nothing done; false when nothing is. */
  #letGoOfDrag(): boolean {
    if (!this.#dragging) return false;
    this.#aim?.cancel();
    this.#pull?.cancel();
    return true;
  }

  /** Puts a peek that stayed up away; true when there was one, whose key or button then does nothing else. */
  #shutHeldPeek(): boolean {
    if (!this.#heldOpen) return false;
    this.#heldOpen = null;
    this.#hover?.unpin();
    if (this.#zoomOn) this.#setZoom(true);
    this.#draw();
    return true;
  }

  /** What a peek that stayed up answers to: its Inspect button, and a press anywhere else, which only puts it away. */
  #drawHeldPeek(viewport: Rect): void {
    const id = this.#heldOpen;
    if (!id) return;
    if (this.#hover?.shownKey !== id) {
      // The card left the table, or a sheet opened over it.
      this.#heldOpen = null;
      this.#hover?.unpin();
      return;
    }
    const under = this.children.length;
    this.add
      .graphics()
      .fillStyle(surface.void.hex, 0.5)
      .fillRect(viewport.x, viewport.y, viewport.width, viewport.height);
    onTap(addPressShield(this, viewport), () => this.#shutHeldPeek());
    const width = Math.min(220, viewport.width - 24);
    this.#frame.buttons.push(
      new McButton(this, {
        kind: "secondary",
        label: t("board.bar.inspect"),
        type: typeRole.label,
        rect: {
          x: viewport.x + (viewport.width - width) / 2,
          y: viewport.y + viewport.height - PEEK_FOOT + (PEEK_FOOT - hit.target) / 2,
          width,
          height: hit.target,
        },
        onClick: () => {
          this.#shutHeldPeek();
          this.#inspect(id);
        },
      }),
    );
    // Under the card itself, over everything else on the table.
    for (const part of this.children.list.slice(under) as Phaser.GameObjects.Zone[]) part.setDepth(PEEK_DEPTH);
  }

  #endPeek(): void {
    this.#heldOpen = null;
    this.events.off(Phaser.Scenes.Events.UPDATE, this.#watchPeek, this);
    if (!this.#peek && !this.#hover?.pinned) return;
    this.#peek = null;
    this.#hover?.unpin();
    // A pad's held Y zoom that the peek took over comes back.
    if (this.#zoomOn) this.#setZoom(true);
  }

  /** Hold Inspect (Y / E / O) opened or closed the enlarged focused card (`view/inspect-hold.ts`). */
  #setZoom(zooming: boolean): void {
    this.#zoomOn = zooming;
    if (!zooming) {
      // A finger's peek owns the popover until it lifts.
      if (!this.#peek) this.#hover?.unpin();
      return;
    }
    // A finger's peek keeps the popover; the zoom shows once it lifts (`#endPeek`).
    if (this.#peek) return;
    // Read live on every Board draw, so the popover follows the focus as it moves and goes when it is not on a card.
    this.#hover?.pin(() => {
      // A card drawn as one of a bar's stops: a payment tile, a face on Make the Call's list.
      const stop =
        this.#zoomOn && this.#focusRegion === "board" && !this.#logFocused && this.#focus?.kind === "bar"
          ? this.#frame.barStops[this.#focus.index]
          : undefined;
      const over = stop?.zoom ? this.#hoverArea("zoom") : null;
      if (stop?.zoom && over) return { ...stop.zoom, rect: stop.rect, area: over };
      const card = zoomCardOf(this.#zoomOn, this.#focusRegion === "board" ? this.#readFocus() : null, this.#logFocused);
      const rect = card ? this.#cardRect(card.instanceId) : undefined;
      const area = this.#hoverArea("zoom");
      return card && rect && area ? { id: card.instanceId, rect, area } : null;
    });
  }

  /** What the focus reads: the encounter deck's stop is its top card, which it is a stop for. */
  #readFocus(): FocusTarget | null {
    const top = this.#focus?.kind === "encounterDeck" ? this.#model?.encounterDeckTopInstanceId : null;
    return top ? { kind: "card", instanceId: top } : this.#focus;
  }

  /** The Inspect button: reads the card in focus. */
  #inspectFocus(): void {
    const focus = this.#readFocus();
    if (this.#logFocused) this.#logPanel.inspectCued();
    else if (focus?.kind === "card") this.#inspect(focus.instanceId);
    else if (focus?.kind === "bar") this.#frame.barStops[focus.index]?.inspect?.();
  }

  #setFocus(focus: FocusTarget | null): void {
    if (this.#onBar && focus?.kind === "prompt" && this.#focus?.kind !== "prompt") this.#news.entered(this.#focus);
    const from = this.#focus;
    this.#focus = focus;
    this.#questionRing.stepped();
    this.#handResting = null;
    this.#logFocused = false;
    // The focused target takes over from a mouse left resting on another one.
    if (this.#tableTargets) this.#targetingHoverId = null;
    if (this.#layout?.looseCards && focus && !sameTarget(focus, from)) yieldWhy(this);
    // A greyed Undo says why while keyboard focus is on it (drawn by the next draw).
    this.#controller.setUndoFocus(this.#focus?.kind === "undo");
    this.#redrawFocus(from);
    this.#revealFocus();
  }

  /** The part of a table card the player can see: a table taller than its window may never show two rows whole. */
  #shownRect(id: InstanceId): Rect | null {
    const rect = this.#cardRect(id);
    const layout = this.#layout;
    if (!rect || !layout || !this.#hiddenByScroll(id, rect)) return rect ?? null;
    return cutToWindow(rect, layout.tableWindow);
  }

  /** After a focus step: the ring and its legend move, and the table is drawn again only where it shows the focus. */
  #redrawFocus(from: FocusTarget | null): void {
    const to = this.#focus;
    const anchor = this.#ringAnchor;
    const full = focusNeedsDraw({
      from,
      to,
      selection: this.#controller.selection.kind,
      focusShown:
        this.#zoomOn ||
        this.#peek !== null ||
        this.#tableTargets !== null ||
        this.#controller.targetingPanel() !== null ||
        this.#searchedSheet() !== null,
      drawStale:
        !anchor?.active ||
        this.#drawnInput !== inputSignature(inputDevice()) ||
        this.#drawnSettings !== appSession().settings ||
        railAwaitsDraw(this),
      bound: this.#frame.focusBound,
      greyedWhy: this.#frame.greyedWhy,
      covered: this.#frame.stackedUnder,
      placed: to !== null && this.#frame.focusRects.has(focusKey(to)),
    });
    if (full || !anchor) {
      this.#draw();
      return;
    }
    this.#noteRowFocus();
    this.#drawFocusRing(anchor);
  }

  /**
   * The villain phase docked beside loose cards (its recap too) takes the keys and draws its own ring.
   * Only that phase docks, and it undocks as it goes; asking the scene would miss the draw made while it starts.
   */
  #dockHasFocus(): boolean {
    return this.#layout?.looseCards === true && !!this.#villainDockRects?.panel;
  }

  /**
   * The card keyboard or pad focus is on, when the board holds it: none while the docked phase does, or a hand fan would
   * keep that card up over the others.
   */
  #focusedCard(): InstanceId | null {
    if (this.#dockHasFocus()) return null;
    return this.#focusRegion === "board" && this.#focus?.kind === "card" ? this.#focus.instanceId : null;
  }

  /** Tells each scrolling place where focus is, so what it remembers is never behind a step that drew nothing. */
  #noteRowFocus(card = this.#focusedCard()): void {
    for (const scroll of this.#rowScrolls) scroll.noteFocus(card);
    if (this.#schemeScroll.drawn) this.#schemeScroll.lastFocus = card;
  }

  /** True when a table card's rect is not wholly in the window the scrolling table is seen through (the hand and the targeting panel are never scrolled). */
  #hiddenByScroll(id: InstanceId, rect: Rect): boolean {
    const layout = this.#layout;
    if (!layout || layout.maxScroll <= 0) return false;
    if ((!this.#tableTargets && this.#controller.targetingPanel()) || this.#searchedSheet()) return false;
    if (this.#model?.hand.some((card) => card.instanceId === id)) return false;
    // On its button in the bar (`#seatHiddenSources`).
    if (this.#onButton.has(rect)) return false;
    return !fullyInWindow(rect, layout.tableWindow);
  }

  /**
   * Who can attack or thwart, out of view on another tab or scrolled away, still has a button in the bar that asks: its
   * place on the route is there, or Cancel would be the only stop on the screen.
   */
  #seatHiddenSources(): void {
    const selection = this.#controller.selection;
    if (selection.kind !== "choosingSource") return;
    const { focusRects } = this.#frame;
    for (const { instanceId } of selection.sources) {
      const button = focusRects.get(sourceFocusKey(instanceId));
      const card = focusKey({ kind: "card", instanceId });
      const own = focusRects.get(card);
      if (!button || button === own || (own && !this.#hiddenByScroll(instanceId, own))) continue;
      focusRects.set(card, button);
      this.#onButton.add(button);
    }
  }

  /** Keyboard or pad focus moved onto a table card or pile that is scrolled out of view: scroll it in. */
  #revealFocus(): void {
    const layout = this.#layout;
    const focus = this.#focus;
    if (!layout || layout.maxScroll <= 0 || !focus || this.#focusRegion !== "board") return;
    // Piles lying on the table's own ground scroll with it, as cards do.
    const pile =
      layout.looseCards === true &&
      (focus.kind === "encounterDeck" ||
        focus.kind === "victoryDisplay" ||
        focus.kind === "scenarioArea" ||
        focus.kind === "strip" ||
        (focus.kind === "discard" && layout.zones.myPiles !== null));
    // The play area's own controls lie in it, on every table.
    const inPlayArea = focus.kind === "playAreaHint" || focus.kind === "playAreaSort";
    if (focus.kind !== "card" && !pile && !inPlayArea) return;
    const rect = this.#frame.focusRects.get(focusKey(focus));
    if (!rect) return;
    if (focus.kind === "card" ? !this.#hiddenByScroll(focus.instanceId, rect) : fullyInWindow(rect, layout.tableWindow))
      return;
    this.#scrollTableTo(revealScroll(layout.scrollY, rect, layout.tableWindow, layout.maxScroll));
  }

  /** A group just opened above what a scrolled table shows: its row comes into view. */
  #revealOpened(layout: BoardLayout): void {
    const group = layout.opened?.group ?? null;
    if (group === this.#revealedGroup) return;
    this.#revealedGroup = group;
    if (!layout.opened || layout.maxScroll <= 0 || fullyInWindow(layout.opened.rect, layout.tableWindow)) return;
    this.#scrollTableTo(revealScroll(layout.scrollY, layout.opened.rect, layout.tableWindow, layout.maxScroll));
  }

  /**
   * A target prompt opened with every target out of view (scrolled away on a scrolling table): scroll the first one in,
   * once per set of targets, the way the schemes column already does for its own rows.
   */
  #revealTargets(): void {
    const layout = this.#layout;
    // A hand held large stands over the table wherever it is scrolled.
    const asked =
      !this.#tableAsk?.hand?.lift && (this.#tableAsk || this.#picksCharacter()) ? this.#askedTargets() : null;
    const key = asked?.join(",") ?? null;
    if (key === this.#revealedTargets) return;
    this.#revealedTargets = key;
    if (!asked || !layout || layout.maxScroll <= 0) return;
    const placed = asked.flatMap((id) => {
      const rect = this.#cardRect(id);
      return rect ? [{ id, rect }] : [];
    });
    if (placed.length === 0 || placed.some(({ id, rect }) => !this.#hiddenByScroll(id, rect))) return;
    this.#scrollTableTo(revealScroll(layout.scrollY, placed[0]!.rect, layout.tableWindow, layout.maxScroll));
  }

  #scrollTableTo(next: number): void {
    const layout = this.#layout;
    if (!layout) return;
    const clamped = clampScroll(next, layout.maxScroll);
    if (clamped === layout.scrollY) return;
    this.#tableScroll = clamped;
    this.#scrollDirty = true;
  }

  /** Whether the table may take a wheel or a drag at `pointer`: it scrolls, nothing covers it, and no region of its own owns that spot. */
  #tableTakes(pointer: Phaser.Input.Pointer, wheel = false): boolean {
    const layout = this.#layout;
    if (!layout || layout.maxScroll <= 0) return false;
    const win = layout.tableWindow;
    if (pointer.x < win.x || pointer.x > win.x + win.width || pointer.y < win.y || pointer.y > win.y + win.height)
      return false;
    if ((this.#choiceOpen && this.#askShown === null) || this.#overlayCoversTable()) return false;
    // The box beside the asking card scrolls its own answers.
    if (this.#boxAsk && rectContains(this.#boxAsk.rect, pointer.x, pointer.y)) return false;
    // A sideways row keeps the wheel only: a finger's swipe up or down over it still scrolls the table.
    const own = wheel ? [...this.#frame.innerScroll, ...this.#frame.wheelRows] : this.#frame.innerScroll;
    return !own.some(
      (r) => pointer.x >= r.x && pointer.x <= r.x + r.width && pointer.y >= r.y && pointer.y <= r.y + r.height,
    );
  }

  /** The layout picked, unless this kind of game has only one. */
  #layoutAsked(): string | null {
    return tableLayoutFor(appSession().settings, appSession().store.state.game, roomState());
  }

  /** A decision, and Game Over, wait out a card's motion on loose cards, which always ends. */
  #sheetWaitsForMotion(state: SessionState): boolean {
    if (!state.game?.pendingChoice && !this.#choiceOpen) return false;
    if (!this.#motion.loose.wait(() => this.#afterMotion())) return false;
    if (this.#choiceOpen) {
      this.#choiceOpen = false;
      this.scene.stop(SCENES.choice);
    }
    return true;
  }

  #afterMotion(): void {
    const state = appSession().store.state;
    if (this.#replay) return;
    if (!state.game?.outcome) {
      this.#syncChoiceOverlay(state);
      // What was held back for the sheet (an announcement, a tip) has its turn if none opened.
      this.#draw();
    } else if (!this.#outcomeHeld) {
      this.#showOutcome();
    }
  }

  /**
   * Every key, pad button and wheel turn ends a card's motion before anything else hears it: these are the first
   * listeners, so a sheet the motion was holding is open, and owns the press, by the time the table's are asked.
   * A pointer's press is the motion's own to hear.
   */
  #endMotionOnPress(): void {
    const end = (): void => {
      // The picked card first: ending the other motion draws, which would start one still waiting.
      this.#motion.tableChanges.chosen.finish();
      this.#motion.loose.finish();
    };
    // A press anywhere ends a picked card's way to its pile (the loose motion listens for its own).
    const press = (): void => void this.#motion.tableChanges.chosen.finish();
    this.input.on(Phaser.Input.Events.POINTER_DOWN, press);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.off(Phaser.Input.Events.POINTER_DOWN, press));
    const wheel = (): void => {
      end();
      this.#shutHeldPeek();
    };
    this.input.keyboard?.on("keydown", end);
    this.input.gamepad?.on("down", end);
    this.input.on("wheel", wheel);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.off("wheel", wheel));
  }

  /** A hidden tab or a paused table has no frames to move cards in: the motion ends there and then. */
  #endMotionWhenAway(): void {
    const away = (): void => void this.#motion.loose.finish();
    const scene = [Phaser.Scenes.Events.PAUSE, Phaser.Scenes.Events.SLEEP] as const;
    for (const event of scene) this.events.on(event, away);
    this.game.events.on(Phaser.Core.Events.HIDDEN, away);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const event of scene) this.events.off(event, away);
      this.game.events.off(Phaser.Core.Events.HIDDEN, away);
    });
  }

  /** Every place on the table is about to move: a card in motion was placed by the old ones. */
  #placesMove(): void {
    this.#motion.loose.finish();
    this.#villainMotion?.finish();
    this.#villainMotion?.forget();
  }

  /** Draws the table in a layout just put in use. */
  #redrawLaidOut(): void {
    this.#draw();
    this.#tellPlacesMoved();
  }

  /** What is open over the table stands by its zones, which have just moved. */
  #tellPlacesMoved(): void {
    this.events.emit(VILLAIN_DOCK_CHANGED, this.#villainDockRects);
    if (this.scene.isActive(SCENES.choice)) (this.scene.get(SCENES.choice) as ChoiceOverlay).refresh();
  }

  /** The villain phase is docked on ground of its own, with the whole table laid out clear of it. */
  #dockedClear(): boolean {
    const request = this.#villainDock?.request;
    // A small screen's log lies over all of it.
    if (request === "log") return this.#layout?.smallScreen !== true;
    return request === "rail" || (this.#villainDock !== null && !!this.#layout?.villainFoot);
  }

  /** Any overlay that owns the screen over the table. The docked villain phase leaves the table beside it live. */
  #overlayCoversTable(): boolean {
    const docked = this.#dockedClear() || this.phaseAside();
    return (
      (this.scene.isActive(SCENES.villainPhase) && !docked) ||
      this.#spotlightCovers() ||
      playSheetCovering() ||
      TABLE_OVERLAYS.some((key) => this.scene.isActive(key))
    );
  }

  readonly #onTableWheel = (pointer: Phaser.Input.Pointer, _objects: unknown, _dx: number, dy: number): void => {
    if (!this.#tableTakes(pointer, true)) return;
    const mode = (pointer.event as WheelEvent | undefined)?.deltaMode ?? 0;
    this.#scrollTableTo(this.#layout!.scrollY + wheelPixels(dy, mode));
  };

  readonly #onTableDown = (pointer: Phaser.Input.Pointer): void => {
    // A press anywhere on the table drops a seat take still waiting on the host (#1079 review).
    appSession().store.cancelSeatTake();
    // Another button of the mouse that drags an arrow or a card lets go of it.
    if (this.#aim?.isFollowing(pointer)) this.#aim.cancel();
    if (this.#pull?.isFollowing(pointer)) this.#pull.cancel();
    if (pointer.wasTouch && this.#tableTakes(pointer)) this.#tableDrag.down(pointer.id, pointer.x, pointer.y);
  };

  readonly #onTableMove = (pointer: Phaser.Input.Pointer): void => {
    if (this.#aim?.isFollowing(pointer)) this.#aim.move();
    if (!pointer.isDown || !pointer.wasTouch) return;
    if (this.#dragging) return;
    const delta = this.#tableDrag.move(pointer.id, pointer.x, pointer.y);
    if (delta !== 0 && this.#layout) this.#scrollTableTo(this.#layout.scrollY + delta);
  };

  readonly #onTableUp = (pointer: Phaser.Input.Pointer): void => {
    this.#tableDrag.up(pointer.id);
    if (this.#peek?.pointer === pointer) this.#peekLifted();
    // Only the last button's release is the drop.
    if (this.#aim?.isFollowing(pointer) && !pointer.isDown) void this.#dropAim(pointer.wasCanceled);
    if (this.#pull?.isFollowing(pointer) && !pointer.isDown) void this.#dropPull(pointer.wasCanceled);
  };

  /** Where the arrow's label may stand: over the top strip as far as the log reaches, else under it. */
  #labelRoom(): LabelRoom {
    const { width, height } = this.scale.gameSize;
    const view = this.#layout?.viewport ?? { x: 0, y: 0, width, height };
    const log = this.#logTickerRect;
    return { view, under: this.#layout?.tableWindow.y ?? view.y, buttons: log ? log.x + log.width : view.x };
  }

  /**
   * A press has left a hero, an ally, or an upgrade or support with an ability to aim: an arrow follows the pointer, or
   * the card says it is exhausted.
   */
  #startAim(id: InstanceId, pointer: Phaser.Input.Pointer): void {
    const aim = this.#aim;
    if (!aim || this.#dragging || this.#controller.dragHeldBack()) return;
    const start = this.#controller.dragStart(id);
    if (!start) return;
    this.#tableDrag.up(pointer.id);
    if (start.kind === "aim") {
      this.#controller.dropQueuedPress();
      aim.begin(start.aim, pointer);
      if (this.#tip?.displayed) this.#draw();
      // Targets still being worked out (#1365) are drawn once they are in, or asked for again.
      void appSession().store.pendingTargets();
      return;
    }
    const game = this.#drawnGame;
    if (!game) return;
    this.#motion.refuseDrag(id);
    this.#draw();
    aim.note(id, exhaustedWords(game, start.id));
  }

  /** The table was drawn again: the arrow goes on where it was, unless what it was about is gone. */
  #renderAim(): void {
    const aim = this.#aim;
    const source = aim?.source ?? null;
    if (aim && source !== null) {
      // Nor on a table that has turned into one with nothing to drag: another layout.
      const here = this.#layout?.looseCards === true && this.#shownRect(source) !== null;
      const now = here ? this.#controller.dragStart(source) : null;
      if (now?.kind !== "aim") aim.cancel();
      else aim.refresh(now.aim);
    }
    aim?.render();
  }

  /** A press has pulled a card up out of the hand: it follows the pointer. */
  #startPull(id: InstanceId, pointer: Phaser.Input.Pointer): void {
    const pull = this.#pull;
    // Nor while the game's answer to the last play is awaited: it would take no other.
    if (!pull || this.#dragging || pull.dropped || appSession().store.state.inFlight) return;
    if (this.#controller.pullHeldBack(id)) return;
    const start = this.#controller.handPull(id);
    if (!start) return;
    this.#tableDrag.up(pointer.id);
    this.#controller.dropQueuedPress();
    pull.begin(start, pointer);
    if (this.#tip?.displayed) this.#draw();
  }

  /** The table was drawn again: the card is still held, unless it has left the hand or it is no longer the time to play. */
  #renderPull(): void {
    const pull = this.#pull;
    const source = pull?.source ?? null;
    if (pull && source !== null) {
      const now = this.#controller.handPull(source);
      if (now) pull.refresh(now);
      else pull.cancel();
    }
    pull?.render();
  }

  async #dropPull(cancelled: boolean): Promise<void> {
    const pull = this.#pull;
    if (!pull) return;
    if (cancelled) return pull.cancel();
    const drop = pull.drop();
    if (!drop) return;
    const played = this.#controller.commitPull(drop.source, drop.target);
    // It asks something first (its price, most often): the card glides back to the hand meanwhile.
    if (this.#controller.selection.kind !== "idle") pull.goBack();
    await played;
    // Refused after all.
    if (this.#handSlot(drop.source) && pull.dropped?.source === drop.source) pull.goBack();
  }

  /** Where a hand card lies, upright; null for one that is not in the hand drawn now. */
  #handSlot(id: InstanceId): Rect | null {
    if (!this.#model?.hand.some((card) => card.instanceId === id)) return null;
    return this.#frame.handTurns.get(id)?.rect ?? this.#frame.hitRects.get(id) ?? null;
  }

  #dimHandSlot(id: InstanceId, alpha: number): void {
    this.#pullShade?.destroy();
    this.#pullShade = null;
    const box = this.#frame.handBoxes.get(id);
    if (box) {
      box.setAlpha(alpha);
      return;
    }
    const place = alpha < 1 ? this.#handSlot(id) : null;
    // Only what shows of it, where the row is cut off at its ends.
    const slot =
      place && this.#frame.handStrip.reduce<Rect | null>((seen, strip) => seen && clipHoverRect(seen, strip), place);
    if (!slot) return;
    this.#pullShade = this.add.graphics();
    this.#pullShade.fillStyle(surface.ink.hex, 1 - alpha).fillRect(slot.x, slot.y, slot.width, slot.height);
  }

  /** A hand card's face for the likeness that is dragged, drawn by itself and handed over. */
  #pulledFace(id: InstanceId, size: Rect): readonly Phaser.GameObjects.GameObject[] {
    const card = this.#model?.hand.find((each) => each.instanceId === id);
    if (!card) return [];
    const count = this.children.list.length;
    drawPulledCard(this, this.#art, size, card);
    return this.children.list.slice(count);
  }

  /** A table of loose cards asks in its yellow box what the classic one and a lesson ask over the table. */
  #asksInBox(): boolean {
    return this.looseCardsShown() && !appSession().guidedRun;
  }

  /**
   * A question over a drop: by the time it is answered the arrow is long gone, so the blow shows its line of aim, and a
   * card out of the hand is back in it.
   */
  #askAboutDrop(ask: () => void): void {
    this.#motion.loose.dropped = null;
    this.#pull?.goBack();
    ask();
  }

  async #dropAim(cancelled: boolean): Promise<void> {
    if (cancelled) return this.#aim?.cancel();
    const drop = this.#aim?.drop();
    if (!drop) return;
    const { power, use } = drop.words;
    if (use) return this.#controller.commitAbilityDrag(drop.source, use, drop.target);
    if (power === "play") return;
    const { loose } = this.#motion;
    loose.dropped = drop.source;
    await this.#controller.commitDrag(drop.source, power, drop.target);
    // It asked something first, or was refused: the blow comes later, with its line of aim.
    if (loose.dropped === drop.source) loose.dropped = null;
  }

  /** The felt in `area`, and what the table layout lays on it there. */
  #drawTableGround(layout: BoardLayout, area: Rect): void {
    paintDotGrid(this, area, "ink", dotGrid.onInk);
    currentTableLayout().drawGround?.(this, layout, area, this.#tableCast());
  }

  /** `villainPictureScenario` for the table as last asked: the ground is redrawn on every scroll step. */
  #villainPictureMemo: { readonly key: string; readonly scenarioId: string | null } | null = null;

  #villainPicture(scenarioId: string | undefined, cardId: string, game: GameState): string | null {
    const villains = game.villains.length;
    const teams = game.teams !== undefined && game.teams !== null;
    const key = `${scenarioId}|${cardId}|${villains}|${teams}`;
    if (this.#villainPictureMemo?.key !== key) {
      const scenario = gameScenarios().find((s) => s.id === scenarioId);
      this.#villainPictureMemo = { key, scenarioId: villainPictureScenario({ scenario, cardId, villains, teams }) };
    }
    return this.#villainPictureMemo.scenarioId;
  }

  /** Who the drawn table is between, for a layout whose ground shows them. */
  #tableCast(): TableCast {
    const model = this.#drawnModel;
    const game = this.#drawnGame;
    const still = appSession().settings.reducedMotion;
    if (!model || !game) return { hero: null, villain: null, still };
    const config = appSession().store.state.config;
    const characterOf = (panel: CharacterPanel, scenarioId: string | null): TableCharacter | null => {
      const cardId = game.instances[panel.instanceId]?.cardId;
      return cardId ? { cardId, scan: panel.art, scenarioId } : null;
    };
    const villain = model.villain ? characterOf(model.villain, null) : null;
    return {
      hero: characterOf(model.me, null),
      villain: villain && { ...villain, scenarioId: this.#villainPicture(config?.scenarioId, villain.cardId, game) },
      still,
    };
  }

  /**
   * The ground and the input shield of the pinned bands on a scrolling table: scrolled content passes under the chrome
   * (and the phone's tab row) above the window and the hand and action bar below it. Opaque, so nothing shows through,
   * and interactive, so nothing under them hears a press: Phaser's own hit test stops at the shield, and the tap router
   * is told the same (`setTapOccluders`). The pinned zones draw after this, on top.
   */
  #drawScrollBands(layout: BoardLayout): void {
    const { width, height } = this.scale.gameSize;
    const win = layout.tableWindow;
    const bottomY = win.y + win.height;
    const bands: Rect[] = [
      { x: 0, y: 0, width, height: win.y },
      { x: 0, y: bottomY, width, height: Math.max(0, height - bottomY) },
    ];
    for (const band of bands) {
      if (band.height <= 0) continue;
      this.add.graphics().fillStyle(surface.ink.hex, 1).fillRect(band.x, band.y, band.width, band.height);
      this.#drawTableGround(layout, band);
      this.add.zone(band.x, band.y, band.width, band.height).setOrigin(0, 0).setInteractive();
    }
    setTapOccluders(this, bands);
  }

  /** What A does on the focused stop, for its legend: a card on the table with nothing to use there only opens. */
  #activateMeaning(): "Select" | "Inspect" {
    const focus = this.#focus;
    if (focus?.kind === "encounterDeck") return "Inspect";
    if (focus?.kind !== "card" || this.#controller.selection.kind !== "idle") return "Select";
    if (this.#layout?.looseCards && this.#frame.cardActivate.has(focus.instanceId)) return "Select";
    return this.#controller.opensOnActivate(focus.instanceId) ? "Inspect" : "Select";
  }

  /** Where the hand's tags are once its cards have come to where they are going. */
  #handTagBounds(): Rect[] {
    const { handBoxes, handTags, handTurns } = this.#frame;
    const sliding = [...handBoxes].flatMap(([id, box]) => {
      const to = handTurns.get(id);
      if (!box.active || !to) return [];
      const { x, y, angle, scaleX } = box;
      box.setPosition(to.rect.x + to.rect.width / 2 - (box.parentContainer?.x ?? 0), to.rect.y + to.rect.height / 2);
      // One still gliding home from the hand held large is larger than it rests.
      box.setAngle(to.angle).setScale(1);
      return [() => box.setPosition(x, y).setAngle(angle).setScale(scaleX)];
    });
    const bounds = handTags.filter((tag) => tag.active).map((tag) => tag.getBounds());
    for (const back of sliding) back();
    return bounds;
  }

  /** What the key strip is placed against on loose cards: the card under its tags, and what it must not lie on. */
  #legendAround(card: Rect): LegendAround {
    const tags = this.#handTagBounds();
    const docked = [
      this.#frame.promptBox,
      this.#frame.askStrip,
      this.#villainDockRects?.panel,
      this.#sidePanelRect,
      this.#tableTargets?.label(),
    ];
    return {
      card: raisedOver(card, tags),
      keepClear: legendKeepClear(card, this.scale.gameSize, docked, [
        ...this.#frame.hitRects.values(),
        ...this.#frame.focusRects.values(),
        ...this.#frame.pileRects.values(),
        ...this.#frame.sideWords,
        ...tags,
      ]),
    };
  }

  /**
   * A sheet of cards that closes gives the ring back to the card it was opened from. Before the table is drawn, so the
   * hand is drawn around that card.
   */
  #followCardSheet(): void {
    const sheetUp = this.#searchedSheet() !== null;
    const onSheet = this.#focus?.kind === "bar" || this.#focus?.kind === "cancel";
    if (this.#sheetUp && !sheetUp && onSheet) this.#focus = this.#focusBeforeSheet;
    if (sheetUp !== this.#sheetUp) this.#focusBeforeSheet = null;
    this.#sheetUp = sheetUp;
  }

  /** A card of the hand that a question's box has spread over: no stop while it is up. One it may be paid with stays. */
  #underPromptBox(id: InstanceId): boolean {
    const { promptBox, promptOverHand, focusRects } = this.#frame;
    if (!promptOverHand) return false;
    const at = focusRects.get(focusKey({ kind: "card", instanceId: id }));
    if (!promptBox || !at || !mostlyUnder(at, promptBox)) return false;
    return this.#model?.hand.some((card) => card.instanceId === id) === true;
  }

  /**
   * Before the table is drawn: the ring's place is kept as the table begins to ask something (a payment, an attacker, an
   * enemy), and given back once nothing is asked. Whether it is still a stop is known after the draw (`#placeFocusRing`).
   */
  #followQuestion(): void {
    const asking = this.#controller.selection.kind !== "idle";
    const back = this.#questionRing.follow(asking, { focus: this.#focus, resting: this.#handResting }, Date.now());
    // On one of a card's several payment tiles (Support Staff) the player has gone on to that card: it stays there.
    const onTile = this.#focus?.kind === "bar" && this.#barHeld?.key?.startsWith("payment:") === true;
    if (!back || onTile) return;
    this.#focus = back.focus;
    this.#handResting = back.resting;
  }

  /** `over` puts a ring made between draws where a draw would have: above the table, under what is drawn after it. */
  #drawFocusRing(over?: Phaser.GameObjects.GameObject): void {
    const card = this.#placeFocusRing(over);
    // The legend strip above a focused card: what Select / Inspect / Esc do with it. Moved, not rebuilt, as focus steps.
    const { width, height } = this.scale.gameSize;
    // While a hold layer's sheet is up the legend strip gives way to it (they would share the same strip of table).
    // Below the top bar, whose buttons the strip would lie on over a card that reaches the top of the table.
    const table = { x: 0, y: this.#barBottom, width, height: height - this.#barBottom };
    // On loose cards the strip stays off the cards, the controls and whatever is docked beside the table.
    const loose = this.#layout?.looseCards === true;
    // Under the targeting panel it has no clear place, and the panel's cards carry their own glyphs.
    const shown = loose && this.#targetingPanelUp ? null : card;
    const around = loose && shown ? () => this.#legendAround(shown) : null;
    this.#hints.legend(shown, table, this.#escapeMeaning(), this.#activateMeaning(), around);
    // Whatever a hint's `when` reads (the Esc glyph under MENU) may have changed with the focus.
    this.#hints.refresh();
  }

  #storyTakesEscape(): boolean {
    return storyTakesEscape({
      idle: this.#controller.selection.kind === "idle",
      queuedPress: this.#controller.hasQueuedPress(),
      peeking: appSession().store.state.peekSeat !== null,
    });
  }

  /** A group of cards is out on the table, for Escape to fold. */
  #groupOut(): boolean {
    return !!this.#layout?.cardGroups && this.#stacks.opened !== null;
  }

  /** The cards on the table the game asks to choose among, or null. */
  #askedCards(): readonly InstanceId[] | null {
    const { selection } = this.#controller;
    if (this.#controller.readOnly) return null;
    if (selection.kind === "targeting") return selection.action.targets.map((id) => id as InstanceId);
    if (this.#tableAsk) return this.#askedTargets();
    return this.#controller.pickIds();
  }

  /** What Esc / B does right now (`view/escape-meaning.ts`): back out of something, or open Pause. */
  #escapeMeaning(): "back" | "pause" {
    return escapeMeaning({
      guideGateOpen: this.#controller.hasGuideGate(),
      guideStepActive: this.#guide?.escapeActs() ?? false,
      logFocused: this.#logOpen,
      tipShown:
        (this.#storyTakesEscape() && (this.#missionCard?.open || this.#story?.escapeActs() || false)) ||
        (this.#tip?.escapeActs() ?? false),
      selectionIdle: this.#controller.selection.kind === "idle" && !this.#controller.hasQueuedPress(),
      seatPeek: appSession().store.state.peekSeat !== null,
      groupOpen: this.#groupOut(),
    });
  }

  /** The guide's "Press G…" line names the key or button in use: redraw the guide when that changes. */
  #watchGuideHint(): void {
    let shown = guideHintText(inputDevice(), appSession().settings);
    let hintRedrawQueued = false;
    const off = onInputDeviceChange((state) => {
      const next = guideHintText(state, appSession().settings);
      if (next === shown) return;
      shown = next;
      // Only where a line on screen names the input in use: any other table looks the same.
      if (!this.#guide?.hintRead && !this.#tip?.hintRead) return;
      // Not from inside the window's capture listener: that runs before Phaser has handled the very press that changed
      // the mode (a first touch after the mouse), and a redraw there destroys the zones the press is about to land on.
      // The next update step is after the frame's queued input has been delivered.
      if (hintRedrawQueued) return;
      hintRedrawQueued = true;
      this.events.once(Phaser.Scenes.Events.UPDATE, () => {
        hintRedrawQueued = false;
        if (this.#guide || this.#tip) this.requestGuideRedraw();
      });
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
  }

  /** A hand card scrolled out of its row takes no ring: it would land on what lies beside the hand. */
  #scrolledOutOfHand(target: FocusTarget, rect: Rect): boolean {
    const row = this.#frame.handStrip[0];
    if (target.kind !== "card" || !row) return false;
    const mid = rect.x + rect.width / 2;
    const outside = mid < row.x || mid > row.x + row.width;
    return outside && this.#model?.hand.some((card) => card.instanceId === target.instanceId) === true;
  }

  /**
   * Where the ring goes when the stop it was on (`from`) is gone: to an answer of the question now open (paying, an
   * attacker to choose), or for a controller, which has nothing else to point with, to a card once the table is idle
   * again. A mouse counts as the keyboard's side: its ring, there from the turn's start, moves too, as it does onto
   * an enemy to pick; with nothing focused there is none until the first key.
   */
  #focusInstead(from: FocusTarget | null): FocusTarget | null {
    const { mode } = inputDevice();
    if (this.#controller.readOnly || mode === "touch" || (mode !== "pad" && !from)) return null;
    if (this.#controller.selection.kind === "idle") {
      if (mode !== "pad" || !from || this.#tableViewCovered) return null;
      // Docked beside the table, the villain phase has the presses and a ring of its own.
      if (this.#villainDockRects?.panel) return null;
      // Scrolled off its row by the right stick: the card is still there, so the ring does not run off to another.
      if (from.kind === "card" && this.#scrollRowOf(from.instanceId)) return null;
    }
    // Of these the one card on the route is what the question is about, and a press of it calls the question off.
    const { kind } = this.#controller.selection;
    const inButtons = kind === "choosingHandUse" || kind === "choosingAbility" || kind === "choosingDestination";
    const target = questionStartFocus(this.#controller.focusOrder(), this.#frame.barStops, (stop) => {
      if (inButtons && stop.kind === "card") return false;
      const rect = this.#frame.focusRects.get(focusKey(stop));
      if (!rect || this.#scrolledOutOfHand(stop, rect)) return false;
      return stop.kind !== "card" || !this.#hiddenByScroll(stop.instanceId, rect);
    });
    if (!target) return null;
    this.#questionRing.moved(target, Date.now());
    // The hand is already drawn, with this card lying in it: it lifts when the player comes to it.
    this.#handResting = target.kind === "card" ? target.instanceId : null;
    return target;
  }

  /** Draws the focus ring; returns the focused card's rect when the legend strip belongs over it, else null. */
  #placeFocusRing(over?: Phaser.GameObjects.GameObject): Rect | null {
    this.#focusRing?.destroy();
    this.#focusRing = null;
    this.#missionCard?.showRing(null);
    // While focus is in the guide region (§3.10, §7 fix), the board's own ring stays hidden — the guide/tip
    // widget draws its own ring (`McGuidePanel`/`McGuideCallout`/`McTipToast#focusAt`) so there is never a
    // visible ring on both surfaces at once.
    // The log has no stop to ring, so the ring goes round the panel; a tab or layout that no longer shows it ends the focus.
    if (this.#focusRegion === "board" && this.#logFocused && !this.#sidePanelRect) this.#logFocused = false;
    const logRing = this.#focusRegion === "board" && this.#logFocused ? this.#sidePanelRect : null;
    // Set once a draw: a mark turned off and on again would forget the name the controller stepped to. A decision
    // peeking beside the open log keeps its card names marked too (issue #1516).
    this.#logPanel.showRing(logRing, this.#decisionLogCue);
    // The decision's controller is on the log's names: the table's ring and its legend ("E Inspect") would promise a press
    // the log takes. The table's focus is kept for when the decision is answered.
    // A decision asked on this table has the keys and its own ring on what it offers.
    // So has one that stepped aside to its banner.
    if (this.#focusRegion !== "board" || logRing || this.#decisionLogCue || this.#askShown !== null) return null;
    if (choicePeeking()) return null;
    if (this.#dockHasFocus()) return null;
    // A new cost prompt (the next answer a compound cost owes) starts on the bar's first stop, not the last one's.
    const was = this.#focus;
    const promptSerial = this.#controller.costPromptSerial();
    if (promptSerial !== this.#costPromptSerial) {
      this.#costPromptSerial = promptSerial;
      if (this.#focus?.kind === "bar") this.#focus = firstBarStop(this.#focus);
    } else this.#focus = heldBarStop(this.#focus, this.#barHeld, this.#frame.barStops);
    if (this.#focus) this.#tableViewCovered = false;
    else if (this.#tableViewCovered && this.#frame.focusRects.has(focusKey({ kind: "tableView" })))
      this.#focus = { kind: "tableView" };
    const instead = this.#questionRing.otherwise;
    this.#focus ??= this.#focusInstead(was);
    const focus = this.#focus;
    if (!focus) return null;
    if (!isPassingStop(focus)) this.#focusBeforeStory = focus;
    // The story line is drawn after this pass: the ring is drawn again once it has its place.
    if (isPassingStop(focus) && !this.#frame.focusRects.has(focusKey(focus))) return null;
    // Focus that has fallen off the route (the card was played) is dropped
    // rather than drawn somewhere stale.
    if (!this.#controller.focusOrder().some((target) => sameTarget(target, focus))) {
      this.#tableViewCovered = this.#onBar && focus.kind === "tableView";
      this.#controller.setUndoFocus(false);
      // A sheet of cards opened from the focused card (Make the Call): the ring goes to its first card.
      const start = this.#frame.barStops.findIndex((stop) => stop.start);
      // A stop of the sheet's own went with the page it was on: the card is still the one to go back to.
      if (start >= 0 && focus.kind !== "bar") this.#focusBeforeSheet = focus;
      const shown: FocusTarget | null =
        focus.kind === "bar" && this.#barStopCard ? { kind: "card", instanceId: this.#barStopCard } : null;
      this.#barStopCard = null;
      if (start >= 0) this.#focus = { kind: "bar", index: start };
      // One of a card's several payment tiles (Support Staff), gone with the payment: the ring goes to the card.
      else if (shown && this.#controller.focusOrder().some((t) => sameTarget(t, shown))) this.#focus = shown;
      else if (instead && this.#controller.focusOrder().some((t) => sameTarget(t, instead))) {
        this.#focus = instead;
        this.#questionRing.moved(instead, Date.now());
      } else this.#focus = this.#focusInstead(focus);
      return this.#focus ? this.#placeFocusRing() : null;
    }
    this.#barHeld = focus.kind === "bar" ? { index: focus.index, key: this.#frame.barStops[focus.index]?.key } : null;
    this.#barStopCard = focus.kind === "bar" ? (this.#frame.barStops[focus.index]?.zoom?.id ?? null) : null;
    const rect = this.#frame.focusRects.get(focusKey(focus));
    if (!rect) return null;
    if (this.#scrolledOutOfHand(focus, rect)) return null;
    // Its buttons are DOM, over the canvas: so is their ring.
    if (focus.kind === "missionCard") {
      this.#missionCard?.showRing(rect);
      return null;
    }
    this.#focusRing = new McSelectionRing(this, undefined, true);
    // Static, not pulsing: the ring says "here you are", not "act now".
    const box = focus.kind === "card" ? this.#frame.handBoxes.get(focus.instanceId) : undefined;
    const turned = focus.kind === "card" ? this.#frame.handTurns.get(focus.instanceId)?.rect : undefined;
    const onFan = box?.active === true && turned !== undefined;
    if (onFan) {
      // In the card's own container, under its tags: it lies, lifts and slides with the card.
      const { width, height } = turned;
      this.#focusRing.show({ x: -width / 2, y: -height / 2, width, height }, "static", true);
      const tag = box.list.findIndex((child) => this.#frame.handTags.includes(child as Phaser.GameObjects.Text));
      box.addAt(this.#focusRing.graphics, tag < 0 ? box.length : tag);
    } else this.#focusRing.show(rect, "static", true);
    if (over && !onFan) this.children.moveTo(this.#focusRing.graphics, this.children.getIndex(over) + 1);
    // A question in the title bar stands above the table: so does the ring on its buttons.
    if (this.#onBar && focus.kind === "prompt") this.#focusRing.graphics.setDepth(1002);
    // The story line is drawn above the table, so its ring goes above it.
    if (isPassingStop(focus)) this.#focusRing.graphics.setDepth(1002);
    // On a hand card the ring runs along the card's top edge, where its tag hangs: the ring goes under the tags, over
    // the cards, so the tag stays readable (#1126). It is then also under what the board draws after the hand (the
    // tabbed strip's scroll fade, the piles), as the card itself is.
    const tagLayer = this.#frame.handTagLayer[0];
    if (
      focus.kind === "card" &&
      !onFan &&
      tagLayer?.active &&
      this.#model?.hand.some((card) => card.instanceId === focus.instanceId)
    )
      this.children.moveBelow(this.#focusRing.graphics, tagLayer);
    // A payment tile that is a stop of its own reads as its card. A sheet's faces have their buttons beside them.
    const onCard = this.#readFocus()?.kind === "card" || (this.#barStopCard !== null && !this.#sheetUp);
    return onCard && this.#layout && glyphsFitTable(this.#layout) ? rect : null;
  }

  /**
   * Registers a card as focusable and tappable. An open target or payment
   * prompt gets the tap first; otherwise it falls through to `onTap`.
   */
  #makeTapTarget(
    rect: Rect,
    id: InstanceId,
    onTap?: () => void,
    drag?: RowDrag,
    onHover?: (over: boolean) => void,
    clip?: Rect | readonly Point[],
    modeTap: "answer" | "own" = "answer",
    host?: InstanceId,
  ): void {
    const key = focusKey({ kind: "card", instanceId: id });
    // A small picture over its host leaves the focus on a card's own place, where it has one.
    if (!host || !this.#frame.focusRects.has(key)) this.#frame.focusRects.set(key, rect);
    if (modeTap === "answer") this.#pressAnswers.add(this.#tapAnswers(id, host));
    addTapTarget(this, rect, {
      onTap: () => {
        const mark = this.#villainMarks.find((entry) => entry.instanceId === id);
        if (mark) return mark.onPress();
        const answers = this.#tapAnswers(id, host);
        if (modeTap !== "own" && this.#readsBeforePick(answers)) return;
        const ask = this.#askShown === "table" ? this.#tableAsk : null;
        if (ask && modeTap !== "own" && this.#askedTargets().includes(answers)) return ask.press(answers);
        // With no pointer to rest on it, a card that cannot be chosen says why when it is pressed.
        if (this.#tableTargets && this.#tablePointable.includes(answers)) this.#targetingHoverId = answers;
        if (modeTap === "own" || !this.#controller.tapInMode(answers)) onTap?.();
        else if (this.#tableTargets && this.#controller.selection.kind === "targeting") this.#draw();
      },
      onInspect: () => this.#inspect(id),
      onHoldPeek: (pointer) => this.#startPeek(id, pointer),
      onDrag: drag?.onDrag,
      onDragEnd: drag?.onDragEnd,
      onPress: drag?.onPress,
      ...(drag !== undefined && drag === this.#hand.drag && this.#controller.pullsFromHand(id)
        ? {
            aim: {
              // A finger's sideways swipe never lifts a card, whether or not this many cards scroll; nor does a mouse's
              // where they do. While the board asks something (a price, a target) every pull is the hand's own scroll.
              axis: (pointer) =>
                appSession().settings.dragFromHand && this.#controller.selection.kind === "idle"
                  ? dragAxisOf({ inRow: pointer.wasTouch || this.#hand.canScroll, tableScrolls: false })
                  : null,
              begin: (pointer) => this.#startPull(id, pointer),
            },
          }
        : {}),
      // A "+N" badge or strip ("own") stands for several cards: it opens them, and is none of them to pull.
      ...(this.#layout?.looseCards &&
      modeTap !== "own" &&
      (!host || host === id ? this.#controller.dragsFrom(id) : this.#controller.dragsAbility(id))
        ? {
            aim: {
              axis: (pointer) =>
                !appSession().settings.dragToTarget
                  ? null
                  : dragAxisOf({
                      inRow: drag !== undefined && (this.#scrollRowOf(id)?.row.canScroll ?? true),
                      tableScrolls: pointer.wasTouch && (this.#layout?.maxScroll ?? 0) > 0,
                    }),
              begin: (pointer) => this.#startAim(id, pointer),
            },
          }
        : {}),
      key: id as string,
      onHover,
      ...(clip && ("x" in clip ? { clip } : { shape: clip })),
    });
  }

  /** The scenario's printed rules cards (God of Lies' Shatter the Illusion), looked up once per game. */
  #referenceCardList: { readonly scenarioId: string | undefined; readonly cards: readonly ReferenceCardView[] } | null =
    null;

  #referenceCards(): readonly ReferenceCardView[] {
    const scenarioId = appSession().store.state.config?.scenarioId;
    const known = this.#referenceCardList;
    if (known && known.scenarioId === scenarioId) return known.cards;
    const cards = referenceCardViews(gameScenarios().find((scenario) => scenario.id === scenarioId));
    this.#referenceCardList = { scenarioId, cards };
    return cards;
  }

  /**
   * Opens the Inspect overlay over the board. ◂ ▸ step through `siblings` when
   * given (your discard pile), else through the hand when the card came from there.
   */
  #inspect(id: InstanceId, siblings?: readonly InstanceId[]): void {
    const list = siblings ?? this.handRowIds();
    this.scene.launch(SCENES.inspect, {
      instanceId: id,
      ...(list.includes(id) ? { siblings: list, handRow: siblings === undefined } : {}),
    });
  }

  /** The cards in the hand row as drawn now (with any playable from elsewhere, an Arrow on the Quiver): Inspect steps it. */
  handRowIds(): readonly InstanceId[] {
    return this.#model?.hand.map((card) => card.instanceId) ?? [];
  }

  /**
   * Fans the form cards beside the play area out, or folds them back (issue #308). The column widens or narrows over a
   * short tween, redrawing the table each frame so the play row slides over with it; reduced motion snaps.
   */
  #setFormFan(open: boolean): void {
    if (this.#formFanOpen === open) return;
    this.#formFanOpen = open;
    this.#formFanTween?.stop();
    this.#formFanTween = null;
    const target = open ? 1 : 0;
    if (appSession().settings.reducedMotion || !this.scene.isActive()) {
      this.#formFanT = target;
      this.#draw();
      return;
    }
    const from = this.#formFanT;
    this.#formFanTween = this.tweens.addCounter({
      from,
      to: target,
      duration: FORM_FAN_TWEEN_MS,
      ease: "Cubic.easeOut",
      onUpdate: (tween) => {
        this.#formFanT = tween.getValue() ?? target;
        this.#draw();
      },
      onComplete: () => {
        this.#formFanTween = null;
        this.#formFanT = target;
        this.#draw();
      },
    });
  }

  /** Fans a discard pile out in the pile overlay; an empty pile opens nothing. */
  #openPile(name: string, ids: readonly InstanceId[]): void {
    if (ids.length === 0 || this.scene.isActive(SCENES.pileView)) return;
    this.scene.launch(SCENES.pileView, { from: SCENES.board, name, ids } satisfies PileViewData);
  }

  #openScenarioArea(name: string): void {
    // The game the pile was drawn from: while the villain phase replays, the live one is already past it.
    const game = tableGame(appSession().store.state.game);
    if (!game || this.scene.isActive(SCENES.pileView)) return;
    const pile = scenarioAreaPile(game, name);
    if (pile.ids.length === 0) return;
    // In the Collector's museum the pile is a gallery (#1682), with the count against the number that loses.
    const limit = this.#model?.scenarioAreas.find((area) => area.name === name)?.limit ?? null;
    const museum = museumGallery(game, name, pile.ids, limit);
    this.scene.launch(SCENES.pileView, {
      from: SCENES.board,
      ...pile,
      game,
      ...(museum ? { museum } : {}),
    } satisfies PileViewData);
  }

  #openSchemeFan(schemes: readonly SchemePanel[], onPick: (id: InstanceId) => void): void {
    if (schemes.length === 0 || this.scene.isActive(SCENES.schemeFan)) return;
    const origin = this.#frame.hoverSizeRects.get(schemes[0]!.instanceId) ?? null;
    this.scene.launch(SCENES.schemeFan, { from: SCENES.board, schemes, origin, onPick } satisfies SchemeFanData);
  }

  /**
   * Where a scenery's warning letters go: the log's place on the title bar, or on loose cards the warnings strip under
   * the bar, below whatever the loss countdown or the discarded cards already have there.
   */
  #warningSlot(layout: BoardLayout): Rect | null {
    const log = this.#logTickerRect;
    if (!layout.looseCards) return log;
    const bar = layout.zones.chrome;
    const up = this.#motion.warningRect();
    const place = layout.warnings ?? { x: 0, y: bar.y + bar.height + 4, width: this.scale.gameSize.width };
    const width = up?.width ?? Math.min(place.width - 24, 680);
    const x = up?.x ?? Math.round(place.x + (place.width - width) / 2);
    return { x, y: up ? up.y + up.height + 4 : place.y, width, height: 34 };
  }

  /** A separate area's cards large over the table: the scheme fan with that area's entries. */
  #openAreaFan(title: string, entries: readonly AreaFanEntry[]): void {
    if (entries.length === 0 || this.scene.isActive(SCENES.schemeFan) || this.#overlayUp() || this.#choiceOpen) return;
    this.scene.launch(SCENES.schemeFan, {
      from: SCENES.board,
      schemes: [],
      origin: null,
      onPick: () => {},
      title,
      entries,
    } satisfies SchemeFanData);
  }

  #openDeckLeft(tab: DeckLeftTab): void {
    const perspectiveId = this.#model?.perspectiveId;
    if (!perspectiveId || this.scene.isActive(SCENES.deckLeft)) return;
    this.scene.launch(SCENES.deckLeft, { from: SCENES.board, tab, perspectiveId } satisfies DeckLeftData);
  }

  #onInspectPlay(instanceId: InstanceId): void {
    void this.#controller.playCard(instanceId);
  }

  #onInspectUseAbility(instanceId: InstanceId, abilityId: AbilityId): void {
    this.#controller.useAbilityById(instanceId, abilityId);
  }

  /** "This card, this game" — read by the Inspect overlay (`scenes/inspect.ts#model`), which has no store of its own for it. */
  cardHistory(): CardHistoryLog {
    return this.#cardHistory;
  }

  /** The open payment, if any — read by the Inspect overlay to gate its "Use as resource" button and word "Right now" mid-payment. */
  paymentView(): PaymentView | null {
    return this.#controller.paymentView();
  }

  /** The open "Attack with" / "Thwart with" picker, if any — read by the guide to ring its suggested character. */
  sourceChoice(): SourceChoiceView | null {
    return this.#controller.sourceChoice();
  }

  /** What an action being aimed right now could be aimed at, else null — read by the guide to ring its suggestion. */
  targetChoice(): readonly InstanceId[] | null {
    return this.#controller.targetChoice();
  }

  /** Who is aiming that action, if a character is. */
  targetingSource(): InstanceId | null {
    return this.#controller.targetingSource();
  }

  /**
   * A read-only snapshot of what the last draw put on screen, for `view/guide-anchor.ts` to resolve a lesson
   * step's anchor against (guided mode G4c) — the same maps `BoardDrawContext.frame` hands every zone module
   * (`scenes/board/context.ts`), reused rather than duplicated, and the layout they were drawn on.
   */
  guideAnchorFrame(): {
    readonly hitRects: ReadonlyMap<InstanceId, Rect>;
    readonly focusRects: ReadonlyMap<string, Rect>;
    readonly largeSchemeShapes: ReadonlyMap<InstanceId, LargeSchemeShape>;
    readonly mainSchemeInstanceId: InstanceId | null;
    /** The layout this draw stands on, which a lesson's zone anchors are read from; null before the first draw. */
    readonly table: AnchorTable | null;
  } {
    const game = appSession().store.state.game;
    const layout = this.#layout;
    const options = this.#layoutOptions;
    return {
      table: layout &&
        options && { layout, onTab: (tab) => boardLayout(layout.viewport, { ...options, activeTab: tab }) },
      hitRects: this.#frame.hitRects,
      focusRects: this.#frame.focusRects,
      largeSchemeShapes: this.#frame.largeSchemeShapes,
      mainSchemeInstanceId: game?.mainScheme.instanceId ?? null,
    };
  }

  /** This draw's own `BoardModel`, for guided mode's thwart-step threat preview (`scenes/board/guide-mount.ts`,
   * `docs/guided-mode.md` §5.1 tile D01) to read the live threat/THW/target numbers it draws from, rather than
   * re-deriving them from `GameState` a second time. `null` before the first draw. */
  guideBoardModel(): BoardModel | null {
    return this.#model;
  }

  /** The live main scheme's own on-screen rect this draw, for G9b's "Hold on!" overlay to anchor beside on a wide
   * viewport (`view/hold-on-model.ts#holdOnLayoutOf`) — null when it isn't resolvable (no game, or off the
   * active phone tab), which that layout treats as "fall back to the centered card". */
  #mainSchemeRect(): Rect | null {
    const id = appSession().store.state.game?.mainScheme.instanceId;
    return id ? (this.#frame.hitRects.get(id) ?? null) : null;
  }

  /** The live main scheme's own card name, for G9b's "Hold on!" overlay's threat-bar facts panel
   * (`view/hold-on-model.ts#holdOnContentOf`) — null when there's no game to read one from. */
  #mainSchemeName(): string | null {
    const game = appSession().store.state.game;
    if (!game) return null;
    return cardOf(game, game.mainScheme.instanceId)?.name ?? null;
  }

  /** True once the round/phase band and the villain-phase walkthrough have both cleared — guided mode G5c's
   * "delay the spotlight until the round/phase banner has cleared" (`docs/guided-mode.md` §4 G4c "For G5c"). The
   * guide controller polls this every redraw rather than the Board pushing a one-shot event, since a step can
   * become current while a banner is already mid-flight from something else entirely (a hero going down). */
  guideBannerClear(): boolean {
    return !this.scene.isActive(SCENES.villainPhase) && !this.#motion.isTransitioning();
  }

  #villainDock: { readonly request: VillainDockRequest; readonly width: number; readonly grow: number } | null = null;
  #villainSeatNote: VillainSeatNote | null = null;
  /** The dock as drawn this frame: `#villainDock` is where it is going, this is where an animated resize has got to. */
  #dockShown: { readonly width: number; readonly grow: number } = { width: 0, grow: 0 };
  #dockTween: Phaser.Tweens.Tween | null = null;
  #villainDockRects: VillainDockRects | null = null;
  /** Where the villain phase last drew its peek banner (`setVillainPeekBanner`): only meant while it peeks. */
  #villainPeekBanner: Rect | null = null;
  /** What the last draw laid the table out with. */
  #layoutOptions: LayoutOptions | null = null;

  /**
   * Lays the table out around the docked villain phase (`view/villain-dock.ts`), or back to the whole screen with
   * null. The phase asks for this; the Board redraws at once, so `villainDockRects` answers for the new shape when this
   * returns.
   */
  setVillainDock(
    request: VillainDockRequest | null,
    width: number = 0,
    options: { readonly tall?: boolean; readonly grow?: number } = {},
  ): void {
    const current = this.#villainDock;
    const grow = request !== "band" ? 0 : options.tall === true ? 1 : (options.grow ?? 0);
    if (current?.request === request && (request !== "rail" || current.width === width) && current.grow === grow)
      return;
    if (!current && request === null) return;
    // On loose cards the table makes room for a phase that was not there, and takes it back, over the same while the
    // panel slides. A change from one shape of dock to another still snaps.
    const slides =
      this.#layout?.looseCards === true &&
      (current === null || request === null) &&
      !appSession().settings.reducedMotion &&
      this.scene.isActive();
    const coming = this.#dockSlide;
    coming?.tween.stop();
    coming?.sound?.end();
    this.#dockSlide = null;
    const from = this.#dockShown;
    this.#dockTween?.stop();
    this.#dockTween = null;
    const gone = current ?? coming?.leaving ?? null;
    this.#villainDock = request === null ? null : { request, width, grow };
    const to = { width, grow };
    if (slides) {
      this.#dockShown = request === null ? from : to;
      this.#slideDock(request === null ? gone : null, coming?.in ?? (request === null ? 1 : 0));
      return;
    }
    // Only a change of size inside the same shape animates; a new shape, or none, snaps.
    const resize = current !== null && current.request === request && (request === "rail" || request === "band");
    if (!resize || appSession().settings.reducedMotion || !this.scene.isActive()) {
      this.#dockShown = to;
      this.#draw();
      this.events.emit(VILLAIN_DOCK_CHANGED, this.#villainDockRects);
      return;
    }
    const step = (t: number): void => {
      this.#dockShown = {
        width: Math.round(from.width + (to.width - from.width) * t),
        grow: from.grow + (to.grow - from.grow) * t,
      };
      this.#draw();
      this.events.emit(VILLAIN_DOCK_CHANGED, this.#villainDockRects);
    };
    this.#dockTween = this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: VILLAIN_DOCK_TWEEN_MS,
      ease: "Cubic.easeOut",
      onUpdate: (tween) => step(tween.getValue() ?? 1),
      onComplete: () => {
        this.#dockTween = null;
        step(1);
      },
    });
  }

  /** The dock coming in or going out: how far in it is, and on its way out the shape it had. */
  #dockSlide: {
    in: number;
    readonly leaving: { readonly request: VillainDockRequest } | null;
    readonly tween: Phaser.Tweens.Tween;
    /** The sound of a panel coming in, from its start. */
    readonly sound: LandingSound | null;
  } | null = null;

  #slideDock(leaving: { readonly request: VillainDockRequest } | null, start: number): void {
    const end = leaving ? 0 : 1;
    const sound = !leaving && start === 0 ? landingSound("villain-panel", VILLAIN_DOCK_SLIDE_MS) : null;
    const tween = this.tweens.addCounter({
      from: start,
      to: end,
      duration: VILLAIN_DOCK_SLIDE_MS,
      ease: "Cubic.easeOut",
      onUpdate: (running) => {
        if (!this.#dockSlide) return;
        sound?.at(running.progress * VILLAIN_DOCK_SLIDE_MS);
        this.#dockSlide.in = running.getValue() ?? end;
        this.#draw();
      },
      onComplete: () => {
        this.#dockSlide = null;
        this.#draw();
        this.events.emit(VILLAIN_DOCK_CHANGED, this.#villainDockRects);
      },
    });
    this.#dockSlide = { in: start, leaving, tween, sound };
    this.#draw();
    this.events.emit(VILLAIN_DOCK_CHANGED, this.#villainDockRects);
  }

  /** `options` with only as much of the docked phase's room taken as has slid in. */
  #slidIn(options: Pick<LayoutOptions, "villainDock" | "villainFoot" | "villainBand">): typeof options {
    const part = this.#dockSlide?.in ?? 1;
    if (part === 1) return options;
    return {
      ...options,
      ...(options.villainDock ? { villainDock: Math.round(options.villainDock * part) } : {}),
      ...(options.villainFoot ? { villainFoot: Math.round(options.villainFoot * part) } : {}),
    };
  }

  /**
   * What the compact identity panel says while the band is tall (TB1): a status tag beside the hero's name and the HP
   * bar's projected range. Null clears it. Only drawn while `setVillainDock("band", _, { tall: true })` is in force.
   */
  setVillainSeatNote(note: VillainSeatNote | null): void {
    if (sameSeatNote(this.#villainSeatNote, note)) return;
    this.#villainSeatNote = note;
    if (this.#layout?.compactPlayerRow) this.#draw();
  }

  /** The villain phase is replaying (not a review): its table chrome while it is behind the engine, null once it has caught up. */
  #villainReplay: { readonly hold: TableHold | null } | null = null;
  /** The villain phase's motion on a table of loose cards (`board/loose/villain-motion.ts`). */
  #villainMotion: VillainMotion | null = null;
  #villainMotionOwed = false;

  /** Whether the table is one of loose cards: what stands over it moves and sounds as they do. */
  get looseCards(): boolean {
    return this.#layout?.looseCards === true;
  }

  /** How long a step's "Defends!" is still read, or its lunge still to strike (loose cards); 0 elsewhere. */
  get villainWordRemaining(): number {
    return Math.max(this.#villainMotion?.wordRemaining ?? 0, this.#villainMotion?.strikeRemaining ?? 0);
  }

  /** How long until the last blow and its numbers have been seen; 0 where nothing moves. */
  get villainReadRemaining(): number {
    return Math.max(this.villainWordRemaining, this.#villainMotion?.readRemaining ?? 0);
  }

  /** A step's motion, taken before `setVillainReplay` draws the table it lands on. */
  landVillainMotion(plan: VillainMotionPlan): void {
    if (!this.#layout?.looseCards || !this.#villainMotion) return;
    // A picked card leaves once, by its own motion. Kept, so "Show that again" hands over the same plan.
    const own = this.#ownPlans.get(plan) ?? withoutDefeats(plan, (card) => this.#motion.tableChanges.chosen.has(card));
    this.#ownPlans.set(plan, own);
    this.#villainMotion.land(own, { model: this.#drawnModel, game: this.#drawnGame });
    this.#villainMotionOwed = true;
    this.#motion.dropTravels(
      new Set(
        plan.acts.flatMap((act) =>
          act.kind === "defeat" || act.kind === "discard" || act.kind === "deal" ? [act.card] : [],
        ),
      ),
    );
    const defends = plan.acts.find((act) => act.kind === "defend");
    const again = this.#steps.landed(plan, defends?.card ?? null);
    if (again) this.#playStep(again);
  }

  /** A step's plan less the cards the picked-card motion shows. */
  readonly #ownPlans = new WeakMap<VillainMotionPlan, VillainMotionPlan>();
  readonly #steps = new VillainStepMemory<VillainMotionPlan, StepMoved>();

  /** A card turning as it exhausts, and a campaign box's cards: after the lunge still to strike, if one is. */
  #playStep(step: StepMoved): void {
    const delay = this.#villainMotion?.strikeRemaining ?? 0;
    this.#motion.turnStep(step.before, step.after, delay);
    if (step.changes.length === 0) return;
    this.#motion.loose.step(step.changes, step.after, step.landing, delay);
    if (step.changes.some((change) => change.kind === "countdown" && change.off.length > 0 && !change.stamps.length))
      this.#villainMotion?.awaitSpell(SPELL_TINT);
    // A card gone off says nothing over its empty place, and the word stamped on a hero is not said twice.
    this.#villainMotion?.hush(
      step.changes.flatMap((change) =>
        change.kind !== "countdown"
          ? []
          : [
              ...change.off.map((target) => ({ target })),
              ...change.stamps.map(({ on, word }) => ({ target: on, text: word.toUpperCase() })),
            ],
      ),
    );
  }
  /** The game the last draw showed: the engine's, or the villain phase replay's beat (`view/table-changes.ts`). */
  #drawnGame: GameState | null = null;
  /** Whether the last draw showed an earlier table than the engine's, for a villain phase's waiting moves. */
  #tableHeld = false;
  /** The model the last draw drew (dev e2e hook: whose side, and how its hand shows). */
  #drawnModel: BoardModel | null = null;
  /** The game ended while the villain phase was still replaying; Game Over waits for `releaseOutcome`. */
  #outcomeHeld = false;

  /** Whether a boost card's spotlight will show it leaving: the villain phase's, or the one over a player's turn. */
  #boostSpotlit(card: InstanceId): boolean {
    if (this.scene.isActive(SCENES.villainPhase)) {
      return (this.scene.get(SCENES.villainPhase) as VillainPhaseOverlay).spotlightShows(card);
    }
    const settings = appSession().settings;
    return boostSpotlightShows({
      mode: settings.boostSpotlight,
      reducedMotion: settings.reducedMotion,
      replay: this.#replay !== null,
      following: followsHost(seatContext()),
    });
  }

  /** A table of the replay as it is drawn: without what has already gone from it, and with its defender turned. */
  #replayTable(game: GameState): GameState {
    const live = appSession().store.state.game ?? game;
    return withDeclaredDefender(withSpentDiscarded(game), live, this.#steps.defender);
  }

  /**
   * On loose cards, what this step of the replay changed beyond its numbers moves as it does outside the phase: a card
   * turning as it exhausts, and a campaign box's cards. Read off the two tables, so each step's plays once.
   */
  #moveStep(replay: { readonly hold: TableHold | null } | null): void {
    const live = appSession().store.state.game;
    if (!replay || !this.#layout?.looseCards || !live) {
      this.#steps.forget();
      this.#villainRewinds = false;
      // A phase that closes on its own leaves its last step to play out (the press that skips one ends it itself).
      if (!this.#layout?.looseCards || !live) this.#motion.loose.endStep();
      return;
    }
    if (replay.hold?.game) this.#steps.caughtUp(replay.hold.game);
    const after = replay.hold
      ? this.#replayTable(withFacedownHeld(replay.hold.game ?? live, replay.hold.facedown ?? []))
      : live;
    if (this.#villainRewinds) this.#steps.rewind(after);
    this.#villainRewinds = false;
    const read = this.#steps.advance(after, this.#drawnGame);
    if (!read) return;
    const { before, began } = read;
    const { changes } = campaignChanges(before, after, gameDeps(), false, began);
    const step: StepMoved = {
      before,
      after,
      changes,
      landing: { frame: this.#frame, model: this.#drawnModel, game: before },
    };
    this.#steps.moved(step);
    this.#playStep(step);
  }

  /**
   * While the villain phase replays, the engine has already run to its end: the table would show the next round and
   * "Your turn". Told by the phase, the table keeps the villain phase's round and step in its chrome while the rail is
   * behind, and has no End turn or Undo until the phase closes. Null when no replay is open.
   */
  setVillainReplay(replay: { readonly hold: TableHold | null; readonly beats: number } | null): void {
    const was = this.#villainReplay;
    const same =
      (was === null) === (replay === null) &&
      was?.hold?.round === replay?.hold?.round &&
      was?.hold?.stepLabel === replay?.hold?.stepLabel &&
      sameFacedown(was?.hold, replay?.hold) &&
      (was?.hold === null) === (replay?.hold === null);
    if (replay === null) {
      this.#villainMotion?.finish();
      this.#villainMotion?.awaitSpell(null);
    }
    if (replay === null) this.#motion.forgetWaitingMoves();
    this.#motion.heardRail(replay?.beats ?? 0);
    if (same && !this.#villainMotionOwed && !this.#movesDueOn(replay)) return;
    this.#moveStep(replay);
    this.#villainMotionOwed = false;
    this.#villainReplay = replay;
    const held = replay?.hold?.game;
    holdTableGame(held ? this.#replayTable(withFacedownHeld(held, replay.hold?.facedown ?? [])) : null);
    // Pause's log and the report read what the table shows: nothing of a phase the rail has not shown yet.
    appSession().gameLog = this.#tableLog();
    this.#draw();
  }

  /** Watch again, or a Skip out of it: the next `setVillainReplay` puts its table down at once, with nothing moving. */
  rewindVillainReplay(again: boolean): void {
    this.#villainMotion?.finish();
    this.#villainMotion?.awaitSpell(null);
    this.#motion.rewindMoves(again);
    this.#motion.loose.endStep();
    this.#motion.tableChanges.rewind();
    this.#steps.forget();
    this.#villainRewinds = true;
  }

  #villainRewinds = false;

  /** Whether a move waiting for its beat has happened on the table `replay` shows. */
  #movesDueOn(replay: { readonly hold: TableHold | null } | null): boolean {
    const live = appSession().store.state.game;
    if (!this.#motion.hasWaitingMoves || !live) return false;
    const hold = replay?.hold;
    const table = hold?.game ? this.#replayTable(withFacedownHeld(hold.game, hold.facedown ?? [])) : live;
    return this.#motion.hasDueMoves((id) => locateCard(table, id));
  }

  /**
   * The log as it stood when the villain phase being replayed began. The engine has logged the whole phase already
   * ("You revealed Eviction Notice."), so while the rail is behind, the table's log waits where the phase began and the
   * rail's own phase log tells the phase (issue #311). Null when no phase has begun since the table opened.
   */
  #logBeforePhase: LogState | null = null;

  /** Loads the app language's card names for the log, and draws it again once they are in. */
  #loadLogNames(): void {
    const visit = this.#visit;
    const lang = artLanguageNow();
    void loadCardNames(lang).then((loaded) => {
      if (loaded && !visit.signal.aborted && lang === artLanguageNow()) this.#draw();
    });
  }

  /** The log the table shows: the live one, or the one from before the phase while the rail is behind the engine. */
  #tableLog(): LogState {
    return this.#villainReplay?.hold && this.#logBeforePhase ? this.#logBeforePhase : this.#log;
  }

  #heldModelCache: {
    readonly base: BoardModel;
    readonly game: GameState;
    readonly key: string;
    readonly model: BoardModel;
  } | null = null;

  /**
   * The model the table draws: the live one, or while the villain phase replays, the game as it stood at the rail's
   * beat (`TableHold.game`, issue #386) with the encounter cards the rail has not revealed yet back in their facedown
   * piles (`withFacedownHeld`, issue #311).
   */
  #heldModel(hold: TableHold | null): BoardModel | null {
    const live = this.#model;
    const facedown = hold?.facedown ?? [];
    const state = appSession().store.state;
    if (!live || !hold || !state.game || state.perspectiveId === null) return live;
    if (!hold.game && facedown.length === 0) return live;
    const game = hold.game ?? state.game;
    const key = [...facedown.map((card) => card.instanceId), this.#steps.defender].join();
    const cached = this.#heldModelCache;
    if (cached && cached.base === live && cached.game === game && cached.key === key) return cached.model;
    const model = this.#withDebugSideSchemes(
      boardModel(
        this.#replayTable(withFacedownHeld(game, facedown)),
        shownSeat(state)!,
        gameDeps(),
        null,
        appSession().settings.playAreaOrder,
        appSession().store.state.config?.localSeats ?? null,
        this.#handVisible(shownSeat(state)!, state),
        appSession().settings.handOrder,
      ),
    );
    this.#heldModelCache = { base: live, game, key, model };
    return model;
  }

  /** Whether a villain phase replay is (or is about to be) open over this game, so its outcome should wait. */
  #villainReplayHoldsOutcome(): boolean {
    if (this.#walkthroughLaunching) return true;
    if (!this.scene.isActive(SCENES.villainPhase)) return false;
    return !(this.scene.get(SCENES.villainPhase) as VillainPhaseOverlay).isReview();
  }

  /**
   * The villain phase, or the boost spotlight over the table (`from`), has shown everything (or closed): the held Game
   * Over can come up, once the other is not still playing too.
   */
  releaseOutcome(from: "villainPhase" | "turnBoostSpotlight" = "villainPhase"): void {
    if (this.#replay || !this.#outcomeHeld) return;
    if (from === "villainPhase" ? this.#turnSpotlightUp() : this.#villainReplayHoldsOutcome()) return;
    this.#outcomeHeld = false;
    if (appSession().store.state.game?.outcome) this.#showOutcome();
  }

  /** The finished game's result: Game over, or a campaign issue lost on a new table shown on the table itself. */
  #showOutcome(): void {
    const { game, config } = appSession().store.state;
    const inRoom = inRoomGame(this.#room) || activeSeat() !== null;
    const looseCards = this.#layout?.looseCards === true;
    const ended = { game, config, looseCards, inRoom };
    // Asked again by every later word from the store (the save's own).
    if (this.#toGameOver && lostInPlace(ended)) return;
    this.#toGameOver = true;
    showOutcome(this, SCENES.board, ended, () => {
      this.#closeSheets();
      this.#draw();
    });
  }

  #villainHandTags: ReadonlyMap<InstanceId, VillainHandTag> | null = null;

  /**
   * While the villain phase is open, docked beside the table or not, the table takes no game action (the owner,
   * 2026-10-14: a hand card played beside the docked phase while it was still stepping through the round's
   * encounter cards). The engine may already be in the next player phase, but the player has not started it yet:
   * Start player phase (or Skip) closes the phase and gives the table back. Inspect and the hover popover still work;
   * decisions are answered on the phase or its sheet, never through the board.
   */
  /**
   * The team rail's View on seat `seat` (0-based, seat order), pressed from the villain phase, which owns the keys and
   * the pad while it is up (#1237): F1-F4 and LB + a face button reach the rail through it. False when that seat has no
   * View drawn now (a one-seat game, a seat that is out, a selection in progress).
   */
  pressSeatView(seat: number): boolean {
    if (this.#replay) return false;
    const slot = seatPeekSlot(seat);
    const view = slot === null ? undefined : this.#frame.seatViews.get(slot);
    if (!view) return false;
    view();
    return true;
  }

  /** Whether the team rail has a View drawn now: the villain phase lets LB act as its modifier then. */
  hasSeatViews(): boolean {
    return !this.#replay && this.#frame.seatViews.size > 0;
  }

  setVillainPhaseOpen(open: boolean): void {
    this.#villainPhaseOpen = open;
    this.#applyGate(appSession().store.state);
    // The phase takes priority over an open log (issue #550); its own Log button is the way back to it.
    if (open && this.#sidePanelOpen()) {
      this.#shutLog();
      this.#missionCard?.close(false);
      this.#draw();
    }
  }

  /**
   * The last villain phase, tucked away (the owner's request, 2026-10-14): through the next player phase a drawer
   * handle on the table's right edge reopens its recap for review (`view/villain-review.ts`). Hidden while any
   * decision or the villain phase itself is up.
   */
  #reviewHandleRect(layout: BoardLayout, viewport: Rect): Rect | null {
    // The tall box of forms stands where the handle does, and is answered first.
    if (!this.#reviewHandleShown() || this.#frame.formBox || this.#boxAsk?.forms) return null;
    // Level with the play area in view, else the table window: never over the pinned chrome or hand (#1375).
    // Asked once the sides are drawn: a villain drawn as one says how high his notes rise.
    const side = layout.sides?.villain;
    const id = this.#model?.villain?.instanceId;
    const stackTop = id && this.#frame.sideStackTops.get(id);
    const tagFoot = id && this.#frame.sideTagFeet.get(id);
    const villain = side && stackTop && tagFoot ? { side, stackTop, tagFoot } : undefined;
    const open = reviewHandleBand(layout.zones.playArea, layout.tableWindow, villain);
    const band = open && handleBandAbove(open, this.#frame.askStrip);
    if (!band) return null;
    const { top, bottom } = band;
    // Beside the docked log, not under it: the handle keeps to the table's own right edge.
    const docked =
      this.#sidePanelRect && !layout.smallScreen ? { ...viewport, width: this.#sidePanelRect.x } : viewport;
    return reviewHandleRect(docked, top, bottom);
  }

  #drawVillainReviewHandle(rect: Rect): void {
    const review = appSession().villainReview;
    const g = this.add.graphics().setDepth(HANDLE_DEPTH);
    g.fillStyle(surface.ink.hex, 1).fillRect(rect.x, rect.y, rect.width, rect.height);
    g.lineStyle(2, accent.heroRed.hex, 1).strokeRect(rect.x + 1, rect.y + 1, rect.width, rect.height - 2);
    const { words, turned } = handleWords(review!.round, rect.height);
    const handleLabel = this.add
      .text(
        rect.x + rect.width / 2,
        rect.y + rect.height / 2,
        words,
        textStyle({ ...typeRole.label, size: 13 }, surface.paper.hex),
      )
      .setOrigin(0.5)
      .setAngle(turned ? -90 : 0)
      .setDepth(HANDLE_DEPTH);
    // Turned on its side, its length runs along the handle's height.
    const spacing = handleLabel.letterSpacing;
    let taken = -1;
    // `top` is what the key takes of the handle, while one shows: the words keep to the middle unless they would meet it.
    const settle = (top: number): void => {
      if (top === taken || !handleLabel.active) return;
      taken = top;
      fitTight(
        handleLabel.setText(words).setLetterSpacing(spacing),
        turned ? rect.height - (top === 0 ? 16 : top + 8) : rect.width - 6,
        13,
      );
      handleLabel.setY(
        Math.max(rect.y + rect.height / 2, rect.y + top + (turned ? handleLabel.width : handleLabel.height) / 2),
      );
    };
    settle(0);
    const zone = this.add
      .zone(rect.x, rect.y, rect.width, rect.height)
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true })
      .setDepth(HANDLE_DEPTH);
    // A tap, not any release over it: a sideways swipe of the play area that lifted on the handle opened the recap (#227).
    onTap(zone, () => this.openVillainReview(), "villain-review");
    this.#frame.focusRects.set("villain-review", rect);
    // The key (B / N) or View button that does the same, on the handle's top edge (pad and keyboard only).
    this.#hints.custom(
      (set, snapshot, held) => {
        const specs = specsForShortcuts(["recap"], snapshot, set === "pad" ? held : null);
        if (!specs || specs.length === 0) settle(0);
        return specs;
      },
      16,
      ({ width, height: shown }) => {
        settle(Math.ceil(6 + shown + 5));
        return { x: rect.x + (rect.width - width) / 2, y: rect.y + 6 + shown / 2 };
      },
      { ground: "ink" },
    );
  }

  /**
   * Reopens the last villain phase's recap over the table: the drawer handle's press, B / N and a tap of View. On a
   * phone's table of loose cards, which has no handle, the menu's row and the log's button too.
   */
  openVillainReview(): void {
    const review = appSession().villainReview;
    if (!review || this.villainReviewRound() === null) return;
    // The log has the whole of a phone: the recap opens over the table instead.
    if (this.#reviewInMenu() && this.#sidePanelOpen()) {
      this.#shutLog();
      this.#draw();
    }
    this.scene.launch(SCENES.villainPhase, { before: null, review } satisfies VillainPhaseLaunchData);
  }

  /** A phone's table of loose cards has no handle on its edge: the menu and the log hold the last villain phase. */
  #reviewInMenu(): boolean {
    const { width, height } = this.scale.gameSize;
    return hasOneRowBar(boardLayout({ x: 0, y: 0, width, height }, { playerCount: 1 }));
  }

  /** The round whose villain phase can be opened again now, or null. */
  villainReviewRound(): number | null {
    const review = appSession().villainReview;
    if (!review || !showReviewHandle(review, appSession().store.state.game ?? null) || this.#choiceOpen) return null;
    if (this.#sidePanelOpen() && this.#layout?.smallScreen && !this.#reviewInMenu()) return null;
    // A list of cards over the table (Make the Call) has the screen.
    if (this.#searchedSheet()) return null;
    return this.scene.isActive(SCENES.villainPhase) || this.scene.isActive(SCENES.inspect) ? null : review.round;
  }

  /** Whether the review handle is drawn this frame: the layout keeps a phone's play area out from under it. */
  #reviewHandleShown(): boolean {
    return !this.#reviewInMenu() && this.villainReviewRound() !== null;
  }

  /**
   * The villain phase's hand tags (PLAY NOW, WHEN HIT, …; `view/villain-hand-tags.ts`), or null to go back to the
   * hand's own tags. The phase sets them while the hand is in view beside it; the Board redraws when they change.
   */
  setVillainHandTags(tags: ReadonlyMap<InstanceId, VillainHandTag> | null): void {
    if (sameHandTags(this.#villainHandTags, tags)) return;
    this.#villainHandTags = tags;
    this.#draw();
  }

  /** Where the villain phase would draw in the rail or the tall band (`villainPanelOn`); null before a first draw. */
  villainPanelFor(request: "rail" | "band", dockWidth: number): Rect | null {
    if (!this.#layoutOptions) return null;
    const { width, height } = this.scale.gameSize;
    return villainPanelOn(request, { x: 0, y: 0, width, height }, this.#layoutOptions, this.#tableScroll, dockWidth);
  }

  /** Where the docked villain phase draws, as of the Board's last draw; null when it is not docked. */
  villainDockRects(): VillainDockRects | null {
    return this.#villainDockRects;
  }

  /** Where the peeking villain phase drew its banner: the card popover keeps clear of it. */
  setVillainPeekBanner(rect: Rect): void {
    this.#villainPeekBanner = rect;
  }

  /** Which phone tab is showing right now. Without tabs it means nothing, but it is always some value. */
  activeTabName(): PhoneTab {
    return this.#activeTab;
  }

  /** Switches the active phone tab programmatically — the guide's own auto-switch (guided mode G5c part 2,
   * `docs/guided-mode.md` §4 G5c "Auto-switch the tab"), which needs the same effect `#drawTabs`' own `onSelect`
   * already has (clear that tab's badge, then a full redraw so the newly-active tab's zones actually appear) but
   * from outside a pointer event, where `#drawTabs` keeps its handler private. A no-op already on `tab`. */
  switchToTab(tab: PhoneTab): void {
    if (this.#sidePanelOpen()) {
      this.#shutLog();
      this.#missionCard?.close(false);
      if (this.#activeTab === tab) this.#draw();
    }
    if (this.#activeTab === tab) return;
    this.#activeTab = tab;
    this.#tabBadges.delete(tab);
    this.#tabChanged.delete(tab);
    this.#draw();
  }

  /**
   * Scrolls the sideways hand until `rect` (a card as last drawn) is wholly on screen, then redraws so the guide's
   * ring lands on it. Returns false when the hand cannot scroll (nothing to do). The caller does this once per step.
   */
  guideRevealInHand(rect: Rect): boolean {
    if (!this.#hand.canScroll) return false;
    this.#hand.scrollIntoView(rect);
    this.#draw();
    return true;
  }

  /** The perspective player id for `resolveAnchor`'s `instanceOfCode` — null with no game running. */
  perspectivePlayerId(): SessionState["perspectiveId"] {
    return appSession().store.state.perspectiveId;
  }

  /** Sets (or clears, with `null`) the active lesson step's soft input gate (G4c) — forwarded straight to the
   * controller (`scenes/board/guide-gate.ts`). */
  setGuideGate(gate: GuideGate | null): void {
    this.#controller.setGuideGate(gate);
  }

  /** Escape's own release (G4c) — forwarded straight to the controller. Returns whether a gate was actually open. */
  releaseGuideGate(): boolean {
    return this.#controller.releaseGuideGate();
  }

  /** Requests a full board redraw — the guide mount's own button callbacks (Back/Skip/primary/Collapse/Stop) call
   * this the same shape `BoardController`'s own `redraw` callback already uses: a guide state change (a new step,
   * the rail collapsing) needs the whole table relaid out, not just the guide's own widgets redrawn. */
  requestGuideRedraw(): void {
    this.#draw();
  }

  /** True while a guided run is actually showing on this board (§3.10, G5c part 3) — Pause's own "Stop tutorial"
   * and "Turn guide off" entries stay hidden without this: `appSession().guidedRun` alone isn't enough, since it
   * stays true even after "Stop tutorial" already ran once this game (`session.ts`'s own doc comment on why that
   * flag doesn't clear itself). `#guide` only exists at all for a guided run (`#syncGuide`), so a live one that
   * hasn't stopped itself is exactly "active". */
  guidedRunActive(): boolean {
    return this.#guide !== null && !this.#guide.stopped;
  }

  /** The guide rail's own width, reserved on the left, for a scene launched *above* this one to leave clear
   * beside it (guided mode G7c: the villain-phase walkthrough and the defend choice sheet both cover the whole
   * canvas otherwise, hiding the rail and the lesson's copy along with it — `docs/guided-mode.md` §4 "Left for
   * G7"). `null` off desktop/tablet landscape, or once no guided run is showing — mirrors `#guide.railOptionFor`'s
   * own contract, read fresh against the live scale since the caller isn't the one laying the board out this
   * frame. */
  guideRailWidth(): number | null {
    const { width, height } = this.scale.gameSize;
    const rail = this.#guide?.railOptionFor({ x: 0, y: 0, width, height });
    return rail ? rail.width : null;
  }

  /** The compact bottom guide strip's own content (guided mode G7c), for a scene launched above this one on a
   * small screen to draw inside its own overlay rather than covering the callout entirely — see
   * `BoardGuideMount.stripContent`'s own doc comment. `null` off a guided run, same as `guideRailWidth`. */
  guideStripContent(): GuideStripContent | null {
    return this.#guide?.stripContent() ?? null;
  }

  /** Inspect's own compact guide strip content (guided mode G7b, `docs/guided-mode.md` §4 "Left for G7") — see
   * `BoardGuideMount.inspectStripContent`'s own doc comment for why this is the step's `doThis`, not `stripText`
   * like `guideStripContent` above. `null` off a guided run, same as `guideStripContent`. */
  inspectStripContent(): { readonly text: string; readonly onSkip: () => void; readonly onStop: () => void } | null {
    return this.#guide?.inspectStripContent() ?? null;
  }

  /** Where the guide's highlight is right now, for a sheet's stamp to glide in from (`BoardGuideMount.highlightRect`). */
  guideHighlightRect(): Rect | null {
    return this.#guide?.highlightRect() ?? null;
  }

  /** "Stop tutorial" from Pause (§3.10, G5c part 3): the same path the guide panel/callout's own Stop already
   * takes (`BoardGuideMount.stop`), just reachable from outside the board's own button wiring. A no-op with no
   * guide mounted. */
  stopGuide(): void {
    this.#guide?.stop();
  }

  /**
   * The log moments Pause's "Jump to a moment" can rewind to, by log line id: for each point Undo could reach this
   * turn (`BoardController.undoTargets`), the last line the log had at that point. Going back to it is pressing Undo
   * that many times. A point whose log is not on record, or whose last line is the newest
   * line now, is left out; two points that end on the same line keep the nearer one.
   */
  undoMoments(): ReadonlyMap<string, number> {
    const moments = new Map<string, number>();
    const newest = this.#log.lines.at(-1)?.id;
    for (const target of this.#controller.undoTargets()) {
      const line = this.#logAt.get(target)?.log.lines.at(-1);
      if (!line || line.id === newest || moments.has(line.id)) continue;
      moments.set(line.id, target);
    }
    return moments;
  }

  /** The rows of the new tables' log that offer "Go back to here" (`undoLinesOf`). */
  #undoLines(): ReadonlyMap<string, number> {
    if (seatNoRewind()) return new Map();
    const points = this.#controller
      .undoTargets()
      .map((target) => ({ target, lastLine: this.#logAt.get(target)?.log.lines.at(-1)?.id ?? null }));
    return undoLinesOf(this.#log.lines, points);
  }

  /** Rewinds to one of `undoMoments`' points, as repeated Undo would. */
  undoTo(target: number): Promise<boolean> {
    return this.#controller.undoTo(target);
  }

  /** The power Inspect offers on this card ("Attack it", "Thwart it"): on a phone's table of loose cards only. */
  strikeAt(id: InstanceId): PowerKind | null {
    return this.#layout && hasOneRowBar(this.#layout) ? this.#controller.strikeAt(id) : null;
  }

  strike(id: InstanceId): void {
    this.#controller.strike(id);
  }

  /** Spends `id` for the payment currently open, if it's one of its sources. See `BoardController#payWithCard`'s own comment. */
  payWithCard(id: InstanceId): boolean {
    return this.#controller.payWithCard(id);
  }
}
