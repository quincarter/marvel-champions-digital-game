// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  LAYOUT_OPTIONS_CHANGE,
  type LayoutOptionsElement,
  type TableLayoutEntry,
} from "../../../../table-layouts/table-layout.js";
import type { McLayoutOptions } from "../McLayoutOptions.js";
import "../mc-layout-options.js";

afterEach(() => document.body.replaceChildren());

const entry = (id: string, loadOptions?: TableLayoutEntry["loadOptions"]): TableLayoutEntry => ({
  id,
  name: { en: id, es: id },
  about: { en: "", es: "" },
  picture: [],
  load: () => Promise.reject(new Error("unused")),
  ...(loadOptions ? { loadOptions } : {}),
});
const maker = async () => () => document.createElement("div") as unknown as LayoutOptionsElement;

async function mount(layouts: readonly TableLayoutEntry[], id: string) {
  const el = document.createElement("mc-layout-options") as McLayoutOptions;
  const changed = vi.fn();
  el.addEventListener(LAYOUT_OPTIONS_CHANGE, changed);
  el.layouts = layouts;
  el.layoutId = id;
  el.stopPrefix = "option:";
  document.body.append(el);
  await el.updateComplete;
  await new Promise((done) => setTimeout(done));
  await el.updateComplete;
  return { el, changed };
}

const shown = (el: McLayoutOptions) => el.shadowRoot!.querySelector<LayoutOptionsElement>("div");

describe("mc-layout-options", () => {
  it("shows the layout's own element, and takes it away for a layout with none", async () => {
    const layouts = [entry("has", maker), entry("none")];
    const { el, changed } = await mount(layouts, "has");
    expect(shown(el)!.stopPrefix).toBe("option:");
    expect(changed).toHaveBeenCalled();
    el.layoutId = "none";
    await el.updateComplete;
    expect(shown(el)).toBeNull();
    expect(el.hidden).toBe(true);
  });

  it("shows nothing when they cannot be fetched, and tries again when the screen is reopened", async () => {
    const load = vi.fn<NonNullable<TableLayoutEntry["loadOptions"]>>().mockRejectedValueOnce(new Error("offline"));
    load.mockImplementation(maker);
    const layouts = [entry("flaky", load)];
    const first = await mount(layouts, "flaky");
    expect(shown(first.el)).toBeNull();
    const again = await mount(layouts, "flaky");
    expect(shown(again.el)).not.toBeNull();
  });
});
