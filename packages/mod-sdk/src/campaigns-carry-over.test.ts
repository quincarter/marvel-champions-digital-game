import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import {
  campaignDefinitionProblems,
  chooseCards,
  damageOn,
  eachPlayer,
  encounterSetAside,
  firstPlayer,
  forEachPlayer,
  grantOwnedCards,
  heal,
  identityOf,
  ifThen,
  campaignLogIsSet,
  campaignLogValue,
  putIntoPlay,
  query,
  remainingHpOf,
  selectCards,
  setRemainingHitPoints,
  superlativePlayer,
  thatPlayer,
  chosen,
  PLAYABLE_DEPS,
} from "@mc/cards";
import { settle, firstLegal } from "@mc/cards/testing";
import { CORE_STARTER_DECKS, PLAYABLE_CARDS, type PackManifest, type PlayModes } from "@mc/content";
import {
  applyCampaignResult,
  createCampaignLog,
  createGame,
  resolveBetweenGames,
  startGameFromLog,
  type CampaignGameResult,
  type CampaignLog,
  type GameState,
} from "@mc/engine";
import { buildPack } from "./build.js";
import { campaignDepsWithPacks, campaignGameWithPacks, gameDepsWithPack } from "./game.js";
import { readPackInput, validatePack, type PackInput } from "./validate.js";

/**
 * Between-games carry-over in a pack campaign (docs/custom-content-packs.md §11.10, issues #1195 and #1196): cards set
 * aside for the next game (to a hand, into play under each seat's choice, an upgrade into play) and the expert
 * campaign rules (record and set hit points, heal all remaining damage when a card was defeated, the loss that ends
 * the campaign), with the pack's own cards (ids under its prefix), on the sample scenario pack.
 */
const SAMPLE_DIR = fileURLToPath(new URL("../../../content-packs/sample-scenario", import.meta.url));
const CAMPAIGN = "sample-scenario-carry";
const ALLY = "x.sample-scenario.11";
const GADGET = "x.sample-scenario.12";
const UPGRADE = "x.sample-scenario.13";

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });

let outDir: string;
let pack: PackInput;
beforeAll(async () => {
  outDir = mkdtempSync(join(tmpdir(), "mc-carry-campaign-"));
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

const base = (id: string): any => PLAYABLE_CARDS.find((card) => String(card.id) === id);
/** Three pack cards cloned off base ones: an ally, a support and an upgrade, each named so a selector finds it. */
const packCards = (): any[] =>
  [
    [base("01002"), ALLY, "Pack Ally"],
    [base("01015"), GADGET, "Pack Gadget"],
    [base("01008"), UPGRADE, "Pack Upgrade"],
  ].map(([card, id, name], index) => ({
    ...card,
    id,
    name,
    subtitle: undefined,
    unique: false,
    aspect: "basic",
    setCode: "sample-scenario",
    cycleId: "sample-scenario",
    collectorNumber: String(11 + index),
    quantityInSet: 1,
  }));

const CITE = "Carry-over test p. 1";
const expert = { expertCampaign: true } as const;
const hpField = {
  id: "remainingHp",
  label: "Remaining hit points",
  scope: "perSeat",
  type: { kind: "number", min: 0 },
  whenModes: expert,
  citation: CITE,
};
const instruction = (id: string, step: object, extra: object = {}) => ({
  id,
  text: id,
  citation: CITE,
  step,
  ...extra,
});
const inGame = (window: string, ...effects: object[]) => ({ kind: "inGame", window, effects });

/** A two-game pack campaign (both games Rhino) with everything #1195 and #1196 lift. */
function definition(): any {
  return {
    campaignId: CAMPAIGN,
    version: "1",
    logFields: [
      hpField,
      { id: "moleDefeated", label: "Mole Man defeated?", scope: "shared", type: { kind: "flag" }, citation: CITE },
      {
        id: "healed",
        label: "Healed by elimination",
        scope: "perSeat",
        type: { kind: "number", min: 0 },
        citation: CITE,
      },
    ],
    elimination: {
      id: "carry.elimination",
      text: "A defeated player sits out the Victory steps and rejoins at printed hit points.",
      citation: CITE,
      whenModes: expert,
      rejoinAtPrintedHitPoints: { field: "remainingHp" },
    },
    graph: {
      kind: "linear",
      nodes: [
        {
          id: "first",
          label: "First",
          scenario: { kind: "fixed", scenarioId: "rhino" },
          setup: [],
          victory: [
            instruction(
              "carry.a.victory.hp",
              {
                kind: "record",
                writes: [
                  {
                    field: "remainingHp",
                    seat: "each",
                    mode: "set",
                    value: { kind: "remainingHitPointsCappedAtBase" },
                  },
                ],
              },
              { whenModes: expert },
            ),
            instruction("carry.a.victory.mole", {
              kind: "record",
              writes: [
                {
                  field: "moleDefeated",
                  mode: "set",
                  value: { kind: "atLeast", of: { kind: "cardsDefeated", name: "Rhino" }, amount: 1 },
                },
              ],
            }),
          ],
        },
        {
          id: "second",
          label: "Second",
          scenario: { kind: "fixed", scenarioId: "rhino" },
          setup: [
            instruction("carry.b.setup.aside", {
              kind: "betweenGames",
              ops: [
                {
                  kind: "setAsideCards",
                  cards: [
                    { kind: "const", value: ALLY },
                    { kind: "const", value: UPGRADE },
                  ],
                },
                { kind: "setAsideCards", cards: [{ kind: "const", value: GADGET }], copies: { kind: "seatCount" } },
              ],
            }),
            instruction(
              "carry.b.setup.hp",
              inGame(
                "beforeScenarioSetup",
                forEachPlayer(
                  eachPlayer,
                  setRemainingHitPoints(campaignLogValue("remainingHp", { seat: thatPlayer }), identityOf(thatPlayer)),
                ),
              ),
              { whenModes: expert },
            ),
            instruction(
              "carry.b.setup.heal",
              inGame(
                "afterScenarioSetup",
                ifThen(
                  campaignLogIsSet("moleDefeated"),
                  forEachPlayer(eachPlayer, heal(damageOn(identityOf(thatPlayer)), identityOf(thatPlayer))),
                ),
              ),
              { whenModes: expert },
            ),
            instruction(
              "carry.b.setup.ally",
              inGame(
                "afterScenarioSetup",
                grantOwnedCards(
                  encounterSetAside(query("ally", { name: "Pack Ally" })),
                  "hand",
                  superlativePlayer("lowest", remainingHpOf(identityOf(thatPlayer)), { ties: "first" }),
                ),
              ),
            ),
            instruction(
              "carry.b.setup.gadget",
              inGame(
                "afterScenarioSetup",
                forEachPlayer(
                  eachPlayer,
                  chooseCards("gadget", encounterSetAside(query("support", { name: "Pack Gadget" })), {
                    min: 1,
                    max: 1,
                    chooser: thatPlayer,
                  }),
                  putIntoPlay(chosen("gadget"), thatPlayer, { controllerStated: true }),
                ),
              ),
            ),
            instruction(
              "carry.b.setup.upgrade",
              inGame(
                "afterScenarioSetup",
                selectCards("upgrade", encounterSetAside(query("upgrade", { name: "Pack Upgrade" }))),
                putIntoPlay(chosen("upgrade"), firstPlayer, { controllerStated: true }),
              ),
            ),
          ],
          victory: [],
          defeat: [
            instruction(
              "carry.b.defeat.lose",
              { kind: "betweenGames", ops: [{ kind: "endCampaign", result: "lost" }] },
              {
                whenModes: expert,
              },
            ),
          ],
        },
      ],
    },
    loss: { retry: "byInstruction", retryBaseline: "nodeStart", citation: CITE },
  };
}

const campaignEntry = (def: any = definition()): any => ({
  id: CAMPAIGN,
  version: "1",
  name: "Carry-over",
  description: "Carry-over test campaign.",
  definition: def,
  record: { scenarioIds: ["rhino", "rhino"], campaignSetIds: [] },
});

/** The pack with the test cards, `validatePack`'s issues for the campaign (hash and size noise filtered out). */
function issuesOf(change: (def: any) => void = () => {}): string {
  const def = definition();
  change(def);
  const input = { ...pack, cards: [...pack.cards, ...packCards()], campaigns: [campaignEntry(def)] } as PackInput;
  return validatePack(input)
    .filter(
      (issue) =>
        !/sha256|size is|listed in pack.json|not listed|totalBytes|dslFeatures|picture|image|art/i.test(
          issue.message + issue.path,
        ),
    )
    .map((issue) => `${issue.path}: ${issue.message}`)
    .join("\n");
}

describe("validatePack: carry-over in a pack campaign", () => {
  it("is clean with set-aside cards, expert gates, a gated log field, an elimination policy and a loss that ends the campaign", () => {
    expect(issuesOf()).toBe("");
    expect(campaignDefinitionProblems(definition(), { isCardId: () => true, isScenarioId: () => true })).toEqual([]);
  });

  it("names a card setAsideCards cannot find, a bad copies count, and a log upgrade that sets cards aside", () => {
    expect(
      issuesOf((def) => (def.graph.nodes[1].setup[0].step.ops[0].cards[0].value = "x.sample-scenario.nope")),
    ).toMatch(/setAsideCards names card "x.sample-scenario.nope", which the game does not have/);
    expect(issuesOf((def) => (def.graph.nodes[1].setup[0].step.ops[1].copies = { kind: "const", value: 1.5 }))).toMatch(
      /setAsideCards copies must be a whole number/,
    );
    expect(
      issuesOf(
        (def) =>
          (def.logUpgrades = [
            instruction("carry.up", {
              kind: "betweenGames",
              ops: [{ kind: "setAsideCards", cards: [{ kind: "const", value: ALLY }] }],
            }),
          ]),
      ),
    ).toMatch(/a log upgrade cannot set cards aside/);
  });

  it("holds the elimination policy to a declared per-seat number field and to real cards", () => {
    expect(issuesOf((def) => (def.elimination.rejoinAtPrintedHitPoints.field = "moleDefeated"))).toMatch(
      /rejoinAtPrintedHitPoints.field "moleDefeated" must be a per-seat number field/,
    );
    expect(issuesOf((def) => (def.elimination.rejoinAtPrintedHitPoints.field = "nowhere"))).toMatch(
      /rejoinAtPrintedHitPoints.field must name a declared log field/,
    );
    expect(issuesOf((def) => (def.elimination.text = ""))).toMatch(/elimination.text must be a non-empty string/);
    expect(issuesOf((def) => delete def.elimination.rejoinAtPrintedHitPoints)).toBe("");
    expect(
      issuesOf((def) => {
        delete def.elimination.rejoinAtPrintedHitPoints;
        def.elimination.rejoinGrant = { from: { kind: "cards", cardIds: [ALLY] } };
      }),
    ).toMatch(/elimination.rejoinGrant needs rejoinAtPrintedHitPoints/);
    expect(
      issuesOf(
        (def) => (def.elimination.rejoinGrant = { from: { kind: "cards", cardIds: ["x.sample-scenario.nope"] } }),
      ),
    ).toMatch(/names card "x.sample-scenario.nope"/);
  });

  it('refuses a defeat instruction that retry "free" would never run', () => {
    expect(issuesOf((def) => (def.loss.retry = "free"))).toMatch(/loss.retry "free" never runs/);
  });

  it("checks a hero switch: a real identity, per-seat fields of the right type", () => {
    const offer = (op: object) => (def: any) =>
      def.graph.nodes[0].victory.push(
        instruction(
          "carry.a.victory.switch",
          { kind: "betweenGames", ops: [op] },
          {
            when: { kind: "not", of: { kind: "seatPlays", identity: "01010a" } },
          },
        ),
      );
    const base = { kind: "offerHeroSwitch", seat: "each", identity: "01010a" };
    expect(issuesOf(offer({ ...base, record: [{ field: "remainingHp", value: 11 }] }))).toBe("");
    expect(issuesOf(offer({ ...base, identity: "x.sample-scenario.nope" }))).toMatch(
      /offerHeroSwitch names identity "x.sample-scenario.nope", which the game does not have/,
    );
    expect(issuesOf(offer({ ...base, record: [{ field: "moleDefeated", value: true }] }))).toMatch(
      /"moleDefeated", which is not a per-seat field/,
    );
    expect(issuesOf(offer({ ...base, record: [{ field: "remainingHp", value: "eleven" }] }))).toMatch(
      /writes a string to number field "remainingHp"/,
    );
    expect(issuesOf(offer({ ...base, record: [{ field: "nope", value: 1 }] }))).toMatch(/log field "nope"/);
    expect(issuesOf(offer({ ...base, seat: "all" }))).toMatch(/seat must be "self" or "each"/);
    for (const keepGrants of ["legal", "none", "all"]) expect(issuesOf(offer({ ...base, keepGrants }))).toBe("");
    expect(issuesOf(offer({ ...base, keepGrants: "some" }))).toMatch(/keepGrants must be "legal", "none" or "all"/);
    expect(
      issuesOf((def) =>
        def.graph.nodes[0].victory.push(
          instruction(
            "carry.a.victory.seat",
            { kind: "betweenGames", ops: [] },
            {
              when: { kind: "seatPlays", identity: "x.sample-scenario.nope" },
            },
          ),
        ),
      ),
    ).toMatch(/seatPlays names identity/);
  });

  it("lists the features the new definition uses, all ones this game version has", async () => {
    const { dslFeatures, SUPPORTED_DSL_FEATURES } = await import("./features.js");
    const found = dslFeatures({}, [definition()]);
    expect(found).toContain("campaign:setAsideCards");
    expect(found).toContain("campaign:endCampaign");
    expect(SUPPORTED_DSL_FEATURES).toContain("campaign:offerHeroSwitch");
    expect(SUPPORTED_DSL_FEATURES).toContain("campaign:offerHeroSwitch.keepGrants");
    expect(SUPPORTED_DSL_FEATURES).toContain("campaign:seatPlays");
    for (const feature of found) expect(SUPPORTED_DSL_FEATURES, feature).toContain(feature);
  });
});

describe("a pack campaign's second game, run through the real campaign runner", () => {
  const packWithCards = (): PackInput => ({ ...pack, cards: [...pack.cards, ...packCards()] }) as PackInput;
  const seats = (): any[] => {
    const decks = ["core-spider-man-justice", "core-captain-marvel-leadership"].map((id) =>
      CORE_STARTER_DECKS.find((deck) => String(deck.id) === id)!,
    );
    return decks.map((deck, index) => ({
      seatNumber: index + 1,
      identityCardId: deck.identityCardId,
      deck: { identityCardId: deck.identityCardId, aspects: deck.aspects, cards: deck.cards },
    }));
  };
  const modes = (isExpert: boolean): PlayModes => ({
    campaign: { campaignId: CAMPAIGN as never, ...(isExpert ? { expertCampaign: true as const } : {}) },
  });
  const settleCampaign = <T>(run: () => { kind: string; value?: T }): T => {
    const result = run();
    if (result.kind !== "done") throw new Error("the runner asked a question");
    return result.value as T;
  };
  const number = (value: number) => ({ kind: "number", value }) as const;

  /** The log after a won first game that recorded each seat's hit points (expert only) and whether Rhino fell. */
  function afterFirstGame(isExpert: boolean, hp: readonly number[], rhinoDefeated: boolean): CampaignLog {
    const def = definition();
    const deps = campaignDepsWithPacks(PLAYABLE_CARDS, [packWithCards()]);
    const log = createCampaignLog(def, {
      id: "t",
      seats: seats(),
      modes: modes(isExpert),
      poolVersion: "t",
      seed: 5,
    });
    const first = settleCampaign(() => resolveBetweenGames(def, log, deps, log.modes, []));
    const won: CampaignGameResult = {
      nodeId: "first",
      outcome: "won",
      records: [
        ...(isExpert
          ? hp.map((value, index) => ({
              instructionId: "carry.a.victory.hp",
              write: { field: "remainingHp", seatNumber: index + 1, mode: "set", value: number(value) },
            }))
          : []),
        {
          instructionId: "carry.a.victory.mole",
          write: {
            field: "moleDefeated",
            seatNumber: null,
            mode: "set",
            value: { kind: "flag", value: rhinoDefeated },
          },
        },
      ] as never,
      removedFromCampaign: [],
      logWrites: [],
      expiringGrants: [],
    };
    return settleCampaign(() => applyCampaignResult(def, first, won, { at: 1 }, deps, []));
  }

  /** The second game, set up with the pack's cards and settled to the first player phase. */
  function secondGame(log: CampaignLog): { state: GameState; setAside: readonly string[] } {
    const def = definition();
    const input = packWithCards();
    const deps = campaignDepsWithPacks(PLAYABLE_CARDS, [input]);
    const composed = settleCampaign(() => resolveBetweenGames(def, log, deps, log.modes, []));
    const start = startGameFromLog(def, composed);
    expect(start.nodeId).toBe("second");
    const gameDeps = gameDepsWithPack(PLAYABLE_DEPS, input);
    const created = createGame(campaignGameWithPacks(start, [input]), gameDeps);
    if (!created.ok) throw new Error(`setup failed: ${created.error.message}`);
    return {
      state: settle(created.state, firstLegal, (state) => state.step.phase === "player", gameDeps),
      setAside: (start.input.setAsideCards ?? []).map(String),
    };
  }

  const cardsOf = (state: GameState, code: string) =>
    Object.values(state.instances).filter((instance) => String(instance.cardId) === code);
  const identityDamage = (state: GameState, seat: number): number =>
    state.instances[state.players[seat]!.identity.instanceId]!.damage;

  it("sets the pack's cards aside (one copy per seat where asked) and drops them at composition", () => {
    const log = afterFirstGame(true, [5, 9], false);
    const { setAside } = secondGame(log);
    expect([...setAside].sort()).toEqual([ALLY, GADGET, GADGET, UPGRADE].sort());
  });

  it("puts the ally into the hand of the seat with the fewest remaining hit points, owned by it", () => {
    const low = secondGame(afterFirstGame(true, [5, 9], false)).state;
    const [ally] = cardsOf(low, ALLY);
    expect(low.players[0]!.hand).toContain(ally!.instanceId);
    expect(ally?.ownerId).toBe(low.players[0]!.playerId);
    // Seat 2 is the lower one the other way round.
    const flipped = secondGame(afterFirstGame(true, [9, 4], false)).state;
    expect(flipped.players[1]!.hand).toContain(cardsOf(flipped, ALLY)[0]!.instanceId);
    expect(flipped.players[0]!.hand).not.toContain(cardsOf(flipped, ALLY)[0]!.instanceId);
  });

  it("puts each seat's chosen gadget into play under its control and the upgrade onto the first player's identity", () => {
    const { state } = secondGame(afterFirstGame(true, [5, 9], false));
    const gadgets = cardsOf(state, GADGET);
    expect(gadgets).toHaveLength(2);
    for (const [index, player] of state.players.entries()) {
      const mine = gadgets.filter((gadget) => gadget.controllerId === player.playerId);
      expect(mine, `seat ${index + 1}`).toHaveLength(1);
      expect(mine[0]).toMatchObject({ ownerId: player.playerId });
      expect(player.playArea).toContain(mine[0]!.instanceId);
    }
    const [upgrade] = cardsOf(state, UPGRADE);
    expect(upgrade).toMatchObject({ controllerId: state.firstPlayerId, ownerId: state.firstPlayerId });
    expect(upgrade?.attachedTo).toBe(state.players[0]!.identity.instanceId);
  });

  it("an expert campaign sets each identity to its recorded hit points", () => {
    const { state } = secondGame(afterFirstGame(true, [5, 9], false));
    const remaining = (seat: number): number => {
      const identity = state.players[seat]!.identity;
      const card: any = state.cardPool[String(identity.cardId)];
      const hp = card.hp ?? card.alterEgo?.hp;
      return hp - identityDamage(state, seat);
    };
    expect(remaining(0)).toBe(5);
    expect(remaining(1)).toBe(9);
  });

  it("an expert campaign heals all remaining damage when the card was defeated", () => {
    const { state } = secondGame(afterFirstGame(true, [5, 9], true));
    expect(identityDamage(state, 0)).toBe(0);
    expect(identityDamage(state, 1)).toBe(0);
  });

  it("without the expert campaign the recorded hit points, the heal and the log field are never touched", () => {
    const log = afterFirstGame(false, [], true);
    expect(log.seats.every((seat) => seat.fields.remainingHp === undefined)).toBe(true);
    const { state } = secondGame(log);
    expect(identityDamage(state, 0)).toBe(0);
    expect(identityDamage(state, 1)).toBe(0);
    // The set-aside cards still come in outside the expert rules; the tie goes to the first seat.
    expect(state.players[0]!.hand).toContain(cardsOf(state, ALLY)[0]!.instanceId);
  });

  it("an expert campaign loss at the last game ends the campaign; a normal one leaves it open", () => {
    const run = (isExpert: boolean): string => {
      const def = definition();
      const input = packWithCards();
      const deps = campaignDepsWithPacks(PLAYABLE_CARDS, [input]);
      const log = afterFirstGame(isExpert, [5, 9], false);
      const composed = settleCampaign(() => resolveBetweenGames(def, log, deps, log.modes, []));
      const lost: CampaignGameResult = {
        nodeId: "second",
        outcome: "lost",
        records: [],
        removedFromCampaign: [],
        logWrites: [],
        expiringGrants: [],
      };
      return settleCampaign(() => applyCampaignResult(def, composed, lost, { at: 2 }, deps, [])).status;
    };
    expect(run(true)).toBe("lost");
    expect(run(false)).toBe("active");
  });
});
