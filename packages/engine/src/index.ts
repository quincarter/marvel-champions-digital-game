export const ENGINE_VERSION = "1.12.0";

export type { PlayerId, InstanceId, ChoiceId, EncounterDeckId, FrameId, GroupId, TeamId } from "./ids.js";
export { playerId, instanceId, choiceId, encounterDeckId, frameId, groupId, teamId } from "./ids.js";

export type {
  GroupRef,
  PodNeutralArea,
  PodNeutralSetup,
  PodSetup,
  PodState,
  SharedEvent,
  SharedPodState,
  SharedResult,
  SharedThreatCause,
} from "./pod.js";
export {
  applySharedEvent,
  groupVar,
  POD_MOMENT,
  podBlocksOf,
  podGroupIds,
  podOf,
  podSetupFault,
  resolveGroup,
  sharedLost,
  SINGLE_GROUP,
} from "./pod.js";
export type { GroupStatus, PodInboundEvent, PodOutbound, PodOutboundEvent, ReachableCard, RemotePower } from "./pod.js";
export type {
  CoordinatorErrorCode,
  CoordinatorGroupState,
  CoordinatorLogEntry,
  CoordinatorResult,
  PodCoordinatorGroupSetup,
  PodCoordinatorSetup,
  PodCoordinatorState,
  PodDelivery,
  PodInbound,
} from "./pod-coordinator.js";
export {
  coordinatorGroup,
  createPodCoordinator,
  inboundSince,
  markGroupDropped,
  podmatesOf,
  receiveOutbound,
  replayCoordinator,
} from "./pod-coordinator.js";
export { groupStatusOf, inboundCommand, podOutboundOf } from "./pod-commands.js";
export { reachableCardsOf, remoteTargetFault } from "./resolve/pod.js";

export type { GameMode } from "./game-mode.js";
export { COMPETITIVE_MODE_UNAVAILABLE_MESSAGE, gameModeOf } from "./game-mode.js";

export type { TeamSide, TeamState } from "./team.js";
export {
  activeTeamOf,
  enemyLeaderOf,
  enemyTeamOf,
  inactiveTeamMessage,
  onInactiveTeam,
  playersOnTeam,
  SINGLE_TEAM,
  teamFirstPlayerOf,
  teamOf,
  teamSize,
  teamsOf,
  yourLeaderOf,
} from "./team.js";
export { nextClockwiseTeammate, onActiveSide, phasePlayerOrder } from "./team-phases.js";
export {
  competitiveOutcome,
  tieBreakReport,
  TIE_BREAK_ORDER,
  type CompetitiveClose,
  type CompetitiveCondition,
  type CompetitiveOutcome,
  type CompetitiveState,
  type CompetitiveTeamResult,
  type CompetitiveTrigger,
  type TieBreakMeasure,
  type TieBreakReport,
} from "./competitive-outcome.js";
export type { CompetitiveScenarioSetup, CompetitiveSetup, CompetitiveTeamSetup } from "./competitive-setup.js";

export type { RngState } from "./rng.js";
export { createRng, nextInt, nextUint32, shuffle } from "./rng.js";

export type {
  Accusation,
  AccusationGuess,
  AttackRecord,
  RevealRecord,
  CardHome,
  CardInstance,
  EncounterDeckState,
  FacedownRole,
  Form,
  GameOutcome,
  GameState,
  StackedDecks,
  GameStep,
  IdentityState,
  MainSchemeAdvancedBy,
  MainSchemeState,
  PlayerState,
  ScenarioPlayAreaState,
  ScenarioSetupInstruction,
  SeparateDeckState,
  SetAsideUntilCalled,
  SetupOption,
  StatusCounts,
  VillainState,
  ZoneId,
  TableRules,
} from "./state.js";
export { NO_STATUSES } from "./state.js";
export type { StatusRule } from "./statuses.js";
export {
  ACTIVATING_POWERS,
  activationBonusOf,
  STATUS_NAMES,
  STATUS_RULES,
  statusesHeld,
  statusesWithTrait,
} from "./statuses.js";
export { TABLE_RULE_KEYS, tableRulesOn } from "./table-rules.js";

export { cardTypeName, isRulesCardType, RULES_CARD_TYPES, type RulesCardType } from "./card-types.js";
export {
  ALL_PURPOSE_COUNTER,
  ANY_COUNTER,
  countersOfType,
  definedCounterType,
  definedCounterTypeOrNull,
} from "./counter-types.js";

export type {
  AttackInProgress,
  CardPosition,
  ChoiceBehalf,
  ChoiceList,
  ChoiceOption,
  ChoicePrompt,
  ChoiceRef,
  DecisionAuthority,
  PendingChoice,
  MissingTarget,
  NoStatusRoomCause,
  OptionUnavailableReason,
  UnavailableOptions,
} from "./choices.js";
export {
  cardTotalFault,
  cardTotalOf,
  ENEMY_TEAM_CHOICE_INSTRUCTION,
  ENEMY_TEAM_CHOICE_RULE,
  facedownOptionId,
  mostCardsUnderTotal,
  PLAY_TO_OWN_AREA,
  playDestinationOfOption,
  playToAreaOption,
} from "./choices.js";

export {
  effectChoiceAuthority,
  encounterTargetSelector,
  isEncounterSide,
  simultaneousOrderer,
} from "./villain/authority.js";
export type {
  AuditViolation,
  VillainActivationRecord,
  VillainAudit,
  VillainDecisionRecord,
  VillainPhaseRecord,
} from "./villain/audit.js";
export { auditVillainPhases } from "./villain/audit.js";
export { stepOneThreatOf, stepOneThreats, stepThreeDealCount, type StepOneThreat } from "./villain/step-one-threat.js";
export {
  comingActivations,
  comingActivationStat,
  statusCancelsComing,
  type ComingActivations,
} from "./villain/coming-activations.js";

export type {
  ActionRef,
  BlockedTarget,
  IllegalAction,
  BasicPowerRef,
  LegalAction,
  LegalActions,
  LegalActionsOptions,
  PaymentAttempt,
  PaymentContext,
  PaymentNotFor,
  OverpaidKind,
  PaymentQuery,
  PaymentSource,
  CostHelp,
  CostHelpAnswer,
} from "./legal.js";
/** Which of a legal action's choices pay together (`LegalAction.combos`, #1242). */
export type { CostCombo } from "./cost-combos.js";
export {
  costHelpFor,
  forcedActionOptionId,
  legalActions,
  legalTargets,
  outstandingForcedActions,
  doubledPaymentSource,
  overpaidBy,
  effectPlayOverpay,
  paymentFor,
  paymentSourceWith,
  sizedAtX,
  tryPayment,
  type OutstandingForcedAction,
} from "./legal.js";

/** What a card costs right now vs. what is printed on it, and the cards moving the price (Steve Rogers' Living Legend). */
export type { CardSetPick, PlayCost, PlayCostContribution } from "./actions.js";
export {
  PAID_FOR_SLOT,
  PRINTED_X_VAR,
  additionalPlayCostOf,
  anyCounterCostChoice,
  basicPowerCost,
  basicPowerDivisionTotal,
  costAsDetermined,
  handDiscardCandidates,
  inPlayCostCandidates,
  minimumChosenX,
  playCostOf,
  playCostWith,
  playableOutsideHand,
  statusPickUnits,
} from "./actions.js";
export { encounterSearchCostCandidates } from "./encounter-search-cost.js";
export {
  asIfInHandPermissions,
  asIfInHandPlayOf,
  deckTopPermission,
  deckTopPlayOf,
  type AsIfInHandPermission,
  type DeckTopPermission,
} from "./actions.js";
export type {
  AdjustableStatus,
  Adjustment,
  AdjustmentKind,
  Command,
  CommandType,
  Payment,
  ResourceAbilityUse,
  SpentCardAbilityUse,
} from "./commands.js";
export type { ActivationStatParts, CardMoveWhy, GameEvent, GameEventType, HandDiscardWhy } from "./events.js";
export { settledPlayPayment, withoutAbandonedPlays, type SettledPlayPayment } from "./plays-made.js";
export type { EngineError, EngineErrorCode, IllegalDeck } from "./errors.js";

/** Deck legality (RRG 1.8 Appendix I) and playability in this build: two separate questions. */
export type {
  CampaignDeckContext,
  CardPool,
  DeckContext,
  DeckProblem,
  DeckProblemCode,
  DeckValidation,
  DeckCardOffer,
  DeckLifts,
  DeckLiftSettings,
} from "./deck.js";
export {
  abilityRefsOf,
  aspectOutsideDeck,
  CAMPAIGN_GRANTS_COUNT_TOWARD_COPY_LIMIT,
  cardLegalForIdentity,
  cardOfferedToDeck,
  CHOOSABLE_ASPECTS,
  copiesUpToLimit,
  DECK_COPY_LIMIT,
  deckLiftHas,
  deckLiftsForDeck,
  deckLiftSettingsProblem,
  limitedToMet,
  DECK_MAX_CARDS,
  DECK_MIN_CARDS,
  isPermanentCard,
  requiredIdentitySet,
  unscriptedCards,
  validateDeck,
} from "./deck.js";
export { EngineInvariantError } from "./errors.js";

export type {
  AbilityCost,
  DamageSelfChoice,
  DeckDiscardChoice,
  EncounterDeckDiscardCost,
  RemoveThreatCost,
  DiscardCombined,
  InPlayCombined,
  InPlayCostPick,
  TuckedCostPick,
  DamageCostPick,
  AttachCost,
  EncounterSearchIntoPlayCost,
  AbilityDefinition,
  AbilityLabel,
  CardIcon,
  AbilityLimit,
  AbilityRegistry,
  AbilitySource,
  AbilityTriggerSpec,
  PlayableAsIfInHandSpec,
  CardZoneQuery,
  ConsequentialDamageScope,
  CostModifierSpec,
  EngineDeps,
  EventPattern,
  KeywordGrantSpec,
  ResourceGeneration,
  ResourceMultiplierSpec,
  RuleSpec,
  MainSchemeStageRef,
  StatModifierSpec,
  TraitGrantSpec,
} from "./abilities.js";

export type {
  PaidTypesRead,
  ResolvedRequirement,
  ResourcePool,
  ResourceRequirement,
  ResourceType,
  TypedResource,
} from "./resources.js";
export { spendPays } from "./payable.js";
export {
  addPools,
  combineRequirements,
  declaredPool,
  EMPTY_POOL,
  mostSpendableX,
  paidAsDeclared,
  paidSetOptionId,
  paidSetsAsDeclared,
  paidTypesReading,
  paidTypeCountOf,
  paidWith,
  poolOf,
  poolTotal,
  RESOURCE_TYPES,
  satisfies,
  TYPED_RESOURCES,
  wildDeclarationFault,
  wildDeclarations,
  withSpentX,
} from "./resources.js";

export type {
  AttachmentBound,
  LastingDuration,
  LastingEffect,
  LastingEffectBody,
  LastingReach,
  LastingScope,
} from "./lasting.js";
export {
  allyLimitFor,
  cannotBeDefeated,
  cannotEnterPlay,
  enterPlayBarMessage,
  cannotFlip,
  cannotLeavePlay,
  cardAbilitiesCannotRemove,
  resourceIconsInPlay,
  canDivideBasicPower,
  cannotBeDealtDamage,
  cannotTakeDamage,
  cannotBeHurtAtAll,
  evenlyDividesBasicPower,
  playDestinationsOf,
  countSchemeIcons,
  damageTakenAfterConstants,
  damageTakenAllowance,
  damageTakenBeforeSustainedCap,
  damageTakenBreakdown,
  damageSourceCard,
  damageSourcesMatch,
  phaseDamageAllowance,
  maxSustainedDamageOf,
  sustainedDamageAllowance,
  excessDamageBonus,
  formChangeCostsFor,
  grantedIcons,
  grantedLabeledAbilities,
  iconsBlankedOn,
  iconsInPlay,
  iconsOn,
  losesIcon,
  mayThwartWithAtk,
  mustDefendWithAlly,
  nonSchemeIcons,
  notDefeatedWithoutThreat,
  playerAttackInProgress,
  playerSideSchemeLimit,
  restrictedLimitFor,
  restrictedStanding,
  schemeThreatDestination,
  threatCannotBeRemoved,
  threatRemovalRuleSources,
  leavingPlayLoses,
} from "./rules.js";
export { focusedMainSchemeId } from "./select.js";
export type { ConsequentialDamage, DamageSourceInfo, FormChangeCost, GrantedAbility } from "./rules.js";
export {
  attackKeywordsOf,
  hasKeyword,
  heldStatusCapacity,
  isPermanent,
  keywordsOf,
  keywordTotal,
  noStatusRoomCause,
  printedFormTypes,
  printedKeywordsOf,
  statusActive,
} from "./keywords.js";
export { linkedKeywordNames, linkedKeywordsOf } from "./linked.js";
export { constantAbilitiesDormant } from "./constant-activity.js";
export { counterRoom } from "./counter-limit.js";
export { tuckLimitOf, tuckRoom } from "./tuck-limit.js";
export { printedResources } from "./resources.js";
export { pairOfOptionId, pairOptionId, pairSelectionFault, resourceIconsMatch } from "./resolve/pair-cards.js";
export { cardTitledAs, characterTitledAs, identityCardTitledAs } from "./titles.js";
export { teamUpCharacters } from "./actions.js";
export type { CostChoices, CostPartPayers, CostSelection, DelegableCostPart } from "./commands.js";
export { DELEGABLE_COST_PARTS, isAuthorityCommand } from "./commands.js";
export type { DeferredEffects, ReportTarget, Vars } from "./stack.js";
export {
  attackPreventedVars,
  currentActivationFrameId,
  PAID_CARDS_SLOT,
  PAID_IN_PLAY_CARDS_SLOT,
  PLAYED_DAMAGED_ENEMIES_SLOT,
  PLAYED_THREAT_REMOVED_FROM_SLOT,
  READIED_CARDS_SLOT,
} from "./stack.js";
export {
  abilityUseKey,
  BORROWED_BOOST_ICONS_SLOT,
  DEFAULT_DEPS,
  fixedResourcesOf,
  GRANTED_BY_SLOT,
  inPlayPicksOf,
  tuckedPickOf,
  labeledResolvedVar,
  isResourcesChoice,
  NO_ABILITIES,
  playableAsIfInHandOf,
  resourcesChoiceOf,
} from "./abilities.js";
export type { InPlayCostMode, ResourcesChoice } from "./abilities.js";

export type {
  AbilityTimingWord,
  BoostCardDestination,
  CardDestination,
  DefeatDestination,
  DefeatPlacement,
  CardSelector,
  CharacterNames,
  EffectSpec,
  LastingUntil,
  LastingGrantUntil,
  NextBasicPowerUntil,
  PairLimit,
  PlayerRef,
  PlayerZone,
  Predicate,
  ScenarioDeckSource,
  SchemeValueName,
  StatName,
  BasicPowerName,
  BasicPowerTerms,
  StatComparison,
  RankedBy,
  RankedValue,
  StatusName,
  StatusTrait,
  CollectionSearchFilter,
  TargetCategory,
  TargetQuery,
  TargetRef,
  ValueSpec,
  AttachCategory,
} from "./spec.js";

/**
 * Campaign mode (RRG 1.8 "Modes of Play", p. 29) as plain data: the vocabulary a box's rulebook is transcribed
 * into, the log it writes, and the two values that cross the game/campaign boundary. Types only; the runner that
 * interprets them is below (docs/campaign-mode-design.md §11).
 */
export type {
  CampaignAttempt,
  CampaignAttemptOutcome,
  CampaignCardFace,
  CampaignChoiceRecord,
  CampaignChoiceSource,
  CampaignDefinition,
  CampaignGameInput,
  CampaignGameQuery,
  CampaignGameResult,
  CampaignGrant,
  CampaignStepGrant,
  CampaignGrantFace,
  CampaignGraph,
  CampaignHistoryEntry,
  CampaignInGameWrites,
  CampaignInstruction,
  CampaignLog,
  CampaignLogValueSpec,
  CampaignLogSnapshot,
  CampaignLogView,
  CampaignNode,
  CampaignOp,
  CampaignPosition,
  CampaignPredicate,
  CampaignScenarioRef,
  CampaignSeat,
  CampaignSeatInput,
  CampaignStatus,
  CampaignStep,
  CampaignStepTrace,
  CampaignValue,
  CampaignWindow,
  CollectionFilter,
  EliminationPolicy,
  GrantDeckSize,
  GrantDeckSizeRule,
  GrantPermanence,
  LogFieldDef,
  LogFieldType,
  LogValue,
  LogValueContent,
  LogValueSeal,
  LogWrite,
  LogWriteMode,
  LogWriteSpec,
  HeroSwitchOffer,
  HeroSwitchKeepGrants,
  LossPolicy,
  ResolvedInstruction,
} from "./campaign.js";
export {
  CAMPAIGN_LOG_SCHEMA,
  CAMPAIGN_WINDOW_ORDER,
  DEFAULT_CAMPAIGN_WINDOW,
  grantDeckSizesOf,
  includedGrantsOf,
  NO_CAMPAIGN_WRITES,
} from "./campaign.js";
/**
 * The campaign runner (docs/campaign-mode-design.md §7): the four pure functions that compose the next scenario,
 * hand it to `createGame`, read the finished game back, and fold the result into the log — plus the pending-choice
 * re-entry that keeps a whole campaign replayable from its seed and its recorded answers.
 */
export type {
  CampaignChoiceAnswer,
  CampaignChoiceKey,
  CampaignChoiceSourceKind,
  CampaignDeps,
  CampaignGameStart,
  CampaignLogSetup,
  CampaignPendingChoice,
  CampaignResultMeta,
  CampaignRunnerResult,
  CampaignSeatSetup,
} from "./campaign/runner.js";
export {
  applyCampaignResult,
  CAMPAIGN_ACCEPT,
  CAMPAIGN_NEXT_NODE_INSTRUCTION,
  campaignChoiceKey,
  campaignModularSetIds,
  campaignGrantInclusionProblems,
  campaignResultOf,
  createCampaignLog,
  grantsOf,
  resolveBetweenGames,
  retryBaselineOf,
  setCampaignGrantLeftOut,
  startGameFromLog,
} from "./campaign/runner.js";
export {
  logValueSize,
  removedCardIdsOf,
  withoutSealedContents,
  withoutSealedFields,
  withRemovedCardsOutOfDecks,
} from "./campaign/log.js";
export { heroSwitchOffersOf, switchSeatHero } from "./campaign/hero-switch.js";
export { sealCampaignLog } from "./campaign/seal.js";
export type {
  SealedCampaignAttempt,
  SealedCampaignHistoryEntry,
  SealedCampaignLog,
  SealedCampaignLogSnapshot,
} from "./campaign/seal.js";

/** Reading the frozen campaign snapshot a game carries (`GameState.campaign`), for view models and the runner. */
export {
  campaignFaceOf,
  CAMPAIGN_LOG_FRONT_FACE,
  campaignLogCardCounter,
  campaignLogCardIds,
  campaignLogCardRecorded,
  campaignLogCardState,
  campaignLogContains,
  campaignLogField,
  campaignLogIsSet,
  campaignLogNumber,
  campaignSeatNumber,
  sameCampaignFace,
} from "./campaign-state.js";

export type {
  EncounterDealSource,
  LeaveCauseSide,
  OutOfPlayDiscard,
  ImminentAttach,
  TriggerEvent,
  TriggerEventKind,
  TuckedDiscardCause,
  TuckHostKind,
} from "./trigger-events.js";
export {
  ATTACK_DAMAGE_RESULT,
  BASIC_POWER_STAT,
  carriedByEvent,
  damageTakenKey,
  eventSubjects,
  EXCESS_AS_DEALT_RESULT,
  hearsEncounterDeckDiscard,
  isAnnouncement,
  MOMENT_PREFIX,
  TAKEN_AWAY_SUFFIX,
  COUNTED_AWAY_SUFFIX,
  TOTAL_ATK_RESULT,
  DEFENDER_DEF_RESULT,
  EXACTLY_DEFENDED_RESULT,
  EXACTLY_DEFEATED_RESULT,
  PLAYED_DAMAGED_ENEMIES_RESULT,
  PLAYED_SCHEMES_RESULT,
} from "./trigger-events.js";

export type {
  Bindings,
  BoostInProgress,
  StackFrame,
  StackFrameKind,
  SetupInstructionSource,
  StackView,
  TriggerCandidate,
  WindowTiming,
} from "./stack.js";
export { describeFrame, viewStack } from "./stack.js";

/** The resolution stack as rows a client can word (`stack-view.ts`); `frameCardId` is the card a frame resolves. */
export type { StackEntry } from "./stack-view.js";
export { stackEntries } from "./stack-view.js";
export { frameCardId } from "./ctx.js";

/** A separated identity's non-identity sides' pool ids (SP//dr), which a view reads back to the identity face behind them. */
export { separatedSideCard, separatedSideCardId, separatedSideOf, type SeparatedSide } from "./separated-identity.js";
export { frontHiddenInPlay } from "./hidden-reverse.js";
/** Who may read a card's face, as a rule over zones — the client's rendering and `preview()` share this one answer. */
export {
  displayNameOf,
  faceHidden,
  faceVisible,
  lookedAtBy,
  offeredByOpenChoice,
  playersWhoMayLookAt,
  zoneHidden,
} from "./visibility.js";
export {
  hiddenPileViews,
  otherFaceVisible,
  sealHiddenInformation,
  sealHiddenPiles,
  sealHiddenReverses,
  type HiddenPileView,
  type SealedGameState,
} from "./visibility.js";
export { placeHiddenPiles, revealedPileCardsOf } from "./resolve/hidden-piles.js";
export { hiddenPilesSealed, hiddenPileSize, isSealedPileCard } from "./hidden-pile-state.js";
export { evidenceRowId, evidenceRowsLeft, openEvidenceRows, wrongGuessesOf } from "./accusation.js";
export type { TableContext, ViewerContext } from "./visibility.js";

/** "What would this command do?" — a probe of the real engine, truncated wherever the answer needs hidden information. */
export type {
  BoostedPowerPreview,
  CounterSnapshot,
  OutcomePreview,
  PreviewAnswers,
  PreviewCounter,
  PreviewStop,
} from "./preview.js";
export { preview } from "./preview.js";

/** The defend prompt's options as damage ranges over the facedown boost cards, plus the attack arithmetic they share. */
export type { BoostBound, BoostScope, DefendBand, DefendOptionPreview, PlannedAttack } from "./defend-preview.js";
export { comingDefenseOf, defendPreview, plannedAttackDamage } from "./defend-preview.js";
/** The player's own abilities the windows of a defense, and of its damage, may offer: what the defend prompt reminds of. */
export type { DefenseWindowAhead, PlannedDefense } from "./defense-windows.js";
export { damagePreventionAhead, defenseWindowsAhead, plannedDefender } from "./defense-windows.js";
/** The facedown boost cards a friendly character holds for its next basic power (ruling Sep 10, 2026 R3 (A)). */
export { heldBoostCardsOf, resolvesBoostCards } from "./resolve/villainous.js";
export { labelStatusesCancelling } from "./resolve/ability.js";
export { eventAnsweredBy } from "./resolve/window.js";
/** The additional damage an attack deals to a target, and the amount an open target choice will use. */
export { attackAdditionalDamage } from "./rules.js";
export type { PendingAmount } from "./pending-amounts.js";
export { pendingTargetAmount } from "./pending-amounts.js";
export type { DamageCostPaysFor } from "./cost-damage-query.js";
export { couldLessenDamage, damageCostPaysFor } from "./cost-damage-query.js";

export type { ActiveModifier, ModifiedStat } from "./modifiers.js";
export { boostIconsFor, modifiersFor, statBonus } from "./modifiers.js";

export type { AttackBar, EffectContext, PlayerCardClassification, QueryExclusion } from "./select.js";
export {
  abilityIgnored,
  activeAbilityRefs,
  gainedAbilities,
  attackableAsMinion,
  attackBarOf,
  attackForbiddenBy,
  canAttack,
  guardMinionsEngagedWith,
  cardsInPlay,
  facedownAttachments,
  isFacedownAttachment,
  cardTypeOf,
  categoriesOf,
  chosenFromList,
  chosenVar,
  classificationsOf,
  consideredRemainingHitPoints,
  controllerOf,
  deckTopFaceupPlayers,
  enemyTeamDecider,
  encounterDecksFaceup,
  encounterTopFaceup,
  hitPointFloor,
  ignoredAbilities,
  explainQuery,
  handCountTowardHandSize,
  isCaptiveAlly,
  isAttackTarget,
  isHeldMinion,
  matchesQuery,
  printedResourcesOf,
  resolveRef,
  resolveValue,
  selectTargets,
  shownDeckTop,
  shownEncounterTop,
  TOGETHER_TARGETS_SLOT,
  textBoxBlankFor,
  textBoxBlankedFor,
  textBoxBlankToPlayer,
  villainAliasOf,
  traitsOf,
} from "./select.js";

export { selfDamageThreshold } from "./damage-threshold.js";
/** Read only: whether a card's condition holds now, for a table that shows what a card is waiting for. */
export { evaluate } from "./select.js";

/** "Why not the others?" — the cards an open choice left out, each with the clause that excluded it. */
export type { ChoiceExclusion, ExclusionCode } from "./why-not.js";
export { choiceExclusions } from "./why-not.js";
export type { DefenseBar, DefenseClaim } from "./defense-claim.js";
export { DEFENSE_BAR_MESSAGE, defenseBarFor, defenseClaimOf } from "./defense-claim.js";

/** RRG "Unique Icon": the match predicate and the in-play scan, for a client that wants to gray a card itself. */
export type { UniqueNames } from "./unique.js";
export {
  cardsMatch,
  entersPlayWhenPlayed,
  isUnique,
  matchingCardInPlay,
  uniqueEntryBlocker,
  uniqueLabel,
  uniqueNamesOf,
} from "./unique.js";

export type {
  AutoIncludedSetSetup,
  GameSetupConfig,
  PlayerSetup,
  SetupResult,
  SetupStack,
  VillainChoiceSetup,
  VillainSetup,
} from "./setup.js";
export {
  autoIncludedSetsInGame,
  chosenVillainOf,
  createGame,
  illegalDecksOf,
  mainSchemeStageIndexesProblem,
} from "./setup.js";

export type {
  ApplyOptions,
  CommandResult,
  EventState,
  GameLog,
  GameSession,
  ReplayResult,
  SessionResult,
} from "./engine.js";
export { appendCommand, applyCommand, applyCommands, createLog, replay, sessionApply, startSession } from "./engine.js";
/** Per-state selector memos (#1365): pausing them, for tests and benchmarks that compare against uncached reads. */
export { holdStateMemos, releaseStateMemos, setStateMemosEnabled } from "./state-memo.js";

export type { CharacterKind, CharacterProfile, HeroFaceWithTraits } from "./query.js";
export {
  activeEncounterDeck,
  activeEncounterDeckId,
  activeVillain,
  cardZoneCandidates,
  currentName,
  encounterFace,
  showingResources,
  separateDeckDefinition,
  separateDeckOf,
  isFixedOrderDeck,
  mayLookThroughSeparateDeck,
  discardZoneFor,
  encounterDeckOf,
  heroFacesOf,
  identityFace,
  areaOfCard,
  sameGameArea,
  isVillain,
  undefeatedVillains,
  villainOf,
  villainStageOf,
  cardOf,
  isPlayerCardType,
  characterProfile,
  getCard,
  getInstance,
  getPlayer,
  handSize,
  hasStarIcon,
  printsBoostAbility,
  isMinion,
  isLooseVillainCard,
  looseVillainSide,
  looseVillainStage,
  villainSideShowing,
  isTerminal,
  maxHitPoints,
  printedHpNumeral,
  printedMinionHp,
  printedHandSize,
  inClosedScenarioPlayArea,
  isOwnedEncounterCard,
  locateCard,
  playerCardOwnerOf,
  scenarioPlayAreaOf,
  mainSchemeStage,
  mainSchemeStageCount,
  mainSchemeStageOf,
  mainSchemeStagePosition,
  mainSchemeStateOf,
  mainSchemeStageMatches,
  mainSchemeValue,
  startingThreatOf,
  minionsEngagedWith,
  nextClockwisePlayer,
  playerOrder,
  printedCostOf,
  printedProfile,
  remainingHitPoints,
  scale,
  scaleIn,
  sharedScheme,
  sharedVillain,
  schemesInPlay,
  villainStage,
  zoneContents,
} from "./query.js";
export { getsBoostCard, legalDefenders } from "./resolve/enemy-activation.js";
export { consequentialAmountOf } from "./consequential-amount.js";
export { basicPowerStatOf, standingConsequentialDamage, type BasicPowerStat } from "./basic-power-uses.js";
export { basicPowerTargetStats } from "./resolve/basic-power-by.js";
export { attackTargetBars, UNRESOLVED_VAR } from "./resolve/target-validity.js";
export {
  abilityTargets,
  playPayment,
  playTargets,
  type AbilityTargets,
  type PlayPayment,
  type PlayPaymentQuestion,
  type PlayTargets,
} from "./play-targets.js";
export { mainSchemeCompletionLoses } from "./resolve/defeat.js";
export { removalBlockOf, thwartBlockedOn, thwartBlockOf, type RemovalBlock } from "./resolve/event.js";
export { collectionCandidates, identityAlliesToPlan } from "./resolve/collection.js";
export { scenarioDeckCards, scenarioDeckWithTop } from "./resolve/scenario-deck-top.js";
export {
  REPORT_NO,
  REPORT_YES,
  REPORTED_FACT_ANSWER,
  reportedNumberOf,
  type OutsideFacts,
  type ReportedFact,
  type ReportedFactAnswer,
  type SetupOutsideFact,
} from "./outside-facts.js";
export { generatedResources, handCardResources, paymentOptionsPool, resourcesNotFor } from "./actions.js";
export { searchFindableIfSpent, type SearchFindableIfSpent } from "./search-findable.js";
// "Each hero discards 2 cards from hand →" (#1218): the slot a client prompt fills and the cards each player may pick.
// `eachPlayerCostPayers`: who is asked (with `heroesOnly`, only players in hero form).
export { EACH_PLAYER_DISCARD_SLOT, eachPlayerCostPayers, eachPlayerDiscardCandidates } from "./each-player-cost.js";

/** Loss countdowns: piles a card's own text loses the game on once they grow to a size (issue #1343). */
export type { LossCountdown, LossPile } from "./loss-countdowns.js";
export { isLossCountdownCondition, lossConditionsOf, lossCountdownLeft, lossCountdowns } from "./loss-countdowns.js";
