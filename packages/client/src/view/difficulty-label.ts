/** The words for a game's difficulty, wherever one is shown: Pause, Game over, Table setup, Discord. */
import type { CardLanguage } from "../art/card-language.js";
import { t } from "../i18n/translate.js";
import type { SessionConfig } from "../engine/host.js";

/**
 * "Standard", "Expert", "Extreme", "Heroic 2", "Expert Heroic 2", "Expert Skirmish": the modes the game was set up with.
 * English unless a translated screen asks for its own `lang`: Pause and Discord keep their English words.
 */
export function difficultyLabelOf(
  config: Pick<SessionConfig, "difficulty" | "modes"> | null,
  lang: CardLanguage = "en",
): string | null {
  if (!config) return null;
  const expert = config.modes?.expert || config.difficulty === "expert";
  const base = expert
    ? t("stats.difficulty.expert", undefined, lang)
    : config.difficulty === "extreme"
      ? t("stats.difficulty.extreme", undefined, lang)
      : t("stats.difficulty.standard", undefined, lang);
  const heroic = config.modes?.heroic ?? 0;
  const added = [
    ...(heroic > 0 ? [t("room.table.heroic", { level: heroic }, lang)] : []),
    ...(config.modes?.skirmish ? [t("room.table.skirmish", undefined, lang)] : []),
  ];
  const standard = !expert && config.difficulty !== "extreme";
  return added.length === 0 ? base : [...(standard ? [] : [base]), ...added].join(" ");
}
