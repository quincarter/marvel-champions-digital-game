import { describe, expect, it } from "vitest";
import { cardId } from "@mc/content";
import type { GameState } from "@mc/engine";
import { instanceId as toInstanceId, playerId } from "@mc/engine";
import { anchorOffScreenX, instanceOfCode, resolveAnchor, type AnchorFrame } from "./guide-anchor.js";
import { boardLayout } from "../table-layouts/board-layout.js";
import { anchorTable } from "../table-layouts/layout-cases.js";
import { REFERENCE_VIEWPORTS, type Rect } from "./layout.js";

const DESKTOP: Rect = { x: 0, y: 0, ...REFERENCE_VIEWPORTS.desktop };
const PHONE: Rect = { x: 0, y: 0, ...REFERENCE_VIEWPORTS.phone };

const EMPTY_FRAME: AnchorFrame = {
  cardRects: new Map(),
  focusRects: new Map(),
  instanceOfCode: () => null,
};

describe("resolveAnchor — zone", () => {
  it("resolves a known zone id straight from boardLayout on a non-tabbed layout", () => {
    const options = { playerCount: 1 };
    const resolved = resolveAnchor({ kind: "zone", id: "mainScheme" }, anchorTable(DESKTOP, options), EMPTY_FRAME);
    expect(resolved).toEqual({ rect: boardLayout(DESKTOP, options).zones.threat, tab: null });
  });

  it("is null for an unknown zone id", () => {
    expect(
      resolveAnchor({ kind: "zone", id: "nope" }, anchorTable(DESKTOP, { playerCount: 1 }), EMPTY_FRAME),
    ).toBeNull();
  });

  it("is null for a zone this layout never shows at all (team, solo)", () => {
    expect(
      resolveAnchor({ kind: "zone", id: "team" }, anchorTable(DESKTOP, { playerCount: 1 }), EMPTY_FRAME),
    ).toBeNull();
  });

  it("resolves straight away on phone when the named zone is the active tab", () => {
    const options = { playerCount: 1, activeTab: "threat" as const };
    const resolved = resolveAnchor({ kind: "zone", id: "mainScheme" }, anchorTable(PHONE, options), EMPTY_FRAME);
    expect(resolved?.tab).toBeNull();
    expect(resolved?.rect).toEqual(boardLayout(PHONE, options).zones.threat);
  });

  it("reports the tab that must switch on phone when the zone is behind a different tab", () => {
    const options = { playerCount: 1, activeTab: "me" as const };
    const resolved = resolveAnchor({ kind: "zone", id: "villain" }, anchorTable(PHONE, options), EMPTY_FRAME);
    expect(resolved?.tab).toBe("enemies");
    expect(resolved?.rect).toEqual(boardLayout(PHONE, { ...options, activeTab: "enemies" }).zones.enemies);
  });

  it("points only at the part of a long table that shows, and at nothing scrolled away", () => {
    const { layout, onTab } = anchorTable(DESKTOP, { playerCount: 1 });
    const { y, height } = layout.tableWindow;
    const at = (top: number) =>
      resolveAnchor(
        { kind: "zone", id: "identity" },
        {
          layout: {
            ...layout,
            maxScroll: 400,
            zones: { ...layout.zones, me: { x: 5, y: top, width: 80, height: 200 } },
          },
          onTab,
        },
        EMPTY_FRAME,
      )?.rect;
    expect(at(y + 10)).toEqual({ x: 5, y: y + 10, width: 80, height: 200 });
    expect(at(y - 150)).toEqual({ x: 5, y, width: 80, height: 50 });
    expect(at(y + height - 30)).toEqual({ x: 5, y: y + height - 30, width: 80, height: 30 });
    expect(at(y + height + 10)).toBeUndefined();

    // A card in play and the main scheme scroll with the table; a card in hand does not.
    const id = toInstanceId("i1");
    const live = { x: 5, y: y + height - 30, width: 80, height: 120 };
    const long = { layout: { ...layout, maxScroll: 400 }, onTab };
    const frame: AnchorFrame = {
      ...EMPTY_FRAME,
      cardRects: new Map([[id, live]]),
      instanceOfCode: () => id,
      mainSchemeInstanceId: id,
    };
    const card = { kind: "card", code: cardId("01001") } as const;
    expect(resolveAnchor(card, long, frame)?.rect).toEqual({ ...live, height: 30 });
    expect(resolveAnchor({ kind: "zone", id: "mainScheme" }, long, frame)?.rect).toEqual({ ...live, height: 30 });
    expect(resolveAnchor(card, long, { ...frame, offTable: () => true })?.rect).toEqual(live);
  });

  it("two ids can share a zone (mainScheme and sideSchemes both live in threat)", () => {
    const options = { playerCount: 1 };
    const a = resolveAnchor({ kind: "zone", id: "mainScheme" }, anchorTable(DESKTOP, options), EMPTY_FRAME);
    const b = resolveAnchor({ kind: "zone", id: "sideSchemes" }, anchorTable(DESKTOP, options), EMPTY_FRAME);
    expect(a).toEqual(b);
  });
});

describe("resolveAnchor — action", () => {
  const rect: Rect = { x: 10, y: 20, width: 30, height: 40 };
  const frame: AnchorFrame = { ...EMPTY_FRAME, focusRects: new Map([["basic:changeForm", rect]]) };

  it("resolves 'flip' from the action bar's own 'basic:changeForm' focus key", () => {
    expect(resolveAnchor({ kind: "action", id: "flip" }, anchorTable(DESKTOP, { playerCount: 1 }), frame)).toEqual({
      rect,
      tab: null,
    });
  });

  it("is null when the action bar hasn't registered that key this draw", () => {
    expect(resolveAnchor({ kind: "action", id: "thwart" }, anchorTable(DESKTOP, { playerCount: 1 }), frame)).toBeNull();
  });
});

describe("resolveAnchor — card", () => {
  const BLACK_CAT = cardId("01002");
  const cat = toInstanceId("i4");
  const rect: Rect = { x: 1, y: 2, width: 3, height: 4 };

  it("resolves through instanceOfCode, then the frame's card rects", () => {
    const frame: AnchorFrame = {
      ...EMPTY_FRAME,
      cardRects: new Map([[cat, rect]]),
      instanceOfCode: (code) => (code === BLACK_CAT ? cat : null),
    };
    expect(resolveAnchor({ kind: "card", code: BLACK_CAT }, anchorTable(DESKTOP, { playerCount: 1 }), frame)).toEqual({
      rect,
      tab: null,
    });
  });

  it("is null when the code isn't on the perspective player's hand/play right now", () => {
    expect(
      resolveAnchor({ kind: "card", code: BLACK_CAT }, anchorTable(DESKTOP, { playerCount: 1 }), EMPTY_FRAME),
    ).toBeNull();
  });

  it("is null when the instance resolved but this draw never rendered it (off-tab)", () => {
    const frame: AnchorFrame = { ...EMPTY_FRAME, instanceOfCode: () => cat };
    expect(
      resolveAnchor({ kind: "card", code: BLACK_CAT }, anchorTable(DESKTOP, { playerCount: 1 }), frame),
    ).toBeNull();
  });
});

describe("resolveAnchor — a card in play behind another tab (#1753)", () => {
  const id = toInstanceId("i1");
  const frame: AnchorFrame = { ...EMPTY_FRAME, instanceOfCode: () => id, offTable: () => false };
  const anchor = { kind: "card", code: cardId("01006a") } as const;

  it("names the tab to switch to", () => {
    const table = anchorTable(PHONE, { playerCount: 1, activeTab: "enemies" as const });
    expect(resolveAnchor(anchor, table, frame)?.tab).toBe("me");
  });

  it("is null for a hand card, which every tab shows, and on the tab it should be on", () => {
    const enemies = anchorTable(PHONE, { playerCount: 1, activeTab: "enemies" as const });
    expect(resolveAnchor(anchor, enemies, { ...frame, offTable: () => true })).toBeNull();
    const me = anchorTable(PHONE, { playerCount: 1, activeTab: "me" as const });
    expect(resolveAnchor(anchor, me, frame)).toBeNull();
  });
});

describe("resolveAnchor — choice", () => {
  const rect: Rect = { x: 5, y: 6, width: 7, height: 8 };

  it("resolves from the caller's own choiceRects map", () => {
    const frame: AnchorFrame = { ...EMPTY_FRAME, choiceRects: new Map([["defend", rect]]) };
    expect(resolveAnchor({ kind: "choice", id: "defend" }, anchorTable(DESKTOP, { playerCount: 1 }), frame)).toEqual({
      rect,
      tab: null,
    });
  });

  it("is null with no choice open at all", () => {
    expect(
      resolveAnchor({ kind: "choice", id: "defend" }, anchorTable(DESKTOP, { playerCount: 1 }), EMPTY_FRAME),
    ).toBeNull();
  });
});

describe("instanceOfCode", () => {
  const P1 = playerId("p1");
  const BLACK_CAT = cardId("01002");
  const ENERGY = cardId("01088");
  const cat = toInstanceId("i4");
  const energy = toInstanceId("i38");
  const identity = toInstanceId("i1");

  function fixtureState(hand: readonly (typeof cat)[], playArea: readonly (typeof cat)[]): GameState {
    return {
      players: [
        {
          playerId: P1,
          seatIndex: 0,
          identity: {} as never,
          hand,
          deck: [],
          discard: [],
          playArea,
          dealtEncounter: [],
          resolving: [],
          setAside: [],
          separateDecks: {},
          eliminated: false,
        },
      ],
      instances: {
        [cat]: { cardId: BLACK_CAT } as never,
        [energy]: { cardId: ENERGY } as never,
      },
    } as unknown as GameState;
  }

  it("finds a card in hand", () => {
    expect(instanceOfCode(fixtureState([cat, energy], []), P1, BLACK_CAT)).toBe(cat);
  });

  it("finds a card in play", () => {
    expect(instanceOfCode(fixtureState([energy], [cat]), P1, BLACK_CAT)).toBe(cat);
  });

  it("is null when the code is nowhere the player has it right now", () => {
    expect(instanceOfCode(fixtureState([energy], []), P1, BLACK_CAT)).toBeNull();
  });

  it("is null for an unknown player", () => {
    expect(instanceOfCode(fixtureState([cat], []), playerId("p2"), BLACK_CAT)).toBeNull();
  });

  it("never matches an identity instance not in hand/playArea (e.g. the hero card itself)", () => {
    const state = fixtureState([], []);
    const withIdentity: GameState = {
      ...state,
      instances: { ...state.instances, [identity]: { cardId: cardId("01001a") } as never },
    };
    expect(instanceOfCode(withIdentity, P1, cardId("01001a"))).toBeNull();
  });
});

describe("anchorOffScreenX", () => {
  const screen: Rect = { x: 0, y: 0, width: 390, height: 844 };

  it("is true for a hand card past the right edge, as Cable's Build Support was at 390", () => {
    expect(anchorOffScreenX({ x: 499, y: 600, width: 101, height: 140 }, screen)).toBe(true);
  });

  it("is true for a card cut by either edge and false for one wholly on screen", () => {
    expect(anchorOffScreenX({ x: 340, y: 600, width: 101, height: 140 }, screen)).toBe(true);
    expect(anchorOffScreenX({ x: -20, y: 600, width: 101, height: 140 }, screen)).toBe(true);
    expect(anchorOffScreenX({ x: 100, y: 600, width: 101, height: 140 }, screen)).toBe(false);
  });
});
