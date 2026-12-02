// @vitest-environment happy-dom
import { html } from "lit";
import { afterEach, describe, expect, it } from "vitest";
import "./mc-app.js";
import type { McApp } from "./mc-app.js";
import { routeForPath } from "./routes.js";
import { PAGE_LIVE_EVENT, pageHeld } from "../services/overlay-layer.js";

const mounted: McApp[] = [];
async function mount(pages: Record<string, string> = {}): Promise<McApp> {
  const app = document.createElement("mc-app");
  app.pages = new Map(
    Object.entries(pages).map(([id, text]) => [id, () => html`<p class="page" data-page=${id}>${text}</p>`]),
  );
  document.body.append(app);
  mounted.push(app);
  await app.updateComplete;
  return app;
}
const route = (path: string) => routeForPath(path)!;
const outlet = (app: McApp): HTMLElement => app.querySelector<HTMLElement>("#mc-outlet")!;

afterEach(() => mounted.splice(0).forEach((app) => app.remove()));

describe("mc-app", () => {
  it("draws the box Phaser boots into, in its own light DOM", async () => {
    const app = await mount();
    expect(app.shadowRoot).toBeNull();
    expect(document.getElementById("game")).toBe(app.querySelector("#game"));
  });

  it("renders the committed route's page, and nothing for a route with only a Phaser host", async () => {
    const app = await mount({ decks: "Decks page" });
    app.show(route("/extras"));
    await app.updateComplete;
    expect(outlet(app).querySelector(".page")).toBeNull();
    app.show(route("/decks"));
    await app.updateComplete;
    expect(outlet(app).querySelector(".page")?.textContent).toBe("Decks page");
    expect(app.dataset.route).toBe("decks");
    expect(app.dataset.kind).toBe("panel");
    expect(outlet(app).dataset.route).toBe("decks");
  });

  it("shows only the last of several quick route changes, in one render, with no stale page left", async () => {
    const app = await mount({ decks: "A", extras: "B", credits: "C" });
    app.show(route("/decks"));
    app.show(route("/extras"));
    app.show(route("/credits"));
    await app.updateComplete;
    const pages = outlet(app).querySelectorAll(".page");
    expect(pages).toHaveLength(1);
    expect((pages[0] as HTMLElement).dataset.page).toBe("credits");
    expect(app.dataset.route).toBe("credits");
  });

  it("replaces the page whole when the route changes (keyed), so no element is reused across routes", async () => {
    const app = await mount({ decks: "A", extras: "B" });
    app.show(route("/decks"));
    await app.updateComplete;
    const first = outlet(app).querySelector(".page");
    app.show(route("/extras"));
    await app.updateComplete;
    const second = outlet(app).querySelector(".page");
    expect(second).not.toBe(first);
    expect(first?.isConnected).toBe(false);
  });

  it("hides the canvas on a panel route that has a Lit page, and shows it for a route with only a Phaser host", async () => {
    const app = await mount({ decks: "Decks page" });
    app.show(route("/decks"));
    expect(app.dataset.canvas).toBe("hidden");
    app.show(route("/extras"));
    expect(app.dataset.canvas).toBeUndefined();
    expect(app.hasPage(route("/decks"))).toBe(true);
    expect(app.hasPage(route("/extras"))).toBe(false);
  });

  it("draws no page and shows the canvas while the page's scene is not up, then draws it afresh at the next start", async () => {
    // A replay or join link opens on Boot's own screen while the current route is still the Title it starts on: the
    // canvas is that screen, so neither a hidden canvas nor an empty Title page may cover it.
    const app = await mount({ title: "Title page" });
    app.show(route("/"), 0);
    app.setCanvas("shown");
    await app.updateComplete;
    expect(app.dataset.canvas).toBeUndefined();
    expect(outlet(app).querySelector(".page")).toBeNull();
    app.show(route("/"), 1);
    await app.updateComplete;
    expect(app.dataset.canvas).toBe("hidden");
    expect(outlet(app).querySelector(".page")?.textContent).toBe("Title page");
    // A canvas overlay over the page hides the page, but keeps it drawn.
    app.setCanvas("overlay");
    await app.updateComplete;
    expect(app.dataset.canvas).toBe("overlay");
    expect(outlet(app).querySelector(".page")).not.toBeNull();
  });

  it("never hides the canvas on the table, even with a page registered", async () => {
    const app = await mount({ table: "x" });
    app.show(route("/table"));
    expect(app.dataset.canvas).toBeUndefined();
  });

  it("draws a page afresh for each visit, even to the route already up, with the visit's data", async () => {
    const app = document.createElement("mc-app");
    app.pages = new Map([["title", (data) => html`<p class="page" data-data=${JSON.stringify(data ?? null)}>t</p>`]]);
    document.body.append(app);
    mounted.push(app);
    await app.updateComplete;
    app.show(route("/"), 1, { n: 1 });
    await app.updateComplete;
    const first = outlet(app).querySelector(".page");
    app.show(route("/"), 2, { n: 2 });
    await app.updateComplete;
    const second = outlet(app).querySelector<HTMLElement>(".page");
    expect(second).not.toBe(first);
    expect(second?.dataset.data).toBe('{"n":2}');
  });

  it("marks the table route as the one that keeps the canvas", async () => {
    const app = await mount();
    app.show(route("/table"));
    expect(app.dataset.kind).toBe("table");
  });
});

describe("mc-app over a canvas overlay", () => {
  it("holds the page while a canvas overlay is up, and says the page is live again when it goes", async () => {
    const app = await mount({ extras: "Extras page" });
    app.show(route("/extras"));
    await app.updateComplete;
    const page = outlet(app).querySelector(".page")!;
    let live = 0;
    const heard = (): void => void live++;
    window.addEventListener(PAGE_LIVE_EVENT, heard);
    app.setCanvas("overlay");
    expect(pageHeld(page)).toBe(true);
    expect(live).toBe(0);
    app.setCanvas("hidden");
    expect(pageHeld(page)).toBe(false);
    expect(live).toBe(1);
    // Hidden to hidden (a sync with nothing changed) is not a page coming back.
    app.setCanvas("hidden");
    expect(live).toBe(1);
    window.removeEventListener(PAGE_LIVE_EVENT, heard);
  });
});
