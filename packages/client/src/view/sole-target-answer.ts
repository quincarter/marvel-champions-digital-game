/**
 * A mandatory pick of one target with a single candidate has nothing to decide ("deal 1 damage to a minion" with one
 * minion in play): the Board answers it itself, through the same `resolveChoice` an answered sheet sends, so the engine
 * still checks and logs it as any pick (`targetChosen`). The engine already skips a one-option "choose a player"
 * (#1006/#1016); this is the client's counterpart for a target pick, which the engine keeps asking so that every
 * required choice with one candidate stays a prompt for the tests and the owner-facing log.
 *
 * Only the decision a card forces on the local player qualifies. Anything with a way out (`minSelections` 0: a "may" or
 * "up to"), a pick of several, a search (`chooseCards`), a payment, an order or a damage split is a real decision and is
 * asked as before. The one search answered here is the one that finds only copies of one card, or the last copy of the
 * card it names (`sameCopyAnswerOf`).
 */
import type { PendingChoice } from "@mc/engine";

/**
 * The slots the engine fills itself for something other than a card's "choose a target": a cost's discard, a damage
 * split, the host of an attachment or the ability to use. They are payments or placements, not forced picks.
 */
const ENGINE_SLOTS: ReadonlySet<string> = new Set([
  "discard",
  "assignDamage",
  "putIntoPlayHost",
  "playFromHandHost",
  "useActionAbility",
]);

let heldGameId: string | null = null;

/**
 * Dev jumps only (`scenes/boot-dev-jump.ts`): a fixture built to show the choice sheet over a pick that has one
 * candidate holds the automatic answer off for its own game (by `SessionState.gameId`), so the sheet it demonstrates
 * still opens and any later game answers as usual. Never set by a real game.
 */
export function holdSoleTargetAnswer(gameId: string | null): void {
  heldGameId = gameId;
}

/** True while a dev jump holds the automatic answer off for this game. */
export function soleTargetAnswerHeld(gameId: string | null): boolean {
  return heldGameId !== null && heldGameId === gameId;
}

/**
 * The option id to answer with when `choice` is a mandatory single-target pick with exactly one candidate that the
 * local player makes, else null. `local`: the choice is this device's to answer (not another seat's, not a watcher's).
 * Answered even right after the play while Back out would show (the owner's call, 2026-12-02, #1135): Undo still takes
 * it back where Undo is on.
 */
export function soleMandatoryTargetOf(choice: PendingChoice, local: boolean): string | null {
  if (!local) return null;
  // A decision made for the encounter side (first-player targets, the enemy team) is the villain phase's to show.
  if (choice.authority !== "player") return null;
  if (choice.prompt.kind !== "chooseTarget" || ENGINE_SLOTS.has(choice.prompt.slot)) return null;
  if (choice.minSelections !== 1 || choice.maxSelections !== 1 || choice.ordered) return null;
  if (choice.options.length !== 1) return null;
  return choice.options[0]!.optionId;
}

/**
 * The option id to answer a search with when all it can find is copies of one card in one deck (`sameCopies`: The
 * Armies of Thanos' "a copy of Black Order Besieger"), else null. Which copy is taken changes nothing, so nobody is
 * asked, whoever's rule makes the search and whatever is open over the table (issue #1677).
 */
export function sameCopyAnswerOf(choice: PendingChoice, local: boolean): string | null {
  if (!local || choice.prompt.kind !== "chooseCards" || choice.prompt.sameCopies !== true) return null;
  if (choice.minSelections !== 1 || choice.maxSelections !== 1) return null;
  return choice.options[0]?.optionId ?? null;
}

/**
 * The choices this device has auto-answered, so one is never answered twice. Choice ids come from the engine's
 * `nextChoiceSeq`, which Undo rewinds, so an id can come back for a different choice: each answer is remembered with
 * the table version it was made at (the version the choice was asked at), and a rewind to before it forgets it. A
 * rewind to that very version is Undo landing on the same question: it stays answered, so the sheet opens there
 * instead of the pick being sent again (#1135 review).
 */
export class SoleTargetMemory {
  readonly #answered = new Map<string, number>();

  has(choiceId: string): boolean {
    return this.#answered.has(choiceId);
  }

  remember(choiceId: string, version: number): void {
    this.#answered.set(choiceId, version);
  }

  /** The table went back to `version`: answers to choices asked after it never happened. */
  rewoundTo(version: number): void {
    for (const [id, at] of [...this.#answered]) if (at > version) this.#answered.delete(id);
  }

  forget(choiceId: string): void {
    this.#answered.delete(choiceId);
  }

  clear(): void {
    this.#answered.clear();
  }
}

/** What the Board does about a pending choice that might be a sole-target pick. */
export type SoleTargetDecision =
  /** Send this option now. */
  | { readonly kind: "answer"; readonly optionId: string }
  /** It is a sole-target pick but the store is busy: ask nothing, retry on the next sync once idle. */
  | { readonly kind: "wait" }
  /** The board is being left or is a read-only view: send nothing and open nothing. */
  | { readonly kind: "hold" }
  /** Not ours to answer (or already answered, refused or villain-phase held): the sheet decides. */
  | { readonly kind: "manual" };

export interface SoleTargetSituation {
  /** `holdForLeave` ran: no more commands reach the outgoing store. */
  readonly leaving: boolean;
  /** The Board shows a replay or a live watch. */
  readonly replay: boolean;
  /** The villain-phase walkthrough is open: it controls when its decision shows, so the sheet asks. */
  readonly villainPhaseOpen: boolean;
  /** The store has a command in flight (`SessionStore.dispatch` would return false). */
  readonly busy: boolean;
  /** The choice is this device's to answer (not another seat's, which is held elsewhere). */
  readonly local: boolean;
  /** The choice is being sent, was answered (accepted) or refused: never sent twice. */
  readonly remembered: boolean;
  /**
   * Another answer the Board knows for this choice, or null: The Merc with the Mouth's "yes" when this seat talked in the
   * room's chat this player phase (`view/talked-online.ts`, wave 7 Q50). Asked of a local choice only.
   */
  readonly knownAnswer?: string | null;
}

/**
 * Decide whether the Board answers `choice` itself. A choice is remembered as answered only once the engine accepted it,
 * so a busy store (dispatch refuses while a command is in flight) is a "wait", not an answer (#1135 review).
 */
export function decideSoleTargetAnswer(choice: PendingChoice, situation: SoleTargetSituation): SoleTargetDecision {
  if (situation.leaving || situation.replay) return { kind: "hold" };
  if (situation.remembered) return { kind: "manual" };
  const only = soleMandatoryTargetOf(choice, situation.local);
  // A known answer is not a pick the walkthrough shows: it is sent with the villain phase open too.
  const known =
    only === null && situation.local
      ? (sameCopyAnswerOf(choice, situation.local) ?? situation.knownAnswer ?? null)
      : null;
  const answer = only ?? known;
  if (answer === null) return { kind: "manual" };
  if (only !== null && situation.villainPhaseOpen) return { kind: "manual" };
  if (situation.busy) return { kind: "wait" };
  return { kind: "answer", optionId: answer };
}

/** The part of the session store the answerer needs. */
export interface SoleTargetStore {
  readonly state: {
    readonly game: { readonly pendingChoice?: PendingChoice | null } | null;
    readonly inFlight: boolean;
  };
  resolveChoice(selectedOptionIds: readonly string[]): Promise<boolean>;
}

/** What `SoleTargetAnswerer.sync` did: "sent" and "wait" keep the sheet closed, "hold" touches nothing, "manual" opens it. */
export type SoleTargetOutcome = "sent" | "wait" | "hold" | "manual";

/**
 * Runs the auto-answer loop: decides, marks the choice as sending BEFORE the store is asked (a store that refuses
 * synchronously republishes its state, which calls `sync` again while the choice is still pending), and moves it to
 * answered or refused when the store settles. A settle from before `clear()` (another game) is ignored. `onRefused`
 * runs after a refusal so the Board can open the manual sheet.
 */
export class SoleTargetAnswerer {
  readonly #answered = new SoleTargetMemory();
  readonly #refused = new SoleTargetMemory();
  readonly #sending = new SoleTargetMemory();
  #epoch = 0;

  constructor(private readonly onRefused: () => void) {}

  has(choiceId: string): boolean {
    return this.#answered.has(choiceId) || this.#refused.has(choiceId) || this.#sending.has(choiceId);
  }

  isAnswered(choiceId: string): boolean {
    return this.#answered.has(choiceId);
  }

  sync(
    choice: PendingChoice,
    version: number,
    situation: Omit<SoleTargetSituation, "busy" | "remembered">,
    store: SoleTargetStore,
  ): SoleTargetOutcome {
    if (this.#sending.has(choice.choiceId)) return situation.leaving || situation.replay ? "hold" : "wait";
    const decision = decideSoleTargetAnswer(choice, {
      ...situation,
      busy: store.state.inFlight,
      remembered: this.#answered.has(choice.choiceId) || this.#refused.has(choice.choiceId),
    });
    if (decision.kind === "answer") {
      const { choiceId } = choice;
      const epoch = this.#epoch;
      this.#sending.remember(choiceId, version);
      const settle = (accepted: boolean): void => {
        if (epoch !== this.#epoch) return;
        this.#sending.forget(choiceId);
        if (accepted) {
          this.#answered.remember(choiceId, version);
          return;
        }
        this.#refused.remember(choiceId, version);
        this.onRefused();
      };
      store.resolveChoice([decision.optionId]).then(settle, () => settle(false));
      return "sent";
    }
    return decision.kind;
  }

  rewoundTo(version: number): void {
    this.#answered.rewoundTo(version);
    this.#refused.rewoundTo(version);
    this.#sending.rewoundTo(version);
  }

  clear(): void {
    this.#epoch++;
    this.#answered.clear();
    this.#refused.clear();
    this.#sending.clear();
  }
}
