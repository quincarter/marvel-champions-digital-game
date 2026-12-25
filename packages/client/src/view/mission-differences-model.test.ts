import { campaignDefinitionOf } from "@mc/cards";
import type { PlayModes } from "@mc/content";
import type { LogValue } from "@mc/engine";
import { afterEach, describe, expect, it } from "vitest";
import { MISSION_DIFFERENCES, missionDifferencesFor } from "../campaign/differences/index.js";
import type { DifferenceGate } from "../campaign/differences/difference.js";
import { CARD_NAMES_ES } from "../content/card-names-es.js";
import { CARD_TEXT_ES } from "../content/card-text-es.js";
import { MISSION_PAGES } from "../content/mission-pages.js";
import { POOL_CARDS } from "../content/pool-cards.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { missionDifferencesOf, type DifferencesRun } from "./mission-differences-model.js";

const WRITTEN = ["gmw", "mts", "mut_gen", "next_evol"] as const;
const BOOKS: Readonly<Record<string, string>> = { gmw: "MC16", mts: "MC21", mut_gen: "MC32", next_evol: "MC40" };
const flag: LogValue = { kind: "flag", value: true };
const campaignModes = (extra: { expertCampaign?: true; balanced?: true } = {}): PlayModes => ({
  campaign: { campaignId: "gmw" as never, ...extra },
});

const run = (campaignId: string, nodeId: string, over: Partial<DifferencesRun> = {}): DifferencesRun => ({
  campaignId,
  nodeId,
  scenarioId: nodeId,
  inCampaign: true,
  shared: {},
  modes: campaignModes(),
  seats: 1,
  ...over,
});
const ids = (input: DifferencesRun): string[] => missionDifferencesOf(input).map((point) => point.id);
const textOf = (input: DifferencesRun): string =>
  missionDifferencesOf(input)
    .flatMap((point) => [point.text, ...point.items])
    .join(" ");

/** Every gate of a point: its own and each of its sentences'. */
const gatesOf = (campaignId: string): DifferenceGate[] =>
  Object.values(MISSION_DIFFERENCES[campaignId]!)
    .flat()
    .flatMap((point) => [point, ...(point.add ?? [])]);

describe("the points' data", () => {
  it("registers every campaign, with points for every issue of those written so far", () => {
    for (const campaignId of Object.keys(MISSION_DIFFERENCES))
      expect(campaignDefinitionOf(campaignId), campaignId).toBeDefined();
    for (const campaignId of WRITTEN) {
      const nodes = campaignDefinitionOf(campaignId)!.graph.nodes.map((node) => node.id);
      expect(Object.keys(MISSION_DIFFERENCES[campaignId]!)).toEqual(nodes);
    }
  });

  it("names only nodes the campaign has, each with a rulebook page for its scenario", () => {
    for (const [campaignId, byNode] of Object.entries(MISSION_DIFFERENCES)) {
      const nodes = campaignDefinitionOf(campaignId)!.graph.nodes.map((node) => node.id);
      for (const nodeId of Object.keys(byNode)) {
        expect(nodes, campaignId).toContain(nodeId);
        expect(MISSION_PAGES.get(nodeId)?.campaignId).toBe(campaignId);
      }
    }
  });

  it("reads only fields the campaign's log keeps", () => {
    for (const campaignId of Object.keys(MISSION_DIFFERENCES)) {
      const fields = campaignDefinitionOf(campaignId)!.logFields.map((field) => field.id);
      for (const gate of gatesOf(campaignId))
        for (const when of gate.when === undefined ? [] : [gate.when].flat()) expect(fields).toContain(when.flag);
    }
  });

  it("has both languages and a page on every point and sentence, and unique ids", () => {
    for (const [campaignId, byNode] of Object.entries(MISSION_DIFFERENCES)) {
      const all = Object.values(byNode).flat();
      expect(new Set(all.map((point) => point.id)).size).toBe(all.length);
      for (const point of all) {
        expect(point.page, point.id).toMatch(new RegExp(`^${BOOKS[campaignId]} pp?\\. \\d`));
        for (const words of [point.title, point.text, ...(point.add ?? [])]) {
          expect(words.en.trim(), point.id).not.toBe("");
          expect(words.es.trim(), point.id).not.toBe("");
          expect(words.es, point.id).not.toBe(words.en);
        }
      }
    }
  });

  it("shows 2 to 5 points for every scenario in every kind of run", () => {
    const logs: Record<string, LogValue>[] = [
      {},
      {
        headhunterDefeated: { kind: "number", value: 4 },
        collection: { kind: "cardList", cardIds: ["a" as never] },
        galacticArtifacts: { kind: "cardList", cardIds: ["a" as never] },
        powerStoneControl: { kind: "cardRef", cardId: "a" as never },
        securityBreachInPool: flag,
        cosmoInPool: flag,
        blackSwanInPool: flag,
        shawarmaInPool: flag,
        systemShockInPool: flag,
        infinityStones1BCompleted: flag,
        avengersTowerDamaged: flag,
        nornStoneInPool: flag,
        odinInPool: flag,
        frightenedPolice: flag,
        enemyOfMyEnemy: flag,
        findThePrisoners: flag,
        surpriseAttack: flag,
        jubilee: flag,
        captives: { kind: "cardList", cardIds: ["a" as never] },
        heldAllies: { kind: "cardList", cardIds: ["a" as never] },
        maraudersDefeated: { kind: "cardList", cardIds: ["a" as never] },
        environmentsEarned: { kind: "cardList", cardIds: ["a" as never] },
        morlocksSaved: { kind: "number", value: 2 },
        hopeDamage3: { kind: "number", value: 1 },
        hopeDamage4: { kind: "number", value: 1 },
      },
    ];
    for (const campaignId of WRITTEN)
      for (const nodeId of Object.keys(MISSION_DIFFERENCES[campaignId]!))
        for (const shared of logs)
          for (const modes of [
            campaignModes(),
            { ...campaignModes({ expertCampaign: true, balanced: true }), expert: true as const },
          ]) {
            const shown = ids(run(campaignId, nodeId, { shared, modes, seats: 4 }));
            expect(shown.length, `${campaignId} ${nodeId}`).toBeGreaterThanOrEqual(2);
            expect(shown.length, `${campaignId} ${nodeId}: ${shown.join()}`).toBeLessThanOrEqual(5);
          }
  });
});

describe("what is true for a run", () => {
  afterEach(useEnglish);

  it("a fresh run says nothing about marks, artifacts or what earlier issues left", () => {
    expect(ids(run("gmw", "escape-the-museum"))).not.toContain("escape-removed");
    expect(textOf(run("gmw", "nebula"))).not.toMatch(/artifacts|Headhunter marks|Expert campaign|Balanced/);
    expect(ids(run("mts", "thanos"))).not.toContain("thanos-carried");
    expect(ids(run("mts", "tower-defense"))).not.toContain("tower-breach");
  });

  it("an advanced run says what the log carries in", () => {
    const shared: Record<string, LogValue> = {
      headhunterDefeated: { kind: "number", value: 2 },
      collection: { kind: "cardList", cardIds: ["a" as never] },
      galacticArtifacts: { kind: "cardList", cardIds: ["a" as never] },
    };
    expect(ids(run("gmw", "escape-the-museum", { shared }))).toContain("escape-removed");
    const nebula = textOf(run("gmw", "nebula", { shared }));
    expect(nebula).toContain("also shuffle in On the Hunt and Dead to Rights.");
    expect(nebula).toContain("artifacts recorded in issue #3");
    const thanos = textOf(run("mts", "thanos", { shared: { cosmoInPool: flag, avengersTowerDamaged: flag } }));
    expect(thanos).toContain("Cosmo starts in play");
    expect(thanos).toContain("3 damage for the damaged Tower");
    expect(thanos).not.toContain("Black Swan");
  });

  it("Pincer Maneuver's extra threat follows the counters recorded", () => {
    const counters = (value: number) => ({ evasionCounters: { kind: "number" as const, value } });
    expect(textOf(run("gmw", "ronan-the-accuser", { shared: counters(2) }))).toContain("extra threat, because");
    expect(textOf(run("gmw", "ronan-the-accuser", { shared: counters(3) }))).not.toContain("extra threat, because");
  });

  it("Expert and the Expert campaign each add only their own", () => {
    expect(textOf(run("gmw", "infiltrate-the-museum"))).toContain("top card of each player's deck into");
    const expert = textOf(run("gmw", "infiltrate-the-museum", { modes: { ...campaignModes(), expert: true } }));
    expect(expert).toContain("random card from each player's hand");
    expect(expert).not.toContain("Expert campaign");
    const campaign = run("gmw", "ronan-the-accuser", { modes: campaignModes({ expertCampaign: true }) });
    expect(ids(campaign)).toContain("ronan-last-chance");
    expect(ids(run("gmw", "ronan-the-accuser"))).not.toContain("ronan-last-chance");
  });

  it("says the run's end first where losing ends it", () => {
    const modes = campaignModes({ expertCampaign: true });
    expect(ids(run("gmw", "ronan-the-accuser", { modes }))[0]).toBe("ronan-last-chance");
    expect(ids(run("mts", "loki", { modes }))[0]).toBe("loki-last-chance");
  });

  it("Balanced changes what is said, and its toggles only with it", () => {
    const modes = campaignModes({ balanced: true });
    const museum = run("gmw", "infiltrate-the-museum", { modes, toggles: ["expertGallery"], seats: 3 });
    expect(ids(museum)).toContain("museum-collection-balanced");
    expect(ids(museum)).not.toContain("museum-collection");
    expect(textOf(museum)).toContain("expert side of Gallery of Splendor");
    expect(textOf({ ...museum, seats: 2 })).not.toContain("expert side of Gallery of Splendor");
    expect(textOf({ ...museum, modes: campaignModes() })).not.toContain("expert side of Gallery of Splendor");
    const ronan = run("gmw", "ronan-the-accuser", { modes, toggles: ["kreeSupremacy"], seats: 2 });
    expect(textOf(ronan)).toContain("Kree Supremacy is shuffled");
    expect(textOf(ronan)).not.toContain("You may also start Kree Supremacy");
  });

  it("Loki's victory condition follows the modes played", () => {
    const loki = (modes: PlayModes) => textOf(run("mts", "loki", { modes }));
    expect(loki({})).toContain("to win: 2.");
    expect(loki({ expert: true })).toContain("to win: 3.");
    expect(loki({ heroic: 1 })).toContain("to win: 4.");
    expect(loki({ skirmish: {} })).toContain("to win: 1.");
    const mansion = (modes: PlayModes) => textOf(run("mut_gen", "mansion-attack", { modes }));
    expect(mansion({})).toContain("to win: 2.");
    expect(mansion({ expert: true })).toContain("to win: 3.");
  });

  it("Mutant Genesis says what the last issue's side scheme left, won or not", () => {
    const wideawake = (shared: Record<string, LogValue>) => textOf(run("mut_gen", "project-wideawake", { shared }));
    expect(wideawake({ frightenedPolice: flag })).toContain("because Frightened Police was defeated in issue #1");
    expect(wideawake({})).toContain("because Frightened Police was not defeated in issue #1");
    const mansion = textOf(run("mut_gen", "mansion-attack", { shared: { jubilee: flag } }));
    expect(mansion).toContain("Jubilee starts in play");
    expect(mansion).not.toMatch(/Captive ally|still held/);
  });

  it("NeXt Evolution brings back Hope's damage and the environments only when there are any", () => {
    const sinister = (shared: Record<string, LogValue>) => textOf(run("next_evol", "mister-sinister", { shared }));
    expect(sinister({})).not.toMatch(/comes back|you have earned/);
    expect(sinister({ hopeDamage3: { kind: "number", value: 2 } })).toContain("as that much threat on Teleported Away");
    expect(sinister({ environmentsEarned: { kind: "cardList", cardIds: ["a" as never] } })).toContain(
      "1 more threat per hero",
    );
    expect(ids(run("next_evol", "on-the-run"))).not.toContain("run-carried");
  });

  it("NeXt Evolution's side scheme point stays true on a retry, which keeps the pick (MC40 p. 7)", () => {
    for (const nodeId of Object.keys(MISSION_DIFFERENCES["next_evol"]!))
      expect(textOf(run("next_evol", nodeId))).toContain("a retry keeps the same one");
  });

  it("a scenario played on its own gets no campaign point or sentence", () => {
    for (const campaignId of WRITTEN)
      for (const [nodeId, points] of Object.entries(MISSION_DIFFERENCES[campaignId]!)) {
        const shown = missionDifferencesOf(
          run(campaignId, nodeId, { inCampaign: false, shared: { cosmoInPool: flag }, modes: { expert: true } }),
        );
        for (const point of shown) expect(points.find((each) => each.id === point.id)?.from).toBe("scenario");
        expect(shown.flatMap((point) => [point.text, ...point.items]).join(" ")).not.toMatch(
          /issue #|campaign|Balanced|your log/i,
        );
      }
  });

  it("words the points in Spanish", () => {
    useSpanish();
    expect(missionDifferencesOf(run("gmw", "brotherhood-of-badoon"))[0]!.title).toBe("La Nave badoon responde");
  });

  it("is empty for a box with nothing written, and for an unknown node", () => {
    expect(missionDifferencesFor("trors", "rhino")).toEqual([]);
    expect(ids(run("trors", "crossbones"))).toEqual([]);
    expect(ids(run("gmw", "nowhere"))).toEqual([]);
  });
});

/** Every card a point names, by one printing's id. */
const NAMED = [
  ...["01190", "16058", "16063", "16070", "16088", "16093", "16108", "16109", "16112", "16113", "16142", "16149"],
  ...["16178a", "16179a", "16181a", "16182a", "16183", "16184", "16185", "16186", "16187"],
  ...["03024", "06007", "06028", "17020", "17022", "21071", "21101", "21111", "21114a", "21116", "21129", "21136a"],
  ...["21139a", "21140", "21141", "21142", "21167", "21180a", "21181", "21182a", "21182b", "21183", "21184a"],
  ...["21184b", "21185", "21186a", "21186b", "21187a", "21188", "21189a", "21189b"],
  ...[
    "32174a",
    "32073",
    "32065a",
    "32066",
    "32074",
    "32075",
    "32076",
    "32084",
    "32088a",
    "32088b",
    "32100",
    "32104",
    "32109",
    "32138",
    "32144a",
    "32144b",
    "32145a",
    "32171a",
    "32171b",
    "32172a",
    "32173a",
    "32174b",
    "32175a",
  ],
  ...[
    "40118",
    "40136",
    "40163",
    "40079",
    "40081a",
    "40130",
    "40132",
    "40133",
    "40146",
    "40151",
    "40155",
    "40159",
    "40168a",
    "40168b",
  ],
];
/** Card names that are also ordinary words, or part of a longer name in `NAMED`. */
const NOT_A_NAMING = new Set(["Stone", "War", "Armor", "Gauntlet", "Strength", "Zero", "Sabotage"]);

const namesIn = (text: string, name: string): boolean =>
  new RegExp(`(?<![\\w-])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`).test(text);
const spanishNameOf = (id: string, english: string): string =>
  (CARD_TEXT_ES[id]?.n ?? CARD_NAMES_ES[id] ?? english).replace(/^(El|La|Las|Los|Una) /, "").toLowerCase();

describe("the card names in the points", () => {
  const sentences = WRITTEN.flatMap((campaignId) =>
    Object.values(MISSION_DIFFERENCES[campaignId]!)
      .flat()
      .flatMap((point) => [point.title, point.text, ...(point.add ?? [])]),
  );
  const cards = new Map(POOL_CARDS.map((card) => [card.id as string, card.name]));

  it("are each the card data's name, in English and in Spanish", () => {
    for (const id of NAMED) {
      const english = cards.get(id)!;
      const naming = sentences.filter((words) => namesIn(words.en, english));
      expect(naming.length, english).toBeGreaterThan(0);
      for (const words of naming)
        expect(words.es.toLowerCase(), `${english}: ${words.en}`).toContain(spanishNameOf(id, english));
    }
  });

  it("are all listed here", () => {
    const listed = new Set(NAMED.map((id) => cards.get(id)));
    const missing = [...new Set(cards.values())].filter(
      (name) => !listed.has(name) && !NOT_A_NAMING.has(name) && sentences.some((words) => namesIn(words.en, name)),
    );
    expect(missing).toEqual([]);
  });
});
