/**
 * What the docked villain phase's decision notice says about a held decision: why this player decides (the rule), what
 * is being decided (the prompt's own words, with the asking card named), and what there is to pick from (the engine's
 * own options). Read straight off the `PendingChoice`; nothing here knows a card.
 *
 * Before this the notice said only "As first player, you pick the target" or "Your decision", which never said what
 * the target was for, which of two effects was first, or what the options were.
 */
import { t } from "../i18n/translate.js";
import type { EngineDeps, GameState, PendingChoice, PlayerId } from "@mc/engine";
import { choiceHeaderText, choosesActiveVillain, promptTitleOf } from "./choice-source.js";
import { answeredOptionLabelsOf } from "./trigger-answered-card.js";
import { decisionLabel } from "./villain-walkthrough.js";

/** The most options a notice lists before it says how many more there are. */
const MAX_LISTED = 5;

/** A decision that is plainly "Your decision" / "Ana decides" adds nothing the question line does not say. */
const isBareDecider = (authority: PendingChoice["authority"]): boolean => authority === "player";

/** Who decides, when a rule rather than the player's own turn put the decision here, and what the decision asks. */
export function decisionAskOf(
  state: GameState,
  choice: PendingChoice,
  viewer: PlayerId | null,
  deps: EngineDeps,
): { readonly decider: string | null; readonly question: string } {
  const named = !isBareDecider(choice.authority) || choice.prompt.kind === "declareDefender";
  return {
    decider: named ? decisionLabel(choice, state, viewer) : null,
    question: choiceHeaderText(state, choice, deps, promptTitleOf(choice.prompt, deps, choice, state)),
  };
}

/**
 * The notice's body: the rule line (when a rule, not the player's own turn, put the decision here), the question with
 * the card that asks it, and one line per option. A window (`chooseTriggers`) is here only with more options than the
 * panel has buttons for (`inlineInterruptFor`).
 */
export function decisionNoticeOf(
  state: GameState,
  choice: PendingChoice,
  viewer: PlayerId | null,
  deps: EngineDeps,
): string {
  const { decider, question } = decisionAskOf(state, choice, viewer, deps);
  const lines: string[] = decider === null ? [question] : [decider, question];
  const labels = answeredOptionLabelsOf(state, choice);
  const listed = labels.slice(0, MAX_LISTED).map((label) => `• ${label}`);
  lines.push(...listed);
  if (labels.length > listed.length) lines.push(t("villainPhase.more", { count: labels.length - listed.length }));
  return lines.join("\n");
}

/** The prompt kinds that pick one thing, where a lone candidate leaves nothing to pick. */
const SINGLE_PICKS: ReadonlySet<string> = new Set([
  "chooseTarget",
  "chooseAttachmentTarget",
  "chooseMinionToActivate",
  "choosePlayer",
]);

/**
 * The one option id to answer with when the first player's pick of the new active villain has only one candidate, else
 * null. The player never decides anything here, so the phase answers it
 * itself, through the same `resolveChoice` an answered sheet would use; the engine still checks it.
 */
export function soleAnswerOf(state: GameState, choice: PendingChoice, deps: EngineDeps): string | null {
  if (choice.authority === "player") return null;
  if (!SINGLE_PICKS.has(choice.prompt.kind)) return null;
  // Only the first player's pick of the new active villain answers itself: any other pick, even with one candidate, is
  // a card's own question the players should see (Zemo's secret counters on the one bare environment).
  if (!choosesActiveVillain(state, choice, deps)) return null;
  if (choice.options.length !== 1 || choice.minSelections !== 1 || choice.maxSelections !== 1) return null;
  return choice.options[0]!.optionId;
}
