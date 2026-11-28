// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "../mc-answer-row";
import type { McAnswerRow } from "../McAnswerRow";
import type { McAnswerChip } from "../mc-answer-row.types";

afterEach(() => document.body.replaceChildren());

async function mount(props: Partial<McAnswerRow>): Promise<McAnswerRow> {
  const el = document.createElement("mc-answer-row");
  Object.assign(el, props);
  document.body.append(el);
  await el.updateComplete;
  return el;
}

type Chip = HTMLElement & { action: unknown; label: string };
const chips = (el: McAnswerRow): Chip[] => [...el.shadowRoot!.querySelectorAll<Chip>("mc-chip")];
const stops = (el: McAnswerRow): string[] => chips(el).map((chip) => chip.dataset.stop!);

const watch: McAnswerChip = { stop: "row:watch:t2", label: "Watch", action: { type: "watch", table: "t2" } };
const drop: McAnswerChip = { stop: "row:drop:t2", label: "Drop table", action: { type: "drop", table: "t2" } };

describe("mc-answer-row", () => {
  it("plain look: says the heading and the detail in words and keys each chip by its stop, carrying its action", async () => {
    const el = await mount({ heading: "Table 2 · Playing", detail: "Pod A · 2 watching", answers: [watch, drop] });
    expect(el.getAttribute("look")).toBe("plain");
    expect(el.shadowRoot!.querySelector(".heading")!.textContent).toBe("Table 2 · Playing");
    expect(el.shadowRoot!.querySelector(".detail")!.textContent).toBe("Pod A · 2 watching");
    expect(stops(el)).toEqual(["row:watch:t2", "row:drop:t2"]);
    expect(chips(el)[0]!.action).toEqual({ type: "watch", table: "t2" });
    expect(el.shadowRoot!.querySelector(".art")).toBeNull();
  });

  it("dims a disabled chip, and raises the press from a chip as mc-pressed with its action", async () => {
    const el = await mount({ heading: "T", answers: [{ ...watch, disabled: true }, drop] });
    expect(chips(el)[0]!.hasAttribute("disabled")).toBe(true);
    expect(chips(el)[1]!.hasAttribute("disabled")).toBe(false);
    const seen: unknown[] = [];
    el.addEventListener("mc-pressed", (event) => seen.push((event as CustomEvent).detail));
    (chips(el)[1] as unknown as { press(): void }).press();
    expect(seen).toEqual([{ action: { type: "drop", table: "t2" }, hold: false }]);
  });

  it("boxed look: the status in words, done once answered, and an alert chip beside a chosen one", async () => {
    const replace: McAnswerChip = {
      stop: "replace:2",
      label: "Replace",
      action: { type: "replace", index: 2 },
      tone: "alert",
    };
    const keep: McAnswerChip = {
      stop: "keep:2",
      label: "Keep as a resource",
      action: { type: "keep", index: 2 },
      selected: true,
    };
    const el = await mount({
      look: "boxed",
      heading: "Shadowcat clashes",
      detail: "Kept as a resource",
      tone: "done",
      answers: [replace, keep],
    });
    expect(el.getAttribute("look")).toBe("boxed");
    expect(el.shadowRoot!.querySelector(".detail")!.getAttribute("data-tone")).toBe("done");
    expect(stops(el)).toEqual(["replace:2", "keep:2"]);
    expect(chips(el)[0]!.classList.contains("alert")).toBe(true);
    expect(chips(el)[0]!.hasAttribute("selected")).toBe(false);
    expect(chips(el)[1]!.hasAttribute("selected")).toBe(true);
  });

  it("boxed look: a lone answer is the only chip, and a pending detail says pending", async () => {
    const el = await mount({
      look: "boxed",
      heading: "A",
      detail: "Pick an answer",
      answers: [{ stop: "keep:2", label: "Keep", action: null }],
    });
    expect(stops(el)).toEqual(["keep:2"]);
    expect(el.shadowRoot!.querySelector(".detail")!.getAttribute("data-tone")).toBe("pending");
  });

  it("card look: the picture, the note in place of chips, and no .art without a picture", async () => {
    const el = await mount({
      look: "card",
      heading: "Rhino (5)",
      detail: "Table 2",
      note: "No hero can attack it.",
      picture: { src: null, missing: "Rhino" },
      cardId: "01090",
    });
    expect(el.shadowRoot!.querySelector(".art mc-picture-tile")).not.toBeNull();
    expect(el.shadowRoot!.querySelector(".note")!.textContent).toBe("No hero can attack it.");
    expect(chips(el)).toHaveLength(0);
    const bare = await mount({ look: "card", heading: "X" });
    expect(bare.shadowRoot!.querySelector(".art")).toBeNull();
    expect(bare.shadowRoot!.querySelector(".note")).toBeNull();
  });

  it("card look: raises the card hover from the picture, and not at all without a card id", async () => {
    const el = await mount({ look: "card", heading: "Rhino", picture: { src: null, missing: "R" }, cardId: "01090" });
    const seen: string[] = [];
    el.addEventListener("mc-card-hover", (event) =>
      seen.push((event as CustomEvent<{ cardId: string }>).detail.cardId),
    );
    const tile = el.shadowRoot!.querySelector<HTMLElement>(".art mc-picture-tile")!;
    const enter = (): void => {
      tile.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse", composed: true }));
    };
    enter();
    expect(seen).toEqual(["01090"]);
    el.cardId = "";
    await el.updateComplete;
    await (tile as unknown as { updateComplete: Promise<boolean> }).updateComplete;
    enter();
    expect(seen).toEqual(["01090"]);
  });
});
