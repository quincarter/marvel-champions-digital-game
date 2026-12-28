/**
 * The Mission guide of every scenario in the game, as each place that opens it asks for it (the setup screen and Pause of
 * a one-off game, and the Briefing and Pause of a campaign), in English and Spanish. A scenario whose guide opens empty
 * fails here; the Ultron test covers a phone's contents list of one row.
 */
import { campaignDefinitionOf } from "@mc/cards";
import type { Scenario } from "@mc/content";
import { afterEach, beforeAll, describe, expect, test } from "vitest";
import type { CardLanguage } from "../../art/card-language.js";
import { CAMPAIGN_RECORDS } from "../../campaign/campaign-service.js";
import { bookById, loadBook, loadBookPages } from "../../content/books.js";
import { CARDS_BY_ID, POOL_SCENARIOS } from "../../content/pool.js";
import { useEnglish, useSpanish } from "../../i18n/test-language.js";
import { t } from "../../i18n/translate.js";
import { cardTextDisplay } from "../../view/card-text-display.js";
import { loadCardText } from "../../view/card-text.js";
import type { BookSection } from "../../view/book-model.js";
import {
  missionBookIdOf,
  missionGuideSectionsOf,
  missionPaneOf,
  missionSchemesOf,
  missionStageIdsOf,
  type MissionGuideData,
} from "./page-model.js";
import type { SessionConfig } from "../../engine/host.js";

/**
 * The scenarios whose insert the repo does not have: their guides have only what the cards print (and a story or a
 * "what's different" where the game has one). A new scenario belongs in `MISSION_PAGES` or here, on purpose.
 */
const NO_INSERT = new Set([
  "rhino",
  "klaw",
  "ultron",
  "risky-business",
  "mutagen-formula",
  "breakout",
  "kang",
  "the-hood",
  "magog",
  "spiral",
  "mojo",
]);

const idOf = (scenario: Scenario) => scenario.id as string;

async function sectionsOf(
  scenario: Scenario,
  data: MissionGuideData,
  lang: CardLanguage,
  bookIn = true,
): Promise<readonly BookSection[] | null> {
  const box = bookById(missionBookIdOf(idOf(scenario)) ?? "");
  return missionGuideSectionsOf(data, {
    scenario,
    cardOf: (id) => CARDS_BY_ID.get(id),
    lang,
    told: null,
    pages: box && bookIn ? await loadBookPages(box) : null,
    rulebook: box && bookIn ? await loadBook(box) : null,
    loading: false,
    failed: !!box && !bookIn,
  });
}

/** What setup and Pause open it on in a game of its own (`missionGuideNow`). */
const oneOff = (scenario: Scenario): MissionGuideData => {
  const stages = missionStageIdsOf({ scenarioId: scenario.id } as unknown as SessionConfig, null, scenario);
  return { scenarioId: idOf(scenario), campaignId: null, ...(stages ? { mainSchemeStageIds: stages } : {}) };
};

/** What is printed on the setup side of every main scheme the scenario's record names, wherever it names it. */
function schemeSetupsOf(scenario: Scenario): string[] {
  const stageIds = oneOff(scenario).mainSchemeStageIds;
  const ids = new Set(JSON.stringify(scenario).match(/(?<=")[^"]+(?=")/g));
  return [...ids].flatMap((id) => {
    const card = CARDS_BY_ID.get(id);
    if (card?.type !== "main_scheme") return [];
    return card.stages
      .filter((stage) => !stageIds || !stage.printedCardId || stageIds.includes(stage.printedCardId as string))
      .flatMap((stage) =>
        cardTextDisplay(stage.aSide.text.current)
          .split("\n")
          .map((line) => line.trim())
          .filter((line) => line !== ""),
      );
  });
}

const CAMPAIGN_ISSUES = Object.keys(CAMPAIGN_RECORDS).flatMap((id) =>
  (campaignDefinitionOf(id)?.graph.nodes ?? []).flatMap((node) =>
    node.scenario.kind === "fixed"
      ? [{ campaignId: id, nodeId: node.id, scenarioId: node.scenario.scenarioId as string }]
      : [],
  ),
);

function expectReadable(sections: readonly BookSection[] | null): void {
  expect(sections?.length ?? 0).toBeGreaterThan(0);
  for (const section of sections!) {
    expect(section.title.trim()).not.toBe("");
    // A heading, a picture's stand-in or one of the guide's own notes over nothing is an empty section too. The rulebook
    // has pages that are one picture (`books.test.ts` holds each to its picture).
    const rulebook = t("missionGuide.rulebook", { title: "" }).trim();
    const notes = [
      t("reader.failed"),
      t("missionGuide.englishOnly"),
      t("missionGuide.instructionsEnglishOnly"),
      t("missionGuide.schemesEnglishOnly"),
    ];
    const words = section.blocks.filter(
      (block) =>
        block.kind !== "heading" &&
        (block.kind !== "illustration" || section.title.startsWith(rulebook)) &&
        block.text.trim() !== "" &&
        !notes.includes(block.text),
    );
    expect(words.length, section.title).toBeGreaterThan(0);
    expect(JSON.stringify(section), section.title).not.toContain(t("missionGuide.nothing"));
  }
}

describe.each(["en", "es"] as const)("every scenario's Mission guide (%s)", (lang) => {
  beforeAll(async () => {
    expect(await loadCardText(lang)).toBe(true);
  });
  afterEach(() => useEnglish());
  const speak = () => (lang === "es" ? useSpanish() : useEnglish());

  test.each(POOL_SCENARIOS.map((scenario) => [idOf(scenario), scenario] as const))(
    "%s has something to read in every section",
    async (_id, scenario) => {
      speak();
      for (const bookIn of [true, false]) {
        const sections = await sectionsOf(scenario, oneOff(scenario), lang, bookIn);
        expectReadable(sections);
        const titles = sections!.map((section) => section.title);
        const setup = sections!.find((section) => section.title === t("missionGuide.schemeSetup"));
        const shown = setup?.blocks.map((block) => block.text);
        if (lang === "en") expect(shown).toEqual(expect.arrayContaining(schemeSetupsOf(scenario)));
        if (bookIn && !NO_INSERT.has(idOf(scenario))) expect(titles).toContain(t("missionGuide.mission"));
      }
    },
  );

  test.each(CAMPAIGN_ISSUES.map((issue) => [`${issue.campaignId}: ${issue.nodeId}`, issue] as const))(
    "%s has something to read in every section, in its campaign",
    async (_name, issue) => {
      speak();
      const scenario = POOL_SCENARIOS.find((candidate) => idOf(candidate) === issue.scenarioId)!;
      expectReadable(await sectionsOf(scenario, issue, lang));
    },
  );
});

test("every scenario has its rulebook in its guide, but the ones whose insert the repo does not have", () => {
  const without = POOL_SCENARIOS.filter((scenario) => missionBookIdOf(idOf(scenario)) === null).map(idOf);
  expect(without.sort()).toEqual([...NO_INSERT].sort());
});

test("a narrow screen opens a guide of one section on its text, never on a contents list of one row (Ultron)", async () => {
  const ultron = POOL_SCENARIOS.find((scenario) => idOf(scenario) === "ultron")!;
  const sections = await sectionsOf(ultron, oneOff(ultron), "en");
  expect(sections).toHaveLength(1);
  expect(missionPaneOf("toc", sections, false)).toBe("text");
  // The rulebook may still join the list, and a longer guide keeps its contents.
  expect(missionPaneOf("toc", sections, true)).toBe("toc");
  expect(missionPaneOf("toc", [...sections!, ...sections!], false)).toBe("toc");
  expect(missionPaneOf("toc", null, false)).toBe("toc");
});

/** The scenarios with a main scheme setup side the Spanish card text lacks. A new one is added on purpose. */
const SETUP_IN_ENGLISH: readonly string[] = [
  // Its setup has errata that the Spanish card does not.
  "red-skull",
  // Shadowland has no Spanish card text.
  "heart-of-shadow",
  "shadow-labyrinth",
  "shadows-in-the-night",
];

test("the Spanish setup of every main scheme is shown, under its own stage's name, but those with none", async () => {
  expect(await loadCardText("es")).toBe(true);
  const english: string[] = [];
  for (const scenario of POOL_SCENARIOS) {
    const stages = oneOff(scenario).mainSchemeStageIds;
    const schemes = (lang: CardLanguage) => missionSchemesOf(scenario, (id) => CARDS_BY_ID.get(id), lang, stages);
    if (schemes("es").some((scheme) => scheme.englishOnly)) english.push(idOf(scenario));
    const names = (lang: CardLanguage) => new Set(schemes(lang).map((scheme) => scheme.name)).size;
    expect(names("es"), idOf(scenario)).toBe(names("en"));
  }
  expect(english.sort()).toEqual([...SETUP_IN_ENGLISH].sort());
  // Cards whose two sides MarvelCDB crosses: the setup side's own text.
  const setupOf = (id: string) => {
    const scenario = POOL_SCENARIOS.find((candidate) => idOf(candidate) === id)!;
    return missionSchemesOf(scenario, (card) => CARDS_BY_ID.get(card), "es").map((scheme) => scheme.text);
  };
  expect(setupOf("thanos").at(-1)).toMatch(/^Cuando se muestre esta carta: cada jugador devuelve/);
  expect(setupOf("mysterio")[0]).toMatch(/^Contenido: Mysterio/);
  // The guide says so.
  useSpanish();
  for (const [id, said] of [
    ["ultron", false],
    ["shadows-in-the-night", true],
  ] as const) {
    const scenario = POOL_SCENARIOS.find((candidate) => idOf(candidate) === id)!;
    const text = JSON.stringify(await sectionsOf(scenario, oneOff(scenario), "es"));
    expect(text.includes(t("missionGuide.schemesEnglishOnly")), id).toBe(said);
  }
  useEnglish();
});
