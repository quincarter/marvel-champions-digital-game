import { describe, expect, test } from "vitest";
import type { ExtrasContent, ExtrasEntry, ExtrasSlide, ExtrasTab, ExtrasUnlock } from "../progression/extras.js";
import { ExtrasWatch, extrasNewsHeadline, newExtrasOf, openExtrasOf, type ExtrasNewsItem } from "./extras-news.js";

const entry = (id: string, tab: ExtrasTab, title: string, content?: ExtrasContent): ExtrasEntry => ({
  id,
  tab,
  title,
  subtitle: "",
  thumb: null,
  unlock: { kind: "scenarioPlayed", scenarioId: id },
  content: content ?? { kind: "book", bookId: id },
});
const slide = (caption: string, unlock: ExtrasUnlock): ExtrasSlide =>
  ({ picture: {} as ExtrasSlide["picture"], caption, unlock }) as ExtrasSlide;

const rhinoFile = entry("villain:rhino", "villains", "Rhino", {
  kind: "gallery",
  lines: [],
  slides: [slide("Rhino", { kind: "always" }), slide("Rhino falls", { kind: "scenarioWon", scenarioId: "rhino" })],
});
const entries = [entry("music:A", "music", "Song A"), rhinoFile];

/** Opens what `open` names: scenario ids played, and "won" for the defeat scene. */
const progress = (played: string[], won = false) => ({
  isOpen: (unlock: ExtrasUnlock) =>
    unlock.kind === "always" ||
    (unlock.kind === "scenarioPlayed" && played.includes(unlock.scenarioId)) ||
    (unlock.kind === "scenarioWon" && won),
  openSlides: (content: ExtrasContent) =>
    content.kind === "gallery" ? content.slides.filter((s) => s.unlock.kind === "always" || won) : [],
});

describe("a promo card", () => {
  test("is one notice, however many faces it has", () => {
    const slide = { picture: { key: "k", url: "u" }, caption: "Face", unlock: { kind: "always" } } as ExtrasSlide;
    const content: ExtrasContent = { kind: "gallery", slides: [slide, slide], lines: [], promoSetId: "marauders" };
    const open = openExtrasOf({ isOpen: () => true, openSlides: (c) => (c.kind === "gallery" ? c.slides : []) }, [
      entry("promo:marauders", "promos", "The Marauders", content),
    ]);
    expect([...open.keys()]).toEqual(["promo:marauders"]);
  });
});

describe("the watch", () => {
  const unlock: ExtrasUnlock = {
    kind: "packCampaignWon",
    packId: "my-pack",
    campaignId: "my-pack-crisis",
    campaign: "Crisis",
  };
  const fromPack = (id: string, title: string) => ({ ...entry(id, "art", title), unlock });
  const look = (watch: ExtrasWatch, played: string[], list: readonly ExtrasEntry[], won = false, everything = false) =>
    watch
      .look(
        {
          everything,
          isOpen: (one) => everything || (one.kind === "packCampaignWon" ? won : progress(played).isOpen(one)),
          openSlides: () => [],
        },
        list,
      )
      .map((item) => item.title);

  test("says nothing of what is open at the first look or by Unlock everything", () => {
    const watch = new ExtrasWatch();
    expect(look(watch, ["music:A"], entries)).toEqual([]);
    expect(look(watch, ["music:A", "villain:rhino"], entries)).toEqual(["Rhino"]);
    expect(look(new ExtrasWatch(), [], entries)).toEqual([]);
    const other = new ExtrasWatch();
    look(other, [], entries);
    expect(look(other, [], entries, false, true)).toEqual([]);
  });

  test("says nothing of a mod campaign's picture earned before its pack loaded, and announces one won since", () => {
    const withPack = [...entries, fromPack("pack-art:crisis:art/issue-#1.webp", "Issue One")];
    const before = new ExtrasWatch();
    look(before, [], entries);
    expect(look(before, [], withPack, true)).toEqual([]);
    expect(look(before, [], withPack, true)).toEqual([]);
    const since = new ExtrasWatch();
    look(since, [], entries);
    look(since, [], withPack);
    expect(look(since, [], withPack, true)).toEqual(["Issue One"]);
    expect(look(since, [], withPack, true)).toEqual([]);
  });
});

describe("what opened", () => {
  test("an entry, then the picture a win adds inside it", () => {
    const before = openExtrasOf(progress(["villain:rhino"]), entries);
    expect([...before.keys()]).toEqual(["villain:rhino"]);
    const after = openExtrasOf(progress(["villain:rhino", "music:A"], true), entries);
    expect(newExtrasOf(new Set(before.keys()), after).map((item) => item.title)).toEqual(["Song A", "Rhino falls"]);
  });

  test("a side story opens as one new side story", () => {
    const story: ExtrasEntry = {
      ...entry("side:date", "side", "Worthy of a Second Date?"),
      unlock: { kind: "achievement", achievementId: "date" },
      content: { kind: "comic", storyId: "date" },
    };
    const earned = { isOpen: (u: ExtrasUnlock) => u.kind === "achievement", openSlides: () => [] };
    const items = newExtrasOf(new Set(), openExtrasOf(earned, [story]));
    expect(items.map((item) => item.title)).toEqual(["Worthy of a Second Date?"]);
    expect(extrasNewsHeadline(items).label).toBe("New side story unlocked");
  });

  test("nothing new, nothing to say", () => {
    const open = openExtrasOf(progress(["music:A"]), entries);
    expect(newExtrasOf(new Set(open.keys()), open)).toEqual([]);
  });
});

describe("the notice's lines", () => {
  const item = (tab: ExtrasTab, title: string): ExtrasNewsItem => ({ id: title, tab, title });

  test("one thing names itself", () => {
    expect(extrasNewsHeadline([item("music", "The Rhino Has Fallen")])).toEqual({
      label: "New song earned",
      title: "The Rhino Has Fallen",
    });
    expect(extrasNewsHeadline([item("villains", "Klaw")]).label).toBe("New villain file");
  });

  test("several of a kind are counted", () => {
    expect(extrasNewsHeadline([item("music", "A"), item("music", "B"), item("music", "C")])).toEqual({
      label: "3 new songs earned",
      title: "A and 2 more",
    });
  });

  test("a mix leads with a song", () => {
    expect(extrasNewsHeadline([item("villains", "Klaw"), item("music", "Master of Sound")])).toEqual({
      label: "2 new extras unlocked",
      title: "Master of Sound and 1 more",
    });
  });
});
