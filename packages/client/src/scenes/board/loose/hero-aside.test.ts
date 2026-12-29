/** The small cards over a hero's name: his own, the campaign's and the ones that count, each drawn once or left out. */
import { beforeEach, expect, it, vi } from "vitest";
import type { TableSide } from "../../../view/layout.js";
import type { HeroSideCards } from "../../../view/hero-side-cards.js";
import type { CountedCard } from "../../../view/counted-cards.js";
import { heroAside } from "../../../view/own-cards.js";
import { emptyFrame, type BoardDrawContext } from "../context.js";
import { drawCountedCard, drawSmallCampaignCards } from "./campaign-cards.js";
import { heroAsideOf } from "./hero-aside.js";
import { drawOwnCards } from "./own-cards.js";

vi.mock("./campaign-cards.js", () => ({ drawCountedCard: vi.fn(), drawSmallCampaignCards: vi.fn() }));
vi.mock("./own-cards.js", () => ({ drawOwnCards: vi.fn() }));
vi.mock("../context.js", () => ({
  emptyFrame: () => ({ laidAside: { own: new Set(), campaign: new Set() } }),
}));

const side = {
  rect: { x: 0, y: 50, width: 324, height: 850 },
  info: { x: 10, y: 540, width: 250, height: 340 },
  lean: { edge: "right", by: 54 },
} as TableSide;
const cards = { own: [{ key: "dense" }], campaign: [{ instanceId: "won" }], seat: "p1" } as unknown as HeroSideCards;
const counted = (...ids: string[]) => ({
  host: "hero" as never,
  cards: ids.map((instanceId) => ({ chip: { instanceId } }) as unknown as CountedCard),
});
const room = { stackTop: 700, tagFoot: 80 };
const context = () => ({ frame: emptyFrame() }) as unknown as BoardDrawContext;

beforeEach(() => vi.clearAllMocks());

it("lays the counted cards after the campaign's, each in a place of its own", () => {
  const ctx = context();
  const places = heroAside(side, { own: 1, campaign: 3 }, room)!;
  heroAsideOf(ctx, side, cards, room, counted("gaze", "kiss"))!.draw();
  expect(drawOwnCards).toHaveBeenCalledOnce();
  expect(drawSmallCampaignCards).toHaveBeenCalledWith(ctx, places.campaign, cards.campaign);
  expect(vi.mocked(drawCountedCard).mock.calls.map(([, card, at]) => [card.chip.instanceId, at])).toEqual([
    ["gaze", places.campaign[1]],
    ["kiss", places.campaign[2]],
  ]);
  expect([...ctx.frame.laidAside.own, ...ctx.frame.laidAside.campaign]).toEqual(["dense", "won"]);
});

it("lays nothing where the counted cards find no room, so the side says them in words", () => {
  const many = counted(...Array.from({ length: 12 }, (_, index) => `counts${index}`));
  expect(heroAside(side, { own: 1, campaign: 13 }, room)).toMatchObject({ campaign: [] });
  expect(heroAsideOf(context(), side, cards, room, many)).toBeNull();
  expect(heroAsideOf(context(), side, cards, room, counted())).not.toBeNull();
});
