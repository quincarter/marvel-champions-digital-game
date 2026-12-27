import { expect, describe, it } from "vitest";
import { quickEntriesOf, referenceEntriesOf, type QuickHost } from "../pause-quick-rows.js";

describe("Pause on a phone, whose table has no room for these buttons", () => {
  const asked: string[] = [];
  const hostWith = (oneRow: boolean) =>
    ({
      villainReview: () => (oneRow ? 2 : null),
      oneRowBar: () => oneRow,
      roomChat: () => false,
      showHandLabel: () => null,
      manualAdjustOn: () => false,
      watchLinkShown: () => false,
      logExpanded: () => false,
      seatMoveLabel: () => null,
      missionGuide: () => null,
      darkModeLabel: () => "Dark: off",
      flipDarkMode: () => asked.push("dark"),
      languageLabel: () => "Language: EN",
      openLanguage: () => asked.push("language"),
      openLauncher: () => asked.push("launcher"),
    }) as unknown as QuickHost;

  it("has dark mode, language, music and report in reach without opening Reference", () => {
    const rows = quickEntriesOf(hostWith(true), null).filter((row) => row.compact);
    for (const id of ["darkMode", "language", "music", "report"]) rows.find((row) => row.id === id)?.open?.();
    expect(asked).toEqual(["dark", "language", "launcher", "launcher"]);
  });

  it("does not say twice what the table's title bar has", () => {
    const ids = quickEntriesOf(hostWith(false), null).map(({ id }) => id);
    expect(ids).not.toContain("darkMode");
    expect(ids).not.toContain("language");
    expect(ids).toContain("music");
  });

  it("leaves dark mode and language to the settings the search already has", () => {
    const row = (id: string) => ({ id, title: id, detail: "" });
    const found = referenceEntriesOf([row("darkMode"), row("language"), row("music")]);
    expect(found.map(({ id }) => id)).toEqual(["pause:music"]);
  });
});
