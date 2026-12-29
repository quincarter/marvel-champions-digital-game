/**
 * What a wide tile by the schemes says on its plates (`scenes/board/loose/wide-tile.ts` draws it, `view/picture-tile.ts`
 * places it): what the picture tiles say of the same card, with what each count counts, the ability by its own words,
 * and a goal's outcome. Pure.
 */
import { t } from "../i18n/translate.js";
import { traitWord } from "./ability-refusal.js";
import type { EnvironmentPanel } from "./board-model.js";
import { goalOutcomeWords } from "./goal-words.js";
import { shownCounterName } from "./grid-space-name.js";
import type { CardMark } from "./loose-marks.js";
import { environmentPanel } from "./tile-panels.js";
import { tilePlates, type PlateFacts, type TonedPlate } from "./tile-plates.js";

export interface WideTileFacts {
  /** The ability's line, where it has one to use. */
  readonly ability: string | null;
  readonly refused: readonly string[];
  readonly marks: readonly CardMark[];
  readonly width: number;
}

/** The one that matters now is framed: usable, you stand in it, it is in play, or it is the one Location out. */
export const wideTileFramed = (
  environment: EnvironmentPanel,
  usable: boolean,
  marks: readonly CardMark[],
  locations: number,
): boolean =>
  usable ||
  marks.some((mark) => mark.kind === "yourSpot" || mark.kind === "current") ||
  (environment.place === "location" && locations === 1);

export function wideTilePlates(
  environment: EnvironmentPanel,
  name: string,
  facts: WideTileFacts,
): readonly TonedPlate[] {
  const { goal, subtitle, counters } = environment;
  const tile = environmentPanel(environment, name);
  // The goal's own count is the bar.
  const counted = counters.filter((counter) => counter.name !== goal?.name);
  const outcome = goal ? goalOutcomeWords(goal) : null;
  const lead: NonNullable<PlateFacts["lead"]> = [
    ...(facts.ability ? [{ words: facts.ability.toUpperCase(), tone: "ability" as const, rank: 2 }] : []),
    ...(outcome
      ? [{ words: outcome, tone: goal!.outcome === "loss" ? ("danger" as const) : ("note" as const), rank: 1 }]
      : []),
    ...(environment.place === "location" && facts.marks.length === 0
      ? [{ words: traitWord("LOCATION"), tone: "note" as const, rank: 1 }]
      : []),
    ...(subtitle === t("board.subtitle.environment") ? [] : [{ words: subtitle, tone: "danger" as const, rank: 2 }]),
    ...counted.map((counter) => {
      const count = counter.limit === undefined ? `${counter.count}` : `${counter.count}/${counter.limit}`;
      return {
        words: `${count} ${shownCounterName(counter.name)}`,
        tone: counter.danger ? ("danger" as const) : ("note" as const),
      };
    }),
  ];
  const panel = {
    ...tile.panel,
    counters: [],
    // Said with its limit among the counts above.
    ...(counted.some((counter) => counter.name === "damage") ? { damageNote: null } : {}),
  };
  return tilePlates(panel, {
    usable: false,
    refused: facts.refused,
    status: (status) => status,
    marks: facts.marks,
    lead,
    width: facts.width,
  });
}
