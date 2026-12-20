// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-online-quick.js";
import type { McOnlineQuick } from "../McOnlineQuick.js";
import type { OnlineQuickModel } from "../mc-online-quick.types.js";

afterEach(() => document.body.replaceChildren());

const chip = (key: string, label: string, selected = false) => ({
  key,
  label,
  selected,
  action: { type: "quick-pick", pick: "difficulty", value: "expert" } as const,
});

const model = (over: Partial<OnlineQuickModel> = {}): OnlineQuickModel => ({
  detail: "Find a seat.",
  toggle: { label: "Quick match", open: false, action: { type: "quick-open" } },
  form: null,
  looking: null,
  disabled: false,
  ...over,
});

const open = model({
  toggle: { label: "Quick match", open: true, action: { type: "quick-open" } },
  form: {
    query: "",
    placeholder: "Search scenarios",
    summary: "Looking for: Any scenario · Expert · Any mode",
    go: { label: "Find a seat", action: { type: "quick-go" } },
    groups: [
      { id: "scenario", label: "Scenario", chips: [chip("quick:scenario:any", "Any scenario", true)] },
      { id: "difficulty", label: "Difficulty", chips: [chip("quick:difficulty:expert", "Expert")] },
    ],
  },
});

async function mount(m: OnlineQuickModel): Promise<McOnlineQuick> {
  const el = document.createElement("mc-online-quick");
  el.model = m;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const stops = (el: HTMLElement): string[] =>
  [...el.shadowRoot!.querySelectorAll("mc-chip")].map((c) => (c as unknown as { stop: string }).stop);

describe("mc-online-quick", () => {
  it("is the line and the Quick match button while closed", async () => {
    const el = await mount(model());
    expect(el.shadowRoot!.querySelector("p")!.textContent).toBe("Find a seat.");
    expect(stops(el)).toEqual(["quick"]);
  });

  it("opens the form: the search, each group's chips, the summary and Find a seat", async () => {
    const el = await mount(open);
    expect(stops(el)).toEqual(["quick", "quick:scenario:any", "quick:difficulty:expert", "quick-go"]);
    expect(el.shadowRoot!.querySelector("mc-search-bar")!.getAttribute("search-stop")).toBe("quick-search");
    expect(el.shadowRoot!.querySelector(".summary")!.textContent).toBe("Looking for: Any scenario · Expert · Any mode");
  });

  it("says what a press does through the chip's own action", async () => {
    const el = await mount(open);
    const heard = vi.fn();
    el.addEventListener("mc-online", (event) => heard((event as CustomEvent).detail));
    const go = el.shadowRoot!.querySelectorAll("mc-chip")[3] as HTMLElement;
    go.click();
    expect(heard).toHaveBeenCalledExactlyOnceWith({ type: "quick-go" });
  });

  it("shows only Looking for a seat and Cancel while searching", async () => {
    const el = await mount(
      model({ looking: { label: "Looking for a seat…", cancel: "Cancel", action: { type: "quick-cancel" } } }),
    );
    expect(el.shadowRoot!.querySelector("[role=status]")!.textContent).toBe("Looking for a seat…");
    expect(stops(el)).toEqual(["quick-cancel"]);
  });
});
