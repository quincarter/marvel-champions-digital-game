import { campaignDefinitionOf } from "@mc/cards";
import type { CampaignDefinition } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { bookById, loadBookPages } from "../content/books.js";
import { MISSION_PAGES } from "../content/mission-pages.js";
import type { BookSection } from "./book-model.js";
import { missionGuideOf, victoryPointsUse } from "./mission-guide.js";

const CAMPAIGNS = ["trors", "gmw", "mts", "sm", "mut_gen", "next_evol", "aoa", "aos", "fne", "mojo", "shadowland"];
const definition = (id: string): CampaignDefinition => campaignDefinitionOf(id)!;

const scenariosOf = (campaign: CampaignDefinition): readonly string[] =>
  campaign.graph.nodes.flatMap((node) => (node.scenario.kind === "fixed" ? [node.scenario.scenarioId as string] : []));

async function guide(campaignId: string | null, scenarioId: string): Promise<readonly BookSection[]> {
  const pages = MISSION_PAGES.get(scenarioId) ?? null;
  return missionGuideOf({
    scenarioId,
    pages,
    book: pages ? await loadBookPages(bookById(pages.bookId)!) : null,
    campaign: campaignId ? definition(campaignId) : null,
    schemes: [],
  });
}

const textOf = (sections: readonly BookSection[], title: string): readonly string[] =>
  sections.find((section) => section.title === title)?.blocks.map((block) => block.text) ?? [];

const EVERY_MISSION = CAMPAIGNS.flatMap((id) => scenariosOf(definition(id)).map((scenario) => [id, scenario] as const));

describe("the mission guide", () => {
  test("covers every scenario of every campaign", () => {
    const paged = EVERY_MISSION.filter(([id]) => id !== "mojo").map(([, scenario]) => scenario);
    expect([...MISSION_PAGES.keys()].sort()).toEqual([...paged].sort());
  });

  test.each(EVERY_MISSION)("%s: %s has its setup and its win, in the right lists", async (id, scenario) => {
    const sections = await guide(id, scenario);
    const setup = textOf(sections, "Campaign setup");
    const victory = textOf(sections, "If you win");
    expect(setup.length).toBeGreaterThan(0);
    expect(victory.length).toBeGreaterThan(0);
    // The expert steps read alike in every box: hit points are set before a game and recorded after a win.
    expect(setup.filter((text) => /Record each identity.s remaining hit points/.test(text))).toEqual([]);
    expect(victory.filter((text) => /Set each player.s hit point/.test(text))).toEqual([]);
    if (id !== "mojo") expect(textOf(sections, "This mission").length).toBeGreaterThan(0);
    // Notes the campaign's definition keeps for the engine are not the players'.
    expect([...setup, ...victory].filter((text) => text.startsWith("(") && !/^\(\d|^\(Optional/.test(text))).toEqual(
      [],
    );
  });

  test("tells two lists the page mixes apart (MC21 p. 13, MC27 p. 13, MC32 p. 10)", async () => {
    const defense = await guide("mts", "tower-defense");
    expect(textOf(defense, "Campaign setup")[0]).toBe("Put the “Save the Shawarma Place” side scheme into play.");
    expect(textOf(defense, "If you win")[0]).toMatch(/^If Save the Shawarma Place was defeated/);
    const mysterio = await guide("sm", "mysterio");
    // Printed second; the conversion has it after the VICTORY list.
    expect(textOf(mysterio, "Campaign setup")[1]).toBe("Put the Public Outcry (174) environment into play.");
    const wideawake = await guide("mut_gen", "project-wideawake");
    expect(textOf(wideawake, "Campaign setup")).toContain("Reveal the Enemy of My Enemy (172A) side scheme.");
    expect(textOf(wideawake, "If you win")).toContain("If Jubilee (88B) is in play, record that in the campaign log.");
  });

  test("keeps a scenario's story and special rules together", async () => {
    const rules = textOf(await guide("mts", "tower-defense"), "This mission");
    expect(rules[0]).toMatch(/^Ebony Maw failed to capture the Power Stone/);
    expect(rules).toContain("TWO VILLAINS");
  });

  test("a scenario played on its own has no campaign parts", async () => {
    const titles = (await guide(null, "tower-defense")).map((section) => section.title);
    expect(titles).toEqual(["This mission"]);
  });

  test("a box without a rulebook still has the campaign's own instructions", async () => {
    const titles = (await guide("mojo", "magog")).map((section) => section.title);
    expect(titles).toEqual(["Campaign setup", "If you win", "Victory points"]);
  });

  test("a box without a rulebook leaves out the steps its rules do not print", async () => {
    const shown = (await guide("mojo", "spiral")).flatMap((section) => section.blocks.map((block) => block.text));
    expect(shown.filter((text) => /waits to the side|^Note each player/.test(text))).toEqual([]);
  });

  test("reads an instruction the conversion put in a card's picture (MC10 p. 5)", async () => {
    expect(textOf(await guide("trors", "crossbones"), "If you win")).toContain(
      "Record the name of each EXPERIMENTAL attachment that entered the game in the campaign log.",
    );
  });

  test("says what losing the last game of an expert campaign costs", async () => {
    for (const [id, scenario] of [
      ["trors", "red-skull"],
      ["gmw", "ronan-the-accuser"],
      ["mts", "loki"],
      ["sm", "venom-goblin"],
      ["mut_gen", "magneto"],
      ["next_evol", "stryfe"],
    ] as const)
      expect(textOf(await guide(id, scenario), "If you lose"), scenario).toEqual([
        expect.stringMatching(/^Expert Campaign Only: If the players lose this game,.*lose the campaign\.$/),
      ]);
  });

  test.each(EVERY_MISSION.filter(([id]) => id !== "mojo"))(
    "%s: %s shows every list item of its pages once",
    async (id, scenario) => {
      const { bookId, pages } = MISSION_PAGES.get(scenario)!;
      const book = await loadBookPages(bookById(bookId)!);
      const printed = book
        .filter((page) => page.first >= pages[0] && page.last <= pages[1])
        .flatMap((page) =>
          page.blocks.flatMap((block) => (block.kind === "bullet" ? [block.text.replace(/»\s*/g, "")] : [])),
        );
      const shown = (await guide(id, scenario)).flatMap((section) => section.blocks.map((block) => block.text));
      const count = (texts: readonly string[], text: string): number => texts.filter((other) => other === text).length;
      expect(printed.filter((text) => count(shown, text) !== count(printed, text))).toEqual([]);
    },
  );

  test("says which of the last game's steps are optional (MC27 p. 17)", async () => {
    const victory = textOf(await guide("sm", "venom-goblin"), "If you win");
    expect(victory.slice(0, 2)).toEqual(["You win the campaign!", "Optional:"]);
    expect(victory).toHaveLength(4);
  });

  test("says what victory points are worth in this scenario", () => {
    const uses = (id: string): readonly string[] => [
      ...new Set(scenariosOf(definition(id)).map((scenario) => victoryPointsUse(definition(id), scenario))),
    ];
    // MC16 pays units for them in every win but the last; MC27 p. 22 adds them to the reputation after each.
    expect(uses("gmw")).toEqual(["instruction", "notHere"]);
    expect(victoryPointsUse(definition("gmw"), "ronan-the-accuser")).toBe("notHere");
    expect(uses("sm")).toEqual(["campaign"]);
    for (const id of CAMPAIGNS.filter((each) => each !== "gmw" && each !== "sm"))
      expect(uses(id), id).toEqual(["never"]);
  });
});
