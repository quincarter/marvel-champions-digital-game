// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-deck-options.js";
import type { McDeckOptions } from "../McDeckOptions.js";
import { DECK_OPTIONS_EVENT, type DeckOptionsEventDetail, type DeckOptionsModel } from "../mc-deck-options.types.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<DeckOptionsModel> = {}): DeckOptionsModel => ({
  title: "Spider-Man / Justice",
  meta: "Core Set starter deck",
  status: { text: "Legal", problem: false },
  identityCardId: "01001a",
  picture: null,
  buttons: [
    { id: "play", label: "Play this deck", primary: true, enabled: true },
    { id: "edit", label: "Edit a copy", primary: false, enabled: true },
    { id: "check", label: "Check", primary: false, enabled: false, reason: "Not now" },
  ],
  notes: ["A note"],
  backLabel: "Back",
  ...over,
});

async function mount(m: DeckOptionsModel): Promise<McDeckOptions> {
  const element = document.createElement("mc-deck-options") as McDeckOptions;
  element.model = m;
  document.body.append(element);
  await element.updateComplete;
  return element;
}

const stop = (element: McDeckOptions, key: string): HTMLElement =>
  element.shadowRoot!.querySelector<HTMLElement>(`[data-stop="${key}"]`)!;

describe("mc-deck-options", () => {
  it("is a stop per action and Back, with the status in words and the notes", async () => {
    const element = await mount(model());
    expect(stop(element, "action:play")).not.toBeNull();
    expect(stop(element, "action:edit")).not.toBeNull();
    expect(stop(element, "back")).not.toBeNull();
    expect(element.shadowRoot!.querySelector(".status")!.textContent).toContain("✓ Legal");
    expect(element.shadowRoot!.querySelector(".note")!.textContent).toBe("A note");
  });

  it("raises an action for an enabled button, and says unavailable for a dimmed one", async () => {
    const element = await mount(model());
    const seen: DeckOptionsEventDetail[] = [];
    element.addEventListener(DECK_OPTIONS_EVENT, (event) => seen.push((event as CustomEvent).detail));
    stop(element, "action:edit").dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    stop(element, "action:check").dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    stop(element, "back").dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(seen).toEqual([{ type: "action", id: "edit" }, { type: "unavailable", id: "check" }, { type: "close" }]);
  });
});
