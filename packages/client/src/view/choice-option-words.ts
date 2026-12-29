/**
 * The words of one answer of a decision, and of its heading: read by the decision sheet's rows, its compact tiles and
 * the yellow box beside the asking card (#659), so the three never say different things. Pure.
 */

import type { ChoiceOption, EngineDeps, GameState, PendingChoice, PlayerId } from "@mc/engine";
import { t } from "../i18n/translate.js";
import { aosOptionLabelOf } from "./board-secret-notes.js";
import { characterPanel, type StatusPip } from "./board-model.js";
import { optionPreventionsOf, type OptionPrevention } from "./choice-prevention.js";
import { choiceHeaderOf, promptTitleOf, type ChoiceHeader } from "./choice-source.js";
import {
  engagedNoteForms,
  optionCounterNotesOf,
  optionEngagedNamesOf,
  optionStatusesOf,
  statusLine,
} from "./choice-tile-notes.js";
import { groupOptionLabel, isGroupChoice } from "./epic-lobby-model.js";
import { englishOptionLabelOf, optionLabelOf, seatIdentityName } from "./names.js";
import { cardNameResolverOf, localizedShownLabel } from "./option-label-text.js";
import { thwartStatCaptionsOf } from "./thwart-stat-choice.js";
import { answeredCardNamesOf } from "./trigger-answered-card.js";

type Epic = Parameters<typeof groupOptionLabel>[0];

/**
 * "Spider-Man / Peter Parker · Hero · 7/10 HP · you": both faces, which side is up, and how hurt, which is usually what
 * the player is choosing on.
 */
export function playerOptionLabel(
  state: GameState,
  playerId: PlayerId,
  perspectiveId: PlayerId | null,
  deps: EngineDeps,
): string {
  const seat = state.players.find((player) => player.playerId === playerId);
  if (!seat) return playerId;
  const panel = characterPanel(state, seat.identity.instanceId, deps);
  return [
    seatIdentityName(state, playerId),
    seat.identity.form === "hero" ? "Hero" : "Alter-ego",
    panel.hp ? `${panel.hp.current}/${panel.hp.max} HP` : null,
    seat.sittingOut ? "sitting out" : seat.eliminated ? "eliminated" : null,
    playerId === perspectiveId ? "you" : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export interface OptionNaming {
  /** The room's epic state, whose group labels name tables. */
  readonly epic: Epic;
  readonly perspectiveId: PlayerId | null;
  readonly deps: EngineDeps;
}

/**
 * What an answer is called. The engine labels a seat by its id; the table knows it by its hero. A branch's label is read
 * in English for its notes (`aosOptionLabelOf`), then shown in the app language (#1560).
 */
export function choiceOptionName(
  state: GameState,
  option: ChoiceOption,
  { epic, perspectiveId, deps }: OptionNaming,
): string {
  if (option.ref.kind === "player")
    return aosOptionLabelOf(state, playerOptionLabel(state, option.ref.playerId, perspectiveId, deps));
  if (option.ref.kind === "none")
    return localizedShownLabel(
      aosOptionLabelOf(state, groupOptionLabel(epic, englishOptionLabelOf(state, option))),
      undefined,
      cardNameResolverOf(state),
    );
  return aosOptionLabelOf(state, optionLabelOf(state, option));
}

/** What is said under each answer's name, by option id. */
export interface ChoiceOptionNotes {
  /** The card each option answers, where one ability is offered once a card (#1655). */
  readonly answered: ReadonlyMap<string, string>;
  readonly counters: ReadonlyMap<string, string>;
  /** Two facedown Drones read the same: each minion's answer says who it is engaged with (issue #1001). */
  readonly engaged: ReadonlyMap<string, string>;
  /** Its statuses (issue #1243). */
  readonly statuses: ReadonlyMap<string, readonly StatusPip[]>;
  /** What a damage window's option prevents (#1135). */
  readonly prevents: ReadonlyMap<string, OptionPrevention>;
  /** Which stat a scheme offered twice would be thwarted with (The Red House). */
  readonly thwartStats: ReadonlyMap<string, string>;
  /** Who it is engaged with, what it holds and its statuses, a line each, in the order every surface says them. */
  lines(optionId: string): string[];
}

export function choiceOptionNotesOf(state: GameState, choice: PendingChoice, deps: EngineDeps): ChoiceOptionNotes {
  const answered = answeredCardNamesOf(state, choice);
  const counters = optionCounterNotesOf(state, choice, deps);
  const engaged = optionEngagedNamesOf(state, choice);
  const statuses = optionStatusesOf(state, choice);
  const prevents = optionPreventionsOf(state, choice, deps);
  const thwartStats = thwartStatCaptionsOf(state, choice, deps);
  return {
    answered,
    counters,
    engaged,
    statuses,
    prevents,
    thwartStats,
    lines: (id) => {
      const held = statuses.get(id);
      return [
        engagedNoteForms(engaged.get(id), [...engaged.values()])[0],
        counters.get(id),
        thwartStats.get(id),
        held ? statusLine(held) : undefined,
      ].filter((line): line is string => line !== undefined);
    },
  };
}

/**
 * A decision's two heading lines: who asks and what is asked (`choiceHeaderOf`), with the group tables' own title.
 * `title` replaces what the prompt would be called; `localName` as in `choiceHeaderText`.
 */
export function choiceHeadOf(
  state: GameState,
  choice: PendingChoice,
  deps: EngineDeps,
  epic: Epic,
  title: string | null = null,
  localName = false,
): ChoiceHeader {
  const grouped =
    choice.prompt.kind === "chooseOption" &&
    isGroupChoice(
      epic,
      choice.options.map((option) => option.label),
    );
  return choiceHeaderOf(
    state,
    choice,
    deps,
    title ?? (grouped ? t("epic.group.title") : promptTitleOf(choice.prompt, deps, choice, state)),
    localName,
  );
}
