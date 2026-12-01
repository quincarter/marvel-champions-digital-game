// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "../mc-seats-avatar.js";
import type { McSeatsAvatar } from "../McSeatsAvatar.js";
import type { SeatsTeamAvatarModel } from "../../seats.types.js";

afterEach(() => document.body.replaceChildren());

const hero: SeatsTeamAvatarModel = {
  index: 0,
  frame: "filled",
  number: "1",
  picture: { src: "spidey.jpg" },
  cardId: "01001a",
  label: "Seat 1: Spider-Man",
};

async function mount(avatar: SeatsTeamAvatarModel): Promise<McSeatsAvatar> {
  const element = document.createElement("mc-seats-avatar") as McSeatsAvatar;
  element.avatar = avatar;
  document.body.append(element);
  await element.updateComplete;
  return element;
}

const mouse = (type: string): Event => Object.assign(new Event(type), { pointerType: "mouse" });

describe("mc-seats-avatar", () => {
  it("is an image named for its seat, framed by its state, with the number on it", async () => {
    const element = await mount(hero);
    expect(element.getAttribute("role")).toBe("img");
    expect(element.getAttribute("aria-label")).toBe("Seat 1: Spider-Man");
    expect(element.dataset.frame).toBe("filled");
    expect(element.shadowRoot!.querySelector(".number")!.textContent).toBe("1");
    expect(element.shadowRoot!.querySelector("mc-picture-tile")).not.toBeNull();
  });

  it("raises the hover for the hero (identity) face when a mouse enters, and ends it when it leaves", async () => {
    const element = await mount(hero);
    const seen: { type: string; detail: unknown }[] = [];
    for (const type of ["mc-card-hover", "mc-card-hover-end"])
      element.addEventListener(type, (event) => seen.push({ type, detail: (event as CustomEvent).detail }));
    element.dispatchEvent(mouse("pointerenter"));
    element.dispatchEvent(mouse("pointerleave"));
    expect(seen.map((one) => one.type)).toEqual(["mc-card-hover", "mc-card-hover-end"]);
    expect(seen[0]!.detail).toMatchObject({ cardId: "01001a", face: { kind: "hero" } });
  });

  it("is hover-only: a right-click or a hold raises no Inspect, so the bubble's own press owns them", async () => {
    const element = await mount(hero);
    const inspected: unknown[] = [];
    element.addEventListener("mc-card-inspect", (event) => inspected.push((event as CustomEvent).detail));
    element.dispatchEvent(new Event("contextmenu", { bubbles: true, cancelable: true }));
    element.dispatchEvent(Object.assign(new Event("pointerdown", { bubbles: true }), { pointerType: "touch" }));
    expect(inspected).toEqual([]);
  });

  it("is no card picture on an empty slot", async () => {
    const element = await mount({ ...hero, frame: "activeEmpty", picture: null, cardId: null, label: "Seat 2: empty" });
    const hovered: unknown[] = [];
    element.addEventListener("mc-card-hover", (event) => hovered.push(event));
    element.dispatchEvent(mouse("pointerenter"));
    expect(hovered).toEqual([]);
  });
});
