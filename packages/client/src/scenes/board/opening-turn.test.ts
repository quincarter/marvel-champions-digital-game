import type Phaser from "phaser";
import { expect, it, vi } from "vitest";
import { OpeningTurn } from "./opening-turn.js";

vi.mock("phaser", () => ({ default: {} }));
vi.mock("../../ui/press-shield.js", () => ({ addPressShield: () => thing() }));
vi.mock("../../ui/tap.js", () => ({ onTap: () => {} }));
vi.mock("../../ui/theme.js", () => ({ textStyle: () => ({}) }));
vi.mock("../../ui/widgets.js", () => ({ fitText: () => {} }));

/** An object that takes any drawing call and hands itself back. */
function thing(): Phaser.GameObjects.Zone {
  const target: Record<string, unknown> = { active: true };
  const self: unknown = new Proxy(target, { get: (on, key) => (key in on ? on[key as string] : () => self) });
  return self as Phaser.GameObjects.Zone;
}

const scene = {
  add: { graphics: thing, text: thing, container: thing },
  scale: { gameSize: { width: 1440, height: 900 } },
} as unknown as Phaser.Scene;

it("puts the action buttons back in their places when it is skipped part way", () => {
  const button = { type: "Image", alpha: 1, y: 800, active: true };
  const opening = new OpeningTurn(0, false);
  opening.draw(
    scene,
    { x: 0, y: 0, width: 800, height: 600 },
    [button as unknown as Phaser.GameObjects.Image],
    { title: "Round 1", under: "Your turn" },
    () => {},
  );
  opening.advance(16);
  expect([button.alpha, button.y > 800]).toEqual([0, true]);
  opening.remove();
  expect([button.alpha, button.y]).toEqual([1, 800]);
});

it("spends the press that skips it, but not under reduced motion", () => {
  expect(new OpeningTurn(0, false).skip()).toBe(true);
  expect(new OpeningTurn(0, true).skip()).toBe(false);
});
