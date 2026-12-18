/** Turns each `mc-setup` event the page raises into a change to the setup draft (the view models decide; this applies and redraws). */
import type { Scenario } from "@mc/content";
import { currentCardsById } from "../../content/pool.js";
import { installedSetupHouseRules } from "../../packs/game-packs.js";
import type { ModularScope } from "../../view/modular-candidates.js";
import { toggleHoodIncludedSet } from "../../view/hood-modular-sets.js";
import { withRandomModularSets, type RandomDrawOptions } from "../../view/modular-random.js";
import { toggleModularSet } from "../../view/modular-sets.js";
import { rollFirstPlayerIndex } from "../../view/seed.js";
import {
  rerollSeed,
  setDifficulty,
  setFirstPlayerIndex,
  toggleTowerDefenseSetupDamage,
  type SetupDraft,
} from "../../view/setup-draft.js";
import { applySetupOption } from "../../view/setup-options.js";
import type { SetupEventDetail } from "../../components/table-setup/shared/setup-events.types.js";
import { reportRoomSetup } from "../room-setup-report.js";

/** What the changes need of the screen. */
export interface ChangeHost {
  readonly draft: () => SetupDraft;
  readonly setDraft: (draft: SetupDraft) => void;
  readonly scenario: () => Scenario;
  /** What the player has open plus the sets a pack setting hides, read once when the screen opened (#1443). */
  readonly scope: () => ModularScope;
  readonly allowMoreModular: () => boolean;
  /** How Random draws (#1559): the three opt-in settings, the heroes at the table. `thematic` is set per button. */
  readonly randomOptions: () => RandomDrawOptions;
  readonly redraw: () => void;
  readonly openGroups: () => Map<string, boolean>;
  readonly rerolled: (seed: number) => void;
  readonly toggleWatch: () => void;
  readonly openSetCards: (setId: string) => void;
  readonly openSetsSheet: () => void;
  readonly openVillainCards: () => void;
  /** Save the sets chosen now as a named combination (#1383). */
  readonly saveCombo: () => void;
  /** Open the saved combinations to load one (#1383). */
  readonly loadCombo: () => void;
  /** Forgets what the last save or load said, once the sets change by hand. */
  readonly clearComboNotice: () => void;
  readonly editScenario: () => void;
  readonly deal: () => void;
  readonly back: () => void;
  readonly seedInput: (value: string) => void;
  readonly seedFocus: (focused: boolean) => void;
}

export function applySetupEvent(h: ChangeHost, event: SetupEventDetail): void {
  /** Applies a draft change, then redraws. */
  const change = (next: (draft: SetupDraft) => SetupDraft): void => {
    h.setDraft(next(h.draft()));
    h.redraw();
  };
  switch (event.type) {
    case "back":
      return h.back();
    case "difficulty":
      return change((d) => setDifficulty(d, event.id as never));
    case "option":
      return change((d) => applySetupOption(d, event.action, undefined, installedSetupHouseRules(), h.scope()));
    case "sets-sheet":
      return h.openSetsSheet();
    case "tower-defense":
      return change(toggleTowerDefenseSetupDamage);
    case "modular-toggle":
      h.clearComboNotice();
      change((d) => toggleModularSet(d, h.scenario(), event.id, undefined, h.allowMoreModular()));
      return reportRoomSetup("modular", h.draft().scenarioId as string);
    case "modular-random":
    case "modular-random-thematic":
      h.clearComboNotice();
      return change((d) =>
        withRandomModularSets(
          d,
          h.scenario(),
          currentCardsById(),
          Math.random,
          { scope: h.scope() },
          { ...h.randomOptions(), thematic: event.type === "modular-random-thematic" },
        ),
      );
    case "modular-save":
      return h.saveCombo();
    case "modular-load":
      return h.loadCombo();
    case "modular-cards":
      return h.openSetCards(event.id);
    case "villain-cards":
      return h.openVillainCards();
    case "hood-toggle":
      h.clearComboNotice();
      return change((d) => toggleHoodIncludedSet(d, h.scenario(), event.id));
    case "edit-scenario":
      return h.editScenario();
    case "group-toggle":
      h.openGroups().set(event.id, event.open);
      return h.redraw();
    case "seat-pick":
      return change((d) => setFirstPlayerIndex(d, event.index));
    case "seat-roll":
      return change((d) => setFirstPlayerIndex(d, rollFirstPlayerIndex(d.seed, d.seats.length)));
    case "reroll":
      h.setDraft(rerollSeed(h.draft()));
      h.rerolled(h.draft().seed);
      return h.redraw();
    case "watch":
      return h.toggleWatch();
    case "deal":
      return h.deal();
    case "seed-input":
      return h.seedInput(event.value);
    case "seed-focus":
      return h.seedFocus(event.focused);
  }
}
