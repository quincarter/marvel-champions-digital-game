import { campaignDefinitionOf } from "@mc/cards";
import { describe, expect, test } from "vitest";
import { bookById } from "../../content/books.js";
import { CARDS_BY_ID, POOL_SCENARIOS } from "../../content/pool.js";
import { readerStopOrderOf } from "../extras-reader/page-model.js";
import type { SessionConfig } from "../../engine/host.js";
import type { PackRuntime } from "../../packs/pack-runtime.js";
import {
  issueScenarioIdOf,
  missionCampaignOf,
  missionStoryOf,
  missionBookIdOf,
  missionBookOf,
  missionPageModelOf,
  missionSchemesOf,
  missionSectionsOf,
  missionStageIdsOf,
  missionTitleOf,
  openSectionAfter,
} from "./page-model.js";

const scenario = (id: string) => POOL_SCENARIOS.find((candidate) => (candidate.id as string) === id)!;
const cardOf = (id: string) => CARDS_BY_ID.get(id);

const guide = [{ title: "This mission", blocks: [{ kind: "bullet" as const, text: "Place 2[per_hero]", depth: 0 }] }];
const book = [{ title: "Setup", blocks: [{ kind: "paragraph" as const, text: "Spend a [mental] resource." }] }];

describe("the mission guide overlay's model", () => {
  test("finds each main scheme's setup side, with no bracket tokens left", () => {
    const schemes = missionSchemesOf(scenario("rhino"), cardOf, "en");
    expect(schemes.length).toBeGreaterThan(0);
    for (const scheme of schemes) {
      expect(scheme.text.trim()).not.toBe("");
      expect(scheme.text).not.toMatch(/\[[a-z_]+\]/);
    }
    expect(missionSchemesOf(null, cardOf, "en")).toEqual([]);
  });

  test("puts the guide first, then the rulebook marked as such, with icons as words", () => {
    const sections = missionSectionsOf({ guide, book, loading: false, failed: false, lang: "en" })!;
    expect(sections.map((section) => section.title)).toEqual(["This mission", "Rulebook · Setup"]);
    expect(sections[0]!.blocks).toEqual([{ kind: "bullet", text: "Place 2 per hero", depth: 0 }]);
    expect(sections[1]!.blocks).toEqual([{ kind: "paragraph", text: "Spend a mental resource." }]);
  });

  test("says the rulebook is English only in Spanish, and that it failed when it did", () => {
    const spanish = missionSectionsOf({ guide, book, loading: false, failed: false, lang: "es" })!;
    expect(spanish[0]!.blocks[0]!.kind).toBe("quote");
    const failed = missionSectionsOf({ guide, book: null, loading: false, failed: true, lang: "en" })!;
    expect(failed).toHaveLength(1);
    expect(failed[0]!.blocks[0]).toEqual({ kind: "quote", text: "Couldn't load this book." });
  });

  test("has nothing to show only while loading or after a failure", () => {
    const empty = { guide: [], book: null, lang: "en" as const };
    expect(missionSectionsOf({ ...empty, loading: true, failed: false })).toBeNull();
    expect(missionSectionsOf({ ...empty, loading: false, failed: true })).toBeNull();
    expect(missionSectionsOf({ ...empty, loading: false, failed: false })).toHaveLength(1);
  });

  test("reads a run's campaign and its story from the run's own packs, installed or not", () => {
    const definition = { ...campaignDefinitionOf("trors")!, campaignId: "their-campaign" };
    const campaign = {
      id: "their-campaign",
      name: "Theirs",
      definition,
      record: { scenarioIds: [], campaignSetIds: [] },
      story: { issues: [{ nodeId: "crossbones", blurb: "Their own blurb." }] },
    };
    const run = { id: "theirs", name: "Theirs", version: "1", requires: [], cards: [], campaigns: [campaign] };
    const data = {
      scenarioId: "no-such-scenario",
      campaignId: "their-campaign",
      nodeId: "crossbones",
      packs: [run as unknown as PackRuntime],
    };
    expect(missionCampaignOf(data)).toBe(definition);
    expect(missionCampaignOf({ ...data, packs: [] })).toBeNull();
    expect(missionStoryOf(data, "en")).toEqual([{ kind: "paragraph", text: "Their own blurb." }]);
  });

  test("tells a box's issue, or a scenario's own intro, where there are no pages", () => {
    const mojo = { scenarioId: "magog", campaignId: "mojo", nodeId: "magog" };
    expect(missionStoryOf(mojo, "en")).toHaveLength(2);
    // Only the briefing line is translated.
    expect(missionStoryOf(mojo, "es")).toHaveLength(1);
    expect(missionStoryOf({ scenarioId: "rhino", campaignId: null }, "en").length).toBeGreaterThan(0);
  });

  test("names the issue's scenario, and none while the issue is still to pick", () => {
    const trors = campaignDefinitionOf("trors")!;
    expect(issueScenarioIdOf(trors, "crossbones")).toBe("crossbones");
    expect(issueScenarioIdOf(trors, null)).toBeNull();
    expect(issueScenarioIdOf(null, "crossbones")).toBeNull();
    expect(missionTitleOf(scenario("rhino"), "en")).toBe(scenario("rhino").name);
  });

  test("walks the reader's stops in the pane's order, only those drawn", () => {
    const keys = ["prev", "next", "toc:0", "search", "back"];
    expect(readerStopOrderOf(keys, true, "toc")).toEqual(["back", "search", "toc:0", "prev", "next"]);
    expect(readerStopOrderOf(keys, false, "text")).toEqual(["back", "prev", "next"]);
    expect(readerStopOrderOf(["pdf:0", "back"], false, "text")).toEqual(["back", "pdf:0"]);
  });

  test("an ordinary draw keeps the open index though two sections share a title; a joining rulebook finds it", () => {
    const section = (title: string) => ({ title, blocks: [] });
    const twice = [section("A"), section("RULES CLARIFICATION"), section("B"), section("RULES CLARIFICATION")];
    expect(openSectionAfter(twice, 3, null)).toBe(3);
    expect(openSectionAfter([section("This mission"), section("Main scheme setup")], 0, "Main scheme setup")).toBe(1);
    expect(openSectionAfter([section("A")], 4, null)).toBe(0);
  });

  test("keeps the guide's sections readable when the rulebook fails, and says failed only with none", () => {
    const model = (sections: ReturnType<typeof missionSectionsOf>, over: { wide?: boolean; loading?: boolean } = {}) =>
      missionPageModelOf({
        book: missionBookOf("Enchantress", bookById("book:mc55")!),
        sections,
        failed: true,
        current: 0,
        query: "",
        pane: "text",
        wide: true,
        phone: false,
        height: 768,
        padKeyboard: false,
        backGlyph: null,
        ...over,
      });
    const kept = model(missionSectionsOf({ guide, book: null, loading: false, failed: true, lang: "en" }));
    expect(kept.status).toBe("ready");
    expect(kept.text.article?.title).toBe("This mission");
    const none = model(missionSectionsOf({ guide: [], book: null, loading: false, failed: true, lang: "en" }));
    expect(none.status).toBe("failed");
    // One section: no counter, and no PREV and NEXT to press for nothing.
    expect(kept.nav).toBeNull();
    expect(kept.bar.right).toBe("");
    // A phone has no contents to hold the PDF buttons then, so the text has them.
    const phone = model(guide, { wide: false });
    expect(phone.text.alone).toBe(true);
    expect(phone.text.pdfs).toEqual(bookById("book:mc55")!.pdfs.map((pdf) => pdf.label));
    expect(phone.text.pdfs).not.toEqual([]);
    // While the rulebook may still join, the section was opened from a list: CONTENTS stays, with its foot.
    const loading = model(guide, { wide: false, loading: true });
    expect(loading.text.alone).toBe(false);
    expect(loading.nav).not.toBeNull();
    // And the list says that more is coming.
    expect(loading.contents.note).toBe("Loading…");
    expect(phone.contents.note).toBe("");
  });

  test("lists only the game's Civil War stages, except while the game is blind", () => {
    const civil = scenario("registration-iron-man");
    const all = missionSchemesOf(civil, cardOf, "en");
    const config = (over: Partial<SessionConfig>) => ({ scenarioId: civil.id, ...over }) as SessionConfig;
    const ids = missionStageIdsOf(config({}), null, civil)!;
    expect(ids).toEqual(civil.mainSchemeStages!.recommended);
    // Its stage 1s print one setup side, so unfiltered they are one block under every candidate's name.
    expect(all.map((scheme) => scheme.name)).toEqual([
      "Cut Off Support · S.H.I.E.L.D. Recruits · Homeland Security · Public Outrage",
    ]);
    expect(missionSchemesOf(civil, cardOf, "en", ids).map((scheme) => scheme.name)).toEqual(["Cut Off Support"]);
    expect(missionStageIdsOf(config({ blind: true }), null, civil)).toBeUndefined();
    expect(missionStageIdsOf(null, null, civil)).toBeUndefined();
    expect(missionBookIdOf(civil.id as string)).toBe("book:mc56");
    expect(missionBookIdOf("rhino")).toBeNull();
    expect(missionBookIdOf("resistance-vision")).toBe("book:mc57");
  });

  test("says a setup text shared by several schemes once, under their names", () => {
    const racket = missionSchemesOf(scenario("protection-racket"), cardOf, "en");
    expect(new Set(racket.map((scheme) => scheme.text)).size).toBe(racket.length);
    expect(racket.some((scheme) => scheme.name.includes(" · "))).toBe(true);
  });
});
