// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-title-footer.js";
import { tap } from "../../../../dom/test-events.js";

afterEach(() => document.body.replaceChildren());

async function footer(aside: string | null = null) {
  const el = document.createElement("mc-title-footer");
  el.input = {
    note: "1065 / 3678 cartas listas",
    version: "v1.0.0",
    links: [
      { key: "discord", label: "Discord ↗" },
      { key: "release-notes", label: "Notas de la versión ↗" },
    ],
    aside,
  };
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-title-footer", () => {
  it("says the note, the version and each link as a focus stop", async () => {
    const root = (await footer()).shadowRoot!;
    expect(root.querySelector(".note")!.textContent).toBe("1065 / 3678 cartas listas");
    expect(root.querySelector(".version")!.textContent).toBe("v1.0.0");
    expect([...root.querySelectorAll(".link")].map((l) => l.getAttribute("data-stop"))).toEqual([
      "discord",
      "release-notes",
    ]);
    expect(root.querySelector(".aside")).toBeNull();
    expect(root.querySelector(".badge")).toBeNull();
  });

  it("puts a badge just before the version when there is one (the beta site)", async () => {
    const el = await footer();
    el.input = { ...el.input!, version: "v1.0.0-abc1234", badge: "Beta" };
    await el.updateComplete;
    const badge = el.shadowRoot!.querySelector(".badge")!;
    expect(badge.textContent).toBe("Beta");
    expect(badge.nextElementSibling!.className).toBe("version");
  });

  it("draws the sync chip above the line only while the device is synced, and its press reaches the page as sync-now", async () => {
    const el = await footer();
    expect(el.shadowRoot!.querySelector("mc-sync-chip")).toBeNull();
    el.input = {
      ...el.input!,
      sync: {
        status: "Sincronizado hace 2 min",
        attention: false,
        label: "Sincronizar ahora",
        busy: false,
        cooldown: false,
      },
    };
    await el.updateComplete;
    const chip = el.shadowRoot!.querySelector("mc-sync-chip")!;
    await chip.updateComplete;
    const actions: unknown[] = [];
    document.body.addEventListener("mc-pressed", (event) =>
      actions.push((event as CustomEvent<{ action: unknown }>).detail.action),
    );
    chip.click();
    expect(actions).toEqual(["sync-now"]);
  });

  it("hangs the aside line only when there is one", async () => {
    expect((await footer("Modo de ahorro de energía")).shadowRoot!.querySelector(".aside")!.textContent).toBe(
      "Modo de ahorro de energía",
    );
  });

  it("raises the link key as the action on click(), as the focus route presses it", async () => {
    const el = await footer();
    const seen: unknown[] = [];
    el.addEventListener("mc-pressed", (e) => seen.push(e.detail.action));
    el.shadowRoot!.querySelector<HTMLElement>('[data-stop="release-notes"]')!.click();
    expect(seen).toEqual(["release-notes"]);
  });

  const links = (...keys: string[]) => keys.map((key) => ({ key, label: key }));
  const press = (el: HTMLElement): string[] => {
    const seen: string[] = [];
    el.addEventListener("mc-pressed", (e) => seen.push(String(e.detail.action)));
    return seen;
  };
  const part = (el: HTMLElement, key: string): HTMLElement =>
    el.shadowRoot!.querySelector<HTMLElement>(`[data-stop="${key}"]`)!;

  it("presses once on a tap, on a click with no pointer and on a click the browser dispatches", async () => {
    const el = await footer();
    const seen = press(el);
    const link = part(el, "discord");
    tap(link);
    link.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true, detail: 1 }));
    link.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true }));
    link.click();
    expect(seen).toEqual(["discord", "discord", "discord"]);
  });

  it("leaves nothing bound to a link that goes away, and a changed link keeps its own key", async () => {
    const el = await footer();
    const seen = press(el);
    const gone = part(el, "release-notes");
    el.input = { ...el.input!, links: links("discord") };
    await el.updateComplete;
    tap(gone);
    gone.click();
    expect(seen).toEqual([]);
    el.input = { ...el.input!, links: links("store") };
    await el.updateComplete;
    tap(part(el, "store"));
    expect(seen).toEqual(["store"]);
  });

  it("finishes a press on the link it began on across a removal and a reorder", async () => {
    const el = await footer();
    const seen = press(el);
    const notes = part(el, "release-notes");
    const at = { bubbles: true, composed: true, clientX: 5, clientY: 5, pointerId: 1, button: 0 };
    notes.dispatchEvent(new PointerEvent("pointerdown", at));
    // The first link goes away and a new one comes in before the lift.
    el.input = { ...el.input!, links: links("store", "release-notes") };
    await el.updateComplete;
    expect(part(el, "release-notes")).toBe(notes);
    notes.dispatchEvent(new PointerEvent("pointerup", at));
    expect(seen).toEqual(["release-notes"]);
  });

  it("presses once, not twice, after it is removed and attached again", async () => {
    const el = await footer();
    const seen = press(el);
    el.remove();
    tap(part(el, "discord"));
    expect(seen).toEqual([]);
    document.body.append(el);
    await el.updateComplete;
    tap(part(el, "discord"));
    part(el, "discord").click();
    expect(seen).toEqual(["discord", "discord"]);
  });
});
