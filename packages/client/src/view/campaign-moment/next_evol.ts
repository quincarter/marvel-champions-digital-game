/**
 * NeXt Evolution's moment (#1682): Hope's photograph, a scratch for each damage the log records for her (MC40 pp. 14, 16)
 * and the Morlocks saved written under it (MC40 p. 9; the log keeps their number, not their names). Nothing until Morlock
 * Siege is won. Read from the log and the history.
 */
import type { CampaignLog } from "@mc/engine";
import { t, tPlural } from "../../i18n/translate.js";
import { formatCount } from "../number-format.js";
import type { BriefingMomentInput } from "./briefing-moment.js";
import type { BriefingMomentModel } from "./briefing-moment.types.js";

const HOPE = "40130";
/** The side scheme that takes the recorded damage as threat instead. */
const SCHEMES: Readonly<Record<string, { readonly card: string; readonly page: number }>> = {
  "mister-sinister": { card: "40146", page: 16 },
  stryfe: { card: "40168a", page: 18 },
};

/** Null where the log has no entry, which is not the same as an entry of 0. */
const numberOf = (shared: CampaignLog["shared"], field: string): number | null => {
  const value = shared[field];
  return value?.kind === "number" ? value.value : null;
};

export function nextEvolMomentOf(input: BriefingMomentInput): BriefingMomentModel | null {
  const { record, nodeId, cardName } = input;
  const won = new Set<string>(
    record.history.filter((entry) => entry.outcome === "won").map((entry) => entry.nodeId as string),
  );
  if (!won.has("morlock-siege")) return null;

  const third = won.has("juggernaut") ? numberOf(record.shared, "hopeDamage3") : null;
  const fourth = won.has("mister-sinister") ? numberOf(record.shared, "hopeDamage4") : null;
  const damage = fourth ?? third;
  const total = damage ?? 0;
  // After Mister Sinister, what was already on the photograph after Juggernaut is not new.
  const old = fourth === null ? 0 : Math.min(third ?? 0, total);
  const saved = numberOf(record.shared, "morlocksSaved") ?? 0;
  const hope = cardName(HOPE);
  const morlocks = saved === 0 ? t("moment.hope.morlocks.none") : tPlural("moment.hope.morlocks", saved, {});

  const summary =
    damage === null
      ? t("moment.hope.summary.unrecorded", { name: hope })
      : damage === 0
        ? t("moment.hope.summary.unhurt", { name: hope })
        : t("moment.hope.summary.hurt", { name: hope, count: formatCount(damage) });

  const notes: string[] = [];
  const scheme = SCHEMES[nodeId];
  // What this mission's setup reads. The log does not record whether an earlier one was placed as damage or as threat.
  const toPlace = nodeId === "stryfe" ? fourth : third;
  if (nodeId === "on-the-run") notes.push(t(saved === 0 ? "moment.hope.note.run.none" : "moment.hope.note.run"));
  else if (nodeId === "juggernaut") notes.push(t("moment.hope.note.juggernaut", { name: hope }));
  else if (scheme && toPlace !== null) {
    const values = { name: hope, scheme: cardName(scheme.card), page: formatCount(scheme.page) };
    notes.push(t(toPlace === 0 ? "moment.hope.note.nothing" : "moment.hope.note.choice", values));
  }

  return {
    kind: "photograph",
    key: `briefing-moment:${record.id}:${nodeId}`,
    reducedMotion: input.reducedMotion,
    heading: t("moment.hope.heading"),
    summary,
    pictureLabel: t("moment.hope.picture", { name: hope, count: formatCount(total), morlocks }),
    notes,
    name: hope,
    cardId: HOPE,
    picture: input.cardPicture(HOPE),
    scratches: { total, old },
    morlocks: { count: saved, text: morlocks },
  };
}
