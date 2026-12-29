import type { PendingChoice } from "@mc/engine";
import { playerId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import type { Rect } from "./layout.js";
import {
  cardWithin,
  flightOutMs,
  flightOutProgress,
  flightPose,
  homePose,
  playerPickArea,
  playerPickConfirmLabel,
  playerPickDockCard,
  playerPickHealthLine,
  playerPickBlock,
  playerPickCaptionSpot,
  playerPickLayout,
  playerPickNarrationRoom,
  playerPickLead,
  playerPickMoment,
  playerPickSentences,
  playerPickOf,
  playerPickReturnOrder,
  playerPickWhy,
  popScale,
  popsMs,
  shortHeroNames,
  type PlayerPick,
} from "./player-pick.js";

type Asked = Parameters<typeof playerPickOf>[0];

const players = (count: number): Asked["options"] =>
  Array.from({ length: count }, (_, i) => ({
    optionId: `p${i + 1}`,
    label: `p${i + 1}`,
    ref: { kind: "player", playerId: playerId(`p${i + 1}`) },
  }));

const asked = (over: Partial<Asked> = {}): Asked => ({
  prompt: { kind: "orderPlayers", reason: "forEachPlayer" },
  options: players(2),
  ordered: true,
  minSelections: 2,
  maxSelections: 2,
  authority: "firstPlayerOrders",
  ...over,
});

const one = (over: Partial<Asked> = {}): Asked =>
  asked({
    prompt: { kind: "choosePlayer", slot: "target" },
    ordered: false,
    minSelections: 1,
    maxSelections: 1,
    authority: "player" as PendingChoice["authority"],
    ...over,
  });

const pickOf = (choice: Asked): PlayerPick => playerPickOf(choice)!;

describe("which questions are asked on the hero cards", () => {
  it("asks an order of the players, numbered, and a single player", () => {
    expect(pickOf(asked())).toMatchObject({ ordered: true, least: 2, most: 2 });
    expect(pickOf(asked({ prompt: { kind: "orderPlayers", reason: "dealEncounterCards" } })).ordered).toBe(true);
    expect(pickOf(one())).toMatchObject({ ordered: false, least: 1, most: 1 });
    expect(pickOf(asked({ options: players(4) })).options.map((o) => o.optionId)).toEqual(["p1", "p2", "p3", "p4"]);
  });

  it("leaves to the sheet one candidate, another prompt and a choice for the enemy team", () => {
    expect(playerPickOf(one({ options: players(1) }))).toBeNull();
    expect(playerPickOf(asked({ prompt: { kind: "orderLoopKeywords" } }))).toBeNull();
    expect(playerPickOf(one({ authority: "enemyTeam" }))).toBeNull();
    const mixed = [...players(1), { optionId: "none", label: "none", ref: { kind: "none" as const } }];
    expect(playerPickOf(one({ options: mixed }))).toBeNull();
  });
});

describe("what the panel says", () => {
  it("keeps the instruction in the collapsed sheet's words, saying what is still missing", () => {
    const order = pickOf(asked({ options: players(3), minSelections: 3, maxSelections: 3 }));
    expect(playerPickLead(order, 0)).toBe("Pick 3 players in order");
    expect(playerPickLead(order, 2)).toBe("Pick 1 more");
    expect(playerPickLead(order, 3)).toBe("Pick 3 players in order");
    expect(playerPickLead(pickOf(one()), 0)).toBe("Pick a player");
  });

  it("runs the rest on as sentences, with no dots between them", () => {
    expect(playerPickSentences(["Draw 1 card.", null, "Peril", ""])).toBe("Draw 1 card. Peril.");
  });

  it("names on the button what it does", () => {
    const order = pickOf(asked());
    expect(playerPickConfirmLabel(order, ["Iron Man"])).toBe("Confirm order");
    expect(playerPickConfirmLabel(order, ["Iron Man", "Spider-Man"])).toBe("Iron Man, then Spider-Man");
    const four = pickOf(asked({ options: players(4), minSelections: 4, maxSelections: 4 }));
    expect(playerPickConfirmLabel(four, ["Hulk", "Thor", "Groot", "Nova"])).toBe("Hulk, then Thor, +2");
    expect(playerPickConfirmLabel(pickOf(one()), ["Spider-Man"])).toBe("Choose Spider-Man");
    expect(playerPickConfirmLabel(pickOf(one()), [])).toBe("Choose");
  });

  it("says why from the prompt's own reason, and a single pick by the card's text", () => {
    const order = { kind: "orderPlayers", reason: "forEachPlayer" } as const;
    expect(playerPickWhy(order, "Assault on NORAD", "rules")).toBe(
      "Each player resolves Assault on NORAD in the order you pick",
    );
    expect(playerPickWhy(order, null, null)).toBe("Each player resolves this in the order you pick.");
    expect(playerPickWhy({ kind: "orderPlayers", reason: "dealEncounterCards" }, "Green Goblin", null)).toBe(
      "Encounter cards are dealt to the players in the order you pick",
    );
    expect(playerPickWhy({ kind: "choosePlayer", slot: "s" }, "Commander", "Draw 1 card.")).toBe("Draw 1 card.");
  });

  it("drops the alter-ego from a name unless two heroes would then read alike", () => {
    expect(shortHeroNames(["Spider-Man (Peter Parker)", "Iron Man"])).toEqual(["Spider-Man", "Iron Man"]);
    const two = ["Spider-Man (Peter Parker)", "Spider-Man (Miles Morales)"];
    expect(shortHeroNames(two)).toEqual(two);
  });
});

describe("where the cards stand", () => {
  const overlap = (a: Rect, b: Rect): boolean =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

  it.each([
    [375, 667],
    [412, 720],
    [412, 924],
    [667, 375],
    [768, 1024],
    [1024, 768],
    [1440, 900],
  ])("keeps every card, caption and View clear of the others and the panel at %ix%i", (width, height) => {
    for (const count of [2, 3, 4]) {
      const area = { x: 0, y: 0, width, height };
      const top = 50;
      const { panel, places } = playerPickLayout({ area, top, count });
      const blocks = places.map(({ card, view }) => ({
        x: card.x,
        y: card.y,
        width: card.width,
        height: view.y + view.height - card.y,
      }));
      expect(places).toHaveLength(count);
      blocks.forEach((block, i) => {
        expect(block.y).toBeGreaterThanOrEqual(top);
        expect(block.x).toBeGreaterThanOrEqual(0);
        expect(block.x + block.width).toBeLessThanOrEqual(width);
        expect(block.y + block.height).toBeLessThanOrEqual(height);
        expect(overlap(block, panel)).toBe(false);
        blocks.slice(i + 1).forEach((other) => expect(overlap(block, other)).toBe(false));
      });
      for (const { card, viewPress } of places) {
        expect(card.width).toBeGreaterThanOrEqual(56);
        expect(viewPress.height).toBeGreaterThanOrEqual(44);
        expect(viewPress.width).toBeGreaterThanOrEqual(44);
      }
    }
  });

  it("puts four in two rows on an upright phone and one row where the screen is wide", () => {
    const rows = (width: number, height: number) =>
      new Set(playerPickLayout({ area: { x: 0, y: 0, width, height }, top: 50, count: 4 }).places.map((p) => p.card.y))
        .size;
    expect(rows(412, 720)).toBe(2);
    expect(rows(375, 667)).toBe(2);
    expect(rows(667, 375)).toBe(1);
    expect(rows(1440, 900)).toBe(1);
  });

  it("stands the narration caption where it covers no card, stamp, name or the panel", () => {
    const screens = [
      [375, 667],
      [412, 924],
      [768, 1024],
      [1024, 768],
      [1440, 900],
      [667, 375],
      [924, 412],
    ] as const;
    // Where the cards, laid out with no room kept, leave the caption nowhere to stand. Every other case has a spot.
    const lost = [
      "375x667 x4 260x58",
      "375x667 x4 340x32",
      "412x924 x3 260x58",
      "412x924 x3 340x32",
      "412x924 x4 260x58",
      "412x924 x4 340x32",
      "768x1024 x4 260x58",
      "768x1024 x4 340x32",
      "667x375 x2 340x32",
    ];
    for (const [width, height] of screens) {
      for (const count of [2, 3, 4]) {
        const area = { x: 0, y: 0, width, height };
        const layout = playerPickLayout({ area, top: 50, count });
        for (const size of [
          { width: 260, height: 58 },
          { width: 340, height: 32 },
        ]) {
          const spot = playerPickCaptionSpot({ area, top: 50, layout, size });
          const at = `${width}x${height} x${count} ${size.width}x${size.height}`;
          expect(spot === null, at).toBe(lost.includes(at));
          if (!spot) continue;
          expect(spot.y).toBeGreaterThanOrEqual(50);
          expect(spot.x).toBeGreaterThanOrEqual(0);
          expect(spot.x + spot.width).toBeLessThanOrEqual(width);
          expect(overlap(spot, layout.panel)).toBe(false);
          for (const place of layout.places) expect(overlap(spot, playerPickBlock(place))).toBe(false);
        }
      }
    }
    // With the room kept for it, a one-line caption stands at every size and count.
    for (const [width, height] of screens) {
      for (const count of [2, 3, 4]) {
        const area = { x: 0, y: 0, width, height };
        const narration = playerPickNarrationRoom(area);
        const layout = playerPickLayout({ area, top: 50, count, narration });
        // Sideways a caption too wide for the corner over the panel is stacked (`scenes/players-pick/stage.ts`).
        const widest = width > height && height < 500 ? layout.panel.width - 8 : width - 16;
        const size = { width: Math.min(330, widest), height: narration };
        expect(playerPickCaptionSpot({ area, top: 50, layout, size }), `${width}x${height} x${count}`).not.toBeNull();
        for (const { card } of layout.places) expect(card.width).toBeGreaterThanOrEqual(56);
      }
    }
    // The reference upright phone and desktop have room over two cards.
    for (const [width, height] of [
      [412, 924],
      [1440, 900],
    ] as const) {
      const area = { x: 0, y: 0, width, height };
      const layout = playerPickLayout({ area, top: 50, count: 2 });
      const spot = playerPickCaptionSpot({ area, top: 50, layout, size: { width: 260, height: 58 } })!;
      expect(spot.y + spot.height).toBeLessThan(layout.places[0]!.card.y);
    }
  });

  it("keeps a whole one-line caption's height: a phone's smaller, a larger screen's from 600 wide up", () => {
    const room = (width: number, height: number) => playerPickNarrationRoom({ x: 0, y: 0, width, height });
    expect(room(375, 667)).toBe(34);
    expect(room(667, 375)).toBe(34);
    expect(room(768, 1024)).toBe(47);
    expect(room(1440, 900)).toBe(47);
  });

  it("keeps the cards their size where the caption has the free corner over a sideways phone's panel", () => {
    for (const count of [2, 3, 4]) {
      const area = { x: 0, y: 0, width: 667, height: 375 };
      const kept = playerPickLayout({ area, top: 50, count, narration: playerPickNarrationRoom(area) });
      expect(kept).toEqual(playerPickLayout({ area, top: 50, count }));
    }
  });

  it("keeps clear of a panel docked at the side, and takes the whole screen over one docked at the foot", () => {
    const screen = { x: 0, y: 0, width: 1440, height: 900 };
    const side = { x: 965, y: 110, width: 475, height: 790 };
    expect(playerPickArea(screen, side).width).toBe(965);
    expect(playerPickDockCard(screen, side)?.rail.x).toBeGreaterThan(965);
    const phone = { x: 0, y: 0, width: 412, height: 924 };
    const foot = { x: 0, y: 575, width: 412, height: 349 };
    expect(playerPickArea(phone, foot)).toEqual(phone);
    expect(playerPickDockCard(phone, foot)).toBeNull();
    expect(playerPickDockCard(screen, null)).toBeNull();
  });
});

describe("the flight", () => {
  const from = { x: 10, y: 20, width: 40, height: 56 };
  const to = { x: 200, y: 300, width: 80, height: 112 };
  // The container's offset and scale applied to a point of the card drawn at `rect`.
  const at = (pose: { x: number; y: number; scale: number }, rect: Rect) => ({
    x: pose.x + pose.scale * rect.x,
    y: pose.y + pose.scale * rect.y,
    width: pose.scale * rect.width,
    height: pose.scale * rect.height,
  });

  it("leaves where the player is and lands in its place", () => {
    expect(at(flightPose(from, to, 0), to)).toEqual(from);
    expect(at(flightPose(from, to, 1), to)).toEqual(to);
  });

  it("goes home from where it lies to where the player is now", () => {
    expect(at(homePose(to, from, 0), to)).toEqual(to);
    expect(at(homePose(to, from, 1), to)).toEqual(from);
  });

  it("sets the cards off one after the other", () => {
    expect(flightOutProgress(1, 50)).toBe(0);
    expect(flightOutProgress(0, 50)).toBeGreaterThan(0);
    expect(flightOutProgress(3, flightOutMs(4))).toBe(1);
  });

  it("pops the picked in order before they go", () => {
    expect(popScale(0, 90)).toBeGreaterThan(1);
    expect(popScale(1, 90)).toBe(1);
    expect(popsMs(2)).toBe(290);
    expect(popsMs(0)).toBe(0);
  });

  it("takes the chosen one home last", () => {
    expect(playerPickReturnOrder(pickOf(one({ options: players(3) })), ["p1"])).toEqual(["p2", "p3", "p1"]);
    expect(playerPickReturnOrder(pickOf(asked()), ["p2", "p1"])).toEqual(["p2", "p1"]);
  });

  it("takes a card's shape out of the middle of a strip or a side", () => {
    const strip = cardWithin({ x: 0, y: 0, width: 300, height: 56 });
    expect(strip.height).toBe(56);
    expect(strip.x + strip.width / 2).toBe(150);
    const side = cardWithin({ x: 0, y: 0, width: 40, height: 600 });
    expect(side.width).toBe(40);
    expect(side.y + side.height / 2).toBe(300);
  });
});

describe("when the cards set off", () => {
  const now = {
    covered: false,
    boostSpotlight: false,
    waitedMs: 500,
    band: false,
    artReady: true,
    reducedMotion: false,
  };

  it("waits for the phase band, but not for ever", () => {
    expect(playerPickMoment({ ...now, band: true })).toBe("wait");
    expect(playerPickMoment({ ...now, band: true, waitedMs: 60_000 })).toBe("fly");
    expect(playerPickMoment(now)).toBe("fly");
  });

  it("stays off the screen while the boost spotlight plays, or while the phase covers it", () => {
    expect(playerPickMoment({ ...now, boostSpotlight: true })).toBe("covered");
    expect(playerPickMoment({ ...now, boostSpotlight: true, reducedMotion: true })).toBe("covered");
    expect(playerPickMoment({ ...now, covered: true })).toBe("covered");
  });

  it("waits a moment and for the pictures, unless motion is reduced", () => {
    expect(playerPickMoment({ ...now, waitedMs: 0 })).toBe("wait");
    expect(playerPickMoment({ ...now, waitedMs: 150, artReady: false })).toBe("wait");
    expect(playerPickMoment({ ...now, waitedMs: 0, artReady: false, reducedMotion: true })).toBe("fly");
  });
});

describe("a player's line under their card", () => {
  it("says sitting out or eliminated first", () => {
    expect(playerPickHealthLine({ sittingOut: true }, "Hero", "HP 3/10")).toBe("SITTING OUT · Hero · HP 3/10");
    expect(playerPickHealthLine({ eliminated: true }, null, "HP 0/10")).toBe("ELIMINATED · HP 0/10");
    expect(playerPickHealthLine({}, "Alter-ego", null)).toBe("Alter-ego");
  });
});
