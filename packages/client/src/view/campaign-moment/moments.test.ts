/** The front page, the Board and the shards against real runs' logs: only what each log says. */
import { beforeAll, describe, expect, it } from "vitest";
import { AOA_MISSIONS, AOA_OVERSEERS } from "@mc/cards";
import { cardId } from "@mc/content";
import type { CampaignChoiceAnswer, GameState, InstanceId } from "@mc/engine";
import { MemoryGameStorage } from "../../engine/game-storage.js";
import { EngineSessionCore } from "../../engine/session-core.js";
import { POOL_CARDS, POOL_DEPS } from "../../content/pool.js";
import { CampaignService } from "../../campaign/campaign-service.js";
import {
  seedAoaRun,
  seedAosRun,
  seedFinishedRun,
  seedFneFresh,
  seedFneRun,
  seedGmwRun,
} from "../../campaign/dev-fixtures.js";
import { MemoryCampaignStorage, type CampaignRecord } from "../../engine/campaign-storage.js";
import { campaignRecapOf } from "../campaign-recap-model.js";
import { campaignMomentOf } from "./moment.js";
import type { BoardMomentModel, FrontPageMomentModel, ShardsMomentModel } from "./moment.types.js";

const byId = new Map(POOL_CARDS.map((card) => [card.id as string, card]));
const cardName = (id: string): string => byId.get(id)?.name ?? id;
const service = new CampaignService({
  storage: new MemoryCampaignStorage(),
  campaignDeps: { pool: Object.fromEntries(byId) },
  engineDeps: POOL_DEPS,
});
const HEROES = [
  { seatNumber: 1, cardId: "60001a", name: "Daredevil", face: null },
  { seatNumber: 2, cardId: "60037a", name: "Echo", face: null },
];
const moment = <T>(record: CampaignRecord, nodeId: string, heroes = HEROES): T | null =>
  campaignMomentOf({
    record,
    definition: service.definitionFor(record),
    nodeId,
    heroes,
    reducedMotion: false,
    cardName,
  }) as T | null;
const lastWon = (record: CampaignRecord): string =>
  record.history.filter((entry) => entry.outcome === "won").at(-1)!.nodeId as string;
const covered = (record: CampaignRecord, field: string) =>
  campaignRecapOf(record, service.definitionFor(record), lastWon(record), {
    cardName,
    heroName: (id) => id,
    cardType: (id) => byId.get(id)?.type,
  }).filter((row) => row.field === field);

const withVillain = (record: CampaignRecord, node: string, option: string): CampaignRecord => ({
  ...record,
  shared: { ...record.shared, [`villain.${node}`]: { kind: "choice", option } },
});
/** `record` with its won game of `node` having checked "Trust Established?", or not. */
const withTrust = (record: CampaignRecord, node: string, trust: boolean): CampaignRecord => ({
  ...record,
  history: record.history.map((entry) =>
    entry.nodeId === node
      ? {
          ...entry,
          steps: [
            ...entry.steps,
            ...(trust ? [{ ...entry.steps[0]!, writes: [{ field: "trustEstablished" } as never], choices: [] }] : []),
          ],
        }
      : entry,
  ),
});

/** `record`'s next game composed on the case `node`; every other question takes its first options. */
const composeCase = async (record: CampaignRecord, node: string): Promise<CampaignRecord> => {
  const answers: CampaignChoiceAnswer[] = [];
  for (let guard = 0; guard < 24; guard++) {
    const result = await service.compose(record, answers);
    if (result.kind === "done") return result.record;
    const { instructionId, slot, seatNumber, options, optional, count } = result.choice;
    const picked = slot === "node" ? [node] : optional ? [] : options.slice(0, count);
    answers.push({ instructionId, slot, seatNumber, picked });
  }
  throw new Error("too many questions");
};

describe("the Fear No Evil front page", () => {
  let one: CampaignRecord;
  let three: CampaignRecord;
  let lost: CampaignRecord;
  let turned: CampaignRecord;
  beforeAll(async () => {
    one = await seedFneRun(service, "afterIssue1");
    three = await seedFneRun(service, "afterIssue3");
    lost = await seedFneRun(service, "lostIssue3");
    turned = await seedFneRun(service, "lostToKingpin");
  });

  it("headlines the case just closed with its recorded villain and the run's lead hero", () => {
    const node = lastWon(one);
    const m = moment<FrontPageMomentModel>(one, node)!;
    expect(one.position.resolved[node]).toBe("completed");
    expect(m.headline).toMatch(/beaten!$/);
    expect(m.deck).toContain("Daredevil and the team close the case");
    expect(m.covers).toBe(`completed.${node}`);
    expect(covered(one, m.covers)).toHaveLength(1);
    expect(m.note).toContain("(MC60 p. 8)");
    // Nothing else has been played after one game.
    expect(m.stories).toEqual([]);
  });

  it("tells the earlier cases as the log has them, solved only where they stand solved", () => {
    const m = moment<FrontPageMomentModel>(three, lastWon(three))!;
    const solved = Object.values(three.position.resolved).filter((state) => state === "completed").length;
    expect(m.stories.filter((story) => story.mark.label === "Solved")).toHaveLength(solved - 1);
  });

  it("has no page for a scenario that was not won", () => {
    expect(moment(lost, lost.history.at(-1)!.nodeId as string)).toBeNull();
  });

  it("says won over or stopped, never beaten, of Typhoid Mary (MC60 p. 5)", () => {
    const node = lastWon(one);
    const mary = withVillain(one, node, "typhoid_mary");
    for (const [trust, headline] of [
      [false, "Typhoid Mary stopped!"],
      [true, "Typhoid Mary won over!"],
    ] as const) {
      const m = moment<FrontPageMomentModel>(withTrust(mary, node, trust), node)!;
      expect(m.headline).toBe(headline);
    }
  });

  it("says the same of her in a later page's side column", () => {
    const node = three.history[0]!.nodeId as string;
    const mary = withVillain(three, node, "typhoid_mary");
    const title = service.definitionFor(three).graph.nodes.find((each) => each.id === node)!.label;
    for (const [trust, text] of [
      [false, "Typhoid Mary was stopped."],
      [true, "Typhoid Mary came to trust you."],
    ] as const) {
      const m = moment<FrontPageMomentModel>(withTrust(mary, node, trust), lastWon(three))!;
      expect(m.stories.find((story) => story.title === title)!.text).toBe(text);
    }
  });

  it("counts the players who played, the one defeated in the game too, not one who sat it out (MC60 p. 23)", () => {
    const node = lastWon(one);
    const zeroFor = (seatNumber: number) => ({
      instructionId: "mc60.victory.defeated-hp",
      text: "",
      citation: "",
      kind: "betweenGames" as const,
      writes: [
        { field: "remainingHp", seatNumber, mode: "set" as const, value: { kind: "number" as const, value: 0 } },
      ],
      choices: [],
      removedFromCampaign: [],
      grants: [],
    });
    const entry = one.history[0]!;
    const defeated: CampaignRecord = { ...one, history: [{ ...entry, steps: [...entry.steps, zeroFor(1)] }] };
    const page = moment<FrontPageMomentModel>(defeated, node)!;
    expect(page.hero.name).toBe("Echo");
    expect(page.deck).toContain("and the team close the case");
    const satOut: CampaignRecord = {
      ...defeated,
      history: [
        {
          ...defeated.history[0]!,
          logBefore: {
            ...entry.logBefore,
            seats: entry.logBefore.seats.map((seat) =>
              seat.seatNumber === 1 ? { ...seat, fields: { remainingHp: { kind: "number", value: 0 } } } : seat,
            ),
          },
        },
      ],
    };
    expect(moment<FrontPageMomentModel>(satOut, node)!.deck).toMatch(/^Echo closes the case: /);
  });

  it("pictures a hero who came back from 0 hit points and won, whatever the log still reads", () => {
    const node = lastWon(one);
    const stale: CampaignRecord = {
      ...one,
      seats: one.seats.map((seat) => ({ ...seat, fields: { remainingHp: { kind: "number", value: 0 } } })),
    };
    expect(moment<FrontPageMomentModel>(stale, node)!.hero.name).toBe("Daredevil");
  });

  it("reads Trust Established as a real won game writes it", async () => {
    const composed = await composeCase(await seedFneFresh(service), "protection-racket");
    const core = new EngineSessionCore({ storage: new MemoryGameStorage() });
    const started = await core.start(service.launchConfig(composed));
    const state: GameState = { ...started.snapshot.state, cardPool: started.cardPool };
    const template = Object.values(state.instances)[0]!;
    const psyche = { ...template, instanceId: "test-psyche" as InstanceId, cardId: cardId("60112"), threat: 2 };
    const folded = await service.foldState(
      composed,
      {
        ...state,
        instances: { ...state.instances, [psyche.instanceId]: { ...psyche, faceup: true, attachedTo: null } },
        villainArea: [...state.villainArea, psyche.instanceId],
        outcome: { result: "win", reason: "villainDefeated" },
      },
      [],
      [],
    );
    expect(folded.kind).toBe("done");
    const record = withVillain((folded as { record: CampaignRecord }).record, "protection-racket", "typhoid_mary");
    expect(moment<FrontPageMomentModel>(record, "protection-racket")!.headline).toBe("Typhoid Mary won over!");
  });

  it("counts the lost games it took", () => {
    const node = lastWon(one);
    const entry = one.history[0]!;
    const retried: CampaignRecord = { ...one, history: [{ ...entry, outcome: "lost" }, entry] };
    expect(moment<FrontPageMomentModel>(retried, node)!.deck).toContain("It took a lost game first.");
  });

  it("leaves a case lost and unsettled open, named or not", () => {
    const node = lastWon(one);
    const other = service.definitionFor(one).graph.nodes.find((each) => each.id !== node && each.id !== "kingpin")!;
    const open: CampaignRecord = {
      ...one,
      history: [{ ...one.history[0]!, nodeId: other.id, outcome: "lost" }, ...one.history],
    };
    for (const [record, text] of [
      [withVillain(open, other.id, "bullseye"), "Lost to Bullseye. The case is still open."],
      [withVillain(open, other.id, ""), "Beaten there. The case is still open."],
    ] as const) {
      const story = moment<FrontPageMomentModel>(record, node)!.stories[0]!;
      expect([story.mark.label, story.text]).toEqual(["Open", text]);
    }
  });

  it("tells one hero alone on their own", () => {
    const alone = moment<FrontPageMomentModel>(
      { ...one, seats: one.seats.slice(0, 1) },
      lastWon(one),
      HEROES.slice(0, 1),
    )!;
    expect(alone.deck).toMatch(/^Daredevil closes the case: /);
  });

  it("still prints a page from a log with nothing in it", () => {
    const m = moment<FrontPageMomentModel>({ ...one, shared: {} }, lastWon(one))!;
    expect(m.headline).toMatch(/beaten!$/);
    expect(m.headline).not.toContain("undefined");
  });

  it("claims no win for a case a loss turned back to Failed", () => {
    const flipped = turned.history.find(
      (entry) => entry.outcome === "won" && turned.position.resolved[entry.nodeId as string] === "failed",
    )!;
    const other = turned.history.find(
      (entry) => entry.outcome === "won" && turned.position.resolved[entry.nodeId as string] === "completed",
    )!;
    const m = moment<FrontPageMomentModel>(turned, other.nodeId as string)!;
    const title = service.definitionFor(turned).graph.nodes.find((node) => node.id === flipped.nodeId)!.label;
    const story = m.stories.find((each) => each.title === title)!;
    expect(story.mark.label).toBe("Failed");
    expect(story.text).toBe("Solved once, then turned to Failed.");
  });
});

describe("the Board convenes", () => {
  let one: CampaignRecord;
  let flipped: CampaignRecord;
  beforeAll(async () => {
    one = await seedAosRun(service, "afterIssue1");
    flipped = await seedAosRun(service, "afterIssue3", { flipped: true });
  });

  it("seats the three members with the secrets the log records and what they were", () => {
    const m = moment<BoardMomentModel>(one, "black-widow")!;
    expect(m.members.map((member) => member.secrets)).toEqual([0, 3, 2]);
    expect(m.members.map((member) => member.change)).toEqual(["was 2", "was 2", null]);
    expect(m.covers).toBe("secrets1");
    expect(covered(one, m.covers).length).toBeGreaterThan(0);
    expect(m.note).toContain("(MC50 p. 6)");
  });

  it("lowers the lamp by the flip the game was played at, three secrets a member in expert", () => {
    const expert: CampaignRecord = {
      ...one,
      history: one.history.map((entry) => ({ ...entry, modes: { ...entry.modes, expert: true } })),
    };
    expect(moment<BoardMomentModel>(one, "black-widow")!.light).toBeCloseTo(1 - 5 / 12);
    expect(moment<BoardMomentModel>(expert, "black-widow")!.light).toBeCloseTo(1 - 5 / 9);
  });

  it("says nothing changed when the log before this mission is missing", () => {
    const old: CampaignRecord = {
      ...flipped,
      history: flipped.history.map((entry) => ({ ...entry, logBefore: { ...entry.logBefore, shared: {} } })),
    };
    expect(moment<BoardMomentModel>(old, "modok")!.members.map((member) => member.change)).toEqual([null, null, null]);
    expect(moment({ ...flipped, shared: {} }, "modok")).toBeNull();
  });

  it("turns a flipped member's chair", () => {
    const m = moment<BoardMomentModel>(flipped, "modok")!;
    expect(m.members.map((member) => member.turned)).toEqual([false, false, true]);
    expect(m.summary).toBe("1 Board Member has turned against you.");
    expect(m.pictureLabel).toContain("chair facing away");
  });

  it("is the same whatever the A.I.M. envelope holds", () => {
    const sealed = flipped.hidden?.["aimEnvelope"];
    expect(sealed).toBeDefined();
    const other = { kind: "cardList", cardIds: ["50185", "50188", "50191"] } as never;
    const nothing: CampaignRecord = { ...flipped, hidden: {} };
    const changed: CampaignRecord = { ...flipped, hidden: { ...flipped.hidden, aimEnvelope: other } };
    expect(changed.hidden).not.toEqual(flipped.hidden);
    for (const record of [changed, nothing]) expect(moment(record, "modok")).toEqual(moment(flipped, "modok"));
  });
});

describe("the M'Kraan shards", () => {
  let won: CampaignRecord;
  let lostMission: CampaignRecord;
  beforeAll(async () => {
    won = await seedAoaRun(service, "afterIssue2");
    lostMission = await seedAoaRun(service, "afterIssue1", { missionsDefeated: false });
  });

  it("lights this scenario's shard gold after the ones before it", () => {
    const m = moment<ShardsMomentModel>(won, lastWon(won))!;
    expect(m.shards.map((shard) => shard.state)).toEqual(["won", "won", "unplayed", "unplayed"]);
    expect(m.shards.map((shard) => shard.newest)).toEqual([false, true, false, false]);
    expect(AOA_MISSIONS.map((row) => row.resultField)).toContain(m.covers);
    expect(covered(won, m.covers).length).toBeGreaterThan(0);
    expect(m.summary).toMatch(/^Mission won: /);
    expect(m.overseer).toContain("was not defeated");
    // Find Lost Mutants gives its ally at once: the recap names it, so no line repeats it here.
    expect(m.note).toBeNull();
  });

  it("leaves a lost mission's shard dark", () => {
    const m = moment<ShardsMomentModel>(lostMission, "unus")!;
    expect(m.shards[0]).toMatchObject({ state: "lost", newest: true, stateText: "Lost" });
    expect(m.pictureLabel).toContain("Lost.");
    expect(m.note).toBe(
      "For the rest of the campaign, each player must shuffle a copy of Panicked Refugees into their deck at the start " +
        "of each game. (MC45 p. 24)",
    );
  });

  it("tells a defeated Overseer from an escaped one, and names those defeated before", () => {
    const escaped = moment<ShardsMomentModel>(won, lastWon(won))!;
    const name = /^(.+) was not defeated/.exec(escaped.overseer!)![1]!;
    expect(escaped.earlierOverseers).toBeNull();
    const [other] = AOA_OVERSEERS.filter((each) => cardName(each.cardId as string) !== name);
    const drawn = AOA_OVERSEERS.find((each) => cardName(each.cardId as string) === name)!;
    const struck: CampaignRecord = {
      ...won,
      shared: { ...won.shared, overseers: { kind: "strikeList", struck: [other!.name, drawn.name] } },
    };
    const m = moment<ShardsMomentModel>(struck, lastWon(won))!;
    expect(m.overseer).toMatch(new RegExp(`^${name}.*defeated`));
    expect(m.overseer).not.toContain("was not defeated");
    expect(m.earlierOverseers).toContain(cardName(other!.cardId as string));
    expect(m.earlierOverseers).not.toContain(name);
  });

  it("says nothing of a game that settled no mission", () => {
    const node = lastWon(won);
    const none: CampaignRecord = {
      ...won,
      shared: won.history.at(-1)!.logBefore.shared,
    };
    expect(moment(none, node)).toBeNull();
  });
});

describe("the moment on a finished campaign's last page", () => {
  it("is the Kingpin's front page after Fear No Evil's last win", async () => {
    const record = await seedFinishedRun(service, "fne");
    expect(lastWon(record)).toBe("kingpin");
    const m = moment<FrontPageMomentModel>(record, "kingpin")!;
    expect(m.headline).toBe("Kingpin falls!");
    expect(m.deck).toMatch(/and the team take him down and win the campaign\./);
    expect(m.note).toBeNull();
  }, 120_000);

  it.each([
    ["trors", null],
    ["gmw", null],
    ["mts", null],
    ["sm", "web"],
    ["mut_gen", null],
    ["next_evol", null],
    ["aoa", null],
    ["aos", null],
    ["mojo", null],
    ["fne", "front-page"],
    ["shadowland", null],
  ] as const)(
    "%s shows %s",
    async (campaignId, kind) => {
      // Two boxes end only through their own seeds: the Market asks too much, and Apocalypse needs its missions.
      const record =
        campaignId === "gmw"
          ? await seedGmwRun(service, "finished")
          : campaignId === "aoa"
            ? await seedAoaRun(service, "finished")
            : await seedFinishedRun(service, campaignId);
      expect(record.status).toBe("won");
      const m = moment<{ kind: string }>(record, lastWon(record));
      expect(m?.kind ?? null).toBe(kind);
    },
    120_000,
  );
});
