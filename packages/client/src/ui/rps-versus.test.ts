import type { InstanceId } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import { LOOSE_TURNED_MS } from "../view/rps-versus-motion.js";
import { drawRpsVersus, type RpsVersusDraw } from "./rps-versus.js";

const seen = vi.hoisted(() => ({
  noted: [] as string[],
  pose: null as ((frame: object, elapsed: number) => void) | null,
  cards: [] as { id: string; ready?: () => boolean }[],
}));

/** Any scene object: every call answers the object itself, and keeps what `setAlpha` said. */
const thing = vi.hoisted(() => () => {
  const self: Record<string, unknown> = { alpha: 1, x: 0, width: 10, height: 10 };
  const chain: unknown = new Proxy(self, {
    get: (target, key: string) =>
      key in target
        ? target[key]
        : (...args: unknown[]) => {
            if (key === "setAlpha") target.alpha = args[0];
            return chain;
          },
  });
  return chain as { alpha: number };
});

vi.mock("phaser", () => ({ default: {} }));
vi.mock("./card-hover-preview.js", () => ({
  noteHoverCardId: (_scene: unknown, id: string) => void seen.noted.push(id),
}));
vi.mock("./table-scene.js", () => ({
  playTableScene: (_s: unknown, _d: unknown, _r: unknown, pose: typeof seen.pose) => void (seen.pose = pose),
  sceneWords: () => ({ objects: [], pose: () => undefined }),
  sceneZones: (_s: unknown, _d: unknown, _k: unknown, cards: typeof seen.cards) => void (seen.cards = cards),
}));
vi.mock("./spotlight-card.js", () => ({ drawSpotlightCardSide: () => thing() }));
vi.mock("./card-frame.js", () => ({ fillCardShape: () => thing(), strokeCardShape: () => thing() }));
vi.mock("./campaign-chrome.js", () => ({ bangers: () => ({}) }));
vi.mock("./theme.js", () => ({ textStyle: () => ({}) }));
vi.mock("../art/art-source.js", () => ({ artFor: () => undefined }));
vi.mock("../i18n/translate.js", () => ({ t: (key: string) => key }));
vi.mock("../view/table-scene.js", () => ({ sceneCardName: () => "" }));
vi.mock("../view/rps-versus.js", () => {
  const rect = { x: 0, y: 0, width: 100, height: 140 };
  return {
    VERSUS_PIPS: 30,
    versusWords: () => ({}),
    versusLayout: () => ({ title: rect, chosen: rect, discarded: rect, vs: { x: 0, y: 0, size: 20 }, words: rect }),
  };
});
vi.mock("@mc/engine", async (original) => ({
  ...(await original<typeof import("@mc/engine")>()),
  cardOf: (_game: unknown, id: string) => ({ id }),
}));

describe("Rock, Paper, Scissors on a table of loose cards", () => {
  it("keeps the deck's card and the table behind unread until it has turned, and says when it has", () => {
    const graphics: { alpha: number }[] = [];
    const scene = {
      add: {
        container: thing,
        text: thing,
        graphics: () => (graphics.push(thing()), graphics.at(-1)!),
      },
    };
    const turned = vi.fn<() => void>();
    drawRpsVersus(
      scene as never,
      {
        game: {},
        view: { x: 0, y: 0, width: 800, height: 600 },
        spot: {
          kind: "versus",
          source: "source",
          chosen: "hand" as InstanceId,
          discarded: "deck" as InstanceId,
          pools: { chosen: null, discarded: null },
          result: "win",
          key: "k",
        },
        loose: true,
        still: false,
        onTurned: turned,
      } as unknown as RpsVersusDraw,
    );
    // The first thing drawn is what shuts the table out.
    const shut = graphics[0]!;
    const ready = () => seen.cards.find((card) => card.id === "deck")!.ready!();
    const at = (ms: number) => seen.pose!({ arrive: 1 }, ms);
    at(LOOSE_TURNED_MS - 1);
    expect([seen.noted, ready(), shut.alpha, turned.mock.calls.length]).toEqual([[], false, 1, 0]);
    at(LOOSE_TURNED_MS);
    at(LOOSE_TURNED_MS + 500);
    expect([seen.noted, ready(), shut.alpha, turned.mock.calls.length]).toEqual([["deck"], true, 0, 1]);
  });
});
