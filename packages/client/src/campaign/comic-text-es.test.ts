import { describe, expect, test } from "vitest";
import { battleStoryOf } from "./battle/index.js";
import { storyPagesOf } from "./story-pages/index.js";
import { CARD_NAMES_ES } from "../content/card-names-es.js";
import { COMIC_TEXT_ES_BY_BOX, HERO_NAMES_ES, comicSpeakerIn, comicTextIn } from "./comic-text-es.js";
import {
  lineForRoster,
  storyFor,
  type ComicBeat,
  type StoryLine,
  type StoryPanel,
  type StorySpeaker,
} from "./story.js";

/** Every base box. A box whose comic is the rulebook's own lettered pages has no text of ours and no entry. */
const BOXES = ["trors", "gmw", "mts", "sm", "mut_gen", "mojo", "next_evol", "aoa", "aos", "fne", "shadowland"];

/** Every caption, line, narration fallback and sound effect a box's comic reader, opener or stage splash can show. */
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
  for (const issue of story.issues) {
    issue.opener.forEach(panel);
    // The Aftermath's closing line, under the villain's picture.
    for (const text of [issue.aftermath?.text, issue.aftermath?.fallback]) if (text) found.add(text);
    for (const text of [...Object.values(issue.stageLines), ...Object.values(issue.stageNotes ?? {})]) found.add(text);
  }
  for (const beat of Object.values(battleStoryOf(campaignId)).flat())
    for (const text of [beat.text, beat.solo, beat.note]) if (text) found.add(text);
  for (const picture of storyPagesOf(campaignId).flatMap((page) => page.pictures))
    for (const text of [picture.caption, picture.solo, picture.speech?.text]) if (text) found.add(text);
  return found;
}

describe("Spanish campaign comic beats", () => {
  test("every box with comic text of ours has a Spanish module, and every string in it has Spanish", () => {
    for (const box of BOXES) {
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
    const hawkeye = { kind: "hero", identityId: "04001a", name: "Hawkeye" } as const;
    expect(comicSpeakerIn(hawkeye, "es")).toEqual({ ...hawkeye, name: "Ojo de Halcón" });
    expect(comicSpeakerIn(hawkeye, "en")).toEqual(hawkeye);
    const miles = { kind: "hero", identityId: "27030a", name: "Spider-Man (Miles Morales)" } as const;
    expect(comicSpeakerIn(miles, "es")).toEqual({ ...miles, name: "Spiderman (Miles Morales)" });
    const groot = { kind: "hero", identityId: "16001a", name: "Groot" } as const;
    expect(comicSpeakerIn(groot, "es")).toEqual(groot);
  });

  test("every hero who speaks in a box has the name the Spanish cards print", () => {
    const heroes = new Map<string, string>();
    const note = (speaker: StorySpeaker): void => {
      if (speaker.kind === "hero") heroes.set(speaker.identityId, speaker.name);
    };
    for (const box of BOXES) {
      const story = storyFor(box)!;
      const beats = [...(story.pages ?? []).flatMap((page) => page.beats), ...story.issues.flatMap((i) => i.opener)];
      for (const beat of beats) for (const line of beat.lines) note(line.speaker);
    }
    expect(heroes.size).toBeGreaterThan(5);
    for (const [id, english] of heroes) {
      const printed = (CARD_NAMES_ES as Record<string, string>)[id];
      const shown = comicSpeakerIn({ kind: "hero", identityId: id, name: english }, "es");
      const base = (shown as { name: string }).name.replace(/ \(.*\)$/, "");
      expect(base, id).toBe(printed ?? english.replace(/ \(.*\)$/, ""));
    }
    for (const [id, name] of Object.entries(HERO_NAMES_ES)) {
      expect((CARD_NAMES_ES as Record<string, string>)[id], id).toBe(name);
    }
  });

  test("a roster line in English is the line itself", () => {
    const line: StoryLine = { speaker: { kind: "villain" }, text: "THOOM!" };
    expect(lineForRoster(line, [])).toEqual(line);
  });
});
