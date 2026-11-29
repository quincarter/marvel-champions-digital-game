import { afterEach, describe, expect, it } from "vitest";
import "../mc-tip-plate.js";
import type { McTipPlate } from "../McTipPlate.js";

afterEach(() => document.body.replaceChildren());

const rect = (x: number, y: number, width: number, height: number): DOMRect =>
  ({ x, y, width, height, left: x, top: y, right: x + width, bottom: y + height, toJSON: () => ({}) }) as DOMRect;

/** A plate under a control: the control at (200, 100) 40x40, the plate at (100, 155) 300x120, a 15px gap between. */
async function mount(anchorHovered = false): Promise<{ plate: McTipPlate; seen: boolean[] }> {
  const anchor = document.createElement("div");
  anchor.getBoundingClientRect = () => rect(200, 100, 40, 40);
  Object.assign(anchor, { matches: (selector: string) => selector === ":hover" && anchorHovered });
  document.body.append(anchor);
  const plate = document.createElement("mc-tip-plate") as McTipPlate;
  Object.assign(plate, { heading: "Justice", tagline: "t", body: "b", linkLabel: "Aspects", anchor });
  document.body.append(plate);
  await plate.updateComplete;
  plate.shadowRoot!.querySelector<HTMLElement>(".plate")!.getBoundingClientRect = () => rect(100, 155, 300, 120);
  await plate.updateComplete;
  const seen: boolean[] = [];
  plate.addEventListener("mc-tip-hover", (event) => seen.push((event as CustomEvent<{ over: boolean }>).detail.over));
  return { plate, seen };
}

const move = (plate: McTipPlate, x: number, y: number, pointerType = "mouse"): void => {
  plate.dispatchEvent(new PointerEvent("pointermove", { clientX: x, clientY: y, pointerType }));
};

describe("mc-tip-plate hover region", () => {
  it("is one region from the control across the gap to the plate, and closes only when the mouse leaves it", async () => {
    const { plate, seen } = await mount();
    move(plate, 220, 120); // on the control, under the plate's backdrop
    move(plate, 220, 148); // in the gap
    move(plate, 250, 200); // on the plate
    expect(seen).toEqual([true]);
    move(plate, 20, 20); // away
    expect(seen).toEqual([true, false]);
    move(plate, 20, 30);
    expect(seen).toEqual([true, false]);
  });

  it("does not close a tip opened with the mouse elsewhere until the mouse has been in the region", async () => {
    const { plate, seen } = await mount();
    move(plate, 20, 20);
    move(plate, 30, 40);
    expect(seen).toEqual([]);
    move(plate, 250, 200);
    move(plate, 20, 20);
    expect(seen).toEqual([true, false]);
  });

  it("is armed from the start when the mouse was resting on the control as the plate opened", async () => {
    const { plate, seen } = await mount(true);
    plate.requestUpdate();
    await plate.updateComplete;
    move(plate, 20, 20);
    expect(seen).toEqual([false]);
  });

  it("closes when the mouse leaves the window, and ignores a finger", async () => {
    const { plate, seen } = await mount();
    move(plate, 250, 200, "touch");
    expect(seen).toEqual([]);
    move(plate, 250, 200);
    plate.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
    expect(seen).toEqual([true, false]);
  });
});
