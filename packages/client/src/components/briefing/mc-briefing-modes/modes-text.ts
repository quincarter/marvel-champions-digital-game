/**
 * The modes' words. The models (`campaign-modes-model.ts`, `play-mode-options.ts`) write each row's name, its line of state and
 * its chips' labels in English; the row's id and the chip's own label say which, so they are said here in the player's
 * language. A label this does not know (a Roman stage numeral, "−", "+", a level) is shown as the model wrote it.
 */
import { t } from "../../../i18n/translate.js";
import type { MessageKey } from "../../../i18n/translate.js";
import type { IssueModeRow, ModeChipWord } from "../../../view/campaign-modes-model.js";
import type { ModeRowText } from "./mc-briefing-modes.types.js";

const CHIP_WORDS: Readonly<Record<ModeChipWord, MessageKey>> = {
  standard: "briefing.modes.standard",
  expert: "briefing.modes.expert",
  off: "briefing.modes.off",
  on: "briefing.modes.on",
};

/** A chip's word in the player's language; any other label (a Roman stage numeral, "-", "+", a level) is shown as the model wrote it. */
const chipTextIn = (chip: IssueModeRow["chips"][number]): string => (chip.word ? t(CHIP_WORDS[chip.word]) : chip.label);

function metaIn(row: IssueModeRow): string {
  const { state } = row;
  if (row.id === "expert" && state.noSet)
    return t(state.expert ? "briefing.modes.meta.noExpertSet" : "briefing.modes.meta.noStandardSet");
  if (row.id === "expert") return t(state.expert ? "briefing.modes.meta.expert" : "briefing.modes.meta.standard");
  if (row.id === "heroic") {
    const level = state.level ?? 0;
    return level > 0
      ? t(level === 1 ? "briefing.modes.meta.heroic_one" : "briefing.modes.meta.heroic_other", { level })
      : t("briefing.modes.off");
  }
  if (row.id === "skirmish") {
    if (state.on && state.stage) return t("briefing.modes.meta.stage", { stage: state.stage });
    return state.on ? t("briefing.modes.meta.skirmishOn") : t("briefing.modes.off");
  }
  return row.meta;
}

const nameIn = (row: IssueModeRow): string =>
  row.id === "expert"
    ? t("briefing.modes.difficulty")
    : row.id === "heroic"
      ? t("briefing.modes.heroic")
      : row.id === "skirmish"
        ? t("briefing.modes.skirmish")
        : row.name;

export const modeRowTextIn = (row: IssueModeRow): ModeRowText => ({
  name: nameIn(row),
  meta: metaIn(row),
  chips: row.chips.map((chip) => ({ ...chip, text: chipTextIn(chip) })),
});
