// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cardId, trait, type AnyCard, type HeroIdentityCard } from "@mc/content";
import { HoverService } from "./hover-service.js";

const seen = vi.hoisted(() => ({ cards: [] as { hp: number; thw: number }[] }));
vi.mock("../../art/art-source.js", () => ({
  artFor: () => null,
  defaultFaceFor: () => ({ kind: "hero" }),
}));
vi.mock("../../view/generated-face-model.js", () => ({
  faceScaleOf: () => 1,
  statLineOf: () => "",
  faceModelOf: (card: { hp: number; hero: { thw: number } }) => {
    seen.cards.push({ hp: card.hp, thw: card.hero.thw });
    return { name: "Hero", typeLine: "", cost: null, traits: [], rulesText: "", resourceIcons: [], stats: [] };
  },
}));

const identity = {
  id: cardId("01001a"),
  type: "hero_identity",
  name: "Hero",
  hp: 10,
  hero: { thw: 1, traits: [trait("avenger")] },
  alternatePrintings: [
    { id: cardId("x.t.1g"), name: "Guardian", hp: 12, hero: { thw: 3, traits: [trait("guardian")] } },
  ],
} as unknown as HeroIdentityCard;

const hoverWith = (target: HTMLElement, face: unknown): void => {
  const rect = { left: 100, top: 100, width: 80, height: 112, x: 100, y: 100, right: 180, bottom: 212 };
  target.dispatchEvent(
    new CustomEvent("mc-card-hover", { bubbles: true, composed: true, detail: { cardId: "01001a", face, rect } }),
  );
};

let service: HoverService;
let root: HTMLElement;
beforeEach(() => {
  vi.useFakeTimers();
  seen.cards = [];
  root = document.createElement("div");
  document.body.append(root);
  service = new HoverService({
    cardOf: () => identity as AnyCard,
    scale: () => "2x",
    viewport: () => ({ width: 1920, height: 1080 }),
  });
  service.attach(root);
});
afterEach(() => {
  service.destroy();
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe("the hover popover for an identity printing (issue #1186)", () => {
  it("draws the printing's own record for a hero face naming it, and the main one otherwise", () => {
    hoverWith(root, { kind: "hero", printing: "x.t.1g" });
    vi.advanceTimersByTime(300);
    expect(seen.cards.at(-1)).toEqual({ hp: 12, thw: 3 });
    service.destroy();
    service = new HoverService({
      cardOf: () => identity as AnyCard,
      scale: () => "2x",
      viewport: () => ({ width: 1920, height: 1080 }),
    });
    service.attach(root);
    hoverWith(root, { kind: "hero" });
    vi.advanceTimersByTime(300);
    expect(seen.cards.at(-1)).toEqual({ hp: 10, thw: 1 });
  });
});
