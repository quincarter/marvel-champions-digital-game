/**
 * The wide layouts' team bubble (#1096), from the four seat models the page already builds: an avatar per seat and one short
 * summary line. Words are translated here; nothing here decides what may be seated.
 */
import type { SeatModel, SeatsTeamModel } from "../../components/seats/seats.types.js";
import { t } from "../../i18n/translate.js";

const isFilled = (seat: SeatModel): boolean => seat.frame === "filled" || seat.frame === "activeFilled";

/** The seated heroes, or "No heroes yet". */
export function teamHeroesOf(seats: readonly SeatModel[]): string {
  const names = seats.filter(isFilled).map((seat) => seat.name ?? "?");
  return names.length > 0 ? names.join(" + ") : t("seats.team.none");
}

/** Which seat is being picked for (an empty active seat) or edited (a filled one), or null with none active. */
export function teamStatusOf(seats: readonly SeatModel[]): string | null {
  const active = seats.find((seat) => seat.frame === "activeEmpty" || seat.frame === "activeFilled");
  if (!active) return null;
  return t(active.frame === "activeEmpty" ? "seats.team.picking" : "seats.team.editing", { seat: active.index + 1 });
}

/** The heroes then the status, as one line (the bubble's accessible name). */
export function teamSummaryOf(seats: readonly SeatModel[]): string {
  const status = teamStatusOf(seats);
  return status ? `${teamHeroesOf(seats)} · ${status}` : teamHeroesOf(seats);
}

export function teamModelOf(seats: readonly SeatModel[], open: boolean): SeatsTeamModel {
  return {
    open,
    avatars: seats.map((seat) => ({
      index: seat.index,
      frame: seat.frame,
      number: String(seat.index + 1),
      picture: isFilled(seat) ? seat.picture : null,
      cardId: isFilled(seat) ? (seat.cardId ?? null) : null,
      label: isFilled(seat)
        ? t("seats.team.avatar", { seat: seat.index + 1, name: seat.name ?? "?" })
        : t("seats.team.avatarEmpty", { seat: seat.index + 1 }),
    })),
    summary: teamSummaryOf(seats),
    status: teamStatusOf(seats),
    heroes: teamHeroesOf(seats),
    action: t(open ? "seats.team.done" : "seats.team.edit"),
  };
}
