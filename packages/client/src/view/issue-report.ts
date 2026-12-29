/**
 * "Report an issue" (#176): what the report panel (`scenes/report-issue.ts`) copies, downloads and links to, as plain
 * data so it can be tested without a browser.
 *
 * The log is one text file a player can paste into an issue or attach to it: who and where (build, device, screen),
 * what happened (the game's own log lines, as the Board's log panel reads them), enough to replay the game exactly
 * (the setup and every command, which with the seed reproduce it), and the Ctrl+Shift+D debug snapshot
 * (`ui/debug-dump.ts`) for the bugs a refresh erases.
 *
 * The GitHub link opens the repo's Bug report form with the device details in its Game details box. It carries no log: a URL has a
 * length limit and a full game's commands do not fit, so the form asks the player to paste or attach it instead.
 */
import { withoutDeckNames } from "../engine/shared-config.js";
import { t } from "../i18n/translate.js";
import { CARD_LANGUAGE_NAMES, type CardLanguage } from "../art/card-language.js";
import { ADJUSTED_LOG_LINE } from "./log-export.js";
import type { LogLine } from "./log-lines.js";
import { logLineWords } from "./pause-log-window.js";

export const ISSUE_REPO = "quincarter/marvel-champions-digital-game";

/** The repo's other issue forms (`.github/ISSUE_TEMPLATE/`), for a report that is not a bug. */
export const FEATURE_REQUEST_URL = `https://github.com/${ISSUE_REPO}/issues/new?template=feature_request.yml`;
export const DECK_REQUEST_URL = `https://github.com/${ISSUE_REPO}/issues/new?template=tested_deck_request.yml`;

/** The community Discord, for chat and questions. Bugs and feature ideas still go to the issue forms above. */
export const DISCORD_INVITE_URL = "https://discord.gg/tCy5tqu46j";

/** Where the player is and what they are running, as the report's header and the issue's environment block. */
export interface ReportEnvironment {
  /** `v0.21.1+9211646` (`view/app-version.ts`). */
  readonly version: string;
  readonly platform: string;
  /**
   * The card art language on screen (`art-source.ts`'s `artLanguageNow`): a native build's own language, or the one
   * picked on the web, which the version stamp can't show.
   */
  readonly cardLanguage: CardLanguage;
  readonly userAgent: string;
  readonly viewport: { readonly width: number; readonly height: number };
  readonly formFactor: string;
  /**
   * How the game draws on this screen and the hardware check behind it, such as "1080x2364 at 3x, Native, 120 fps cap
   * off · high-end (8 GB, Adreno 740)". Left out where the game draws at 1x as it always did (the web, desktop).
   */
  readonly display?: string;
  /**
   * Where the page, #game, the canvas and the game's own sizes measure (`platform/layout-snapshot.ts`, #1112): one line
   * from the first screen and one from when the report was made.
   */
  readonly layout?: readonly string[];
  /**
   * How this device is playing (`playLineOf`): "Single player, not in an online room" or the online room's mode and
   * this device's part in it, so a report says what the Bug report form's "How were you playing?" asks.
   */
  readonly play?: string;
  /**
   * An online room's connection (`networkLinesOf`, #1419): this device's ping, everyone's by role (never by name: the
   * report may be posted publicly) and the recent connection log. Absent outside a room.
   */
  readonly network?: readonly string[];
  /**
   * How this device lays out its play area (`Settings.playAreaOrder`, #768, #1584), such as "by type, copies side
   * by side": the engine's order is the same whatever it is, so a report of cards in the wrong place says which order the
   * player saw.
   */
  readonly playAreaOrder?: string;
  /** How this device lays out its hand (`Settings.handOrder`, #1584), such as "as drawn". */
  readonly handOrder?: string;
  /** The screens and overlays running under the report panel, bottom first. */
  readonly screens: readonly string[];
  /** ISO time the report was made. */
  readonly at: string;
}

export interface ReportGame {
  readonly seed: number | string | null;
  readonly round: number | null;
  /** The engine's `GameStep`, written as JSON. */
  readonly step: unknown;
  readonly lines: readonly LogLine[];
  /** The setup the game started from (`SessionStore.state.config`). */
  readonly config: unknown;
  /** Every command dispatched since the game started or resumed, in order. */
  readonly commands: readonly unknown[];
  /** The game was adjusted (`SessionStore.state.adjusted`, issue #791). */
  readonly adjusted?: boolean;
}

export interface ReportInput {
  readonly environment: ReportEnvironment;
  /** Null when no game is running (Title, Decks, a campaign screen). */
  readonly game: ReportGame | null;
  readonly snapshot: unknown;
  /** The game shared as a replay (#693), to watch what the reporter saw; null when it could not be shared. */
  readonly replayLink?: string | null;
}

/** `Español (es)`: the name a player knows the language by, and the code the build and asset names use. */
function cardLanguageLine(lang: CardLanguage): string {
  return `${CARD_LANGUAGE_NAMES[lang]} (${lang})`;
}

function environmentLines(environment: ReportEnvironment): string[] {
  return [
    `Version: ${environment.version}`,
    `Platform: ${environment.platform} (${environment.formFactor}, ${environment.viewport.width}x${environment.viewport.height})`,
    `Card language: ${cardLanguageLine(environment.cardLanguage)}`,
    ...(environment.play ? [`Play: ${environment.play}`] : []),
    ...(environment.network ?? []),
    ...(environment.display ? [`Display: ${environment.display}`] : []),
    ...(environment.playAreaOrder ? [`Play area order: ${environment.playAreaOrder}`] : []),
    ...(environment.handOrder ? [`Hand order: ${environment.handOrder}`] : []),
    ...(environment.layout ?? []).map((line) => `Layout ${line}`),
    `Screen: ${environment.screens.length > 0 ? environment.screens.join(" > ") : "unknown"}`,
    `Browser: ${environment.userAgent}`,
    `Reported: ${environment.at}`,
  ];
}

/** The whole log file, as copied to the clipboard or saved. */
export function issueReportText(input: ReportInput): string {
  const sections: string[] = [
    "Marvel Champions: Digital Edition issue report",
    "",
    ...environmentLines(input.environment),
  ];
  const { game } = input;
  if (game === null) {
    sections.push("", "No game in progress.");
  } else {
    // The room's lines name other players: they stay out of what is posted.
    const shown = game.lines.filter((line) => !line.room);
    sections.push(
      "",
      "== Game ==",
      ...(input.replayLink ? [`Replay: ${input.replayLink}`] : []),
      `Seed: ${game.seed ?? "unknown"}`,
      `Round: ${game.round ?? "unknown"}`,
      `Step: ${game.step == null ? "unknown" : JSON.stringify(game.step)}`,
      ...(game.adjusted ? [ADJUSTED_LOG_LINE] : []),
      "",
      "== Game log (oldest first) ==",
      ...(shown.length === 0 ? ["(empty)"] : shown.map((line) => `${line.ref}  ${logLineWords(line)}`)),
      "",
      "== Replay (setup and commands) ==",
      jsonBlock(JSON.stringify({ config: withoutDeckNames(game.config), commands: game.commands })),
    );
  }
  sections.push("", "== Debug snapshot ==", jsonBlock(JSON.stringify(input.snapshot, null, 2)), "");
  return sections.join("\n");
}

/**
 * JSON fenced as a Markdown `json` code block, so a log pasted into an issue's text renders as highlighted code
 * rather than one long paragraph. The fence is longer than any run of backticks inside, so a card's text can't
 * close it early.
 */
export function jsonBlock(json: string): string {
  const longestRun = Math.max(0, ...(json.match(/`+/g) ?? []).map((run) => run.length));
  const fence = "`".repeat(Math.max(3, longestRun + 1));
  return `${fence}json\n${json}\n${fence}`;
}

/** `mc-report-2026-10-16-1209.txt`, in the player's own clock. */
export function issueReportFileName(at: Date): string {
  const two = (value: number): string => String(value).padStart(2, "0");
  const day = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
  return `mc-report-${day}-${two(at.getHours())}${two(at.getMinutes())}.txt`;
}

/**
 * The Bug report form's own platform choices (`.github/ISSUE_TEMPLATE/bug_report.yml`'s `platform` dropdown), so the
 * form opens with this device already picked.
 */
export function issuePlatformOf(environment: ReportEnvironment): string {
  const ua = environment.userAgent;
  if (environment.platform === "capacitor")
    return /iPhone|iPad|iPod/i.test(ua) ? "Mobile app (iOS)" : "Mobile app (Android)";
  if (environment.platform === "tauri") {
    if (/Windows/i.test(ua)) return "Desktop app (Windows)";
    if (/Macintosh|Mac OS X/i.test(ua)) return "Desktop app (macOS)";
    return "Desktop app (Linux)";
  }
  return environment.formFactor === "desktop" ? "Web browser (desktop)" : "Web browser (phone or tablet)";
}

/**
 * The repo's Bug report form (blank issues are off), with only its Game details box filled in: the version, the
 * platform as the form words it, the device, the screen and the time. Every field the player types or drops an image
 * into is left empty, because GitHub can put a prefilled field back to its link value when the form redraws, which
 * undid the player's edits and dropped their screenshot uploads (#273).
 */
export function newIssueUrl(environment: ReportEnvironment, replayLink: string | null = null): string {
  const { viewport } = environment;
  const query = new URLSearchParams({
    template: "bug_report.yml",
    "game-details": [
      `Version: ${environment.version}`,
      `Platform: ${issuePlatformOf(environment)}`,
      `Card language: ${cardLanguageLine(environment.cardLanguage)}`,
      ...(environment.play ? [`Play: ${environment.play}`] : []),
      ...(environment.playAreaOrder ? [`Play area order: ${environment.playAreaOrder}`] : []),
      ...(environment.handOrder ? [`Hand order: ${environment.handOrder}`] : []),
      `Device: ${environment.formFactor} ${viewport.width}x${viewport.height}`,
      `Browser: ${environment.userAgent}`,
      `Screen: ${environment.screens.length > 0 ? environment.screens.join(" > ") : "unknown"}`,
      `Reported: ${environment.at}`,
      ...(replayLink ? [`Replay: ${replayLink}`] : []),
    ].join("\n"),
  });
  return `https://github.com/${ISSUE_REPO}/issues/new?${query.toString()}`;
}

/**
 * The report's Play area order line: the order's own name, in English like the rest of the report, and whether copies
 * sit side by side (every order but "played" groups them, `view/play-area-order.ts`).
 */
export function playAreaOrderLineOf(order: string): string {
  return order === "played" ? "as played" : `by ${order}, copies side by side`;
}

/** The report's Hand order line: the hand's "played" order is the order the cards were drawn in. */
export function handOrderLineOf(order: string): string {
  return order === "played" ? "as drawn" : playAreaOrderLineOf(order);
}

/** The parts of `RoomState` (`live/room-state.ts`) a report needs, so `playLineOf` stays plain data. */
export interface ReportRoom {
  readonly role: "none" | "host" | "guest";
  readonly mode: "standard" | "epic" | "competitive";
  readonly mySeats: readonly string[];
}

/** The parts of `RoomState` the network lines read (#1419). */
export interface ReportNetworkRoom {
  readonly role: "none" | "host" | "guest";
  readonly connection: string;
  readonly myPing: number | null;
  readonly participants: readonly {
    readonly role: "host" | "watcher";
    readonly me: boolean;
    readonly seats: readonly string[];
    readonly ping?: number;
  }[];
  readonly connectionLog: readonly { readonly at: number; readonly kind: string; readonly ping?: number }[];
}

const msText = (ms: number | null | undefined): string => (ms == null ? "unknown" : `${Math.round(ms)} ms`);

/**
 * The report's network lines in a room (#1419): "Ping: 42 ms (connected)", "Room pings: Host 40 ms, Player 120 ms (me),
 * Watcher unknown", and "Connection log: 16:02:11 connected; 16:03:00 dropped; 16:03:02 ping 310 ms" (UTC). People go
 * by role only. Nothing outside a room.
 */
export function networkLinesOf(room: ReportNetworkRoom): string[] {
  if (room.role === "none") return [];
  const people = room.participants.map((p) => {
    const role = p.role === "host" ? "Host" : p.seats.length > 0 ? "Player" : "Watcher";
    return `${role} ${msText(p.ping)}${p.me ? " (me)" : ""}`;
  });
  const log = room.connectionLog.map((note) => {
    const time = new Date(note.at).toISOString().slice(11, 19);
    return `${time} ${note.kind}${note.ping !== undefined ? ` ${msText(note.ping)}` : ""}`;
  });
  return [
    `Ping: ${msText(room.myPing)} (${room.connection})`,
    ...(people.length > 0 ? [`Room pings: ${people.join(", ")}`] : []),
    ...(log.length > 0 ? [`Connection log: ${log.join("; ")}`] : []),
  ];
}

const ROOM_MODE_NAMES: Readonly<Record<ReportRoom["mode"], string>> = {
  standard: "Standard",
  epic: "Trickster Takeover Epic Multiplayer",
  competitive: "Civil War Competitive",
};

/**
 * The report's Play line, in the Bug report form's words: the online room's mode and this device's part in it (Host,
 * Seated guest, or Guest without a seat); outside a room, a live game watched from a link, a replay, or single player.
 * `viewing` is what the replay transport has on the board, null when it is not open.
 */
export function playLineOf(room: ReportRoom, viewing: "live" | "replay" | null = null): string {
  if (room.role === "none") {
    if (viewing === "live") return "Watching someone else's live game, not in an online room";
    if (viewing === "replay") return "Watching a replay, not in an online room";
    return "Single player, not in an online room";
  }
  const part = room.role === "host" ? "Host" : room.mySeats.length > 0 ? "Seated guest" : "Guest without a seat";
  return `Online room, ${ROOM_MODE_NAMES[room.mode]}, ${part}`;
}

export type ScreenshotDevice = "android" | "ios" | "mac" | "windows" | "other";

export function screenshotDeviceOf(userAgent: string): ScreenshotDevice {
  if (/Android/i.test(userAgent)) return "android";
  if (/iPhone|iPad|iPod/i.test(userAgent)) return "ios";
  if (/Macintosh|Mac OS X/i.test(userAgent)) return "mac";
  if (/Windows/i.test(userAgent)) return "windows";
  return "other";
}

/** How to take a screenshot on this device, as the panel's first step says it, in the app's language. */
export function screenshotTipOf(device: ScreenshotDevice): string {
  return t(`report.tip.${device}`);
}
