/**
 * "Report" on a Live now room (#1598): a new GitHub issue, filled in with what the listing shows (the code, the room's
 * name, the host's name, the server), so a report lands with the game's other reports. Nothing is sent by the game: the
 * player reads it and files it themselves, in the browser. Only the official service's rooms are reported here (the
 * menu has no Report for a self-hosted server's), and every name a player chose goes in a code span, so an `@name` in it
 * pings nobody.
 */
import type { LiveListEntry } from "./online-model.js";
import { ISSUE_REPO } from "./issue-report.js";

/** User text as a markdown code span: one line, with a fence longer than any run of backticks inside it. */
export function codeSpan(text: string): string {
  const line = text.replace(/\s+/g, " ").trim();
  const longest = Math.max(0, ...(line.match(/`+/g) ?? []).map((run) => run.length));
  const fence = "`".repeat(longest + 1);
  return `${fence} ${line} ${fence}`;
}

export function roomReportUrl(entry: LiveListEntry, at: Date = new Date()): string {
  const query = new URLSearchParams({
    title: `Room report: ${entry.code}`,
    body: [
      "<!-- Say what happened in the room: names, chat, or play that broke the rules. -->",
      "",
      "",
      "---",
      `Room code: ${entry.code}`,
      ...(entry.name ? [`Room name: ${codeSpan(entry.name)}`] : []),
      `Host: ${codeSpan(entry.host)}`,
      ...(entry.hostId ? [`Host id: ${entry.hostId}`] : []),
      ...(entry.scenario ? [`Scenario: ${codeSpan(entry.scenario)}`] : []),
      "Server: official",
      `Reported: ${at.toISOString()}`,
    ].join("\n"),
  });
  return `https://github.com/${ISSUE_REPO}/issues/new?${query.toString()}`;
}
