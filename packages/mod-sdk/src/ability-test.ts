/**
 * A targeted test of one pack ability (`abilityTest`, exported from `<sdk>/testing`; issue #1185).
 *
 * `smokeTestPack` and `playToOutcome` play whole games: they show a script loads and does not break a game, not that
 * it does what its card says. This builds one real engine game (a Core scenario, the pack's cards and abilities in
 * the pool), puts the situation under test on the table by state surgery (a card in hand or in play, damage, threat,
 * statuses, the form), then runs the real commands through `applyCommand` (play the card, use the ability, change
 * form, attack, end the turn) so the trigger, cost, target and amount are the engine's own. Prompts are answered by
 * label, and `legal()` / `isOffered()` / `whyNot()` read the engine's `legalActions`, so a test can assert an ability
 * is not offered (wrong form, no target, cost unpayable). It builds on the cards package's test harness
 * (`@mc/cards/testing`: `applyOk`, `settle`, `withForm`, `withDamage`, `encounterCardInVillainArea`), not a parallel
 * state builder.
 *
 * Headless and synchronous, no UI. Surgery skips the engine's own play steps: a card put "in play" has not paid its
 * cost, run its enter-play effects or received its Uses counters (`setCounter`); the abilities you then run do.
 */
import { PLAYABLE_DEPS } from "@mc/cards";
import {
  applyOk,
  encounterCardInVillainArea,
  firstLegal,
  patchInstance,
  settle,
  withDamage,
  withForm,
  type Picker,
} from "@mc/cards/testing";
import { CORE_STARTER_DECKS, PLAYABLE_CARDS, cardId as toCardId, type CardId, type StarterDeck } from "@mc/content";
import {
  activeEncounterDeckId,
  cardOf,
  createGame,
  legalActions,
  locateCard,
  playerId,
  type CardInstance,
  type Command,
  type EngineDeps,
  type GameEvent,
  type GameState,
  type IllegalAction,
  type InstanceId,
  type LegalAction,
  type PendingChoice,
  type Payment,
  type PlayerId,
  type ZoneId,
} from "@mc/engine";
import { cardPoolWithPacks, gameDepsWithPacks, scenarioWithPacks } from "./game.js";
import { SMOKE_BASE_DECK } from "./smoke.js";
import type { PackInput } from "./validate.js";

export type AbilityTestForm = "hero" | "alterEgo" | { readonly heroForm: number };
export type AbilityStatus = "stunned" | "confused" | "tough";

/**
 * One seat at the table: its identity, deck and starting form. The first seat's are `AbilityTestOptions`' own fields;
 * `AbilityTestOptions.players` lists the seats after it.
 */
export interface AbilityTestSeatOptions {
  /** A deck id as `AbilityTestOptions.deck`. Default for an extra seat: the first Core precon whose hero is free. */
  readonly deck?: string;
  /** An identity card as `AbilityTestOptions.hero`. */
  readonly hero?: string;
  /** An alternate printing of the seat's identity, as `AbilityTestOptions.identityPrinting`. */
  readonly identityPrinting?: string;
  /** The seat's starting form. Default `"hero"`. */
  readonly form?: AbilityTestForm;
}

/**
 * A seat to act as or read: its player id (`"p2"`) or its number (`2`, for `"p2"`). Seat 1 (`"p1"`) is the one the
 * options' own `hero` / `deck` set up, and the one the test handle acts as.
 */
export type AbilityTestSeat = PlayerId | string | number;

export interface AbilityTestOptions {
  /**
   * The seat's deck: the id of one of the pack's `decks/` precons or a base starter deck. Default: the pack's first
   * precon; with none, a pack hero (see `hero`) or `SMOKE_BASE_DECK`.
   */
  readonly deck?: string;
  /** An identity card (the full id, or the code inside the pack), played with the base precon's cards. */
  readonly hero?: string;
  /** A Core scenario id (`rhino`, `klaw`, `ultron`). Default `rhino`. */
  readonly scenario?: string;
  readonly seed?: number;
  /**
   * An alternate printing of the seat's identity to play (`alternatePrintings`, `identity:alternatePrintings`): the
   * printing's id (the full id, or the code inside the pack), seated as the deck builder seats it.
   */
  readonly identityPrinting?: string;
  /** The identity's starting form. Default `"hero"`. */
  readonly form?: AbilityTestForm;
  /**
   * The seats after the first one (p2, p3, p4; up to 4 seats in all), each found as the first seat's `hero` / `deck`
   * are. Two seats cannot play the same unique hero (RRG 1.8 "Unique Icon"). Act as one with `t.as("p2")`.
   */
  readonly players?: readonly AbilityTestSeatOptions[];
  /** Keep every seat's opening hand instead of emptying it into its deck. Default false: the hands start empty. */
  readonly keepOpeningHand?: boolean;
  /** The base game's deps the pack's abilities are added to. Default: the full playable registry. */
  readonly baseDeps?: EngineDeps;
  /**
   * Other packs installed alongside the one under test: their cards, decks, abilities and printings join the game's
   * pool and registry, so a seat may play a hero or deck from any of them (name its hero by the full id,
   * `x.<pack>.<code>`; a deck by its id). This is also how the pack's `requires.packs` are provided: list them here.
   * They are not checked against `requires.packs`; a card none of the packs holds is refused as unknown. Default: none.
   */
  readonly extraPacks?: readonly PackInput[];
}

/** How to find an option in a prompt: its option id, its exact label, or a pattern for its label. */
export type OptionMatcher = string | RegExp;

export interface PlayOptions {
  /** Hand cards to pay with, instead of the cheapest payment the engine finds. */
  readonly pay?: readonly InstanceId[];
  /** The card an upgrade attaches to. */
  readonly attachTo?: InstanceId;
  /** The X chosen for a card whose cost is X. */
  readonly x?: number;
  /** The type each wild resource of the payment is used as, in the order the payment generates them. */
  readonly wildAs?: Extract<Command, { type: "playCard" }>["wildAs"];
  /** The cards the play's cost discards, exhausts or removes counters from, by its slot. */
  readonly costChoices?: Extract<Command, { type: "playCard" }>["costChoices"];
  /** The branch or counter count of the played event's either/or cost. */
  readonly costSelection?: Extract<Command, { type: "playCard" }>["costSelection"];
  /** A payment mixing Focus and other resources: the reduced cost paid by the Focus ones, or the full cost by all. */
  readonly keywordAllocation?: Extract<Command, { type: "playCard" }>["keywordAllocation"];
}

/**
 * The cost's own picks for `useAbility`, as the `useAbility` command takes them: `costChoices` (the cards a cost
 * discards, exhausts or removes counters from, by its slot) and `costSelection` (an either/or cost's branch, an X, a
 * counter count). Left out, the engine takes the fewest it can, which a cost needing several cards refuses.
 */
export interface AbilityCostPicks {
  readonly costChoices?: Extract<Command, { type: "useAbility" }>["costChoices"];
  readonly costSelection?: Extract<Command, { type: "useAbility" }>["costSelection"];
}

const P1 = playerId("p1");
// Core's basic resource cards (Energy, Genius, Strength): each pays 2 resources of its type, plus wild.
const RESOURCE_CARDS = ["01088", "01089", "01090"] as const;

/** The state and events every seat's view of one test shares. */
interface SharedTable {
  state: GameState;
  readonly events: GameEvent[];
}

/**
 * One scenario for one ability: state, actions, prompts and reads. Mutates `state`; every method acts on it, as the
 * seat `player` (p1 unless the handle came from `as`).
 */
export class AbilityTest {
  readonly deps: EngineDeps;
  /** The seat this handle sets up and acts as: p1, or the seat given to `as`. */
  readonly player: PlayerId;
  private readonly packPrefix: string;
  private readonly known: ReadonlySet<string>;
  /** Shared by every view `as` returns, so a change made through one is seen by all. */
  private table: SharedTable;

  constructor(
    state: GameState,
    deps: EngineDeps,
    packPrefix: string,
    known: ReadonlySet<string>,
    player: PlayerId = P1,
  ) {
    this.table = { state, events: [] };
    this.deps = deps;
    this.packPrefix = packPrefix;
    this.known = known;
    this.player = player;
  }

  /** The current state; replace it with `update` or the setters, read it freely. */
  get state(): GameState {
    return this.table.state;
  }
  set state(state: GameState) {
    this.table.state = state;
  }
  /** Every event since the game was set up, in order (whichever seat's command logged it). */
  get events(): GameEvent[] {
    return this.table.events;
  }

  // -- seats ----------------------------------------------------------------------------------------------------

  /**
   * The same test acting as another seat (`"p2"` or `2`): every setup method puts cards in that seat's hand, deck,
   * discard and play area (`encounterInPlay` engages the minion with it), and every command is sent as that player.
   * The state, events and prompts are shared: a change through either handle is seen by both.
   */
  as(seat: AbilityTestSeat): AbilityTest {
    const id = this.seatId(seat);
    if (id === this.player) return this;
    const view = new AbilityTest(this.state, this.deps, this.packPrefix, this.known, id);
    view.table = this.table;
    return view;
  }

  /** The seated players, in player order (p1 first). */
  get players(): PlayerId[] {
    return this.state.players.map((p) => p.playerId);
  }

  /** A seat's identity (`"p2"` or `2`); `identity` is this handle's own. */
  identityOf(seat: AbilityTestSeat): InstanceId {
    return this.state.players.find((p) => p.playerId === this.seatId(seat))!.identity.instanceId;
  }

  /** The player whose turn it is in the player phase, else null (the villain phase, setup). */
  get activePlayer(): PlayerId | null {
    const step = this.state.step;
    return step.phase === "player" && step.kind === "turn" ? step.activePlayerId : null;
  }

  private seatId(seat: AbilityTestSeat): PlayerId {
    const id = typeof seat === "number" ? `p${seat}` : String(seat);
    if (!this.state.players.some((p) => String(p.playerId) === id))
      throw new Error(`no seat "${String(seat)}" at the table; it seats ${this.players.join(", ")}`);
    return playerId(id);
  }

  // -- the table ----------------------------------------------------------------------------------------------

  get identity(): InstanceId {
    return this.identityOf(this.player);
  }
  /** The active villain. */
  get villain(): InstanceId {
    return this.state.activeVillainId;
  }
  get mainScheme(): InstanceId {
    return this.state.mainScheme.instanceId;
  }

  /** The full card id for a base card id (`"01088"`), a full pack id, or a code inside the pack (`"02"`). */
  cardIdOf(code: string): string {
    if (this.known.has(code)) return code;
    const own = `${this.packPrefix}${code}`;
    if (this.known.has(own)) return own;
    throw new Error(`unknown card "${code}" (neither a card id nor a code in this pack)`);
  }

  /** The abilities id for a card's ability slug: `"02.test-rally-action"` becomes the pack's full ability id. */
  abilityIdOf(ability: string): string {
    // A base card's ability ("19002.mantis-action") is used as named; a pack ability may drop the pack prefix.
    if (ability.startsWith("x.") || !ability.includes(".") || this.deps.abilities[ability] !== undefined)
      return ability;
    return `${this.packPrefix}${ability}`;
  }

  /** Every instance of a card in the game (a code resolves as in `cardIdOf`). */
  instancesOf(code: string): InstanceId[] {
    const wanted = this.cardIdOf(code);
    return Object.values(this.state.instances)
      .filter((i) => String(i.cardId) === wanted)
      .map((i) => i.instanceId);
  }

  // -- setup (state surgery) -----------------------------------------------------------------------------------

  /** Replaces the state by hand, for anything the setters below do not cover. */
  update(change: (state: GameState) => GameState): this {
    this.state = change(this.state);
    return this;
  }

  setForm(to: AbilityTestForm): this {
    this.state = withForm(this.state, to === "hero" ? { heroForm: 0 } : to, this.player);
    return this;
  }

  /** A fresh copy of a card in the player's hand. */
  hand(code: string): InstanceId {
    return this.spawn(code, (state, id) => this.withPlayer(state, (p) => ({ ...p, hand: [...p.hand, id] })), false);
  }

  /** A fresh copy of a card on top of the player's deck. */
  deckTop(code: string): InstanceId {
    return this.spawn(code, (state, id) => this.withPlayer(state, (p) => ({ ...p, deck: [id, ...p.deck] })), false);
  }

  /** A fresh copy of a card in the player's discard pile. */
  discard(code: string): InstanceId {
    return this.spawn(
      code,
      (state, id) => this.withPlayer(state, (p) => ({ ...p, discard: [...p.discard, id] })),
      false,
    );
  }

  /**
   * A fresh copy of a card in play under the player's control, faceup: in their play area, or attached to `attachTo`
   * (an upgrade on a character; the host's `attachments` and the card's `attachedTo` both set, as the engine keeps
   * them). Not played: nothing was paid and no enter-play effect ran.
   */
  inPlay(code: string, options: { readonly attachTo?: InstanceId } = {}): InstanceId {
    const host = options.attachTo ?? null;
    const id = this.spawn(
      code,
      (state, spawned) => {
        if (host === null) return this.withPlayer(state, (p) => ({ ...p, playArea: [...p.playArea, spawned] }));
        const hostInstance = state.instances[host]!;
        return {
          ...state,
          instances: {
            ...state.instances,
            [host]: { ...hostInstance, attachments: [...hostInstance.attachments, spawned] },
          },
        };
      },
      false,
    );
    this.state = patchInstance(this.state, id, { faceup: true, attachedTo: host });
    return id;
  }

  /** A fresh copy of an encounter card on top of the active villain's encounter deck. */
  encounterTop(code: string): InstanceId {
    return this.spawn(
      code,
      (state, id) => {
        const deckId = activeEncounterDeckId(state);
        const pile = state.encounterDecks[deckId]!;
        return {
          ...state,
          encounterDecks: { ...state.encounterDecks, [deckId]: { ...pile, deck: [id, ...pile.deck] } },
        };
      },
      true,
    );
  }

  /**
   * A fresh copy of an encounter card in play, as revealed: a minion engaged with the player (in their play area, so it
   * attacks and schemes and is defeated at its hit points), a side scheme or environment in the villain area.
   */
  encounterInPlay(code: string, threat = 0): InstanceId {
    this.encounterTop(code);
    // The copy just stacked is the first one `encounterCardInVillainArea` finds.
    const placed = encounterCardInVillainArea(this.state, this.cardIdOf(code), threat);
    this.state = placed.state;
    if (cardOf(this.state, placed.id)?.type === "minion") this.state = this.engaged(this.state, placed.id);
    return placed.id;
  }

  /** Moves a minion from the villain area into the player's play area, engaged with them (RRG 1.8 "Engaged", p. 16). */
  private engaged(state: GameState, id: InstanceId): GameState {
    const moved: GameState = {
      ...state,
      villainArea: state.villainArea.filter((other) => other !== id),
      instances: {
        ...state.instances,
        [id]: { ...state.instances[id]!, engagedWith: this.player, controllerId: null },
      },
    };
    return this.withPlayer(moved, (p) => ({ ...p, playArea: [...p.playArea, id] }));
  }

  /** `n` basic resource cards in the hand, to pay with. */
  giveResources(n: number): InstanceId[] {
    return Array.from({ length: n }, (_, i) => this.hand(RESOURCE_CARDS[i % RESOURCE_CARDS.length]!));
  }

  /** Moves the whole hand to the top of the deck. */
  emptyHand(): this {
    return this.withPlayerThen((p) => ({ ...p, deck: [...p.hand, ...p.deck], hand: [] }));
  }

  setDamage(id: InstanceId, damage: number): this {
    this.state = withDamage(this.state, id, damage);
    return this;
  }
  setThreat(id: InstanceId, threat: number): this {
    this.state = patchInstance(this.state, id, { threat });
    return this;
  }
  setStatus(id: InstanceId, status: AbilityStatus, count = 1): this {
    const current = this.state.instances[id]!;
    this.state = patchInstance(this.state, id, { statuses: { ...current.statuses, [status]: count } });
    return this;
  }
  setExhausted(id: InstanceId, exhausted = true): this {
    this.state = patchInstance(this.state, id, { exhausted });
    return this;
  }
  /** A named counter on a card (`uses`, `growth`, ...). */
  setCounter(id: InstanceId, counter: string, count: number): this {
    const current = this.state.instances[id]!;
    this.state = patchInstance(this.state, id, { counters: { ...current.counters, [counter]: count } });
    return this;
  }

  // -- acting (real commands) -----------------------------------------------------------------------------------

  /**
   * Runs a command through the engine and records its events. Throws if the engine rejects it (a test of an illegal
   * action asserts `isOffered` / `whyNot` or calls `rejection`). A prompt it raises is left open: answer it.
   */
  do(command: Command): this {
    const applied = applyOk(this.state, command, this.deps);
    this.state = applied.state;
    this.events.push(...applied.events);
    return this;
  }

  /** The engine's error code if it refuses the command now, else null; the state is not changed. */
  rejection(command: Command): string | null {
    try {
      applyOk(this.state, command, this.deps);
      return null;
    } catch (error) {
      return (error as Error).message.replace(/^\w+ rejected: /, "");
    }
  }

  /**
   * Plays a card from hand. Without `pay` the cheapest payment the engine finds is used (so give the hand resources
   * first: `giveResources`); an unaffordable or illegal play throws with the engine's reason.
   */
  play(card: InstanceId, options: PlayOptions = {}): this {
    return this.do(this.playCommand(card, options));
  }

  playCommand(card: InstanceId, options: PlayOptions = {}): Command {
    const { pay, attachTo, x, wildAs, costChoices, costSelection, keywordAllocation } = options;
    const extras = {
      ...(x !== undefined ? { x } : {}),
      ...(wildAs !== undefined ? { wildAs } : {}),
      ...(costChoices !== undefined ? { costChoices } : {}),
      ...(costSelection !== undefined ? { costSelection } : {}),
      ...(keywordAllocation !== undefined ? { keywordAllocation } : {}),
    };
    const found = this.legal().find((a) => a.action.kind === "playCard" && a.action.instanceId === card);
    if (pay === undefined && attachTo === undefined && found?.example.type === "playCard")
      return { ...found.example, ...extras };
    return {
      type: "playCard",
      playerId: this.player,
      cardInstanceId: card,
      payment: (pay ?? []).map((fromHand): Payment => ({ fromHand })),
      attachToInstanceId: attachTo ?? null,
      ...extras,
    };
  }

  /** Uses an ability of a card in play (`ability` is the slug inside the pack, `"02.my-action"`, or the full id). */
  useAbility(card: InstanceId, ability: string, pay: readonly InstanceId[] = [], cost: AbilityCostPicks = {}): this {
    return this.do({
      type: "useAbility",
      playerId: this.player,
      cardInstanceId: card,
      abilityId: this.abilityIdOf(ability) as never,
      payment: pay.map((fromHand): Payment => ({ fromHand })),
      ...(cost.costChoices ? { costChoices: cost.costChoices } : {}),
      ...(cost.costSelection ? { costSelection: cost.costSelection } : {}),
    });
  }

  /** Changes form (voluntarily: the once-per-round change; `to` for a three-sided identity). */
  changeForm(to?: Exclude<AbilityTestForm, "hero">): this {
    return this.do({ type: "changeForm", playerId: this.player, ...(to ? { to } : {}) } as Command);
  }
  basicAttack(attacker: InstanceId, target: InstanceId): this {
    return this.do({
      type: "basicAttack",
      playerId: this.player,
      attackerInstanceId: attacker,
      targetInstanceId: target,
    });
  }
  basicThwart(thwarter: InstanceId, scheme: InstanceId): this {
    return this.do({
      type: "basicThwart",
      playerId: this.player,
      thwarterInstanceId: thwarter,
      schemeInstanceId: scheme,
    });
  }
  basicRecover(): this {
    return this.do({ type: "basicRecover", playerId: this.player });
  }
  /**
   * Ends this seat's turn (the engine takes it only from the player whose turn it is: `activePlayer`). The next seat in
   * player order then takes its turn; after the last seat's turn the player phase ends and the villain phase runs, and
   * the first player token passes to the next seat in its step five (RRG 1.8 "First Player", p. 19). It stops at the
   * first prompt, whoever's it is (answer it, or `answerAll`).
   */
  endTurn(): this {
    return this.do({ type: "endTurn", playerId: this.player });
  }

  // -- prompts ----------------------------------------------------------------------------------------------------

  /** The open prompt, or null. */
  get prompt(): PendingChoice | null {
    return this.state.pendingChoice;
  }

  /** The labels of the open prompt's options. */
  options(): string[] {
    return (this.state.pendingChoice?.options ?? []).map((o) => o.label);
  }

  /**
   * Answers the open prompt, whichever seat it belongs to (the answer is sent as the prompt's player), by picking the
   * options matching each matcher (option id, exact label, or a pattern on the label); a picked option that is not
   * offered throws with the labels that were.
   */
  answer(...picks: readonly OptionMatcher[]): this {
    const choice = this.mustPrompt();
    const selected = picks.map((pick) => {
      const hit = choice.options.find((o) =>
        typeof pick === "string" ? o.optionId === pick || o.label === pick : pick.test(o.label),
      );
      if (!hit) throw new Error(`no option ${String(pick)} in the prompt; it offers: ${this.options().join(" | ")}`);
      return hit.optionId;
    });
    return this.resolve(selected);
  }

  /** Answers an optional prompt with no selection (declines it). Throws if the prompt needs a selection. */
  decline(): this {
    const choice = this.mustPrompt();
    if (choice.minSelections > 0)
      throw new Error(`the prompt must be answered (it asks for at least ${choice.minSelections}), not declined`);
    return this.resolve([]);
  }

  /**
   * Answers every open prompt with `pick` (default: decline optional ones, take the first legal options for required
   * ones) until none is left, the game ends, or `until` says so.
   */
  answerAll(pick: Picker = firstLegal, until?: (state: GameState) => boolean): this {
    for (let guard = 0; this.state.pendingChoice && !this.state.outcome && !until?.(this.state); guard++) {
      if (guard > 500) throw new Error(`prompts did not settle (stuck on ${this.state.pendingChoice.prompt.kind})`);
      this.resolve(pick(this.state));
    }
    return this;
  }

  private resolve(selectedOptionIds: readonly string[]): this {
    const choice = this.mustPrompt();
    return this.do({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.choiceId,
      selectedOptionIds: [...selectedOptionIds],
    });
  }

  private mustPrompt(): PendingChoice {
    const choice = this.state.pendingChoice;
    if (!choice) throw new Error("no prompt is open");
    return choice;
  }

  // -- reading results ------------------------------------------------------------------------------------------------

  instance(id: InstanceId): CardInstance {
    const found = this.state.instances[id];
    if (!found) throw new Error(`no instance ${id}`);
    return found;
  }
  damage(id: InstanceId): number {
    return this.instance(id).damage;
  }
  threat(id: InstanceId): number {
    return this.instance(id).threat;
  }
  statuses(id: InstanceId): CardInstance["statuses"] {
    return this.instance(id).statuses;
  }
  counter(id: InstanceId, counter: string): number {
    return this.instance(id).counters[counter] ?? 0;
  }
  exhausted(id: InstanceId): boolean {
    return this.instance(id).exhausted;
  }
  hostOf(id: InstanceId): InstanceId | null {
    return this.instance(id).attachedTo;
  }
  /** Where a card is: `{ kind: "hand" | "deck" | "discard" | "playArea" | "villainArea" | ... }`, or null. */
  zone(id: InstanceId): ZoneId | null {
    return locateCard(this.state, id);
  }
  /** The kind of the card's zone (`"hand"`, `"discard"`, `"playArea"`, ...), or null. */
  zoneKind(id: InstanceId): ZoneId["kind"] | null {
    return this.zone(id)?.kind ?? null;
  }
  /** The cards in the player's hand, deck and discard. */
  get hands(): {
    readonly hand: readonly InstanceId[];
    readonly deck: readonly InstanceId[];
    readonly discard: readonly InstanceId[];
  } {
    const owner = this.state.players.find((p) => p.playerId === this.player)!;
    return { hand: owner.hand, deck: owner.deck, discard: owner.discard };
  }
  /** Events of one kind since setup, e.g. `eventsOf("damageDealt")`. */
  eventsOf(type: GameEvent["type"]): GameEvent[] {
    return this.events.filter((e) => e.type === type);
  }

  /** What the engine lets the player do right now (`legalActions`). */
  legal(): readonly LegalAction[] {
    const actions = legalActions(this.state, this.player, this.deps);
    return "legal" in actions ? actions.legal : [];
  }
  illegal(): readonly IllegalAction[] {
    const actions = legalActions(this.state, this.player, this.deps);
    return "illegal" in actions ? actions.illegal : [];
  }
  /** Is playing this hand card offered as legal right now? */
  canPlay(card: InstanceId): boolean {
    return this.legal().some((a) => a.action.kind === "playCard" && a.action.instanceId === card);
  }
  /** Is this ability of this card offered as legal right now? */
  canUse(card: InstanceId, ability: string): boolean {
    const id = this.abilityIdOf(ability);
    return this.legal().some(
      (a) => a.action.kind === "useAbility" && a.action.instanceId === card && String(a.action.abilityId) === id,
    );
  }
  /**
   * The engine's reason this card's play (or, with `ability`, that ability's use) is listed illegal, e.g.
   * `{ reason: "wrong_form", message }`; null when it is legal or not listed at all.
   */
  whyNot(card: InstanceId, ability?: string): { readonly reason: string; readonly message: string } | null {
    const id = ability === undefined ? undefined : this.abilityIdOf(ability);
    const hit = this.illegal().find((a) =>
      id === undefined
        ? a.action.kind === "playCard" && a.action.instanceId === card
        : a.action.kind === "useAbility" && a.action.instanceId === card && String(a.action.abilityId) === id,
    );
    return hit ? { reason: hit.reason, message: hit.message } : null;
  }

  // -- internals -----------------------------------------------------------------------------------------------------

  private withPlayer(
    state: GameState,
    change: (p: GameState["players"][number]) => GameState["players"][number],
  ): GameState {
    return { ...state, players: state.players.map((p) => (p.playerId === this.player ? change(p) : p)) };
  }
  private withPlayerThen(change: (p: GameState["players"][number]) => GameState["players"][number]): this {
    this.state = this.withPlayer(this.state, change);
    return this;
  }

  private spawn(code: string, place: (state: GameState, id: InstanceId) => GameState, encounter: boolean): InstanceId {
    const card = this.cardIdOf(code);
    const id = `i${this.state.nextInstanceSeq}` as InstanceId;
    const instance: CardInstance = {
      instanceId: id,
      cardId: toCardId(card),
      ownerId: encounter ? null : this.player,
      controllerId: encounter ? null : this.player,
      home: encounter ? { kind: "activeEncounterDeck" } : { kind: "player" },
      faceup: false,
      exhausted: false,
      damage: 0,
      threat: 0,
      statuses: { stunned: 0, confused: 0, tough: 0 },
      counters: {},
      attachedTo: null,
      attachments: [],
      boostCards: [],
      tucked: [],
      facedownAs: null,
      engagedWith: null,
      flipped: false,
    };
    this.state = place(
      {
        ...this.state,
        nextInstanceSeq: this.state.nextInstanceSeq + 1,
        instances: { ...this.state.instances, [id]: instance },
      },
      id,
    );
    return id;
  }
}

/** A printing named by its full id, or by its code inside the pack (`01c` becomes `x.<pack>.01c`). */
const printingIdOf = (printing: string, prefix: string): string =>
  printing.includes(".") ? printing : `${prefix}${printing}`;

const starterDeckOf = (packs: readonly Pick<PackInput, "decks">[], id: string): StarterDeck => {
  const deck = [...packs.flatMap((pack) => pack.decks ?? []), ...CORE_STARTER_DECKS].find((d) => String(d.id) === id);
  if (!deck) throw new Error(`no deck "${id}" in the packs or the base game`);
  return deck;
};

/** The seat's cards, padded with the base precon's cards to 40, so setup draws a full opening hand. */
function paddedDeck(seat: StarterDeck): CardId[] {
  const cards = seat.cards.flatMap(({ cardId, quantity }) => Array.from({ length: quantity }, () => cardId));
  const filler = starterDeckOf([], SMOKE_BASE_DECK).cards.flatMap(({ cardId, quantity }) =>
    Array.from({ length: quantity }, () => cardId),
  );
  for (let i = 0; cards.length < 40; i++) cards.push(filler[i % filler.length]!);
  return cards;
}

/** The most seats a test may seat (the base game's player count). */
const MAX_SEATS = 4;

/** A seat's starter deck: its `hero` played with `deck` (or the base precon), else `deck`, else `fallback`. */
function seatDeckOf(
  packs: readonly PackInput[],
  seat: AbilityTestSeatOptions,
  prefix: string,
  known: ReadonlySet<string>,
  fallback: () => string,
): StarterDeck {
  if (seat.hero !== undefined) {
    const hero = known.has(seat.hero) ? seat.hero : `${prefix}${seat.hero}`;
    if (!known.has(hero)) throw new Error(`unknown hero "${seat.hero}"`);
    return { ...starterDeckOf(packs, seat.deck ?? SMOKE_BASE_DECK), identityCardId: toCardId(hero) };
  }
  return starterDeckOf(packs, seat.deck ?? fallback());
}

/**
 * Sets up a game with the pack (and any `extraPacks`) installed (one seat, or more with `players`), past setup and the
 * opening hands, at the start of p1's turn in the player phase, and returns the test handle (acting as p1; `as` for
 * another seat). Deterministic for a seed.
 */
export function abilityTest(pack: PackInput, options: AbilityTestOptions = {}): AbilityTest {
  const base = options.baseDeps ?? PLAYABLE_DEPS;
  // The pack under test first: its decks win a shared id, and a default deck is its own.
  const packs = [pack, ...(options.extraPacks ?? [])];
  const packIds = new Set<string>();
  const deckIds = new Set<string>();
  for (const each of packs) {
    if (packIds.has(each.manifest.id)) throw new Error(`pack "${each.manifest.id}" is listed twice`);
    packIds.add(each.manifest.id);
    // As the client's loader does, two installed packs may not name one precon id.
    for (const deck of each.decks ?? []) {
      if (deckIds.has(String(deck.id)))
        throw new Error(`deck "${String(deck.id)}" is in two packs (pack "${each.manifest.id}" repeats it)`);
      deckIds.add(String(deck.id));
    }
  }
  const deps = gameDepsWithPacks(base, packs);
  const prefix = `x.${pack.manifest.id}.`;
  // Every pack's cards join before any printing, so a printing may name another pack's identity.
  const cardPool = cardPoolWithPacks(PLAYABLE_CARDS, packs);
  const known = new Set(cardPool.map((card) => String(card.id)));

  const seatOptions: readonly AbilityTestSeatOptions[] = [options, ...(options.players ?? [])];
  if (seatOptions.length > MAX_SEATS)
    throw new Error(`a test seats at most ${MAX_SEATS} players, not ${seatOptions.length}`);
  const seats: StarterDeck[] = [];
  for (const [index, seat] of seatOptions.entries()) {
    const firstDefault = (): string => (pack.decks?.[0] ? String(pack.decks[0].id) : SMOKE_BASE_DECK);
    // An extra seat's default is a Core precon whose hero no earlier seat plays: the table may not seat two copies
    // of a unique identity (RRG 1.8 "Unique Icon").
    const freeCoreDeck = (): string => {
      const free = CORE_STARTER_DECKS.find((d) => !seats.some((s) => s.identityCardId === d.identityCardId));
      if (!free) throw new Error(`no free Core starter deck for seat p${index + 1}: name its deck`);
      return String(free.id);
    };
    seats.push(seatDeckOf(packs, seat, prefix, known, index === 0 ? firstDefault : freeCoreDeck));
  }

  const config = scenarioWithPacks(
    options.scenario ?? "rhino",
    {
      players: seats.map(() => ({ starterDeckId: SMOKE_BASE_DECK })),
      seed: options.seed ?? 1,
      difficulty: "standard",
    },
    packs,
  );
  const created = createGame(
    {
      ...config,
      // The engine's legal-deck check is off: a test seats a pack card in whatever deck reaches the situation.
      requireLegalDecks: false,
      players: seats.map((seat, index) => {
        const printing = seatOptions[index]!.identityPrinting;
        return {
          identityCardId: seat.identityCardId,
          ...(printing === undefined ? {} : { identityPrinting: toCardId(printingIdOf(printing, prefix)) }),
          ...(seat.aspects ? { aspects: seat.aspects } : {}),
          deck: paddedDeck(seat),
        };
      }),
    },
    deps,
  );
  if (!created.ok) throw new Error(`setup failed: ${created.error.message}`);
  const settled = settle(created.state, firstLegal, (s) => s.step.phase === "player", deps);
  const test = new AbilityTest(settled, deps, prefix, known);
  for (const [index, seat] of seatOptions.entries()) {
    const view = test.as(index + 1);
    if (!options.keepOpeningHand) view.emptyHand();
    view.setForm(seat.form ?? "hero");
  }
  return test;
}
