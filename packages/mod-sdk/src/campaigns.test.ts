import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { CORE_STARTER_DECKS, PLAYABLE_CARDS, type PackManifest } from "@mc/content";
import {
  applyCampaignResult,
  createCampaignLog,
  resolveBetweenGames,
  startGameFromLog,
  type CampaignGameResult,
} from "@mc/engine";
import { assemblePack, buildPack, loadPackSource } from "./build.js";
import { fakeWebp } from "./fixtures/load.js";
import { PLAYABLE_DEPS } from "@mc/cards";
import type { PackCampaign } from "./campaigns.js";
import { SUPPORTED_DSL_FEATURES, campaignDefinitionsOf, dslFeatures } from "./features.js";
import {
  campaignDepsWithPacks,
  gameDepsWithPack,
  packCampaignDefinitionOf,
  packCampaignDefinitions,
  packCampaignRecords,
} from "./game.js";
import { playCampaign, smokeTestCampaign, smokeTestPack } from "./smoke.js";
import { readPackInput, validatePack, type PackInput } from "./validate.js";

/**
 * Pack campaigns (docs/custom-content-packs.md Â§11.10) on the sample scenario pack's "Clockwork Crisis": built and
 * validated, each rule of validation broken one at a time, the features it declares, the seams a client lists it by,
 * and a headless run through the real campaign runner.
 */
const SAMPLE_DIR = fileURLToPath(new URL("../../../content-packs/sample-scenario", import.meta.url));
const CAMPAIGN = "sample-scenario-crisis";

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });

let outDir: string;
let pack: PackInput;
beforeAll(async () => {
  outDir = mkdtempSync(join(tmpdir(), "mc-sample-campaign-"));
  await buildPack(SAMPLE_DIR, outDir);
  const manifest = JSON.parse(readFileSync(join(outDir, "pack.json"), "utf8")) as PackManifest;
  const files = new Map<string, Uint8Array>();
  for (const full of walk(outDir)) {
    const path = relative(outDir, full).split(sep).join("/");
    if (!["pack.json", "preview.json", "thumb.webp"].includes(path) && !path.endsWith(".zip"))
      files.set(path, new Uint8Array(readFileSync(full)));
  }
  pack = readPackInput(manifest, files);
});
afterAll(() => rmSync(outDir, { recursive: true, force: true }));

/** The pack with its campaign changed (`campaigns[0]`) or replaced; hash and size issues are filtered out. */
function issuesWith(change: (campaign: any, copy: { scenarios: any[] }) => void, extra: object = {}): string {
  const campaigns = structuredClone(pack.campaigns ?? []) as any[];
  const scenarios = structuredClone(pack.scenarios ?? []) as any[];
  change(campaigns[0], { scenarios });
  const input = { ...pack, campaigns, scenarios, ...extra } as unknown as PackInput;
  return validatePack(input)
    .filter(
      (issue) =>
        !/sha256|size is|listed in pack.json|not listed|totalBytes|dslFeatures/.test(issue.message + issue.path),
    )
    .map((issue) => `${issue.path}: ${issue.message}`)
    .join("\n");
}

describe("the sample pack's campaign", () => {
  it("builds, validates and lists as a pack campaign with its content record and story", () => {
    expect(validatePack(pack)).toEqual([]);
    expect(pack.manifest.contents.campaigns).toBe("data/campaigns.json");
    const [campaign] = packCampaignRecords([pack]);
    expect(campaign?.id).toBe(CAMPAIGN);
    expect(campaign?.name).toBe("Clockwork Crisis");
    expect(campaign?.record.scenarioIds).toEqual(["sample-scenario-clockwork", "rhino"]);
    expect(campaign?.story?.issues?.map((issue) => issue.nodeId)).toEqual(["clockmaker", "street-fight"]);
    expect(packCampaignDefinitionOf([pack], CAMPAIGN)?.campaignId).toBe(CAMPAIGN);
    expect(packCampaignDefinitionOf([pack], "nope")).toBeUndefined();
    expect(Object.keys(packCampaignDefinitions([pack]))).toEqual([CAMPAIGN]);
  });

  it("declares the features its instructions use, all ones this game version has", () => {
    const declared = pack.manifest.requires.dslFeatures;
    expect(declared).toContain("campaign:setField");
    expect(declared).toContain("campaign:addToField");
    expect(declared).toContain("campaign-graph:linear");
    expect(declared).toContain("campaign-field:flag");
    expect(declared).toContain("campaign-window:afterScenarioSetup");
    expect(declared).toContain("expr:campaignLog");
    expect(
      dslFeatures(pack.abilities, campaignDefinitionsOf(pack.campaigns), { campaigns: pack.campaigns ?? [] }),
    ).toEqual(declared);
    for (const feature of declared) expect(SUPPORTED_DSL_FEATURES, feature).toContain(feature);
    // The abilities alone no longer account for them: a manifest that left the campaign out is refused.
    const stale = structuredClone(pack.manifest) as any;
    stale.requires.dslFeatures = [...dslFeatures(pack.abilities)];
    expect(validatePack({ ...pack, manifest: stale }).map((issue) => issue.message)).toContainEqual(
      expect.stringMatching(/must list exactly the features/),
    );
  });

  it("hands the client the campaign runner's card pool with the pack's cards added", () => {
    const deps = campaignDepsWithPacks(PLAYABLE_CARDS, [pack]);
    expect((deps.pool as readonly unknown[]).length).toBe(PLAYABLE_CARDS.length + pack.cards.length);
  });

  it("writes the log between games and freezes it into the next game's input, where its setup reads it", () => {
    const definition = packCampaignDefinitionOf([pack], CAMPAIGN)!;
    const deps = campaignDepsWithPacks(PLAYABLE_CARDS, [pack]);
    const starter = CORE_STARTER_DECKS.find((deck) => String(deck.id) === "core-spider-man-justice")!;
    const settle = <T>(run: () => { kind: string; value?: T }): T => {
      const result = run();
      if (result.kind !== "done") throw new Error("the runner asked a question");
      return result.value as T;
    };
    let log = createCampaignLog(definition, {
      id: "t",
      seats: [
        {
          seatNumber: 1,
          identityCardId: starter.identityCardId,
          deck: { identityCardId: starter.identityCardId, aspects: starter.aspects, cards: starter.cards },
        },
      ],
      modes: { campaign: { campaignId: definition.campaignId } },
      poolVersion: "t",
      seed: 7,
    });
    const first = settle(() => resolveBetweenGames(definition, log, deps, log.modes, []));
    expect(startGameFromLog(definition, first).input.instructions).toEqual([]);
    const won: CampaignGameResult = {
      nodeId: "clockmaker",
      outcome: "won",
      records: [],
      removedFromCampaign: [],
      logWrites: [],
      expiringGrants: [],
    };
    log = settle(() => applyCampaignResult(definition, first, won, { at: 1 }, deps, []));
    expect(log.shared.cogs).toMatchObject({ kind: "number", value: 1 });
    expect(log.shared.stopped).toMatchObject({ kind: "flag", value: true });
    const second = startGameFromLog(
      definition,
      settle(() => resolveBetweenGames(definition, log, deps, log.modes, [])),
    );
    expect(second.nodeId).toBe("street-fight");
    expect(second.input.log.shared.cogs).toMatchObject({ value: 1 });
    expect(second.input.instructions.map((i) => i.instructionId)).toEqual(["crisis.s2.setup.cogs"]);
  });

  it("plays headlessly through the real campaign runner: every node, to an outcome, with log fields written", () => {
    // Only the campaign's games: sample-scenario.test.ts plays the pack's scenario and modular set.
    const [campaign] = packCampaignRecords([pack]);
    const result = smokeTestCampaign(pack, campaign!, gameDepsWithPack(PLAYABLE_DEPS, pack), { games: 2 });
    const played = result.games.filter((game) => game.campaign === CAMPAIGN);
    expect(played.filter((game) => !game.ok).map((game) => game.error)).toEqual([]);
    expect(new Set(played.map((game) => game.node))).toEqual(new Set(["clockmaker", "street-fight"]));
    expect(played.every((game) => game.outcome !== undefined)).toBe(true);
    expect(played).toHaveLength(result.games.length);
  });
});

describe("validatePack: campaigns", () => {
  it("is clean as it is", () => {
    expect(issuesWith(() => {})).toBe("");
  });

  it("holds the id rules: the pack's prefix, not a base campaign, one per campaign, definition and version agreeing", () => {
    expect(issuesWith((c) => (c.id = "other-crisis"))).toMatch(/campaign id must be "sample-scenario-<name>"/);
    expect(issuesWith((c) => (c.id = "sample-scenario-"))).toMatch(/campaign id must be/);
    expect(issuesWith((c) => (c.definition.campaignId = "sample-scenario-else"))).toMatch(
      /definition.campaignId must equal/,
    );
    expect(issuesWith((c) => (c.version = "2"))).toMatch(/definition.version must equal/);
    expect(issuesWith((c) => (c.name = ""))).toMatch(/name must be a non-empty string/);
    const twice = issuesWith(() => {}, { campaigns: [...(pack.campaigns ?? []), ...(pack.campaigns ?? [])] });
    expect(twice).toMatch(/used by two campaigns/);
  });

  it("refuses a base campaign's id", () => {
    const campaigns = [{ ...(pack.campaigns?.[0] as object), id: "trors" }];
    const issues = validatePack({ ...pack, campaigns } as unknown as PackInput).map((issue) => issue.message);
    expect(issues.join("\n")).toMatch(/base-game campaign id/);
  });

  it("holds every instruction, log field and node id unique", () => {
    expect(issuesWith((c) => c.definition.logFields.push({ ...c.definition.logFields[0] }))).toMatch(
      /log field id "cogs" is used twice/,
    );
    expect(
      issuesWith((c) => (c.definition.graph.nodes[1].victory[0].id = c.definition.graph.nodes[0].victory[0].id)),
    ).toMatch(/is used twice/);
    expect(issuesWith((c) => (c.definition.graph.nodes[1].id = "clockmaker"))).toMatch(
      /node id "clockmaker" is used twice/,
    );
  });

  it("holds every field an instruction reads or writes to be declared", () => {
    expect(issuesWith((c) => (c.definition.graph.nodes[1].victory[0].step.ops[0].field = "nope"))).toMatch(
      /reads or writes log field "nope", which is not declared/,
    );
    expect(issuesWith((c) => (c.definition.graph.nodes[1].setup[0].step.effects[0].condition.field = "nope"))).toMatch(
      /log field "nope"/,
    );
  });

  it("resolves conditional instruction keys and fixed scenarios (pack, base or required pack)", () => {
    expect(
      issuesWith((c) => {
        c.definition.conditionalInstructions = { wrong: { ...c.definition.graph.nodes[1].victory[0] } };
      }),
    ).toMatch(/conditionalInstructions key "wrong"/);
    expect(
      issuesWith((c) => {
        c.definition.graph.nodes[1].scenario.scenarioId = "no-such-scenario";
        c.record.scenarioIds[1] = "no-such-scenario";
      }),
    ).toMatch(/scenario "no-such-scenario" is not a scenario the game has/);
    const required = pack.scenarios?.[0] as any;
    const borrowed = issuesWithRequired(
      (c) => {
        c.definition.graph.nodes[1].scenario.scenarioId = "friend-scenario";
        c.record.scenarioIds[1] = "friend-scenario";
      },
      [{ ...required, id: "friend-scenario" }],
    );
    expect(borrowed).toBe("");
  });

  it("checks every in-game effect with the DSL's validator", () => {
    expect(
      issuesWith((c) =>
        c.definition.graph.nodes[1].setup[0].step.effects.push({ kind: "dealDamage", target: undefined }),
      ),
    ).toMatch(/instruction "crisis.s2.setup.cogs"/);
    expect(issuesWith((c) => (c.definition.graph.nodes[1].scenarioRuleSpecs = [{ kind: "noSuchRule" }]))).not.toBe("");
    expect(issuesWith((c) => (c.definition.graph.nodes[1].scenarioRuleSpecs = "x"))).toMatch(
      /scenarioRuleSpecs must be a list/,
    );
  });

  it("holds the content record to the definition", () => {
    expect(issuesWith((c) => (c.record.scenarioIds = ["rhino"]))).toMatch(/record.scenarioIds must list the nodes'/);
    expect(issuesWith((c) => (c.record.campaignSetIds = ["sample-scenario-nope"]))).toMatch(
      /"sample-scenario-nope" is not an encounter set of this pack/,
    );
    expect(issuesWith((c) => (c.record.campaignSetIds = ["standard"]))).toMatch(/is a base-game set/);
    expect(
      issuesWith((c) => {
        c.definition.graph.nodes[0].victory[0].step = {
          kind: "betweenGames",
          ops: [
            {
              kind: "choose",
              slot: "x",
              chooser: "group",
              from: { kind: "campaignSet", encounterSetId: "sample-scenario-gears" },
            },
          ],
        };
      }),
    ).toMatch(/draws from "sample-scenario-gears", which is not in record.campaignSetIds/);
  });

  it("is plain JSON", () => {
    expect(
      issuesWith((c) => {
        c.definition.logFields[0].label = undefined;
        c.definition.logFields[0].type.min = Number.NaN;
      }),
    ).toMatch(/must be plain JSON/);
  });

  it("checks the story's node ids and speakers, and the art's file", () => {
    expect(issuesWith((c) => (c.story.issues[0].nodeId = "nowhere"))).toMatch(/names node "nowhere"/);
    expect(issuesWith((c) => c.story.issues.push({ ...c.story.issues[0] }))).toMatch(/two issues for node/);
    expect(issuesWith((c) => (c.story.issues[0].briefing.speaker = { kind: "hero" }))).toMatch(
      /narrator \| villain \| npc/,
    );
    expect(issuesWith((c) => (c.story.blurb = ""))).toMatch(/story.blurb/);
    expect(issuesWith((c) => (c.art = { cover: "art/cover.webp" }))).toMatch(/not a listed file/);
    expect(issuesWith((c) => (c.art = { cover: "../x.webp" }))).toMatch(/art must be/);
  });

  it("checks the pictures the campaign gives away", () => {
    const extra = { file: "art/x.webp", title: "X", at: { after: 1 } };
    const withExtra = (change: object): string => issuesWith((c) => (c.art = { extras: [{ ...extra, ...change }] }));
    expect(withExtra({})).toMatch(/extras\[0\] file "art\/x.webp" is not a listed file/);
    expect(withExtra({})).not.toMatch(/\.at|title|translations/);
    expect(withExtra({ at: { after: 99 } })).toMatch(/at.after must be an issue number/);
    expect(withExtra({ at: { before: 1 } })).toMatch(/at must be { after: N } or { end: true }/);
    expect(withExtra({ at: { end: true } })).not.toMatch(/\.at/);
    expect(withExtra({ title: "" })).toMatch(/title must be text/);
    expect(withExtra({ translations: { xx: { title: "X" } } })).toMatch(/translations must be/);
    expect(issuesWith((c) => (c.art = { extras: [extra, extra] }))).toMatch(/is listed twice/);
  });

  describe("story.translations (#1275)", () => {
    const translate = (c: any, es: unknown): void => {
      c.story.translations = { es };
    };
    const nodeId = (c: any): string => c.story.issues[0].nodeId;

    it("accepts a translation of every story field, each optional", () => {
      expect(
        issuesWith((c) =>
          translate(c, {
            tagline: "Una historia en dos números",
            blurb: "Una historia.",
            rosterBanner: "Firma la plantilla.",
            issues: [
              {
                nodeId: nodeId(c),
                title: "NÃºmero uno",
                villain: "Rhino",
                blurb: "Empieza.",
                briefing: { speaker: { kind: "npc", name: "Narradora" }, text: "Vamos." },
                aftermath: { speaker: { kind: "narrator" }, text: "Hecho." },
                rewindTaunt: "Otra vez.",
              },
            ],
            finale: { headline: "Fin", heroLines: ["Bien hecho."] },
          }),
        ),
      ).toBe("");
      expect(issuesWith((c) => translate(c, { issues: [{ nodeId: nodeId(c), title: "Solo el tÃ­tulo" }] }))).toBe("");
    });

    it("checks the language, the fields and the node ids", () => {
      expect(issuesWith((c) => (c.story.translations = { fr: { blurb: "x" } }))).toMatch(/"fr" is not a language/);
      expect(issuesWith((c) => (c.story.translations = { en: { blurb: "x" } }))).toMatch(/"en" is not a language/);
      expect(issuesWith((c) => (c.story.translations = {}))).toMatch(/story.translations must be/);
      expect(issuesWith((c) => translate(c, { blurb: "" }))).toMatch(/translations.es.blurb must be text/);
      expect(issuesWith((c) => translate(c, { comic: [] }))).toMatch(/"comic" is not a story field/);
      expect(issuesWith((c) => translate(c, { issues: [{ nodeId: "nowhere", title: "x" }] }))).toMatch(
        /names node "nowhere"/,
      );
      expect(issuesWith((c) => translate(c, { issues: [{ nodeId: nodeId(c) }, { nodeId: nodeId(c) }] }))).toMatch(
        /two issues for node/,
      );
      expect(issuesWith((c) => translate(c, { issues: [{ nodeId: 1, title: "x" }] }))).toMatch(/needs a nodeId/);
      expect(issuesWith((c) => translate(c, { tagline: "" }))).toMatch(/translations.es.tagline must be text/);
      // A misspelled field would be read past without a word, so it is named.
      expect(issuesWith((c) => translate(c, { issues: [{ nodeId: nodeId(c), titel: "x" }] }))).toMatch(
        /"titel" is not an issue field/,
      );
      expect(issuesWith((c) => translate(c, { finale: { headine: "Fin" } }))).toMatch(
        /"headine" is not a finale field/,
      );
      // The English issue's id is the exact node id too, as the client matches it.
      expect(issuesWith((c) => (c.story.issues[0].nodeId = 1))).toMatch(/every story issue needs a nodeId/);
      expect(issuesWith((c) => translate(c, { issues: [{ nodeId: nodeId(c), villain: "" }] }))).toMatch(
        /villain must be text/,
      );
      expect(
        issuesWith((c) =>
          translate(c, { issues: [{ nodeId: nodeId(c), briefing: { speaker: { kind: "hero" }, text: "x" } }] }),
        ),
      ).toMatch(/briefing must be \{ speaker/);
      expect(issuesWith((c) => translate(c, { finale: { heroLines: [] } }))).toMatch(/translations.es.finale must be/);
      // A node with no English issue has nothing to translate (the game would read its plain wording, in English).
      expect(
        issuesWith((c) => {
          translate(c, { issues: [{ nodeId: c.story.issues[1].nodeId, title: "Dos" }] });
          c.story.issues = [c.story.issues[0]];
        }),
      ).toMatch(/has no English issue in story.issues/);
      expect(
        issuesWith((c) => {
          translate(c, { finale: { headline: "Fin" } });
          delete c.story.finale;
        }),
      ).toMatch(/finale has no English story.finale to translate/);
    });

    it("is a feature of its own that this game version has", () => {
      const features = dslFeatures({}, [], { campaigns: [{ story: { blurb: "x", translations: { es: {} } } }] });
      expect(features).toEqual(["campaign-story:translations"]);
      expect(SUPPORTED_DSL_FEATURES).toContain("campaign-story:translations");
    });
  });

  describe("story.comic (#1227)", () => {
    const PAGES = ["art/pages/01-a.webp", "art/pages/02-b.webp", "art/pages/03-c.webp"];
    const SIZE = { width: 1200, height: 1800 };
    /** The pack with `paths` added as real WebP headers of `SIZE`, listed in its manifest. */
    const withPages = (paths: readonly string[], size = SIZE): Partial<PackInput> => {
      const files = new Map(pack.files);
      for (const path of paths) files.set(path, fakeWebp(size.width, size.height));
      return {
        files,
        manifest: {
          ...pack.manifest,
          files: [...pack.manifest.files, ...paths.map((path) => ({ path, bytes: 64, sha256: "0".repeat(64) }))],
        },
      };
    };
    const comicIssues = (comic: unknown, extra: Partial<PackInput> = withPages(PAGES)): string =>
      issuesWith((c) => (c.story.comic = comic), extra)
        .split("\n")
        .filter((line) => /story\.comic/.test(line))
        .join("\n");
    const page = (file: string, extra: object = {}) => ({ file, ...SIZE, ...extra });

    it("accepts pages grouped before an issue, after one and at the end, with credits", () => {
      expect(
        comicIssues([
          { at: { before: 1 }, pages: [page(PAGES[0]!, { credit: "Fantastic Four (Marvel, 1961) #1" })] },
          { at: { after: 2 }, pages: [page(PAGES[1]!)] },
          { at: { end: true }, pages: [page(PAGES[2]!)] },
        ]),
      ).toBe("");
    });

    it("rejects an issue number outside the graph, an unknown point and an empty group", () => {
      const one = [page(PAGES[0]!)];
      expect(comicIssues([{ at: { before: 0 }, pages: one }])).toMatch(/at\.before must be an issue number/);
      expect(comicIssues([{ at: { after: 3 }, pages: one }])).toMatch(/at\.after must be an issue number/);
      expect(comicIssues([{ at: { before: 1.5 }, pages: one }])).toMatch(/at\.before must be/);
      expect(comicIssues([{ at: { during: 1 }, pages: one }])).toMatch(/at must be/);
      expect(comicIssues([{ at: { end: false }, pages: one }])).toMatch(/at\.end must be true/);
      expect(comicIssues([{ at: { end: true }, pages: [] }])).toMatch(/pages must be a non-empty list/);
      expect(comicIssues([])).toMatch(/story\.comic must be a non-empty list/);
    });

    it("rejects a page that is not a listed WebP, is listed twice or has a blank credit", () => {
      const end = (file: object) => [{ at: { end: true }, pages: [file] }];
      expect(comicIssues(end(page("art/pages/missing.webp")))).toMatch(/is not a listed file/);
      expect(comicIssues(end(page("../x.webp")))).toMatch(/must be \{ file: a pack file path/);
      expect(comicIssues(end(page(PAGES[0]!, { credit: " " })))).toMatch(/credit must be text/);
      expect(
        comicIssues([
          { at: { before: 1 }, pages: [page(PAGES[0]!)] },
          { at: { end: true }, pages: [page(PAGES[0]!)] },
        ]),
      ).toMatch(/is listed twice/);
      expect(comicIssues(end(page("art/pages/notes.png")), withPages(["art/pages/notes.png"]))).toMatch(
        /must be a \.webp picture/,
      );
      expect(
        comicIssues(end(page(PAGES[0]!)), {
          ...withPages([PAGES[0]!]),
          files: new Map([...withPages([PAGES[0]!]).files!, [PAGES[0]!, new Uint8Array(40)]]),
        }),
      ).toMatch(/is not a WebP picture/);
    });

    it("needs the built size, holds it to the file's own bytes and caps the height", () => {
      expect(comicIssues([{ at: { end: true }, pages: [{ file: PAGES[0] }] }])).toMatch(
        /width must be a positive whole number/,
      );
      expect(comicIssues([{ at: { end: true }, pages: [page(PAGES[0]!, { width: 600 })] }])).toMatch(
        /says 600x1800 but "art\/pages\/01-a.webp" is 1200x1800/,
      );
      const tall = { width: 1000, height: 3300 };
      expect(comicIssues([{ at: { end: true }, pages: [page(PAGES[0]!, tall)] }], withPages(PAGES, tall))).toMatch(
        /at most 3200/,
      );
    });

    it("is built with each page's size read from its file, and the built pack validates", async () => {
      const source = await loadPackSource(SAMPLE_DIR);
      const assets = new Map(source.assets);
      assets.set(PAGES[0]!, fakeWebp(1200, 1800));
      assets.set(PAGES[1]!, fakeWebp(900, 1400));
      const campaigns = (source.campaigns as any[]).map((c) => ({
        ...c,
        story: {
          ...c.story,
          comic: [
            {
              at: { before: 1 },
              pages: [{ file: PAGES[0] }, { file: PAGES[1], width: 900, height: 1400, credit: "x" }],
            },
          ],
        },
      }));
      const built = assemblePack({ ...source, assets, campaigns });
      const pages = (built.campaigns as any[])[0].story.comic[0].pages;
      expect(pages).toEqual([
        { width: 1200, height: 1800, file: PAGES[0] },
        { file: PAGES[1], width: 900, height: 1400, credit: "x" },
      ]);
      expect(built.manifest.requires.dslFeatures).toContain("campaign-story:comic");
      expect(validatePack(built).filter((issue) => /story\.comic/.test(issue.message))).toEqual([]);
    });

    it("is a feature of its own that this game version has", () => {
      const features = dslFeatures({}, [], { campaigns: [{ story: { blurb: "x", comic: [] } }] });
      expect(features).toEqual(["campaign-story:comic"]);
      expect(SUPPORTED_DSL_FEATURES).toContain("campaign-story:comic");
      expect(dslFeatures({}, [], { campaigns: [{ story: { blurb: "x" } }] })).toEqual([]);
      // A pack that uses it but does not declare it is refused.
      const raw = validatePack({
        ...pack,
        ...withPages(PAGES),
        campaigns: pack.campaigns!.map((c: any) => ({
          ...c,
          story: { ...c.story, comic: [{ at: { end: true }, pages: [page(PAGES[0]!)] }] },
        })),
      } as unknown as PackInput).map((issue) => issue.message);
      expect(raw).toContainEqual(expect.stringMatching(/must list exactly the features/));
    });
  });

  describe("the first version's limits", () => {
    it("allows a linear graph of fixed scenarios only", () => {
      expect(issuesWith((c) => (c.definition.graph.kind = "choice"))).toMatch(/graph must be "linear"/);
      expect(issuesWith((c) => (c.definition.graph.nodes[0].scenario = { kind: "composed" }))).toMatch(
        /scenario must be "fixed"/,
      );
      expect(
        issuesWith((c) => (c.definition.graph.nodes[0].composition = [c.definition.graph.nodes[0].victory[0]])),
      ).toMatch(/composition .* is not available yet/);
      expect(issuesWith((c) => (c.definition.graph.nodes[0].requiredModularSetIds = ["standard"]))).toMatch(
        /requiredModularSetIds is not available yet/,
      );
    });

    it("leaves out a market (spend, a Unit Cost filter)", () => {
      expect(
        issuesWith((c) =>
          c.definition.graph.nodes[0].victory[0].step.ops.push({
            kind: "spend",
            field: "cogs",
            seat: "self",
            amount: { kind: "const", value: 1 },
          }),
        ),
      ).toMatch(/spending a currency/);
      expect(
        issuesWith((c) =>
          c.definition.graph.nodes[0].victory[0].step.ops.push({
            kind: "choose",
            slot: "m",
            chooser: "group",
            from: { kind: "collection", filter: { unitCostExactly: 1 } },
          }),
        ),
      ).toMatch(/Unit Cost filter/);
    });

    it("holds logUpgrades to the same limits and campaign set record as every other instruction", () => {
      const upgradeWith = (op: object) => (c: any) =>
        (c.definition.logUpgrades = [
          { id: "sample-upgrade", text: "t", citation: "c", step: { kind: "betweenGames", ops: [op] } },
        ]);
      expect(issuesWith(upgradeWith({ kind: "setAsideCards", cards: [{ kind: "const", value: "01001a" }] }))).toMatch(
        /a log upgrade cannot set cards aside/,
      );
      expect(
        issuesWith(upgradeWith({ kind: "spend", field: "cogs", seat: "self", amount: { kind: "const", value: 1 } })),
      ).toMatch(/spending a currency/);
      expect(
        issuesWith(
          upgradeWith({
            kind: "choose",
            slot: "x",
            chooser: "group",
            from: { kind: "campaignSet", encounterSetId: "sample-scenario-gears" },
          }),
        ),
      ).toMatch(/draws from "sample-scenario-gears", which is not in record.campaignSetIds/);
    });
  });
});

/** `issuesWith`, with another pack's scenarios made known as a required pack's. */
function issuesWithRequired(change: (campaign: any) => void, scenarios: object[]): string {
  const campaigns = structuredClone(pack.campaigns ?? []) as any[];
  change(campaigns[0]);
  return validatePack({ ...pack, campaigns } as unknown as PackInput, {
    requiredPackContent: { cards: [], encounterSets: [], scenarios: scenarios as never },
  })
    .filter(
      (issue) =>
        !/sha256|size is|listed in pack.json|not listed|totalBytes|dslFeatures/.test(issue.message + issue.path),
    )
    .map((issue) => `${issue.path}: ${issue.message}`)
    .join("\n");
}

/** The first node's victory block, whose between-games ops a test adds to. */
const victoryOps = (c: any): any[] => c.definition.graph.nodes[0].victory[0].step.ops;
const addField = (c: any, field: any): void =>
  void c.definition.logFields.push({ scope: "shared", citation: "t", ...field });
const doom = {
  id: "crisis.s1.setup.doom",
  text: "Place 99 threat on the main scheme.",
  citation: "test",
  step: {
    kind: "inGame",
    window: "afterScenarioSetup",
    effects: [{ kind: "placeThreat", target: { kind: "mainScheme" }, amount: { kind: "const", value: 99 } }],
  },
};

describe("validatePack: campaigns the runner would throw on", () => {
  it("checks each write's mode against its field's type", () => {
    expect(
      issuesWith((c) =>
        victoryOps(c).push({ kind: "appendToList", field: "stopped", value: { kind: "const", value: "x" } }),
      ),
    ).toMatch(/appendToList needs a cardList, instructionList or strikeList field, "stopped" is flag/);
    expect(
      issuesWith((c) =>
        victoryOps(c).push({ kind: "addToField", field: "stopped", value: { kind: "const", value: 1 } }),
      ),
    ).toMatch(/addToField needs a number field, "stopped" is a flag field/);
    expect(
      issuesWith((c) => victoryOps(c).push({ kind: "strike", field: "cogs", option: { kind: "const", value: "x" } })),
    ).toMatch(/strike needs a strikeList field, "cogs" is a number field/);
    const record = (mode: string, field: string) => (c: any) => {
      c.definition.graph.nodes[0].victory[0].step = {
        kind: "record",
        writes: [{ field, mode, value: { kind: "countersOn", query: {}, counter: "x" } }],
      };
    };
    expect(issuesWith(record("append", "cogs"))).toMatch(
      /an append write needs a list field, "cogs" is a number field/,
    );
    expect(issuesWith(record("add", "stopped"))).toMatch(/an add write needs a number field/);
    expect(issuesWith(record("strike", "cogs"))).toMatch(/a strike write needs a strikeList field/);
    expect(issuesWith(record("mash", "cogs"))).toMatch(/unknown mode "mash"/);
  });

  it("refuses between-games writes to a cardState field", () => {
    const cardState = (c: any) =>
      addField(c, { id: "board", label: "Board", type: { kind: "cardState", cardIds: ["01001"] } });
    expect(
      issuesWith((c) => {
        cardState(c);
        victoryOps(c).push({ kind: "setField", field: "board", value: { kind: "const", value: "x" } });
      }),
    ).toMatch(/setField writes cardState field "board"/);
    expect(
      issuesWith((c) => {
        cardState(c);
        c.definition.graph.nodes[0].victory[0].step = {
          kind: "record",
          writes: [{ field: "board", mode: "set", value: { kind: "countersOn", query: {}, counter: "x" } }],
        };
      }),
    ).toMatch(/cardState field "board" can only be set from a cardStateOf query/);
  });

  it("validates card choices, and checks every card of a choice that reaches a grant", () => {
    const choose = (from: any, grant: boolean) => (c: any) => {
      victoryOps(c).push({ kind: "choose", slot: "pick", chooser: "group", from });
      if (grant)
        victoryOps(c).push({
          kind: "grantCard",
          seat: "each",
          card: { kind: "choice", slot: "pick" },
          permanence: "campaign",
        });
    };
    expect(issuesWith(choose({ kind: "cards", cardIds: ["99999"] }, false))).toMatch(
      /names "99999", which the game does not have/,
    );
    expect(issuesWith(choose({ kind: "cards", cardIds: ["accept", "decline"] }, false))).toBe("");
    expect(issuesWith(choose({ kind: "cards", cardIds: ["accept"] }, true))).toMatch(
      /names "accept", which the game does not have/,
    );
    expect(issuesWith(choose({ kind: "cards", cardIds: ["01001a"] }, true))).toBe("");
    expect(
      issuesWith((c) => {
        choose({ kind: "cards", cardIds: ["accept"] }, false)(c);
        victoryOps(c).push({
          kind: "choose",
          slot: "second",
          chooser: "group",
          from: { kind: "values", of: { kind: "choice", slot: "pick" } },
        });
        victoryOps(c).push({
          kind: "grantCard",
          seat: "each",
          card: { kind: "choice", slot: "second" },
          permanence: "campaign",
        });
      }),
    ).toMatch(/names "accept"/);
    expect(
      issuesWith((c) =>
        victoryOps(c).push({
          kind: "grantCard",
          seat: "each",
          card: { kind: "const", value: "99999" },
          permanence: "campaign",
        }),
      ),
    ).toMatch(/grantCard names card "99999"/);
  });

  it("holds literal instruction list ids to conditionalInstructions keys", () => {
    const list = (c: any) => addField(c, { id: "later", label: "Later", type: { kind: "instructionList" } });
    expect(
      issuesWith((c) => {
        list(c);
        victoryOps(c).push({ kind: "appendToList", field: "later", value: { kind: "const", value: "crisis.nope" } });
      }),
    ).toMatch(/names "crisis.nope", which is not a conditionalInstructions key/);
    expect(
      issuesWith((c) => {
        list(c);
        c.definition.conditionalInstructions = {
          "crisis.later": { ...c.definition.graph.nodes[1].victory[0], id: "crisis.later" },
        };
        victoryOps(c).push({ kind: "appendToList", field: "later", value: { kind: "const", value: "crisis.later" } });
      }),
    ).toBe("");
  });

  it("checks field type shapes, node labels and nodeProgress nodes", () => {
    const type = (id: string, value: object) => (c: any) => addField(c, { id, label: id, type: value });
    expect(issuesWith(type("role", { kind: "choice" }))).toMatch(/choice field needs an options list/);
    expect(issuesWith(type("s", { kind: "strikeList", options: [] }))).toMatch(
      /strikeList field needs an options list/,
    );
    expect(issuesWith(type("b", { kind: "cardState" }))).toMatch(/cardState field needs a cardIds list/);
    expect(issuesWith(type("n", { kind: "number", min: "0" }))).toMatch(/min must be a number/);
    expect(issuesWith(type("w", { kind: "weird" }))).toMatch(/needs a type of kind/);
    expect(issuesWith((c) => delete c.definition.graph.nodes[0].label)).toMatch(/node "clockmaker" needs a label/);
    const progress = (node: string) => (c: any) =>
      victoryOps(c).push({ kind: "setField", field: "cogs", value: { kind: "nodeProgress", node } });
    expect(issuesWith(progress("nowhere"))).toMatch(/nodeProgress names node "nowhere"/);
    expect(issuesWith(progress("street-fight"))).toBe("");
  });

  it("never throws on a malformed definition: it reports it", () => {
    const shapes: ((c: any) => void)[] = [
      (c) => (c.definition.graph.nodes[0].setup = null),
      (c) => (c.definition.graph.nodes[0].composition = "x"),
      (c) => (c.definition.graph.nodes = [null, 3]),
      (c) => (c.definition.graph.nodes = "none"),
      (c) => (c.definition.graph = null),
      (c) => (c.definition.logFields = [null]),
      (c) => (c.definition.logFields = {}),
      (c) => (c.definition.everyNodeSetup = "x"),
      (c) => (c.definition.everyNodeVictory = [null]),
      (c) => (c.definition.conditionalInstructions = []),
      (c) => (c.definition.conditionalInstructions = { a: null }),
      (c) => (c.definition.loss = null),
      (c) => (c.definition.loss = { retry: "free", retryBaseline: "nodeStart", everyNodeDefeat: 5 }),
      (c) => (c.definition.graph.nodes[0].victory[0].step = null),
      (c) => (c.definition.graph.nodes[0].victory[0].step.ops = "x"),
      (c) => (c.definition.graph.nodes[0].scenario = null),
      (c) => (c.record = null),
      (c) => (c.story = { blurb: "x", issues: [null] }),
    ];
    for (const [index, shape] of shapes.entries()) expect(issuesWith(shape), `shape ${index}`).not.toBe("");
  });
});

describe("playCampaign: what the smoke run catches", () => {
  const deps = () => gameDepsWithPack(PLAYABLE_DEPS, pack);
  const record = (change: (c: any) => void): PackCampaign => {
    const campaign = structuredClone(pack.campaigns?.[0]) as any;
    change(campaign);
    return campaign as PackCampaign;
  };
  const loses = () => record((c) => c.definition.graph.nodes[0].setup.push(structuredClone(doom)));

  it("fails when a Victory instruction throws in the runner", () => {
    const broken = record((c) =>
      victoryOps(c).push({ kind: "appendToList", field: "stopped", value: { kind: "const", value: "x" } }),
    );
    const run = playCampaign(pack, broken, 1, deps(), 4000);
    const failed = run.games.filter((game) => !game.ok);
    expect(failed).toHaveLength(1);
    expect(failed[0]?.error).toMatch(/cannot be appended to/);
  });

  it("notes a staged win after a lost game and goes on to the next node", () => {
    const run = playCampaign(pack, loses(), 1, deps(), 4000);
    expect(run.games.filter((game) => !game.ok).map((game) => game.error)).toEqual([]);
    expect(run.lostAt).toBe("clockmaker");
    expect(run.games[0]?.outcome).toMatch(/^loss/);
    expect(run.notes.join("\n")).toMatch(/lost at "clockmaker", then advanced with a staged win/);
    expect(run.games.map((game) => game.node)).toContain("street-fight");
  });

  it("fails the campaign when every seed loses the same node, and says what the driver cannot cover", () => {
    const result = smokeTestCampaign(pack, loses(), deps(), { games: 2, failOnAlwaysLost: true });
    expect(result.games.filter((game) => !game.ok).map((game) => game.error)).toEqual([
      expect.stringMatching(/every seed lost at node "clockmaker"/),
    ]);
    expect(result.notes.join("\n")).toMatch(/Defeat block runs only if a game is lost/);
  });

  it("passes failOnAlwaysLost through smokeTestPack, which then fails the pack", () => {
    // One seed, so every seed loses at the first node; the pack's scenario games play once each.
    const result = smokeTestPack({ ...pack, campaigns: [loses()] } as PackInput, { games: 1, failOnAlwaysLost: true });
    expect(result.ok).toBe(false);
    expect(result.games.filter((game) => !game.ok).map((game) => game.error)).toEqual([
      expect.stringMatching(/every seed lost at node "clockmaker"/),
    ]);
  });
});
