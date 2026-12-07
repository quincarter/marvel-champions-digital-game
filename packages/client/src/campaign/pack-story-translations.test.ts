/**
 * A pack campaign's story in the player's language (`story.translations`, #1275): each translated field replaces its
 * English one, a field the translation leaves out stays English, and English or a language with no translation reads
 * the story as written.
 */
import { describe, expect, it } from "vitest";
import { PACK_STORY_LANGUAGES } from "@mc/content";
import type { PackCampaign } from "@mc/mod-sdk";
import { BASE_CARD_LANGUAGE, CARD_LANGUAGES } from "../art/card-language.js";
import { packStoryIn, rememberRunPack, runStoryOf, storyInLanguage, storyOfPackCampaign } from "./pack-campaigns.js";
import type { PackRuntime } from "../packs/pack-runtime.js";
import type { PackCampaignRef } from "../engine/campaign-storage.js";

const NODES = ["one", "two"];

const STORY = {
  blurb: "The first family returns.",
  rosterBanner: "Assemble the family.",
  issues: [
    {
      nodeId: "one",
      title: "The Coming of Galactus",
      villain: "Galactus",
      blurb: "A world devourer arrives.",
      briefing: { speaker: { kind: "npc", name: "Silver Surfer" }, text: "My master comes." },
      aftermath: { speaker: { kind: "narrator" }, text: "The planet is saved." },
      rewindTaunt: "Your world is mine.",
    },
    { nodeId: "two", title: "Doom's Day", villain: "Doctor Doom", blurb: "Latveria strikes." },
  ],
  finale: { caption: "It is over.", headline: "Victory", villainLine: "Doom will return.", heroLines: ["We did it."] },
  translations: {
    es: {
      tagline: "Una historia en dos números",
      blurb: "La primera familia regresa.",
      issues: [
        {
          nodeId: "one",
          title: "La llegada de Galactus",
          briefing: { speaker: { kind: "npc", name: "Estela Plateada" }, text: "Mi amo llega." },
          rewindTaunt: "Tu mundo es mío.",
        },
      ],
      finale: { headline: "Victoria", heroLines: ["Lo logramos."] },
    },
  },
};

const campaign = {
  id: "ff-box",
  name: "Fantastic Four",
  description: "A box.",
  tagline: "A story in two issues",
  version: "1",
  record: { scenarioIds: NODES, campaignSetIds: [] },
  definition: {
    campaignId: "ff-box",
    version: "1",
    graph: {
      kind: "linear",
      nodes: NODES.map((id) => ({ id, label: id, scenario: { kind: "fixed", scenarioId: `scen-${id}` } })),
    },
  },
  story: STORY,
} as unknown as PackCampaign;

const issue = (story: ReturnType<typeof storyOfPackCampaign>, nodeId: string) =>
  story.issues.find((candidate) => candidate.nodeId === nodeId)!;

describe("a pack campaign's story in another language (#1275)", () => {
  it("reads the translated fields in Spanish and English for the rest", () => {
    const story = storyOfPackCampaign(campaign, "es");
    expect(story.blurb).toBe("La primera familia regresa.");
    expect(story.tagline).toBe("Una historia en dos números");
    // Not translated: the English field.
    expect(story.rosterBanner).toBe("Assemble the family.");
    const one = issue(story, "one");
    expect(one.title).toBe("La llegada de Galactus");
    expect(one.villain).toBe("Galactus");
    expect(one.blurb).toBe("A world devourer arrives.");
    expect(one.briefing).toEqual({ speaker: { kind: "npc", name: "Estela Plateada" }, text: "Mi amo llega." });
    expect(one.aftermath?.text).toBe("The planet is saved.");
    expect(one.recap).toBe("The planet is saved.");
    expect(one.rewindTaunt).toBe("Tu mundo es mío.");
    // An issue the translation leaves out reads in English.
    expect(issue(story, "two").title).toBe("Doom's Day");
    expect(story.finale).toMatchObject({
      caption: "It is over.",
      headline: "Victoria",
      villainLine: "Doom will return.",
      heroLines: ["Lo logramos."],
    });
  });

  it("reads the story as written in English, and with no translation for the language", () => {
    const english = storyOfPackCampaign(campaign, "en");
    expect(english.blurb).toBe("The first family returns.");
    expect(english.tagline).toBe("A story in two issues");
    expect(issue(english, "one").title).toBe("The Coming of Galactus");
    expect(english.finale.headline).toBe("Victory");
    const { translations: _none, ...untranslated } = STORY;
    expect(storyInLanguage(untranslated as never, "es")).toBe(untranslated);
    expect(storyInLanguage(STORY as never, "en")).toBe(STORY);
  });

  it("builds the installed and the run's story in the language asked for, once each", () => {
    const packs = [{ id: "ff", name: "FF", version: "1", campaigns: [campaign] }] as unknown as PackRuntime[];
    const es = packStoryIn(packs, "ff-box", "es");
    expect(es?.blurb).toBe("La primera familia regresa.");
    expect(packStoryIn(packs, "ff-box", "es")).toBe(es);
    expect(packStoryIn(packs, "ff-box", "en")?.blurb).toBe("The first family returns.");

    rememberRunPack({ id: "ff", version: "1", name: "FF", packs } as unknown as PackCampaignRef, "ff-box");
    const run = runStoryOf("ff-box", "es");
    expect(run?.blurb).toBe("La primera familia regresa.");
    expect(runStoryOf("ff-box", "es")).toBe(run);
    expect(runStoryOf("ff-box", "en")?.blurb).toBe("The first family returns.");
  });

  it("lets a pack translate into every language of the app but English, and only those", () => {
    expect([...PACK_STORY_LANGUAGES]).toEqual(CARD_LANGUAGES.filter((lang) => lang !== BASE_CARD_LANGUAGE));
  });
});

describe("the client's own lines for a story field a pack leaves out (#1275 follow-up)", () => {
  const bare = { ...campaign, story: undefined, tagline: undefined } as unknown as PackCampaign;

  it("writes them in Spanish for a Spanish player", () => {
    const story = storyOfPackCampaign(bare, "es");
    expect(story.tagline).toBe("Una historia en 2 números");
    expect(story.rosterBanner).toBe("Firma la plantilla.");
    expect(story.campaignLost.line).toBe("La campaña termina aquí.");
    expect(story.finale.headline).toBe("Fin");
    expect(story.finale.caption).toBe("Fantastic Four ha terminado.");
    expect(story.finale.heroLines).toEqual(["Bien hecho."]);
    const first = issue(story, "one");
    expect(first.blurb).toBe("El siguiente número de Fantastic Four.");
    expect(first.briefing.text).toBe("one. El siguiente número de Fantastic Four.");
    expect(first.recap).toBe("one ya es historia.");
    expect(first.rewindTaunt).toBe("Inténtalo otra vez.");
    expect(first.teaser).toBe("El siguiente número te espera.");
  });

  it("keeps them in English for an English player", () => {
    const story = storyOfPackCampaign(bare, "en");
    expect(story.tagline).toBe("A story in 2 issues");
    expect(story.rosterBanner).toBe("Sign the roster.");
    expect(story.campaignLost.headline).toBe("Campaign\nLost.");
    expect(issue(story, "one").rewindTaunt).toBe("Try again.");
  });

  it("fills a Spanish story's gaps in Spanish, not English", () => {
    const first = issue(storyOfPackCampaign(campaign, "es"), "two");
    // Issue two has no Spanish translation: its own English words stay, and only what the pack left out is the client's.
    expect(first.title).toBe("Doom's Day");
    expect(first.rewindTaunt).toBe("Inténtalo otra vez.");
  });
});
