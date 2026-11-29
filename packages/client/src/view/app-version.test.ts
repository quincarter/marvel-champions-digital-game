import { describe, expect, test } from "vitest";
import {
  appVersionText,
  buildChannel,
  buildCommit,
  channelBadgeOf,
  channelVersionOf,
  releaseNotesUrl,
  roomAppVersion,
  updateActions,
} from "./app-version.js";
import { watchBaseOf } from "../platform/live-watch.js";
import { replayLinkOf } from "../replay/replay-link.js";
import { isBetaVersion } from "../engine/app-version.js";

describe("appVersionText", () => {
  test("the web build carries its commit, since it runs ahead of the last release", () => {
    expect(appVersionText("0.7.0", "web", "a1b2c3d")).toBe("v0.7.0+a1b2c3d");
  });

  test("a native app is exactly its release", () => {
    expect(appVersionText("0.7.0", "tauri", "a1b2c3d")).toBe("v0.7.0");
    expect(appVersionText("0.7.0", "capacitor", "a1b2c3d")).toBe("v0.7.0");
  });

  test("a build in another card language names it", () => {
    expect(appVersionText("0.7.0", "tauri", "a1b2c3d", "es")).toBe("v0.7.0 · ES");
    expect(appVersionText("0.7.0", "web", "a1b2c3d", "es")).toBe("v0.7.0+a1b2c3d · ES");
    expect(appVersionText("0.7.0", "tauri", "a1b2c3d", "en")).toBe("v0.7.0");
  });

  test("an install the Install for Steam script looks after says so", () => {
    expect(appVersionText("0.7.0", "tauri", "a1b2c3d", "en", true)).toBe("v0.7.0 · Steam script");
    expect(appVersionText("0.7.0", "tauri", "a1b2c3d", "es", true)).toBe("v0.7.0 · ES · Steam script");
  });

  test("no commit known: the release alone", () => {
    expect(appVersionText("0.7.0", "web", "")).toBe("v0.7.0");
  });

  test("the live site is exactly the release it was built from; the beta site carries its commit as a pre-release", () => {
    expect(appVersionText("1.0.0", "web", "abc1234", "en", false, "release")).toBe("v1.0.0");
    expect(appVersionText("1.0.0", "web", "abc1234", "en", false, "beta")).toBe("v1.0.0-abc1234");
    expect(appVersionText("1.0.0", "web", "abc1234", "es", false, "beta")).toBe("v1.0.0-abc1234 · ES");
    // A Netlify preview or a local build (no channel) keeps the build metadata.
    expect(appVersionText("1.0.0", "web", "abc1234", "en", false, "")).toBe("v1.0.0+abc1234");
    // An app is never on a web channel's label.
    expect(appVersionText("1.0.0", "tauri", "abc1234", "en", false, "beta")).toBe("v1.0.0");
  });

  test("rooms see 1.0.0-<commit> on the beta site and the plain release everywhere else", () => {
    expect(channelVersionOf("1.0.0", "beta", "abc1234")).toBe("1.0.0-abc1234");
    expect(channelVersionOf("1.0.0", "release", "abc1234")).toBe("1.0.0");
    expect(channelVersionOf("1.0.0", "", "abc1234")).toBe("1.0.0");
    expect(channelVersionOf("1.0.0", "beta", "")).toBe("1.0.0");
    expect(isBetaVersion("1.0.0-abc1234")).toBe(true);
    expect(isBetaVersion("1.0.0")).toBe(false);
    expect(isBetaVersion("1.0.0-beta.1")).toBe(false);
    // A test run is on no channel.
    expect(buildChannel()).toBe("");
    expect(roomAppVersion("1.0.0")).toBe("1.0.0");
  });

  test("only the beta site's footer has a badge", () => {
    expect(channelBadgeOf("beta")).toBe("Beta");
    expect(channelBadgeOf("release")).toBeNull();
    expect(channelBadgeOf("")).toBeNull();
  });

  test("on the beta site, watch and replay links hang off the beta address; the apps' go to the live site", () => {
    const beta = { origin: "https://beta.champions-digital-game.com", pathname: "/" };
    expect(watchBaseOf(false, beta)).toBe("https://beta.champions-digital-game.com/");
    expect(replayLinkOf("r1", false, beta)).toBe("https://beta.champions-digital-game.com/#replay=r1");
    expect(watchBaseOf(true, beta)).toBe("https://marvel.champions-digital-game.com/");
  });

  test("a test run has no build commit", () => {
    expect(buildCommit()).toBe("");
  });

  test("the release notes link is the release's own GitHub page", () => {
    expect(releaseNotesUrl("0.7.0")).toBe(
      "https://github.com/quincarter/marvel-champions-digital-game/releases/tag/v0.7.0",
    );
  });
});

describe("updateActions", () => {
  test("the changelog, then this install's own installer", () => {
    expect(updateActions({ downloadUrl: "https://x/app.apk", notesUrl: "https://x/notes" })).toEqual([
      { id: "update-notes", label: "What's new ↗", url: "https://x/notes" },
      { id: "update-download", label: "Download ↗", url: "https://x/app.apk" },
    ]);
  });

  test("one button to the release page when the installer isn't known", () => {
    expect(updateActions({ downloadUrl: null, notesUrl: "https://x/notes" })).toEqual([
      { id: "update-notes", label: "View release ↗", url: "https://x/notes" },
    ]);
  });

  test("an install that updates itself opens the update panel instead of the download (#843)", () => {
    const update = { downloadUrl: "https://x/setup.exe", notesUrl: "https://x/notes" };
    expect(updateActions(update, false, true)).toEqual([
      { id: "update-notes", label: "What's new ↗", url: "https://x/notes" },
      { id: "update-install", label: "Update", url: null },
    ]);
    // With no installer to fetch it falls back to the release page, and the Steam script's update wins.
    expect(updateActions({ ...update, downloadUrl: null }, false, true).map((a) => a.id)).toEqual(["update-notes"]);
    expect(updateActions(update, true, true).map((a) => a.id)).toEqual(["update-notes", "update-steam"]);
  });
});
