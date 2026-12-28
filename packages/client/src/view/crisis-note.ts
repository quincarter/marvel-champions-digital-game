/** Which side scheme to clear first: a crisis in play said on the main scheme it guards, by name. Pure. */

import { t } from "../i18n/translate.js";
import type { SchemePanel } from "./board-model.js";

type Guarding = Pick<SchemePanel, "name" | "crisis" | "areaLabel">;

/** `main` with the note, or as it was where no side scheme of its game area has a crisis icon. */
export function withCrisisNote<Main extends Pick<SchemePanel, "areaLabel" | "crisisNote">>(
  main: Main,
  sides: readonly Guarding[],
): Main {
  const crises = sides.filter((side) => side.crisis && (side.areaLabel ?? null) === (main.areaLabel ?? null));
  if (crises.length === 0) return main;
  const note =
    crises.length === 1
      ? t("scheme.crisisFirst", { name: crises[0]!.name })
      : t("scheme.crisisFirstMany", { count: crises.length });
  return { ...main, crisisNote: note };
}
