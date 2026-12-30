/** A card that counts toward something and has to be said in words on its host's tile is said once. */
import { expect, it, vi } from "vitest";
import type { AttachmentChip } from "../../../../view/board-model.js";
import type { CardMark } from "../../../../view/loose-marks.js";
import type { BoardDrawContext } from "../../context.js";
import { attachedPlates, saysMark } from "./attached.js";

vi.mock("../../../../ui/card-frame.js", () => ({}));
vi.mock("../../character-panel.js", () => ({
  chipText: (_ctx: unknown, one: { name: string }) => one.name,
  isOwed: () => false,
  isUsable: () => false,
  needsWords: (_ctx: unknown, one: { instanceId: string }) => one.instanceId !== "plain",
}));
vi.mock("../marks.js", () => ({
  marksOn: ({ tableMarks }: BoardDrawContext, id: never) => tableMarks?.byCard.get(id) ?? [],
}));
vi.mock("./tile-parts.js", () => ({}));

const chip = (instanceId: string) => ({ instanceId, name: instanceId }) as unknown as AttachmentChip;
const own: CardMark = { kind: "countdown", words: "4 of 5", tone: "danger" };
const ctx = { tableMarks: { byCard: new Map([["gaze", [own]]]) } } as unknown as BoardDrawContext;

it("by the card's own plate, as pressing and as red as the mark", () => {
  const attached = [chip("gaze"), chip("kiss"), chip("plain")];
  expect(attachedPlates(ctx, attached)).toEqual([
    { words: "gaze", rank: 1, tone: "danger", attached: "gaze" },
    { words: "kiss", rank: 6, tone: "note", attached: "kiss" },
  ]);
  const markOf = (of: string) => ({ ...own, of }) as CardMark;
  expect(saysMark(ctx, attached, markOf("gaze"))).toBe(true);
  // One with no words of its own, or not on the tile, leaves it to the mark.
  expect(saysMark(ctx, attached, markOf("plain"))).toBe(false);
  expect(saysMark(ctx, [], markOf("gaze"))).toBe(false);
  expect(saysMark(ctx, attached, own)).toBe(false);
});
