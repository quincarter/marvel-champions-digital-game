/** The campaign map of real runs of The Galaxy's Most Wanted (#1688): each place's state, what it remembers and its plate. */
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { AnyCard, CardId } from "@mc/content";
import type { CampaignChoiceAnswer, LogValue, LogWrite } from "@mc/engine";
import { CampaignService } from "../../../campaign/campaign-service.js";
import {
  seedDesignRun,
  seedFneRun,
  seedShadowlandRun,
  seedMtsRun,
  seedAoaRun,
  seedAosRun,
  seedMojoRun,
  seedMutGenRun,
  seedNextEvolRun,
  seedGmwComposed,
  seedGmwRun,
  seedSmRun,
  type GmwRunStop,
} from "../../../campaign/dev-fixtures.js";
import { campaignMapOf } from "../../../campaign/maps/index.js";
import { storyFor } from "../../../campaign/story.js";
import { campaignCardsById } from "../../../content/campaign-pool.js";
import { POOL_CARDS, POOL_DEPS } from "../../../content/pool.js";
import { MemoryCampaignStorage, type CampaignRecord } from "../../../engine/campaign-storage.js";
import { campaignFrameOf } from "../../../view/campaign-frame.js";
import { campaignMapModelOf } from "../../../view/campaign-map-model.js";
import { isMarketPendingChoice } from "../../../view/campaign-market-model.js";
import { campaignRunModel } from "../../../view/campaign-run-model.js";

// The picture lookups live with canvas helpers, which need a browser.
vi.mock("../../../ui/campaign-chrome.js", () => ({
  artboardPicture: (campaign: string, name: string) => ({ key: `${campaign}/${name}` }),
  campaignPagePicture: (campaign: string, name: string) => ({ key: `${campaign}/${name}` }),
}));

const { runMapPageOf } = await import("./map-page-model.js");

const cardPool = Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card]));
const cardOf = (id: string): AnyCard | undefined => campaignCardsById().get(id);

type Map = (selected?: string) => ReturnType<typeof runMapPageOf>;

type Change = (record: CampaignRecord, service: CampaignService) => CampaignRecord | Promise<CampaignRecord>;

const mapAt = (stop: GmwRunStop, change: Change = (record) => record): Promise<Map> =>
  mapOf(async (service) => change(await seedGmwRun(service, stop), service));

/** The map of the run `seed` plays, whichever campaign it is. */
async function mapOf(seed: (service: CampaignService) => Promise<CampaignRecord>): Promise<Map> {
  const service = new CampaignService({
    storage: new MemoryCampaignStorage(),
    campaignDeps: { pool: cardPool },
    engineDeps: POOL_DEPS,
  });
  const record = await seed(service);
  const { campaignId } = record;
  const chart = campaignMapOf(campaignId)!;
  const definition = service.definitionFor(record);
  const choice = record.position.nextNodeId && !record.attempt ? await service.previewNextChoice(record) : null;
  const run = campaignRunModel(record, definition, storyFor(campaignId), (id) => cardOf(id)?.name ?? id);
  const model = campaignMapModelOf(
    chart,
    run,
    record,
    definition,
    choice !== null && isMarketPendingChoice(choice, cardOf),
  );
  return (selected) =>
    runMapPageOf({
      frame: campaignFrameOf({ width: 1440, height: 900 }),
      leases: { image: (source: unknown) => ({ src: source === null ? null : "blob:x" }) } as never,
      campaignId,
      model: run,
      map: {
        model,
        chart,
        seats: record.seats,
        selected: selected ?? null,
        returning: false,
        reducedMotion: false,
      },
      status: null,
      glyphs: { back: null, cta: null },
      pixels: () => "blob:pixels",
    });
}

const looks = (map: Map) => map().stage.places.map((place) => place.look);
const stops = (map: Map, selected?: string) => map(selected).plate.actions.map((action) => action.stop);

const plateOf = (map: Map, id: string) => map(id).plate.lines.join(" ");

describe("the campaign map's page", () => {
  const at = {} as Record<
    "afterIssue1" | "afterIssue3" | "afterIssue2HeadhuntersDown" | "lostIssue3" | "finished",
    Map
  >;
  beforeAll(async () => {
    for (const stop of ["afterIssue1", "afterIssue3", "afterIssue2HeadhuntersDown", "lostIssue3", "finished"] as const)
      at[stop] = await mapAt(stop);
  }, 60_000);

  it("stands the crew at the open Market, with what they can spend and the way in", () => {
    const { stage, plate } = at.afterIssue1();
    expect(looks(at.afterIssue1)).toEqual([
      ...["won", "open", "next"],
      ...["later", "sealed", "later", "sealed", "later", "sealed"],
    ]);
    expect(stage.places[stage.here]!.id).toBe("market-infiltrate-the-museum");
    expect(stage.crew.map((hero) => hero.name)).toEqual(["Groot", "Rocket Raccoon"]);
    expect(plate.lines.join(" ")).toContain("Groot: 3 units · Rocket Raccoon: 3 units");
    expect(stops(at.afterIssue1)).toEqual(["market"]);
  });

  it("names nothing about a sealed place: no villain, no title, only its big pixels", () => {
    const { stage, plate } = at.afterIssue1("ronan-the-accuser");
    const sealed = stage.places.find((place) => place.id === "ronan-the-accuser")!;
    expect(sealed.art).toEqual({ kind: "pixels", src: "blob:pixels" });
    expect(`${sealed.label} ${plate.kicker} ${plate.title} ${plate.lines.join(" ")}`).not.toMatch(/ronan/i);
    expect(stops(at.afterIssue1, "ronan-the-accuser")).toEqual(["crew"]);
  });

  it("shows the cards each hero bought on that visit, and only those", () => {
    const names = (selected: string) => at.afterIssue3(selected).plate.cards.map((card) => [card.hero, card.cardId]);
    expect(names("market-infiltrate-the-museum")).toEqual([
      ["Groot", "16150"],
      ["Groot", "16151"],
      ["Groot", "16152"],
      ["Rocket Raccoon", "16153"],
      ["Rocket Raccoon", "16154"],
    ]);
    expect(names("market-escape-the-museum")).toEqual([
      ["Groot", "16155"],
      ["Rocket Raccoon", "16156"],
    ]);
  });

  it("puts the crew at the issue when nothing on the shelf is cheap enough", () => {
    const { stage } = at.afterIssue3();
    expect(looks(at.afterIssue3).slice(4, 7)).toEqual(["won", "shut", "next"]);
    expect(stage.places[stage.here]!.id).toBe("nebula");
    expect(stops(at.afterIssue3)).toEqual(["briefing"]);
  });

  it("remembers what an issue left behind", () => {
    const lines = at.afterIssue2HeadhuntersDown("infiltrate-the-museum").plate.lines.join(" ");
    expect(lines).toContain("units for each hero");
    expect(lines).toContain("The Collector kept 2 of your cards");
    expect(lines).toContain("headhunter");
    expect(at.afterIssue3("infiltrate-the-museum").plate.lines.join(" ")).not.toContain("headhunter");
  });

  it("says a lost issue was lost, and still offers it", () => {
    expect(at.lostIssue3("escape-the-museum").plate.lines[0]).toContain("lost here once");
    expect(stops(at.lostIssue3, "escape-the-museum")).toContain("briefing");
  });

  it("names whoever left with the Power Stone, and says nothing when nobody did", async () => {
    const nebula = async (change?: Change) => (await mapAt("afterIssue4", change))("nebula").plate.lines.join(" ");
    expect(await nebula()).not.toContain("Power Stone");
    const held = await nebula((record) => ({
      ...record,
      history: JSON.parse(
        JSON.stringify(record.history).replaceAll('"cardId":""', `"cardId":"${record.seats[0]!.identityCardId}"`),
      ),
    }));
    expect(held).toContain("Groot left with the Power Stone.");
  });

  it("closes the visit once the issue after it is composed, with what was bought on it", async () => {
    const map = await mapAt("afterIssue2", (record, service) => seedGmwComposed(service, record));
    const { stage } = map();
    expect(stage.places[stage.here]!.id).toBe("escape-the-museum");
    expect(looks(map)[3]).toBe("passed");
    expect(map("market-escape-the-museum").plate.cards.map((card) => card.cardId)).toEqual(["16155", "16156"]);
    expect(stops(map)).toEqual(["briefing"]);
  });

  it("ends an Expert run Ronan won where it was lost, with nothing more to play", async () => {
    const map = await mapAt("expertLostIssue5");
    const { stage, plate } = map();
    expect([stage.places[stage.here]!.id, stage.places[stage.here]!.look]).toEqual(["ronan-the-accuser", "lost"]);
    expect(plate.lines[0]).toContain("This run is over.");
    for (const place of stage.places) {
      expect(stops(map, place.id).filter((stop) => ["briefing", "finale", "market", "crew"].includes(stop))).toEqual(
        [],
      );
    }
  });

  it("leads a won run to its Finale from every place", () => {
    const { stage } = at.finished();
    expect(stage.places[stage.here]!.id).toBe("ronan-the-accuser");
    for (const place of stage.places) expect(stops(at.finished, place.id)).toContain("finale");
  });
});

describe("the ground campaigns' maps", () => {
  it("says what Hydra's America took and gave at each place", async () => {
    const map = await mapOf((service) => seedDesignRun(service, "afterIssue3"));
    expect(map().stage.setting).toBe("hydra-america");
    expect(looks(map)).toEqual(["won", "won", "won", "next", "sealed"]);
    expect(plateOf(map, "crossbones")).toContain("S.H.I.E.L.D. let you keep");
    expect(plateOf(map, "absorbing-man")).toContain("The field surgeon made your scars count");
    const sealed = map("red-skull");
    expect(sealed.plate.title).toBe("Classified");
    expect(JSON.stringify([sealed.plate, sealed.stage.places[4]!.label])).not.toMatch(/skull|red house/i);
  }, 60_000);

  it("counts the trust New York gained at each place, not the track so far", async () => {
    let before = 0;
    let gained: readonly number[] = [];
    const map = await mapOf(async (service) => {
      const record = await seedSmRun(service, "afterIssue3");
      gained = record.history.map((entry) => {
        const now = entry.steps
          .flatMap((step) => step.writes)
          .filter((write) => write.field === "reputation")
          .map((write) => (write.value.kind === "number" ? write.value.value : 0))
          .at(-1)!;
        const gain = now - before;
        before = now;
        return gain;
      });
      return record;
    });
    expect(map().stage.setting).toBe("new-york");
    expect(gained).toHaveLength(3);
    ["sandman", "venom", "mysterio"].forEach((id, index) =>
      expect(plateOf(map, id)).toContain(`+${gained[index]} reputation`),
    );
    expect(plateOf(map, "sandman")).toContain("Osborn noticed you too");
  }, 60_000);

  it("remembers a prison that fell, says a card two heroes took once, and stops naming the Quinjet once it is down", async () => {
    const zola = async (stands: boolean) => {
      const map = await mapOf(async (service) => {
        const record = await seedDesignRun(service, "finished");
        const history = record.history.map((entry) => ({
          ...entry,
          steps: entry.steps.map((step) => ({
            ...step,
            writes: step.writes.map((write) =>
              write.field === "hydraPrison" ? { ...write, value: { kind: "flag" as const, value: stands } } : write,
            ),
          })),
        }));
        return { ...record, history };
      });
      return plateOf(map, "zola");
    };
    const finished = await mapOf((service) => seedDesignRun(service, "finished"));
    expect(finished("taskmaster").plate.lines).toEqual(["Won, with nothing to carry on from here."]);
    expect(finished().plate.lines).toHaveLength(1);
    expect(finished().stage.places.map((place) => place.afoot)).toEqual([false, false, true, true, true]);
    expect(await zola(false)).toContain("Hydra's prison fell");
    expect(await zola(true)).toContain("Hydra's prison was still standing");
    expect(plateOf(await mapOf((service) => seedDesignRun(service, "fresh")), "crossbones")).toContain("Quinjet");
    expect(plateOf(await mapOf((service) => seedDesignRun(service, "afterIssue3")), "zola")).not.toContain("Quinjet");
    const city = await mapOf((service) => seedSmRun(service, "afterIssue4"));
    expect(plateOf(city, "mysterio")).toContain("choice of cards: Brawn ×2.");
  }, 60_000);

  it("carries the campaign pool from world to world", async () => {
    const map = await mapOf((service) => seedMtsRun(service, "beforeFinale"));
    expect(map().stage.setting).toBe("five-worlds");
    expect(looks(map)).toEqual(["won", "won", "won", "won", "next"]);
    expect(plateOf(map, "ebony-maw")).toContain("Cosmo joined you");
    expect(plateOf(map, "tower-defense")).toMatch(/saved the shawarma place.*Nobody stopped Black Swan/);
    expect(plateOf(map, "thanos")).toContain("System Shock");
    expect(plateOf(map, "hela")).toMatch(/Norn Stones.*Odin has his armor back/);
    const early = await mapOf((service) => seedMtsRun(service, "afterIssue2"));
    expect(JSON.stringify([early("hela").plate, early("loki").plate])).not.toMatch(/hela|loki|asgard|\bhel\b/i);
  }, 60_000);

  it("says who came home with the X-Men, and what each win earned", async () => {
    const map = await mapOf((service) => seedMutGenRun(service, "afterIssue4"));
    expect(map().stage.setting).toBe("mutant-america");
    expect(plateOf(map, "sabretooth")).toContain("You calmed the frightened police");
    expect(plateOf(map, "project-wideawake")).toContain("You got Rictor away from the Sentinels");
    expect(plateOf(map, "master-mold")).toContain("You found the prisoners");
    expect(plateOf(map, "mansion-attack")).toContain("You broke the surprise attack");
    expect(plateOf(map, "magneto")).toContain("The Blackbird is ready for orbit");
    expect(plateOf(map, "master-mold")).not.toContain("Jubilee");
    const early = await mapOf((service) => seedMutGenRun(service, "afterIssue2"));
    expect(plateOf(early, "master-mold")).toContain("Magneto knows the way");
    expect(JSON.stringify([early("mansion-attack").plate, early("magneto").plate])).not.toMatch(
      /mansion|magneto|asteroid/i,
    );
  }, 60_000);

  it("says Jubilee was lost where she was lost, and only if she had joined", async () => {
    // Her side of the log, as it stood before each of the two issues that can drop her (MC32 pp. 12, 16).
    const withJubilee = (before: Readonly<Record<string, boolean>>) =>
      mapOf(async (service) => {
        const record = await seedMutGenRun(service, "afterIssue4");
        const history = record.history.map((entry) => {
          const value = before[entry.nodeId];
          if (value === undefined) return entry;
          const shared = { ...entry.logBefore.shared, jubilee: { kind: "flag" as const, value } };
          return { ...entry, logBefore: { ...entry.logBefore, shared } };
        });
        const changed = { ...record, history };
        await service.storage.put(changed);
        return changed;
      });
    const map = await withJubilee({ "master-mold": true, "mansion-attack": false });
    expect(plateOf(map, "master-mold")).toContain("You lost Jubilee here");
    expect(plateOf(map, "mansion-attack")).not.toContain("Jubilee");
  }, 60_000);

  it("names a captive once, in a run that recorded him twice too", async () => {
    const map = await mapOf(async (service) => {
      const record = await seedMutGenRun(service, "afterIssue2");
      const twice = JSON.parse(
        JSON.stringify(record, (key, value) =>
          key === "cardIds" && Array.isArray(value) && value.length === 1 ? [value[0], value[0]] : value,
        ),
      ) as typeof record;
      await service.storage.put(twice);
      return twice;
    });
    expect(plateOf(map, "project-wideawake")).toContain("You got Rictor away");
  }, 60_000);

  it("counts what X-Force carries out of the ground, and says nothing of a scheme it lost", async () => {
    const map = await mapOf(async (service) => {
      const record = await seedNextEvolRun(service, "afterIssue3");
      // A substituted win saves nobody: the log as a table that did would have it (MC40 pp. 9, 14).
      const saved: Readonly<Record<string, LogValue>> = {
        maraudersDefeated: { kind: "cardList", cardIds: ["40070a" as CardId, "40070a" as CardId] },
        morlocksSaved: { kind: "number", value: 3 },
        hopeDamage3: { kind: "number", value: 2 },
      };
      // The environments earned so far, as the log adds them up.
      const earned: Readonly<Record<string, readonly string[]>> = {
        "morlock-siege": ["40191b"],
        "on-the-run": ["40191b"],
        juggernaut: ["40191b", "40192b"],
      };
      const valueOf = (nodeId: string, write: LogWrite): LogValue =>
        write.field === "environmentsEarned"
          ? { kind: "cardList", cardIds: earned[nodeId] as readonly CardId[] }
          : (saved[write.field] ?? write.value);
      const history = record.history.map((entry, index) => ({
        ...entry,
        logBefore: {
          ...entry.logBefore,
          shared: {
            ...entry.logBefore.shared,
            environmentsEarned: {
              kind: "cardList" as const,
              cardIds: (earned[record.history[index - 1]?.nodeId ?? ""] ?? []) as readonly CardId[],
            },
          },
        },
        steps: entry.steps.map((step) => ({
          ...step,
          writes: step.writes.map((write) => ({ ...write, value: valueOf(entry.nodeId, write) })),
        })),
      }));
      const changed = { ...record, history };
      await service.storage.put(changed);
      return changed;
    });
    expect(map().stage.setting).toBe("underground");
    expect(plateOf(map, "morlock-siege")).toContain("You saved 3 Morlocks");
    expect(plateOf(map, "morlock-siege")).toContain("You beat Arclight here");
    expect(plateOf(map, "juggernaut")).toContain(
      "Hope left here with 2 damage. Next issue it goes on her, or on a scheme as threat",
    );
    expect(plateOf(map, "on-the-run")).toMatch(
      /^(?!.*nothing to carry on).*is in the encounter deck for the rest of the campaign/,
    );
    expect(plateOf(map, "morlock-siege")).toContain("You earned Safehouse Established");
    expect(plateOf(map, "on-the-run")).not.toContain("You earned");
    expect(plateOf(map, "juggernaut")).toContain("You earned Geared Up for");
    // The last issue has none after it for its card to stay in.
    const won = await mapOf((service) => seedNextEvolRun(service, "finished"));
    expect(plateOf(won, "mister-sinister")).toContain("is in the encounter deck for the rest");
    expect(plateOf(won, "stryfe")).not.toContain("encounter deck");
    expect(plateOf(map, "mister-sinister")).toContain("The elevator goes down");
    expect(JSON.stringify(map("stryfe").plate)).not.toMatch(/stryfe|portal/i);
  }, 60_000);

  it("says an Overseer beaten guards no more missions, not that they are gone", async () => {
    const map = await mapOf(async (service) => {
      const record = await seedAoaRun(service, "afterIssue1");
      const changed = JSON.parse(
        JSON.stringify(record, (_key, value) =>
          value?.field === "overseerDefeated" ? { ...value, value: { kind: "flag", value: true } } : value,
        ),
      ) as typeof record;
      await service.storage.put(changed);
      return changed;
    });
    // The Prelate of the same name can still turn up in scenario 3 (FFG ruling, April 30, 2026).
    expect(plateOf(map, "unus")).toContain("You beat an Overseer, who will guard no more missions.");
  }, 60_000);

  it("says how each mission ended in the wrong timeline", async () => {
    const nodes = ["unus", "four-horsemen", "apocalypse", "dark-beast"];
    const said = async (missionsDefeated: boolean) => {
      const map = await mapOf((service) => seedAoaRun(service, "afterIssue4", { missionsDefeated }));
      expect(map().stage.setting).toBe("broken-time");
      expect(plateOf(map, "en-sabah-nur")).toContain("The machine is open");
      return nodes.map((node) => plateOf(map, node)).join("\n");
    };
    const won = await said(true);
    for (const line of [
      "liberated the Seattle Core",
      "got the survivors out",
      "sabotaged the Sea Wall",
      "found the lost mutants",
    ])
      expect(won).toContain(line);
    const lost = await said(false);
    for (const line of ["was not liberated", "still running", "still stands", "never found"])
      expect(lost).toContain(line);
    const early = await mapOf((service) => seedAoaRun(service, "afterIssue3"));
    expect(JSON.stringify(early("en-sabah-nur").plate)).not.toMatch(/sabah|cairo|pyramid/i);
  }, 120_000);

  it("keeps the case against the Board: evidence gained and secrets kept", async () => {
    const map = await mapOf((service) => seedAosRun(service, "afterIssue4"));
    expect(map().stage.setting).toBe("case-board");
    // The seeded board: 0, 3 and 2 secrets after issue 1, so one member is clean; 2, 1 and 3 after issue 4, so none is.
    expect(plateOf(map, "black-widow")).toContain("You gained an evidence card");
    expect(plateOf(map, "black-widow")).toContain("keeps 5 secrets");
    expect(plateOf(map, "thunderbolts")).toContain("keeps 6 secrets");
    expect(plateOf(map, "thunderbolts")).not.toContain("evidence");
    // The Board is only a sealed folder until the crew is sent before it.
    const early = await mapOf((service) => seedAosRun(service, "afterIssue3"));
    expect(JSON.stringify(early("baron-zemo").plate)).not.toMatch(/zemo|accus|board/i);
    for (const node of ["black-widow", "batroc", "modok", "thunderbolts"])
      expect(plateOf(early, node)).not.toMatch(/issue 5|zemo/i);
  }, 120_000);

  it("says what a S.H.I.E.L.D. win left in play, and which Board member turned, only where it happened", async () => {
    const secrets = (turned: boolean) => ({
      kind: "cardState",
      cards: {
        "50181a": { counters: { secret: 1 }, face: "50181a" },
        "50183a": { counters: { secret: turned ? 4 : 2 }, face: turned ? "50183b" : "50183a" },
      },
    });
    const left: Readonly<Record<string, unknown>> = {
      minionsAndSideSchemes: { kind: "number", value: 3 },
      rescuedCaptives: { kind: "number", value: 2 },
      adaptoidEnvironments: { kind: "cardList", cardIds: ["50109"] },
      survivingThunderbolts: { kind: "cardList", cardIds: ["50133"] },
      secrets1: secrets(false),
      secrets2: secrets(true),
      secrets3: secrets(true),
      secrets4: secrets(true),
    };
    const map = await mapOf(async (service) => {
      const record = await seedAosRun(service, "afterIssue4");
      // The same log in every place it is kept: each write, and the snapshot before each issue.
      const changed = JSON.parse(
        JSON.stringify(record, (key, value) => {
          if (value && typeof value === "object" && left[value.field]) return { ...value, value: left[value.field] };
          return value && left[key] ? left[key] : value;
        }),
      ) as typeof record;
      await service.storage.put(changed);
      return changed;
    });
    expect(plateOf(map, "black-widow")).toContain("places 3 threat on Alert Level");
    expect(plateOf(map, "black-widow")).not.toContain("turned against you");
    expect(plateOf(map, "batroc")).toContain("2 rescued captives were with you");
    expect(plateOf(map, "batroc")).toContain("Chief Tactical Officer turned against you");
    expect(plateOf(map, "modok")).toContain("Flying Upgrade was still in play, and will be back later");
    expect(plateOf(map, "modok")).not.toContain("turned against you");
    expect(plateOf(map, "thunderbolts")).toContain("Jolt got away");
    expect(plateOf(map, "thunderbolts")).not.toContain("turned against you");
  }, 120_000);

  it("counts the genre sets each of Mojo's episodes used, not all of them so far", async () => {
    const map = await mapOf((service) => seedMojoRun(service, "finished"));
    expect(map().stage.setting).toBe("on-air");
    expect(plateOf(map, "magog")).toContain("checked off 1 genre set here");
    expect(plateOf(map, "spiral")).toContain("checked off 3 genre sets here");
    expect(plateOf(map, "spiral")).toContain("Longshot was still in play, and can join you again");
    expect(plateOf(map, "spiral")).toContain("can come back into play");
  }, 120_000);

  it("remembers whose Creeping Corruption was overpowering at each place, and no name behind the last gate", async () => {
    // Issue 1: one hero's. Issue 2: nobody's.
    const answers = (node: string, field: string, said: readonly boolean[]) => (record: CampaignRecord) => ({
      ...record,
      history: record.history.map((entry) =>
        entry.nodeId !== node
          ? entry
          : {
              ...entry,
              steps: entry.steps.map((step) =>
                !step.instructionId.endsWith(".victory.overpowering")
                  ? step
                  : {
                      ...step,
                      writes: said.map((value, seat) => ({
                        field,
                        seatNumber: seat + 1,
                        mode: "set" as const,
                        value: { kind: "flag" as const, value },
                      })),
                    },
              ),
            },
      ),
    });
    const map = await mapOf(async (service) => {
      const record = await seedShadowlandRun(service, "afterIssue2");
      const first = answers("shadows-in-the-night", "overpowering1", [true, false])(record);
      const changed = answers("shadow-labyrinth", "overpowering2", [false, false])(first) as CampaignRecord;
      await service.storage.put(changed);
      return changed;
    });
    expect(map().stage.setting).toBe("hand-fortress");
    expect(plateOf(map, "shadows-in-the-night")).toMatch(/overpowered/);
    expect(plateOf(map, "shadow-labyrinth")).not.toMatch(/overpowered/);
    // Daredevil and Echo: his namesake among the villains left before the first game.
    expect(plateOf(map, "shadows-in-the-night")).toContain(
      "Daredevil is on your team, so the villain of that name is out.",
    );
    const early = await mapOf((service) => seedShadowlandRun(service, "afterIssue1"));
    expect(JSON.stringify(early("heart-of-shadow").plate)).not.toMatch(/heart|snakeroot|chamber/i);
  }, 120_000);
});

describe("Fear No Evil's map, where the players choose the order", () => {
  const lookOf = (map: Map, id: string) => map().stage.places.find((place) => place.id === id)?.look;
  const ids = (map: Map) => map().stage.places.map((place) => place.id);

  it("stands the team at its start with five cases to choose from, and the way to choose", async () => {
    const map = await mapOf((service) => seedFneRun(service, "fresh"));
    expect(map().stage).toMatchObject({ setting: "radar-city", anyOrder: true, here: -1 });
    expect(looks(map)).toEqual(["next", "next", "next", "next", "next", "sealed"]);
    expect(stops(map)).toEqual(["briefing"]);
    // Nothing played there yet, so no villain and no pages to read again.
    expect(JSON.stringify(map("protection-racket").plate)).not.toMatch(/#0|issue 0|Read again/i);
    expect(plateOf(map, "kingpin")).toContain("until all five cases are settled");
    // Nowhere to go back to yet, so his plate leads on instead.
    expect(stops(map, "kingpin")).toEqual(["briefing"]);
    expect(JSON.stringify([map("kingpin").plate.title, map("kingpin").plate.lines])).not.toMatch(/kingpin|fisk/i);
  }, 120_000);

  it("follows the order they went in, with the marks against the cases still open", async () => {
    const map = await mapOf((service) => seedFneRun(service, "afterIssue3"));
    expect(ids(map).slice(0, 3)).toEqual(["art-museum-heist", "the-getaway", "protection-racket"]);
    expect(ids(map).at(-1)).toBe("kingpin");
    expect(map().stage.here).toBe(2);
    expect(looks(map)).toEqual(["won", "won", "won", "next", "next", "sealed"]);
    expect(JSON.stringify(map("protection-racket").plate)).toMatch(/Electro.*Briefing/);
    expect(plateOf(map, "protection-racket")).toContain("may search for a support");
    expect(plateOf(map, "the-raft-breakout")).toContain("2 marks against it. At 3 it fails");
  }, 120_000);

  it("says a case failed without a game and what that costs, and opens the Kingpin all the same", async () => {
    const map = await mapOf((service) => seedFneRun(service, "beforeFinale"));
    expect(["the-raft-breakout", "stop-the-presses", "kingpin"].map((id) => lookOf(map, id))).toEqual([
      "failed",
      "failed",
      "next",
    ]);
    expect(plateOf(map, "the-raft-breakout")).toContain("escaped prisoners join every encounter deck");
    // No game was played there: nothing happened to look back at.
    expect(stops(map, "the-raft-breakout")).toEqual(["crew"]);
    expect(plateOf(map, "kingpin")).toContain("Only Wilson Fisk is left");
    const won = await mapOf((service) => seedFneRun(service, "finished"));
    expect(lookOf(won, "kingpin")).toBe("won");
  }, 120_000);

  it("says what the Briefing does to the last case left, and shows its marks", async () => {
    const map = await mapOf(async (service) => {
      const record = await seedFneRun(service, "afterIssue3");
      const position = {
        ...record.position,
        resolved: { ...record.position.resolved, "stop-the-presses": "completed" as const },
        progress: { ...record.position.progress, "the-raft-breakout": 1 },
      };
      const changed = { ...record, position };
      await service.storage.put(changed);
      return changed;
    });
    expect(map("the-raft-breakout").plate.kicker).toContain("1 of 3 marks");
    expect(plateOf(map, "the-raft-breakout")).toContain("marks the last open case twice");
    expect(plateOf(map, "the-raft-breakout")).not.toContain("get ready to play");
  }, 120_000);

  it("makes the other cases wait once one is chosen", async () => {
    const map = await mapOf(async (service) => {
      const record = await seedFneRun(service, "afterIssue1");
      const settle = async (answers: readonly CampaignChoiceAnswer[]): Promise<CampaignRecord> => {
        const step = await service.compose(record, answers);
        if (step.kind === "done") return step.record;
        const { instructionId, slot, seatNumber, options, count } = step.choice;
        return settle([...answers, { instructionId, slot, seatNumber, picked: options.slice(0, count) }]);
      };
      return settle([]);
    });
    expect(looks(map)).toEqual(["won", "next", "later", "later", "later", "sealed"]);
    const waiting = map().stage.places[2]!.id;
    expect(plateOf(map, waiting)).toContain("This one waits");
    expect(stops(map, waiting)).toEqual(["crew"]);
  }, 120_000);

  it("keeps the team at a case they lost, still to be chosen, with who waits there", async () => {
    const map = await mapOf((service) => seedFneRun(service, "lostIssue3"));
    expect(map().stage.here).toBe(2);
    expect(looks(map)).toEqual(["won", "won", "next", "next", "next", "sealed"]);
    expect(map().plate.kicker).toBe("Electro · Can be next");
    expect(plateOf(map, "protection-racket")).toContain("You have lost here once.");
    expect(stops(map)).toEqual(["briefing"]);
  }, 120_000);

  it("numbers the cases by the order taken, but not one nobody went to", async () => {
    const map = await mapOf((service) => seedFneRun(service, "kingpinOpen"));
    const number = (id: string) => map().stage.places.find((place) => place.id === id)?.number;
    expect(["stop-the-presses", "the-raft-breakout", "protection-racket"].map(number)).toEqual([1, 2, 3]);
    expect(number("art-museum-heist")).toBeNull();
    expect(map("art-museum-heist").plate.kicker).toBe("Failed");
    expect(plateOf(map, "art-museum-heist")).toContain("lost for good");
    // The Kingpin is next, before any Briefing: the team is still where they last won.
    expect(map().stage.places[map().stage.here]?.id).toBe("the-getaway");
    expect(lookOf(map, "kingpin")).toBe("next");
    expect(map("kingpin").plate.kicker).toContain("Issue 6");
  }, 120_000);

  it("passes its numbers in order, where a case lost early failed later", async () => {
    const map = await mapOf(async (service) => {
      const record = await seedFneRun(service, "lostIssue3");
      // Lost the racket first of all; it failed on its marks between the two wins.
      const [museum, getaway, racket] = record.history;
      const { "art-museum-heist": first, "the-getaway": last } = record.position.resolved;
      const resolved = { "art-museum-heist": first!, "protection-racket": "failed" as const, "the-getaway": last! };
      const changed = { ...record, history: [racket!, museum!, getaway!], position: { ...record.position, resolved } };
      await service.storage.put(changed);
      return changed;
    });
    expect(
      map()
        .stage.places.slice(0, 3)
        .map((place) => place.number),
    ).toEqual([1, 2, 3]);
    expect(map().stage.places[map().stage.here]?.id).toBe("the-getaway");
  }, 120_000);

  it("says a case was won before the Kingpin turned it, and drops what that win brought", async () => {
    const map = await mapOf((service) => seedFneRun(service, "lostToKingpin"));
    const turned = map().stage.places.filter((place) => plateOf(map, place.id).includes("You won here"));
    expect(turned.map((place) => place.look)).toEqual(["failed"]);
    expect(turned[0]!.id).toBe("art-museum-heist");
    expect(plateOf(map, "art-museum-heist")).toContain("stunned or confused");
    expect(plateOf(map, "art-museum-heist")).not.toContain("tough");
    expect(plateOf(map, "the-getaway")).toContain("may search for an upgrade");
    // He is still there, and so is the team.
    expect(lookOf(map, "kingpin")).toBe("next");
    expect(map().stage.places[map().stage.here]?.id).toBe("kingpin");
    expect(plateOf(map, "kingpin")).toContain("You have lost here once.");
  }, 120_000);

  it("ends a run lost to the Kingpin at his place, with nothing more to play", async () => {
    const map = await mapOf(async (service) => {
      const record = await seedFneRun(service, "lostToKingpin");
      const changed = { ...record, status: "lost" as const };
      await service.storage.put(changed);
      return changed;
    });
    expect(lookOf(map, "kingpin")).toBe("lost");
    expect(map().plate.actions.some((action) => action.type === "briefing")).toBe(false);
  }, 120_000);
});
