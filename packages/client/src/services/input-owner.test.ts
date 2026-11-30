import { describe, expect, it } from "vitest";
import { SCENES } from "../scenes/keys.js";
import { pageInputOwnedElsewhere } from "./input-owner.js";

const base = [SCENES.music, SCENES.title, SCENES.themeButton, SCENES.reportButton];
const owned = (extra: string[] = [], rest: { listHeld?: boolean; noticePending?: boolean } = {}): boolean =>
  pageInputOwnedElsewhere({ runningKeys: [...base, ...extra], listHeld: false, noticePending: false, ...rest });

describe("pageInputOwnedElsewhere", () => {
  it("is false with only the page and chrome up", () => {
    expect(owned()).toBe(false);
  });

  it("is true under each one-time question and notice, the conflict prompt and the resume question", () => {
    for (const key of [
      SCENES.syncSetupPrompt,
      SCENES.globalStatsPrompt,
      SCENES.rendererNotice,
      SCENES.syncConflict,
      SCENES.tutorialResumeConfirm,
    ])
      expect(owned([key]), key).toBe(true);
  });

  it("is true while the renderer notice is on its way, and while the achievement list is held", () => {
    expect(owned([], { noticePending: true })).toBe(true);
    expect(owned([], { listHeld: true })).toBe(true);
  });

  it("is true under a canvas overlay (the page is hidden) and a modal DOM overlay", () => {
    for (const key of [SCENES.syncData, SCENES.gamesList, SCENES.steamUpdate, SCENES.settings, SCENES.inspect])
      expect(owned([key]), key).toBe(true);
  });

  it("is true under the music player (it owns the pad)", () => {
    expect(owned([SCENES.musicPlayer])).toBe(true);
  });

  it("is false under the language menu and the report dialog, which leave the page its keys", () => {
    for (const key of [SCENES.languagePopup, SCENES.reportIssue]) expect(owned([key]), key).toBe(false);
  });
});
