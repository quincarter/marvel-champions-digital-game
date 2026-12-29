/** A card on the hero that lies in the play area says its count there, so the hero does not say it too. */
import type { InstanceId } from "@mc/engine";
import { expect, it, vi } from "vitest";
import type { CardMark } from "../../../view/loose-marks.js";
import type { BoardDrawContext } from "../context.js";
import { marksOn, urgentMarks } from "./marks.js";

vi.mock("../../../ui/theme.js", () => ({}));
vi.mock("../../../ui/widgets.js", () => ({}));
vi.mock("../selection.js", () => ({}));

const id = (name: string) => name as InstanceId;
const own: CardMark = { kind: "countdown", words: "4 of 5", tone: "danger" };
const said: CardMark = { ...own, words: "Hypnotic Gaze · 4 of 5", of: id("gaze") };
const other: CardMark = { ...own, words: "Drained of Power · 1 left", of: id("drained") };
const byCard = new Map([
  [id("hero"), [said, other]],
  [id("gaze"), [own]],
]);
const context = (...counted: string[]) =>
  ({
    tableMarks: { byCard },
    frame: { laidAside: { counted: new Set(counted) } },
  }) as unknown as BoardDrawContext;

it("leaves the hero the marks of the cards still on it", () => {
  expect(marksOn(context(), id("hero"))).toEqual([said, other]);
  expect(marksOn(context("gaze"), id("hero"))).toEqual([other]);
  expect(urgentMarks(context("gaze"), [id("hero")])).toEqual([other]);
});

it("leaves the card that lies in the play area its own", () => {
  expect(marksOn(context("gaze"), id("gaze"))).toEqual([own]);
  expect(marksOn(context(), id("nobody"))).toEqual([]);
});
