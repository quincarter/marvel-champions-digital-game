// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import type { AccountEventDetail } from "../../shared/account-events.types.js";
import type { AccountMethodsModel } from "../../shared/account-methods.types.js";
import "../mc-account-methods.js";

afterEach(() => document.body.replaceChildren());

const model = (over: Partial<AccountMethodsModel> = {}): AccountMethodsModel => ({
  heading: "Ways to sign in",
  loading: null,
  failed: null,
  problem: null,
  rows: [
    { id: "a", name: "Google", label: "ann@gmail.test", remove: "Remove", why: null },
    { id: "b", name: "Email", label: "ann@gmail.test", remove: null, why: "Comes with Google" },
  ],
  inert: false,
  adds: [{ kind: "discord", label: "Add Discord" }],
  add: null,
  ...over,
});

async function pressAll(m: AccountMethodsModel) {
  const el = document.createElement("mc-account-methods");
  el.model = m;
  const seen: AccountEventDetail[] = [];
  el.addEventListener("mc-account", (event) => seen.push(event.detail));
  document.body.append(el);
  await el.updateComplete;
  const stops = [...el.shadowRoot!.querySelectorAll<HTMLElement>("[data-stop]")];
  for (const node of stops) node.dispatchEvent(new CustomEvent("mc-press"));
  return { el, seen, stops: stops.map((node) => node.getAttribute("data-stop")) };
}

describe("mc-account-methods", () => {
  it("draws Remove only where it works, then the add buttons", async () => {
    const t = await pressAll(model());
    expect(t.stops).toEqual(["method:a:remove", "method-add:discord"]);
    expect(t.seen).toEqual([
      { type: "method-remove", id: "a" },
      { type: "method-add", kind: "discord" },
    ]);
    expect(t.el.shadowRoot!.querySelector('[data-method="b"]')!.textContent).toContain("Comes with Google");
  });

  it("sends nothing for a Remove while inert", async () => {
    expect((await pressAll(model({ inert: true, adds: [] }))).seen).toEqual([]);
  });

  it("draws loading, and a failure with Try again", async () => {
    const loading = await pressAll(model({ rows: [], adds: [], loading: "Reading…" }));
    expect(loading.el.shadowRoot!.querySelector('[role="status"]')!.textContent).toBe("Reading…");
    const failed = await pressAll(model({ rows: [], adds: [], failed: { text: "No", retry: "Try again" } }));
    expect(failed.seen).toEqual([{ type: "methods-retry" }]);
  });
});
