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

const WRITTEN = [
  "aoa",
  "aos",
  "fne",
  "gmw",
  "mojo",
  "mts",
  "mut_gen",
  "next_evol",
  "shadowland",
  "sm",
  "trors",
] as const;
const POOL_NAMES = new Map(POOL_CARDS.map((card) => [card.id as string, card.name]));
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
        // MojoMania's insert is not in the app, so its scenarios have no pages to open.
        if (campaignId !== "mojo") expect(MISSION_PAGES.get(nodeId)?.campaignId).toBe(campaignId);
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

  it("names only instructions the campaign gives in that scenario or another", () => {
    for (const campaignId of Object.keys(MISSION_DIFFERENCES)) {
      const known = JSON.stringify(campaignDefinitionOf(campaignId));
      for (const { instruction } of gatesOf(campaignId))
        if (instruction) expect(known, instruction).toContain(`"id":"${instruction}"`);
    }
  });

  it("has both languages and a page on every point and sentence, and unique ids", () => {
    for (const byNode of Object.values(MISSION_DIFFERENCES)) {
      const all = Object.values(byNode).flat();
      expect(new Set(all.map((point) => point.id)).size).toBe(all.length);
      for (const point of all) {
        // A page, or the cards that say it.
        if (point.page !== undefined) expect(point.page, point.id).toMatch(/^(MC\d+|Insert) pp?\. \d/);
        else expect(point.cards?.length, point.id).toBeGreaterThan(0);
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
        resultLiberate: { kind: "choice", option: "defeated" },
        resultEvacuate: { kind: "choice", option: "notDefeated" },
        minionsAndSideSchemes: { kind: "number", value: 2 },
        rescuedCaptives: { kind: "number", value: 2 },
        adaptoidEnvironments: { kind: "cardList", cardIds: ["a" as never] },
        survivingThunderbolts: { kind: "cardList", cardIds: ["a" as never] },
        evidence: { kind: "cardList", cardIds: ["a" as never] },
        longshotInPlay: flag,
        trustEstablished: flag,
        checks: { kind: "number", value: 2 },
        experimental: { kind: "cardList", cardIds: ["a" as never] },
        delayCounters: { kind: "number", value: 4 },
        reputation: { kind: "number", value: 5 },
        osbornTech: { kind: "cardList", cardIds: ["a" as never] },
        wakingNightmare: { kind: "number", value: 1 },
        lastOnesStanding: { kind: "cardList", cardIds: ["a" as never] },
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
            // Fear No Evil's five scenarios each have one of five villains, and a point for each.
            const points = MISSION_DIFFERENCES[campaignId]![nodeId]!;
            const villains = new Set(points.flatMap((point) => point.villain ?? []));
            for (const villain of villains.size > 0 ? villains : [undefined]) {
              const shown = ids(run(campaignId, nodeId, { shared, modes, seats: 4, villain }));
              expect(shown.length, `${campaignId} ${nodeId}`).toBeGreaterThanOrEqual(2);
              expect(shown.length, `${campaignId} ${nodeId}: ${shown.join()}`).toBeLessThanOrEqual(5);
            }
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

  it("each mission's own result says what it left, won or lost", () => {
    const result = (option: string): LogValue => ({ kind: "choice", option });
    const shared = { resultSabotage: result("notDefeated"), resultFind: result("defeated") };
    const text = textOf(run("aoa", "apocalypse", { shared }));
    expect(text).toContain("North American Sea Wall is in the encounter deck");
    expect(text).toContain("Destiny, Blink, Morph or X-Man");
    expect(text).not.toMatch(/extra support|Desperate Measures|Panicked Refugees/);
    expect(ids(run("aoa", "four-horsemen"))).not.toContain("horsemen-carried");
  });

  it("Pincer Maneuver's extra threat follows the counters recorded", () => {
    const counters = (value: number) => ({ evasionCounters: { kind: "number" as const, value } });
    expect(textOf(run("gmw", "ronan-the-accuser", { shared: counters(2) }))).toContain("extra threat, because");
    expect(textOf(run("gmw", "ronan-the-accuser", { shared: counters(3) }))).not.toContain("extra threat, because");
  });

  it("Fear No Evil says what each settled scenario does to this game, and only those", () => {
    const instructions = [
      "mc60.setup.environment.the-getaway.completed",
      "mc60.setup.environment.protection-racket.failed",
    ];
    const fresh = textOf(run("fne", "art-museum-heist"));
    expect(fresh).not.toMatch(/completed:|failed:|your REC/);
    for (const node of ["art-museum-heist", "kingpin"]) {
      const later = textOf(run("fne", node, { instructions }));
      expect(later).toContain("The Getaway, completed: each player may add an upgrade");
      expect(later).toContain("Protection Racket, failed: each player starts by discarding 1 card");
      expect(later).not.toMatch(/The Raft Breakout, |Stop the Presses!, /);
      expect(textOf(run("fne", node, { instructions: ["mc60.setup.heal"] }))).toContain("equal to your REC");
    }
    // The random marks come in every campaign; only what losing does differs.
    const expert = textOf(run("fne", "art-museum-heist", { modes: campaignModes({ expertCampaign: true }) }));
    for (const text of [fresh, expert]) expect(text).toContain("two of those left get a mark at random");
    expect(expert).toContain("losing adds a mark here too");
    expect(textOf(run("fne", "art-museum-heist", { instructions, inCampaign: false }))).not.toContain("completed:");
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
    const last = { gmw: "ronan-the-accuser", mts: "loki", mut_gen: "magneto", next_evol: "stryfe", aos: "baron-zemo" };
    for (const [campaignId, nodeId] of Object.entries(last))
      expect(ids(run(campaignId, nodeId, { modes }))[0], campaignId).toMatch(/-last-chance$/);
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

  it("Red Skull's delay threat follows the counters recorded and the campaign's difficulty", () => {
    const skull = (value: number, extra: { expertCampaign?: true } = {}) =>
      textOf(
        run("trors", "red-skull", {
          shared: { delayCounters: { kind: "number", value } },
          modes: campaignModes(extra),
        }),
      );
    expect(skull(0)).not.toContain("delay counters");
    expect(skull(2)).toContain("before you start: 1 for each counter.");
    expect(skull(2, { expertCampaign: true })).toContain("before you start: 1 per player for each counter.");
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
    expect(missionDifferencesOf(run("mojo", "magog"))[0]!.page).toBe("Inserto pág. 7");
  });

  it("is empty for a box with nothing written, and for an unknown node", () => {
    expect(missionDifferencesFor("community", "rhino")).toEqual([]);
    expect(ids(run("community", "crossbones"))).toEqual([]);
    expect(ids(run("gmw", "nowhere"))).toEqual([]);
  });
});

/**
 * Card names that are also ordinary words ("one Stone starts in play"), places ("Help for Asgard"), a trait ("a
 * Sentinel minion") or a person ("Save the Professor").
 */
const NOT_A_NAMING = new Set([
  "Stone",
  "War",
  "Armor",
  "Gauntlet",
  "Asgard",
  "Strength",
  "Zero",
  "Sabotage",
  "Sentinel",
  "Goblin",
  "Avalanche",
  "Professor",
]);

const namesIn = (text: string, name: string): boolean =>
  new RegExp(`(?<![\\w-])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`).test(text);
/** Without its article, or the side the Spanish data names in brackets ("Ruleta de géneros (Girando)"). */
const spanishNameOf = (id: string, english: string): string =>
  (CARD_TEXT_ES[id]?.n ?? CARD_NAMES_ES[id] ?? english)
    .replace(/^(El|La|Las|Los|Una) /, "")
    .replace(/ \([^)]*\)$| [AB]$/, "")
    .toLowerCase();

/** `text` with each of `names` it holds taken out, longest first, so "War in Asgard" is not also a "War". */
function namedIn(text: string, names: readonly string[]): string[] {
  let rest = text;
  return names.filter((name) => {
    if (!namesIn(rest, name)) return false;
    rest = rest.split(name).join(" ");
    return true;
  });
}

describe("the card names in the points", () => {
  const points = Object.values(MISSION_DIFFERENCES)
    .flatMap((byNode) => Object.values(byNode).flat())
    .map((point) => ({
      ...point,
      sentences: [point.title, point.text, ...(point.add ?? [])],
      listed: (point.cards ?? []).map((id) => ({ id, name: POOL_NAMES.get(id)! })),
    }));

  it("lists only cards the pool has", () => {
    for (const point of points)
      for (const card of point.listed) expect(card.name, `${point.id}: ${card.id}`).toBeDefined();
  });

  it("lists every card a point names", () => {
    const every = [...new Set(POOL_NAMES.values())]
      .filter((name) => !NOT_A_NAMING.has(name))
      .sort((a, b) => b.length - a.length);
    for (const point of points) {
      const listed = new Set(point.listed.map((card) => card.name));
      const text = point.sentences.map((words) => words.en).join(" \n ");
      expect(
        namedIn(text, every).filter((name) => !listed.has(name)),
        `${point.id}: add to its \`cards\``,
      ).toEqual([]);
    }
  });

  it("calls each card by the card data's name, in English and in Spanish", () => {
    for (const point of points)
      for (const words of point.sentences)
        for (const { id, name } of point.listed)
          if (!NOT_A_NAMING.has(name) && namesIn(words.en, name))
            expect(words.es.toLowerCase(), `${point.id}, ${name}: ${words.en}`).toContain(spanishNameOf(id, name));
  });
});
