// @vitest-environment happy-dom
import "@mc/ui";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TableViewPageModel } from "../../../../components/table-view/table-view.types.js";
import { collectStops } from "../../../../dom/element-stops.js";
import { tableViewFit } from "../../../../view/table-view-fit.js";
import "../mc-table-view-page.js";
import type { McTableViewPage } from "../McTableViewPage.js";

const animate = vi.fn(() => ({ finished: Promise.resolve() }) as unknown as Animation);

afterEach(() => {
  document.body.replaceChildren();
  animate.mockClear();
});

const model = (width: number, height: number): TableViewPageModel => ({
  fit: tableViewFit(width, height),
  title: "Table view",
  layoutTitle: "Layout",
  choices: [
    { id: "one", name: "One", about: "First", picture: [], selected: true },
    { id: "two", name: "Two", about: "Second", picture: [], selected: false },
  ],
  language: "en",
  note: null,
  minions: null,
  stacks: null,
  forms: null,
  labels: null,
  doneLabel: "Done",
  doneGlyph: null,
  allSettingsLabel: "All display settings",
  live: "Your game stays right here.",
});

async function mount(width = 1440, height = 900, reducedMotion = false): Promise<McTableViewPage> {
  const el = document.createElement("mc-table-view-page");
  HTMLElement.prototype.animate = animate;
  el.reducedMotion = reducedMotion;
  el.model = model(width, height);
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const part = (el: McTableViewPage, selector: string) => el.shadowRoot!.querySelector<HTMLElement>(selector);

function heard(el: McTableViewPage) {
  const spy = vi.fn();
  el.addEventListener("mc-table-view", (event) => spy(event.detail));
  return spy;
}

describe("mc-table-view-page", () => {
  it("is a dialog named by its title, with a stop for each control", async () => {
    const el = await mount();
    const dialog = part(el, '[role="dialog"]')!;
    expect(part(el, `#${dialog.getAttribute("aria-labelledby")}`)!.textContent).toBe("Table view");
    expect(collectStops(el, { includeHidden: true }).map((stop) => stop.key)).toEqual([
      "layout:one",
      "layout:two",
      "all-settings",
      "done",
    ]);
  });

  it("says the layout pressed, All display settings and Done", async () => {
    const el = await mount();
    const spy = heard(el);
    part(el, "mc-layout-picker")!.shadowRoot!.querySelector<HTMLElement>('[data-stop="layout:two"]')!.click();
    part(el, '[data-stop="all-settings"]')!.click();
    part(el, '[data-stop="done"]')!.click();
    expect(spy.mock.calls.map(([detail]) => detail)).toEqual([
      { type: "layout", id: "two" },
      { type: "all-settings" },
      { type: "done" },
    ]);
  });

  it("stands a side panel at the fit's box, Done in the footer and the live line under the table", async () => {
    const el = await mount(1440, 900);
    expect(el.getAttribute("panel")).toBe("side");
    expect(part(el, ".panel")!.style.left).toBe("970px");
    expect(part(el, ".panel")!.style.width).toBe("470px");
    expect(part(el, "footer [data-stop='done']")).not.toBeNull();
    expect(part(el, ".live")!.textContent).toBe("Your game stays right here.");
  });

  it("says under the tiles that a pick could not be loaded", async () => {
    const el = await mount();
    el.model = { ...model(1440, 900), note: "Pick it again." };
    await el.updateComplete;
    expect(part(el, "[role='status']")!.textContent).toBe("Pick it again.");
  });

  it("stands a sheet on a tall screen, Done beside the title and no live line", async () => {
    const el = await mount(375, 667);
    expect(el.getAttribute("panel")).toBe("sheet");
    expect(part(el, ".panel")!.style.top).toBe(`${tableViewFit(375, 667).panelRect.y}px`);
    expect(part(el, "header [data-stop='done']")).not.toBeNull();
    expect(part(el, ".live")).toBeNull();
  });

  it("leaves the live line out where there is no room under the table", async () => {
    const el = await mount(860, 360);
    expect(part(el, ".live")!.style.height).not.toBe("");
    el.model = model(5000, 700);
    await el.updateComplete;
    expect(part(el, ".live")).toBeNull();
  });

  it("slides in once from its own edge, and out on leave", async () => {
    const el = await mount(375, 667);
    el.model = model(375, 667);
    await el.updateComplete;
    expect(animate).toHaveBeenCalledTimes(1);
    expect(animate.mock.calls[0]).toMatchObject([[{ transform: "translateY(100%)" }, { transform: "none" }], {}]);
    await el.leave();
    expect(animate.mock.calls[1]).toMatchObject([[{ transform: "none" }, { transform: "translateY(100%)" }], {}]);
    expect(part(el, ".panel")!.inert).toBe(true);
  });

  it("neither slides in nor out under reduced motion", async () => {
    const el = await mount(1440, 900, true);
    await el.leave();
    expect(animate).not.toHaveBeenCalled();
  });
});

it.each(["minions", "forms", "labels"] as const)(
  "draws the %s cells with a stop each and says the pick",
  async (type) => {
    const el = await mount();
    expect(part(el, "mc-segments")).toBeNull();
    el.model = {
      ...model(1440, 900),
      [type]: {
        title: "Title",
        detail: "Detail.",
        cells: ["auto", "stack"].map((value) => ({
          stop: `option:${type}-${value}`,
          label: value,
          selected: value === "auto",
          action: { type, value },
        })),
      },
    };
    await el.updateComplete;
    const spy = heard(el);
    await new Promise((done) => setTimeout(done));
    const stops = collectStops(el, { includeHidden: true });
    expect(stops.map((stop) => stop.key)).toEqual(
      expect.arrayContaining([`option:${type}-auto`, `option:${type}-stack`]),
    );
    stops.find((stop) => stop.key === `option:${type}-stack`)!.element.click();
    expect(spy.mock.calls.map(([detail]) => detail)).toEqual([{ type, value: "stack" }]);
  },
);
