import { campaignDefinitionOf, gmwBalancedHiddenFields, GMW_BALANCED_TOGGLES } from "@mc/cards";
import type { CampaignDefinition } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { bookById, loadBookPages } from "../content/books.js";
import { MISSION_PAGES } from "../content/mission-pages.js";
import type { BookSection } from "./book-model.js";
import { balancedTogglesIn, missionGuideOf, victoryPointsUse } from "./mission-guide.js";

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

const MAPPED = [...MISSION_PAGES].flatMap(([scenario, pages]) => (pages.campaignId ? [scenario] : []));
/** A community campaign that plays a box's scenario, with steps of its own. */
const community = (scenarioId: string): CampaignDefinition => {
  const step = (id: string, text: string) => ({ id, text });
  return {
    ...definition("trors"),
    campaignId: "their-campaign",
    graph: {
      kind: "linear",
      nodes: [1, 2].map((n) => ({
        id: `issue-${n}`,
        label: `Issue ${n}`,
        scenario: { kind: "fixed", scenarioId },
        setup: [step(`s${n}`, `Their setup step of issue ${n}.`)],
        victory: [step(`v${n}`, `Their victory step of issue ${n}.`)],
        defeat: [step(`d${n}`, `Their defeat step of issue ${n}.`)],
      })),
    },
  } as unknown as CampaignDefinition;
};

async function guideWith(
  scenarioId: string,
  over: Partial<Parameters<typeof missionGuideOf>[0]>,
): Promise<readonly BookSection[]> {
  const pages = MISSION_PAGES.get(scenarioId) ?? null;
  return missionGuideOf({
    scenarioId,
    pages,
    book: pages ? await loadBookPages(bookById(pages.bookId)!) : null,
    campaign: null,
    schemes: [],
    ...over,
  });
}

const boxStepsOf = (scenarioId: string): readonly string[] => {
  const campaign = definition(MISSION_PAGES.get(scenarioId)!.campaignId!);
  const node = campaign.graph.nodes.find(
    (each) => each.scenario.kind === "fixed" && (each.scenario.scenarioId as string) === scenarioId,
  )!;
  return [...node.setup, ...node.victory].map((step) => step.text);
};

describe("the mission guide", () => {
  test.each(MAPPED)("%s on its own has no campaign step in This mission", async (scenario) => {
    const rules = textOf(await guideWith(scenario, {}), "This mission");
    expect(
      rules.filter((text) => text.startsWith("Expert Campaign Only") || boxStepsOf(scenario).includes(text)),
    ).toEqual([]);
  });

  test("another campaign playing a box's scenario reads its own steps and none of the box's", async () => {
    const sections = await guideWith("sandman", { campaign: community("sandman"), nodeId: "issue-2" });
    expect(textOf(sections, "Campaign setup")).toEqual(["Their setup step of issue 2."]);
    expect(textOf(sections, "If you win")).toEqual(["Their victory step of issue 2."]);
    expect(textOf(sections, "If you lose")).toEqual(["Their defeat step of issue 2."]);
    expect(sections.map((section) => section.title)).not.toContain("Campaign rules");
    expect(textOf(sections, "This mission").length).toBeGreaterThan(0);
    expect(textOf(sections, "This mission").filter((text) => boxStepsOf("sandman").includes(text))).toEqual([]);
  });

  test("says once, outside English, that a listed campaign's instructions are English", async () => {
    const shown = await guideWith("magog", { campaign: definition("mojo"), lang: "es" });
    const quotes = shown.flatMap((section) => section.blocks.filter((block) => block.kind === "quote"));
    expect(quotes).toHaveLength(1);
    expect(textOf(shown, "Campaign setup")[0]).toBe(quotes[0]!.text);
  });

  test("reads a Competitive game its own rules, not the co-op ones (MC56 p. 16, MC57 p. 13)", async () => {
    for (const scenario of ["registration-iron-man", "resistance-vision"]) {
      const words = textOf(await guideWith(scenario, { way: "competitive" }), "This mission").join(" ");
      expect(words, scenario).toContain("refer to the players on the team you are playing against");
      expect(words, scenario).toContain("TIE-BREAK CONDITIONS");
      if (scenario === "registration-iron-man")
        expect(words).toContain("COMPETITIVE MODE QUICK REFERENCE GUIDE: ROUND STRUCTURE");
      expect(words, scenario).toContain("Obligations are still shuffled into the encounter deck");
      expect(words, scenario).not.toMatch(/© MARVEL|scenario pack!/);
      expect(words, scenario).not.toContain("cannot be resolved");
    }
  });

  test("tells another campaign's story over the book's, and any story when the book did not load", async () => {
    const story = [{ kind: "paragraph" as const, text: "Their own story." }];
    const theirs = textOf(await guideWith("enchantress", { story, storyFirst: true }), "This mission");
    expect(theirs[0]).toBe("Their own story.");
    expect(theirs.length).toBeGreaterThan(1);
    const without = async (loading: boolean) =>
      textOf(await guideWith("enchantress", { story, book: null, loading }), "This mission");
    expect(await without(true)).toEqual([]);
    expect(await without(false)).toEqual(["Their own story."]);
  });

  test("tells the story it is given only where the scenario has no pages", async () => {
    const story = [{ kind: "paragraph" as const, text: "Lights, camera." }];
    expect(textOf(await guideWith("magog", { story }), "This mission")).toEqual(["Lights, camera."]);
    expect(textOf(await guideWith("sandman", { story }), "This mission")).not.toContain("Lights, camera.");
  });

  const balanced = async (scenario: string, toggles: Parameters<typeof balancedTogglesIn>[0] = {}) =>
    guideWith(scenario, { campaign: definition("gmw"), balanced: true, toggles: balancedTogglesIn(toggles) });
  const allOn = gmwBalancedHiddenFields({ enabled: true, toggles: GMW_BALANCED_TOGGLES.map((toggle) => toggle.id) });
  const SECTION = "Balanced house rule";
  const MUSEUM = "Encounter cards no longer enter The Collection through Collector's redirect.";
  const RONAN = [
    "No Kree Command Ship, and no starting threat.",
    "Universal Weapon starts in the deck, and threat comes in more slowly.",
    "The Milano Mods come free at setup.",
  ];
  const NEBULA = [
    "3 or more damage from one attack removes an evasion counter, once per round.",
    "Solo, The Art of Evasion breaks at 12.",
  ];

  test("says what Balanced changes in each mission, with every toggle off and on", async () => {
    const expected = [
      [
        "infiltrate-the-museum",
        [MUSEUM],
        [
          "Space Pirates in the Museum: Their removals go to The Collection instead.",
          "Expert Gallery of Splendor in the Museum deck: For 3 or more players in standard mode: the harder Gallery of Splendor goes into the deck.",
          "Trim the Museum's Standard set: Only Shadow of the Past stays, for a leaner deck.",
        ],
      ],
      ["nebula", NEBULA, []],
      [
        "ronan-the-accuser",
        RONAN,
        [
          "Milano Mods can't be used while the Milano is exhausted: You have to keep the ship ready to use its upgrades.",
          "Kree Supremacy in Ronan's deck: With 2 or more players, its Standard side is shuffled into the deck, and there's no optional reveal.",
        ],
      ],
    ] as const;
    for (const [scenario, always, optional] of expected) {
      expect(textOf(await balanced(scenario), SECTION), scenario).toEqual(always);
      expect(textOf(await balanced(scenario, { hidden: allOn }), SECTION), scenario).toEqual([...always, ...optional]);
    }
    expect((await balanced("nebula"))[1]!.title).toBe(SECTION);
    expect(textOf(await balanced("escape-the-museum", { hidden: allOn }), SECTION)).toEqual([]);
    const normal = await guideWith("nebula", {
      campaign: definition("gmw"),
      toggles: balancedTogglesIn({ hidden: allOn }),
    });
    expect(textOf(normal, SECTION)).toEqual([]);
  });

  test.each([true, false])(
    "drops the optional Kree Supremacy reveal only with its toggle on (rulebook: %s)",
    async (withBook) => {
      const setup = async (on: boolean) =>
        textOf(
          await guideWith("ronan-the-accuser", {
            campaign: definition("gmw"),
            balanced: true,
            toggles: on ? ["kreeSupremacy"] : [],
            ...(withBook ? {} : { book: null }),
          }),
          "Campaign setup",
        ).filter((text) => /Reveal the Kree Supremacy/.test(text));
      expect((await setup(false)).length).toBeGreaterThan(0);
      expect(await setup(true)).toEqual([]);
    },
  );

  test("leaves the rulebook's campaign questions out of a game outside the campaign (MC10 p. 12)", async () => {
    const asked = async (campaign: CampaignDefinition | null) =>
      textOf(await guideWith("zola", { campaign }), "This mission").filter((text) => /^[QA]\./.test(text));
    expect(await asked(definition("trors"))).toHaveLength(4);
    expect(await asked(null)).toEqual([]);
    expect(textOf(await guideWith("zola", {}), "This mission")).not.toContain("RULES CLARIFICATION");
  });

  test("starts a box's campaign rules at its own heading, and keeps MC45's three pages (MC50 p. 4)", async () => {
    const aos = textOf(await guide("aos", "black-widow"), "Campaign rules");
    expect(aos[0]).toBe("CAMPAIGN MODE RULES");
    expect(textOf(await guide("aoa", "unus"), "Campaign rules")).toContain("MISSION ATTEMPTS");
  });

  test("does not repeat a page's title as its first heading (MC60)", async () => {
    const pages = MISSION_PAGES.get("protection-racket")!;
    const book = await loadBookPages(bookById(pages.bookId)!);
    const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "");
    for (const page of book.filter((each) => each.first === pages.pages[0])) {
      const rules = textOf(await guide("fne", "protection-racket"), "This mission");
      expect(plain(rules[0]!)).not.toBe(plain(page.title));
    }
  });

  test("covers every scenario of every campaign", () => {
    const paged = EVERY_MISSION.filter(([id]) => id !== "mojo").map(([, scenario]) => scenario);
    expect([...MAPPED].sort()).toEqual([...paged].sort());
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

  test("a scenario pack's scenario has its insert's story and rules, corrected (MC55 pp. 6-23)", async () => {
    const enchantress = textOf(await guide(null, "enchantress"), "This mission");
    expect(enchantress[0]).toMatch(/^Loki, God of Lies, approaches Amora/);
    expect(enchantress).toContain("ENCHANTMENT ATTACHMENTS");
    const loki = textOf(await guide(null, "god-of-lies"), "This mission");
    expect(loki[0]).toMatch(/^While Enchantress is entangled/);
    expect(loki.some((text) => /To play in Single Group Mode, follow standard setup/.test(text))).toBe(true);
    expect(loki.filter((text) => text.includes("(RRG v1.8 errata.)"))).toHaveLength(1);
    // Every rule under its own heading, and only those of the way it is played (p. 9).
    const headings = async (way?: "epic") =>
      (await guideWith("god-of-lies", way ? { way } : {}))[0]!.blocks.flatMap((block) =>
        block.kind === "heading" ? [block.text] : [],
      );
    const both = [
      "RULES FOR BOTH MODES: LOKI, GOD OF LIES AND WORLDS COLLIDE",
      "SHATTER COUNTERS",
      "SHATTERING THE ILLUSION",
      "SWAPPING AVATARS OF LOKI",
      "TRACKING DAMAGE ON LOKI, GOD OF LIES",
      "TRACKING THREAT ON WORLDS COLLIDE",
      "GOD OF LIES SCENARIO",
    ];
    expect(await headings()).toEqual(["SINGLE GROUP MODE: SETUP", "GROUP PODS", ...both]);
    expect(await headings("epic")).toEqual([
      "EPIC MULTIPLAYER MODE",
      "SETUP",
      "PLAYING IN SEPARATE GAME AREAS",
      "GROUP PODS",
      "EVENT ORGANIZER",
      "TIME LIMIT",
      "THE MANGOG AND DOOR BETWEEN WORLDS",
      "SYNERGY ENVIRONMENTS AND CROSS-GROUP COMMUNICATION",
      ...both,
    ]);
  });

  test("a leader's scenario has only its own half of the page it shares (MC56 p. 7)", async () => {
    const marvel = textOf(await guide(null, "registration-captain-marvel"), "This mission");
    expect(marvel[0]).toMatch(/^As a S\.H\.I\.E\.L\.D\. member/);
    expect(marvel.join(" ")).not.toContain("Iron Man");
    // Its decks are the ready-made scenario's, which a custom or blind game does not play; then the co-op rules (p. 6).
    expect(marvel[1]).toBe("PRECONSTRUCTED SCENARIO");
    expect(marvel[2]).toBe("Leader Deck: Captain Marvel (I), Captain Marvel (II)");
    expect(marvel).toContain("PLAYING A CUSTOM SCENARIO COOPERATIVELY (OR SOLO)");
    expect(marvel).toContain("Any rule or ability that refers to “the enemy team” refers to the players.");
    expect(marvel.join(" ")).not.toContain("COMPETITIVELY");
    const iron = textOf(await guide(null, "registration-iron-man"), "This mission");
    expect(iron[0]).toMatch(/^Iron Man was horrified/);
    expect(iron.join(" ")).not.toContain("Captain Marvel");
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

  test("says the last Sinister Motives game may leave the score uncounted (MC27 p. 17)", async () => {
    expect(textOf(await guide("sm", "venom-goblin"), "Victory points")[0]).toMatch(/optional/);
    expect(textOf(await guide("sm", "sandman"), "Victory points")[0]).not.toMatch(/optional/);
  });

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
