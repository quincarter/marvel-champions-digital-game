import { describe, expect, test } from "vitest";
import { COMIC_TEXT_ES_BY_BOX, comicSpeakerIn, comicTextIn } from "./comic-text-es.js";
import { lineForRoster, storyFor, type ComicBeat, type StoryLine, type StoryPanel } from "./story.js";

/** Every base box. A box whose comic is the rulebook's own lettered pages has no text of ours and no entry. */
const BOXES = ["trors", "gmw", "mts", "sm", "mut_gen", "mojo", "next_evol", "aoa", "aos", "fne", "shadowland"];

const PENDING = new Set(["gmw", "mts", "sm", "mojo", "fne", "shadowland"]);

/** Every caption, line, narration fallback and sound effect a box's comic reader or issue opener can show. */
function beatTextOf(campaignId: string): Set<string> {
  const story = storyFor(campaignId)!;
  const found = new Set<string>();
  const panel = (p: ComicBeat | StoryPanel): void => {
    if (p.caption) found.add(p.caption);
    if (p.sfx) found.add(p.sfx);
    for (const line of p.lines as readonly StoryLine[]) {
      found.add(line.text);
      if (line.fallback) found.add(line.fallback);
    }
  };
  for (const page of story.pages ?? []) page.beats.forEach(panel);
  for (const issue of story.issues) issue.opener.forEach(panel);
  return found;
}

describe("Spanish campaign comic beats", () => {
  test("every box with comic text of ours has a Spanish module, and every string in it has Spanish", () => {
    for (const box of BOXES) {
      if (PENDING.has(box)) continue;
      const english = beatTextOf(box);
      if (english.size === 0) {
        expect(COMIC_TEXT_ES_BY_BOX[box], `${box} has no text, so no module`).toBeUndefined();
        continue;
      }
      const es = COMIC_TEXT_ES_BY_BOX[box];
      expect(es, `${box} has a Spanish module`).toBeDefined();
      for (const text of english) expect(es![text], `${box}: ${text}`).toBeTruthy();
    }
  });

  test("no entry is stale: each matches a string some beat of its box shows", () => {
    for (const [box, es] of Object.entries(COMIC_TEXT_ES_BY_BOX)) {
      const english = beatTextOf(box);
      for (const key of Object.keys(es)) expect(english.has(key), `${box}: ${key}`).toBe(true);
    }
  });

  test("a translation differs from its English, except a name or sound that reads the same", () => {
    for (const es of Object.values(COMIC_TEXT_ES_BY_BOX)) {
      for (const [english, spanish] of Object.entries(es)) {
        if (english === spanish) expect(english.split(" ").length, english).toBeLessThanOrEqual(2);
      }
    }
  });

  test("English reads as written, and a string with no entry reads in English", () => {
    expect(comicTextIn("KRA-KOOM!", "en")).toBe("KRA-KOOM!");
    expect(comicTextIn("KRA-KOOM!", "es")).toBe("¡KRA-BUM!");
    expect(comicTextIn("Not in any comic.", "es")).toBe("Not in any comic.");
  });

  test("speakers: a supporting voice takes the Spanish card name, a hero keeps a printed qualifier", () => {
    expect(comicSpeakerIn({ kind: "npc", name: "Major Domo" }, "es")).toEqual({ kind: "npc", name: "Mayor Domo" });
    expect(comicSpeakerIn({ kind: "npc", name: "Rhino" }, "en")).toEqual({ kind: "npc", name: "Rhino" });
    // The name table is not loaded in a unit test, so a hero stays as printed here (the table is what localizes it).
    const hero = { kind: "hero", identityId: "04001a", name: "Hawkeye" } as const;
    expect(comicSpeakerIn(hero, "es")).toEqual(hero);
  });

  test("a roster line in English is the line itself", () => {
    const line: StoryLine = { speaker: { kind: "villain" }, text: "THOOM!" };
    expect(lineForRoster(line, [])).toEqual(line);
  });
});
