import { t } from "../../i18n/translate.js";
import type { LiveRow } from "../../view/online-model.js";

/** A public row's second line: the host, how many seats are taken, and whether it plays or still needs people. */
export function liveDetailOf(row: LiveRow): string {
  const open = (row.seatsTotal ?? 0) - (row.players ?? 0);
  return [
    row.host ?? "",
    t("online.liveSeats", { taken: row.players ?? 0, total: row.seatsTotal ?? 0 }),
    row.started
      ? t("online.liveStarted")
      : row.action === "join"
        ? t(open === 1 ? "online.liveNeedsOne" : "online.liveNeeds", { count: open })
        : row.seatsTotal
          ? t("online.liveFull")
          : "",
  ]
    .filter((part) => part !== "")
    .join(" · ");
}
