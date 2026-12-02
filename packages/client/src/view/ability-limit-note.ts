/**
 * "once per round" beside a ready ability (issue #1135, Captain Marvel's Rechannel): the board's green "▶" line says an
 * ability can be used now, and `legalActions` lists a limited ability only while it has uses left this period, so a
 * ready ability that carries a limit is one not yet used up. Saying the period turns "you can use this" into
 * "you have not used your once-per-round this round", the nudge a player forgets without. Nothing is counted here: the
 * ability's own `limit` (the engine's `AbilityLimit`) is only worded, qualifier included ("per player", "for each
 * aspect").
 */
import type { AbilityId } from "@mc/content";
import type { EngineDeps } from "@mc/engine";
import { t } from "../i18n/translate.js";

/** "once per round", "once per round per player", or null for no limit (or a per-event / per-card one). */
export function abilityLimitNote(deps: EngineDeps, abilityId: AbilityId): string | null {
  const limit = deps.abilities[abilityId]?.limit;
  if (!limit || limit.per === "triggeringEvent" || limit.per === "paidCard") return null;
  const period = t(`limit.period.${limit.period}`);
  const base =
    limit.count === 1
      ? t("limit.once", { period })
      : limit.count === 2
        ? t("limit.twice", { period })
        : t("limit.times", { count: limit.count, period });
  if (limit.per === "player" || limit.per === "eventPlayer") return `${base} ${t("limit.perPlayer")}`;
  if (limit.per === "aspectOfEventCard") return `${base} ${t("limit.perAspect")}`;
  return base;
}

/** The line with its limit appended: "▶ spend [energy] · once per round"; one limited ability only, else unchanged. */
export function abilityLineWithLimit(
  line: string | null,
  deps: EngineDeps,
  abilityIds: readonly AbilityId[],
): string | null {
  if (!line || abilityIds.length !== 1) return line;
  const note = abilityLimitNote(deps, abilityIds[0]!);
  return note ? `${line} · ${note}` : line;
}
