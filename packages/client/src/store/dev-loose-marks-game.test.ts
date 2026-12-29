import { describe, expect, test, vi } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { DevStateHost } from "../engine/dev-state-host.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { appSession } from "../session.js";
import { boardModel } from "../view/board-model.js";
import { withCampaignCards } from "../scenes/board/table-extras.js";
import { looseMarks, type MarkKind } from "../view/loose-marks.js";
import { startDevMissionGame } from "./dev-mission-game.js";
import { marksDevConfig, startLooseMarksGame, type MarksKind } from "./dev-loose-marks-game.js";
import { SessionStore } from "./session-store.js";

async function play(kind: MarksKind) {
  const store = await startLooseMarksGame(new SessionStore(new LocalEngineHost()), kind, async (state) => {
    const edited = new SessionStore(new DevStateHost(state, POOL_DEPS));
    await edited.start(marksDevConfig(kind));
    return edited;
  });
  const game = store.state.game!;
  const marks = looseMarks(game, POOL_DEPS);
  const marked = [...marks.byCard].flatMap(([id, each]) =>
    each.map((mark) => ({ code: game.instances[id]!.cardId as string, kind: mark.kind, tone: mark.tone })),
  );
  return { game, marks, marked };
}

const codes = (marked: Awaited<ReturnType<typeof play>>["marked"], kind: MarkKind): string[] =>
  marked.filter((mark) => mark.kind === kind).map((mark) => mark.code);

describe("the marks on a loose-cards table", () => {
  test("Hela's captive Odin lies under the scheme that holds him", async () => {
    const { game, marks } = await play("captive");
    const [[host, held]] = [...marks.captives] as unknown as [[string, string[]]];
    expect(host).toBe(game.mainScheme.instanceId);
    expect(held.map((id) => game.instances[id as never]!.cardId)).toEqual(["21139a"]);
  });

  test("Senator Kelly is an ally to protect", async () => {
    const { marked } = await play("protect");
    expect(codes(marked, "protect")).toEqual(["32066"]);
  });

  test("the glider's scheme is the one marked active", async () => {
    const { game, marks } = await play("glider");
    const active = [...marks.byCard].filter(([, each]) => each.some((mark) => mark.kind === "active"));
    expect(active.map(([id]) => game.instances[id]!.counters.glider)).toEqual([1]);
  });

  test("a Spell with one counter left is marked close", async () => {
    const { marked } = await play("spells");
    expect(marked).toContainEqual({ code: "21077", kind: "countdown", tone: "danger" });
  });

  test("the show and the place in play are marked", async () => {
    expect(codes((await play("show")).marked, "current").length).toBe(1);
    expect(codes((await play("place")).marked, "current").length).toBe(1);
  });

  test("a freed ally is one to protect, and no longer a captive", async () => {
    const { marks, marked } = await play("freed");
    expect(codes(marked, "protect")).toEqual(["32066"]);
    expect(marks.captives.size).toBe(0);
  });

  test("Team Assembled goes to the first seat's play area, tagged Campaign", async () => {
    const { game, marked } = await play("team");
    expect(codes(marked, "campaign")).toEqual(["40190b"]);
    const model = boardModel(game, game.players[0]!.playerId, POOL_DEPS);
    const moved = withCampaignCards(game, model);
    expect(moved.environments.length).toBe(model.environments.length - 1);
    expect(moved.myPlayArea.map((panel) => game.instances[panel.instanceId]!.cardId)).toContain("40190b");
  });

  test("Mission Team is tagged as a campaign card, and its mission counts the attempts toward its last", async () => {
    // The app's session starts a worker host before the dev host replaces it.
    vi.stubGlobal("window", {});
    vi.stubGlobal(
      "Worker",
      class {
        postMessage(): void {}
        addEventListener(): void {}
        terminate(): void {}
      },
    );
    await startDevMissionGame({
      mission: "45167a",
      overseer: undefined,
      team: true,
      deck: [],
      hand: [],
      atMission: [],
      top: [],
      attempts: 1,
    });
    const game = appSession().store.state.game!;
    // Its limit is read off the mission's own text.
    const [mission] = boardModel(game, game.players[0]!.playerId, POOL_DEPS).scenarioPlayAreas[0]!.cards;
    expect(mission!.scheme!.counters).toEqual([{ name: "attempt", count: 1, limit: 4 }]);
    const tagged = [...looseMarks(game, POOL_DEPS).byCard]
      .filter(([, marks]) => marks.some((mark) => mark.kind === "campaign"))
      .map(([id]) => game.instances[id]!.cardId as string);
    expect(tagged).toContain("45171a");
    vi.unstubAllGlobals();
  });
});
