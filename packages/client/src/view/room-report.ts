/**
 * "Report" on a Live now room (#1598): a new GitHub issue, filled in with what the listing shows (the code, the room's
 * name, the host's name, the server), so a report lands with the game's other reports. Nothing is sent by the game: the
 * player reads it and files it themselves, in the browser.
 */
import type { LiveListEntry } from "./online-model.js";
import { ISSUE_REPO } from "./issue-report.js";

export function roomReportUrl(entry: LiveListEntry, at: Date = new Date()): string {
  const query = new URLSearchParams({
    title: `Room report: ${entry.code}`,
    body: [
      "<!-- Say what happened in the room: names, chat, or play that broke the rules. -->",
      "",
      "",
      "---",
      `Room code: ${entry.code}`,
      ...(entry.name ? [`Room name: ${entry.name}`] : []),
      `Host: ${entry.host}`,
      ...(entry.hostId ? [`Host id: ${entry.hostId}`] : []),
      ...(entry.scenario ? [`Scenario: ${entry.scenario}`] : []),
      `Server: ${entry.server === "custom" ? "self-hosted" : "official"}`,
      `Reported: ${at.toISOString()}`,
    ].join("\n"),
  });
  return `https://github.com/${ISSUE_REPO}/issues/new?${query.toString()}`;
}
