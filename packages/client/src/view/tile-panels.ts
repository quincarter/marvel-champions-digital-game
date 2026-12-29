/** Cards that are no character, told as one so the same picture tile draws them (`view/picture-tile.ts`). */

import { goalOutcomeWords } from "./goal-words.js";
import { t } from "../i18n/translate.js";
import { damageNote, type AttachmentChip, type CharacterPanel, type EnvironmentPanel } from "./board-model.js";
import { shownCounterName } from "./grid-space-name.js";
import type { PlateFacts } from "./tile-plates.js";

const BLANK = {
  subtitle: "",
  traits: [],
  keywords: [],
  grantedKeywords: [],
  statuses: [],
  stats: [],
  hp: null,
  exhausted: false,
  boostCount: 0,
  engagedWith: null,
  engagedName: null,
  disabledActions: [],
  attachments: [],
  counters: [],
  damageNote: null,
  threat: 0,
  ownerName: null,
  ownedBy: null,
  countNote: null,
  effects: [],
  tucked: [],
  tuckedCount: 0,
  heldBy: null,
  inactiveKeywords: [],
} satisfies Partial<CharacterPanel>;

export interface TilePanel {
  readonly panel: CharacterPanel;
  /** Its plates (`PlateFacts.lead`). */
  readonly lead: NonNullable<PlateFacts["lead"]>;
  /** Its count loses the game: the tile takes a red stripe. */
  readonly losing?: true;
}

export function environmentPanel(environment: EnvironmentPanel, name: string): TilePanel {
  const { instanceId, art, attachments, tucked, tuckedCount, damage, counters } = environment;
  // A card too small a place for a goal tile still says what losing takes, after the count itself.
  const lose = environment.goal?.outcome === "loss" ? goalOutcomeWords(environment.goal) : null;
  const counts = counters
    .filter((counter) => counter.limit !== undefined)
    .map((counter) => ({
      words: `${counter.count}/${counter.limit} ${shownCounterName(counter.name)}`,
      ...(counter.danger || (lose && counter.name === environment.goal!.name) ? { tone: "danger" as const } : {}),
    }));
  return {
    panel: {
      ...BLANK,
      instanceId,
      name,
      art,
      attachments,
      tucked,
      tuckedCount,
      counters: counters.filter((counter) => counter.limit === undefined),
      // With a limit it is said among the counts.
      damageNote: counters.some(({ name, limit }) => name === "damage" && limit !== undefined)
        ? null
        : damageNote(damage, null),
    },
    lead: lose ? [...counts, { words: lose, tone: "danger" as const, rank: 1 }] : counts,
    ...(lose ? { losing: true as const } : {}),
  };
}

/** `owed`: its Forced Action has to be used before the turn can end. */
export function attachmentPanel(chip: AttachmentChip, owed: boolean): TilePanel {
  const { instanceId, name, art, exhausted, counters, damage, damageThreshold, ownedBy, tucked } = chip;
  return {
    panel: {
      ...BLANK,
      instanceId,
      name,
      art,
      exhausted,
      counters,
      ownedBy,
      tucked,
      tuckedCount: tucked.length,
      damageNote: damageNote(damage, damageThreshold),
    },
    lead: [
      ...(owed ? [{ words: t("attached.owed"), tone: "danger" as const, rank: 1 }] : []),
      ...(chip.dormant ? [{ words: t("attached.inactive") }] : []),
      ...(chip.removalCost?.icons ? [{ words: chip.removalCost.icons, tone: "icons" as const }] : []),
    ],
  };
}
