import { t } from "../../i18n/translate.js";
import { livePingText, pingShort } from "../../view/connection-ping.js";
import type { LivePing, LiveRow, LiveServer } from "../../view/online-model.js";

/** "Official" or "Self-hosted": a room's server, on its badge when both are listed. */
export const liveServerWord = (server: LiveServer): string =>
  t(server === "official" ? "online.roomServerOfficial" : "online.liveSelfHosted");

/** A public row's second line: the host, how many seats are taken, and whether it plays or still needs people. */
export function liveDetailOf(row: Pick<LiveRow, "host" | "players" | "seatsTotal" | "started" | "action">): string {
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

/** The list's ping line: the one server's, or each server's by name when both are listed; null with no socket up. */
export function livePingsText(pings: readonly LivePing[]): string | null {
  if (pings.length === 0) return null;
  const named = pings.map(({ server, ms }) =>
    server ? `${liveServerWord(server)} ${pingShort(ms)}` : livePingText(ms),
  );
  return pings[0]!.server ? t("online.livePings", { list: named.join(", ") }) : named[0]!;
}
