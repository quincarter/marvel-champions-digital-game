/** Every line the recap lists over a played run of each box, with its reason, its issue and its Spanish. */
import { describe, expect, it } from "vitest";
import { CAMPAIGNS } from "@mc/cards";
import type { CampaignDefinition } from "@mc/engine";
import { CampaignService } from "../campaign/campaign-service.js";
import {
  seedAoaRun,
  seedAosRun,
  seedDesignRun,
  seedFinishedRun,
  seedGmwRun,
  seedMojoRun,
  seedMtsRun,
  seedMutGenCaptiveRun,
  seedNextEvolRun,
  seedShadowlandRun,
  seedSmRun,
} from "../campaign/dev-fixtures.js";
import { storyFor } from "../campaign/story.js";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { MemoryCampaignStorage, type CampaignRecord } from "../engine/campaign-storage.js";
import { campaignDossierLog, fieldMattersWhen, type DossierLog } from "./campaign-dossier-model.js";
import { unlistedFieldIds } from "./campaign-log-deltas.js";
import { campaignRecapOf, type RecapRow } from "./campaign-recap-model.js";
import { FIELD_SHORT_LABEL } from "./campaign-run-model.js";
import { FIELD_LABELS_ES, recapWordsEs } from "./campaign-recap-es.js";

const byId = new Map(POOL_CARDS.map((card) => [card.id as string, card]));
const nameOf = (id: string): string => byId.get(id)?.name ?? id;

type Seed = (service: CampaignService) => Promise<CampaignRecord>;

async function runOf(
  seed: Seed,
): Promise<{ readonly record: CampaignRecord; readonly definition: CampaignDefinition }> {
  const service = new CampaignService({
    storage: new MemoryCampaignStorage(),
    campaignDeps: { pool: Object.fromEntries(byId) },
    engineDeps: POOL_DEPS,
  });
  const record = await seed(service);
  return { record, definition: service.definitionFor(record) };
}

async function dossierLogOf(seed: Seed): Promise<DossierLog> {
  const { record, definition } = await runOf(seed);
  return campaignDossierLog(record, definition, nameOf, nameOf);
}

async function played(seed: Seed): Promise<Map<string, readonly RecapRow[]>> {
  const { record, definition } = await runOf(seed);
  const poolCopy = storyFor(record.campaignId as string)?.poolCopy;
  return new Map(
    definition.graph.nodes.map((node) => [
      node.id,
      campaignRecapOf(record, definition, node.id, {
        cardName: nameOf,
        heroName: nameOf,
        cardType: (id) => byId.get(id)?.type,
        cardTypeByName: (name) => POOL_CARDS.find((card) => card.name === name),
        ...(poolCopy ? { poolCopy } : {}),
      }),
    ]),
  );
}

const BOXES: readonly (readonly [string, (service: CampaignService) => Promise<CampaignRecord>])[] = [
  ["The Rise of Red Skull", (service) => seedDesignRun(service, "afterIssue3")],
  ["The Galaxy's Most Wanted", (service) => seedGmwRun(service, "afterIssue4")],
  ["The Mad Titan's Shadow", (service) => seedMtsRun(service, "beforeFinale")],
  ["Sinister Motives", (service) => seedSmRun(service, "afterIssue4")],
  ["MojoMania", (service) => seedMojoRun(service, "finished")],
  ["NeXt Evolution", (service) => seedNextEvolRun(service, "finished")],
  ["Age of Apocalypse", (service) => seedAoaRun(service, "finished")],
  ["Agents of S.H.I.E.L.D.", (service) => seedAosRun(service, "finished")],
  ["Mutant Genesis", (service) => seedMutGenCaptiveRun(service)],
  ["Fear No Evil", (service) => seedFinishedRun(service, "fne")],
  ["Shadowland", (service) => seedShadowlandRun(service)],
];

describe("the recap of every box", () => {
  it.each(BOXES)("%s: no note of ours as a reason, no raw id, and Spanish for our own words", async (_name, seed) => {
    const rows = [...(await played(seed)).values()].flat();
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.why).not.toMatch(/^\(/);
      expect(row.headline).not.toMatch(/\w\.\w+\.|: $|Struck/);
      // "+ Card, Card" is only names.
      if (!row.headline.startsWith("+ ") && !row.headline.startsWith("Reputation "))
        expect(recapWordsEs(row.headline)).not.toBe(row.headline);
      expect(row.why).not.toMatch(/^…/);
      // What is quoted from the rulebook names its issue; the rest is ours.
      if (row.next !== null && !/^(Issue #|Every later issue: )/.test(row.next))
        expect(recapWordsEs(row.next)).not.toBe(row.next);
    }
  });

  it("has Spanish for every field a victory can log, by the name its headline uses", () => {
    // Named by their own words, not by the field (`campaign-write-words.ts`).
    const worded =
      /^(result|secrets|sideScheme|modularSets|missions|overseers|marauders|morlocks|hopeDamage|environments)/;
    for (const definition of Object.values(CAMPAIGNS)) {
      const unlisted = unlistedFieldIds(definition);
      const written = JSON.stringify([definition.everyNodeVictory, definition.graph.nodes.map((node) => node.victory)]);
      const labels = definition.logFields
        .filter(({ id }) => !unlisted.has(id) && !worded.test(id) && written.includes(`"field":"${id}"`))
        .map((field) => FIELD_SHORT_LABEL[field.id] ?? field.label.toLowerCase());
      expect(labels.filter((label) => !(label in FIELD_LABELS_ES) && recapWordsEs(label) === label)).toEqual([]);
    }
    const notes = Object.values(CAMPAIGNS).flatMap(({ logFields }) =>
      logFields.map((field) => fieldMattersWhen(field.id)),
    );
    expect(notes.filter((note) => note !== null && recapWordsEs(note) === note)).toEqual([]);
    expect(recapWordsEs("Checked off: Daredevil, Elektra. Removed from the campaign; never drawn again.")).toBe(
      "Tachado: Daredevil, Elektra. Retirado de la campaña; no vuelve a salir.",
    );
    const printed = "Between scenarios, players can spend the units recorded in their campaign log.";
    expect(recapWordsEs(printed)).toBe(printed);
    expect(recapWordsEs("+1 headhunter defeated?")).toBe("+1 Cazarrecompensas derrotado");
  });

  it("each box's own pool copy, which the Dossier shows, has its Spanish", () => {
    const copies = Object.keys(CAMPAIGNS).flatMap((id) => Object.values(storyFor(id)?.poolCopy ?? {}));
    expect(copies.length).toBeGreaterThan(0);
    const words = copies
      .flatMap((copy) => [copy.destination, copy.source, copy.stillInPlayFor ?? copy.source])
      .map((text) => text.replaceAll("{firstPlayer}", "Spectrum"));
    expect(words.filter((text) => recapWordsEs(text) === text)).toEqual([]);
  });

  it.each(BOXES)("%s: the Dossier's log has the same Spanish", async (_name, seed) => {
    const log = await dossierLogOf(seed);
    const ours = [
      ...log.sections.flatMap((section) => [
        section.outcomeLabel,
        ...section.entries.flatMap((entry) => [
          // "+ Card, Card" is only names.
          ...(entry.headline.startsWith("+ ") ? [] : [entry.headline]),
          // A line with no words of its own quotes the rulebook.
          ...(entry.detail === "" || entry.detail === entry.source?.text ? [] : [entry.detail]),
        ]),
      ]),
      ...log.inForce.flatMap((row) => [row.label, row.note]),
    ];
    expect(ours.length).toBeGreaterThan(0);
    expect(ours.filter((text) => recapWordsEs(text) === text)).toEqual([]);
  });

  it("lists the reputation track every Sinister Motives issue moves", async () => {
    const rows = (await played((service) => seedSmRun(service, "afterIssue1"))).get("sandman")!;
    expect(rows.find((row) => row.headline.includes("reputation"))?.count?.value).toBeGreaterThan(0);
  });

  it("names a pool card's own issue, and Shadowland's price from its own book", async () => {
    const titan = (await played((service) => seedMtsRun(service, "beforeFinale"))).get("ebony-maw")!;
    expect(titan.find((row) => row.headline.startsWith("Cosmo"))?.next).toMatch(/^Issue #3: In play/);
    const shadow = (await played((service) => seedShadowlandRun(service))).get("shadows-in-the-night")!;
    expect(shadow.find((row) => row.headline.includes("recorded"))?.next).toContain("Creeping Corruption");
    expect(shadow.find((row) => row.headline.includes("Elektra"))?.tone).toBe("plain");
  });

  it("logs Nebula's Ship with no evasion counters as the bad result it is", async () => {
    const rows = (await played((service) => seedGmwRun(service, "afterIssue4"))).get("nebula")!;
    expect(rows.find((row) => row.headline === "0 evasion counters")?.tone).toBe("harm");
  });
});
