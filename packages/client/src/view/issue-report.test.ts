import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import {
  DECK_REQUEST_URL,
  FEATURE_REQUEST_URL,
  issueReportFileName,
  issuePlatformOf,
  issueReportText,
  jsonBlock,
  newIssueUrl,
  handOrderLineOf,
  playAreaOrderLineOf,
  playLineOf,
  screenshotDeviceOf,
  screenshotTipOf,
  type ReportEnvironment,
} from "./issue-report.js";
import type { LogLine } from "./log-lines.js";

const environment: ReportEnvironment = {
  version: "v0.21.1+9211646",
  platform: "web",
  cardLanguage: "es",
  userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/129",
  viewport: { width: 390, height: 844 },
  formFactor: "phone",
  screens: ["Board", "ChoiceOverlay"],
  at: "2026-10-16T12:09:28.000Z",
};

const line = (ref: string, text: string, tags: LogLine["tags"] = []): LogLine => ({
  id: ref,
  ref,
  round: 1,
  text,
  tags,
  voice: "player",
});

describe("issueReportText", () => {
  test("outside a game: the environment, a note that no game is running, and the snapshot", () => {
    const text = issueReportText({ environment, game: null, snapshot: { frame: 12 } });
    expect(text).toContain("Version: v0.21.1+9211646");
    expect(text).toContain("Platform: web (phone, 390x844)");
    expect(text).toContain("Card language: Español (es)");
    expect(text).toContain("Screen: Board > ChoiceOverlay");
    expect(text).toContain("No game in progress.");
    expect(text).not.toContain("== Game log");
    expect(text).toContain('"frame": 12');
  });

  test("in a game: the log lines oldest first with their status words, then the replay", () => {
    const text = issueReportText({
      environment,
      game: {
        seed: 83069,
        round: 2,
        step: "heroPhase",
        lines: [line("R1.1", "Spider-Man drew 5"), line("R1.2", "Rhino is", [{ status: "tough", spent: false }])],
        config: { seed: 83069 },
        commands: [{ kind: "mulligan" }],
      },
      snapshot: {},
    });
    expect(text).toContain("Seed: 83069");
    expect(text).toContain("Round: 2");
    expect(text.indexOf("R1.1  Spider-Man drew 5")).toBeLessThan(text.indexOf("R1.2  Rhino is TOUGH"));
    expect(text).toContain('```json\n{"config":{"seed":83069},"commands":[{"kind":"mulligan"}]}\n```');
  });

  test("the replay setup carries no deck names, though deck ids stay", () => {
    const text = issueReportText({
      environment,
      game: {
        seed: 1,
        round: 1,
        step: "heroPhase",
        lines: [],
        config: { seed: 1, players: [{ identityCardId: "cap", deckId: "d-cap", deckName: "Secret Name" }] },
        commands: [],
      },
      snapshot: {},
    });
    expect(text).not.toContain("Secret Name");
    expect(text).toContain('"deckId":"d-cap"');
  });

  test("the replay and the snapshot are json code blocks, so they render as code once pasted into an issue", () => {
    const text = issueReportText({ environment, game: null, snapshot: { frame: 12 } });
    expect(text).toContain('== Debug snapshot ==\n```json\n{\n  "frame": 12\n}\n```');
  });

  test("an empty game log says so", () => {
    const text = issueReportText({
      environment,
      game: { seed: null, round: null, step: null, lines: [], config: null, commands: [] },
      snapshot: {},
    });
    expect(text).toContain("Seed: unknown");
    expect(text).toContain("(empty)");
  });
});

test("the feature and deck buttons open the repo's own forms", () => {
  expect(FEATURE_REQUEST_URL).toBe(
    "https://github.com/quincarter/marvel-champions-digital-game/issues/new?template=feature_request.yml",
  );
  expect(DECK_REQUEST_URL).toBe(
    "https://github.com/quincarter/marvel-champions-digital-game/issues/new?template=tested_deck_request.yml",
  );
});

test("a json block's fence outlasts any backticks inside it", () => {
  expect(jsonBlock('{"text":"a ``` b"}')).toBe('````json\n{"text":"a ``` b"}\n````');
});

test("the file name is the player's local date and time", () => {
  expect(issueReportFileName(new Date(2026, 9, 6, 8, 5))).toBe("mc-report-2026-10-06-0805.txt");
});

describe("newIssueUrl", () => {
  test("the repo's Bug report form, with only its Game details box filled in", () => {
    const url = new URL(newIssueUrl(environment));
    expect(url.origin + url.pathname).toBe("https://github.com/quincarter/marvel-champions-digital-game/issues/new");
    expect(url.searchParams.get("template")).toBe("bug_report.yml");
    const details = url.searchParams.get("game-details") ?? "";
    expect(details).toContain("Version: v0.21.1+9211646");
    expect(details).toContain("Platform: Web browser (phone or tablet)");
    expect(details).toContain("Card language: Español (es)");
    expect(details).toContain("Device: phone 390x844");
    expect(details).toContain("Browser: Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/129");
    expect(details).toContain("Screen: Board > ChoiceOverlay");
  });

  test("#273: leaves every field the player edits or drops an image into empty", () => {
    const url = new URL(newIssueUrl(environment));
    expect([...url.searchParams.keys()].sort()).toEqual(["game-details", "template"]);
  });

  test("fills only fields the Bug report form has", () => {
    const form = readFileSync(new URL("../../../../.github/ISSUE_TEMPLATE/bug_report.yml", import.meta.url), "utf8");
    const ids = new Set([...form.matchAll(/^\s+id: (\S+)/gm)].map((m) => m[1]));
    for (const key of new URL(newIssueUrl(environment)).searchParams.keys()) {
      if (key !== "template") expect(ids, key).toContain(key);
    }
  });

  test("short enough for GitHub to accept", () => {
    expect(newIssueUrl(environment).length).toBeLessThan(4000);
  });

  test("the game's replay link goes into Game details when there is one", () => {
    const link = "https://example.app/#replay=AbCdEf123_-x";
    const details = new URL(newIssueUrl(environment, link)).searchParams.get("game-details") ?? "";
    expect(details.split("\n").at(-1)).toBe(`Replay: ${link}`);
    expect(new URL(newIssueUrl(environment)).searchParams.get("game-details")).not.toContain("Replay:");
  });
});

describe("the report's replay link", () => {
  test("heads the Game section of the log when the game was shared", () => {
    const game = { seed: 1, round: 1, step: null, lines: [], config: {}, commands: [] };
    const link = "https://example.app/#replay=AbCdEf123_-x";
    const text = issueReportText({ environment, game, snapshot: {}, replayLink: link });
    expect(text).toContain(`== Game ==\nReplay: ${link}\nSeed: 1`);
    expect(issueReportText({ environment, game, snapshot: {} })).not.toContain("Replay: ");
  });
});

test.each([
  [{ platform: "web", formFactor: "desktop" }, "Web browser (desktop)"],
  [{ platform: "web", formFactor: "tabletLandscape" }, "Web browser (phone or tablet)"],
  [{ platform: "capacitor", formFactor: "phone" }, "Mobile app (Android)"],
  [
    { platform: "capacitor", formFactor: "phone", userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)" },
    "Mobile app (iOS)",
  ],
  [{ platform: "tauri", formFactor: "desktop", userAgent: "Mozilla/5.0 (Windows NT 10.0)" }, "Desktop app (Windows)"],
  [
    { platform: "tauri", formFactor: "desktop", userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)" },
    "Desktop app (macOS)",
  ],
  [{ platform: "tauri", formFactor: "desktop", userAgent: "Mozilla/5.0 (X11; Linux x86_64)" }, "Desktop app (Linux)"],
])("the form's platform for %j is %s", (overrides, expected) => {
  expect(issuePlatformOf({ ...environment, ...overrides })).toBe(expected);
});

describe("screenshot tips", () => {
  test.each([
    ["Mozilla/5.0 (Linux; Android 14; Pixel 8)", "android", "Power and Volume down"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", "ios", "side button"],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)", "mac", "Cmd + Shift + 4"],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "windows", "Win + Shift + S"],
    ["Mozilla/5.0 (X11; Linux x86_64)", "other", "screenshot shortcut"],
  ])("%s", (userAgent, device, tip) => {
    expect(screenshotDeviceOf(userAgent)).toBe(device);
    expect(screenshotTipOf(screenshotDeviceOf(userAgent))).toContain(tip);
  });
});

describe("the Display line (#320)", () => {
  test("the Android app's report says how it draws and what the hardware check found; elsewhere it is left out", () => {
    const display =
      "1080x2364 at 3x (devicePixelRatio 3), resolution native, frame rate screen · high-end (8 GB, Adreno 740)";
    expect(issueReportText({ environment: { ...environment, display }, game: null, snapshot: {} })).toContain(
      `Display: ${display}`,
    );
    expect(issueReportText({ environment, game: null, snapshot: {} })).not.toContain("Display:");
  });
});

describe("the Play area order line (#1584)", () => {
  test("says which order the player's play area was in, and whether copies sat together", () => {
    expect(playAreaOrderLineOf("played")).toBe("as played");
    expect(playAreaOrderLineOf("aspect")).toBe("by aspect, copies side by side");
    const playAreaOrder = playAreaOrderLineOf("type");
    const text = issueReportText({ environment: { ...environment, playAreaOrder }, game: null, snapshot: {} });
    expect(text).toContain("Play area order: by type, copies side by side");
    const details = new URL(newIssueUrl({ ...environment, playAreaOrder })).searchParams.get("game-details") ?? "";
    expect(details).toContain("Play area order: by type, copies side by side");
    expect(issueReportText({ environment, game: null, snapshot: {} })).not.toContain("Play area order:");
    expect(handOrderLineOf("played")).toBe("as drawn");
    const handOrder = handOrderLineOf("cost");
    expect(issueReportText({ environment: { ...environment, handOrder }, game: null, snapshot: {} })).toContain(
      "Hand order: by cost, copies side by side",
    );
    const handDetails = new URL(newIssueUrl({ ...environment, handOrder })).searchParams.get("game-details") ?? "";
    expect(handDetails).toContain("Hand order: by cost, copies side by side");
  });
});

describe("the Layout lines (#1112)", () => {
  test("each snapshot gets its own line after Display; none are written when there are none", () => {
    const layout = ["first screen: inner 402x874", "now: inner 402x874"];
    const text = issueReportText({ environment: { ...environment, layout }, game: null, snapshot: {} });
    expect(text).toContain("Layout first screen: inner 402x874\nLayout now: inner 402x874");
    expect(issueReportText({ environment, game: null, snapshot: {} })).not.toContain("Layout ");
  });
});

describe("the report's Play line", () => {
  test("names single player or the online room's mode and this device's part", () => {
    expect(playLineOf({ role: "none", mode: "standard", mySeats: [] })).toBe("Single player, not in an online room");
    expect(playLineOf({ role: "host", mode: "standard", mySeats: ["s1"] })).toBe("Online room, Standard, Host");
    expect(playLineOf({ role: "guest", mode: "epic", mySeats: ["s2"] })).toBe(
      "Online room, Trickster Takeover Epic Multiplayer, Seated guest",
    );
    expect(playLineOf({ role: "guest", mode: "competitive", mySeats: [] })).toBe(
      "Online room, Civil War Competitive, Guest without a seat",
    );
  });

  test("outside a room, says when a live game or a replay is being watched", () => {
    const none = { role: "none", mode: "standard", mySeats: [] } as const;
    expect(playLineOf(none, "live")).toBe("Watching someone else's live game, not in an online room");
    expect(playLineOf(none, "replay")).toBe("Watching a replay, not in an online room");
    expect(playLineOf({ ...none, role: "guest" }, "live")).toBe("Online room, Standard, Guest without a seat");
  });

  test("goes into the log and the form's Game details when there is one", () => {
    const play = "Online room, Standard, Host";
    expect(issueReportText({ environment: { ...environment, play }, game: null, snapshot: {} })).toContain(
      `Play: ${play}`,
    );
    const details = new URL(newIssueUrl({ ...environment, play })).searchParams.get("game-details") ?? "";
    expect(details).toContain(`Play: ${play}`);
    expect(new URL(newIssueUrl(environment)).searchParams.get("game-details")).not.toContain("Play:");
  });

  test("the Bug report form asks how the game was played", () => {
    const form = readFileSync(new URL("../../../../.github/ISSUE_TEMPLATE/bug_report.yml", import.meta.url), "utf8");
    expect(form).toContain("id: play-mode");
    // An unquoted option holding ": " is read as a mapping, and GitHub then refuses the whole form.
    for (const option of form.matchAll(/^ {8}- (.+)$/gm)) {
      const text = option[1] ?? "";
      if (!text.startsWith('"') && !text.startsWith("label:")) expect(text, "quote this option").not.toMatch(/: /);
    }
    expect(form).toContain("id: room-role");
  });
});
