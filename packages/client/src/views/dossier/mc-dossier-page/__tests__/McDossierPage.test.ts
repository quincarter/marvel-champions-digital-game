// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import {
  findAll,
  hero,
  issueRow,
  log,
  mount,
  seatCard,
  seatSwitch,
  table,
  wordsOf,
  world,
} from "../../../../components/dossier/test-support.js";
import type { DossierBodyModel, DossierEvent } from "../../../../components/dossier/dossier.types.js";
import type { DossierPageModel } from "../mc-dossier-page.types.js";
import "../mc-dossier-page.js";

afterEach(() => document.body.replaceChildren());

const tabs = [
  { id: "overview", label: "Overview" },
  { id: "log", label: "Log" },
  { id: "heroes", label: "Heroes" },
  { id: "issues", label: "Issues" },
];

const overview: DossierBodyModel = {
  tab: "overview",
  overview: {
    hidden: null,
    seats: [seatCard],
    wallets: null,
    pool: null,
    ladder: null,
    reputation: null,
    sideSchemes: table,
    missions: null,
    still: null,
    world,
  },
};

const model = (body: DossierBodyModel | null, edit = false, phone = false): DossierPageModel => ({
  phone,
  stacked: phone,
  topBar: { backLabel: "◂ Cover", backName: "Cover", title: "Dossier", right: "After issue #1", backGlyph: null },
  art: null,
  status: body ? null : "Loading…",
  retry: null,
  tabs,
  tab: body?.tab ?? "overview",
  body,
  edit: edit ? { label: "Edit Hawkeye's deck", glyph: null } : null,
});

const log1: DossierBodyModel = { tab: "log", log };

const stops = (el: Element): string[] =>
  findAll(el, "[data-stop]")
    .map((node) => node.getAttribute("data-stop") ?? "")
    .sort();

const events = (el: Element): DossierEvent[] => {
  const seen: DossierEvent[] = [];
  el.addEventListener("mc-dossier", (event) => seen.push((event as CustomEvent<DossierEvent>).detail));
  return seen;
};

describe("mc-dossier-page for a stored online copy", () => {
  const copyModel = (): DossierPageModel => ({
    ...model(overview),
    copy: { chip: "Online copy", note: "Table of Olga · Your seat: #2", notice: null },
    continueOnline: { label: "Continue online", glyph: null },
  });

  it("shows the Online copy chip and whose table it was, and Continue online as the one action", async () => {
    const el = await mount<HTMLElementTagNameMap["mc-dossier-page"]>("mc-dossier-page", { model: copyModel() });
    expect(wordsOf(el)).toContain("Table of Olga · Your seat: #2");
    expect(findAll(el, "mc-stamp")[0]?.getAttribute("label")).toBe("Online copy");
    expect(stops(el)).toContain("continue-online");
    expect(stops(el)).not.toContain("edit-deck");
    expect(stops(el)).not.toContain("switch-hero");
  });

  it("raises continue-online on a press", async () => {
    const el = await mount<HTMLElementTagNameMap["mc-dossier-page"]>("mc-dossier-page", { model: copyModel() });
    const seen = events(el);
    findAll(el, "[data-stop='continue-online']")[0]!.click();
    expect(seen).toEqual([{ type: "continue-online" }]);
  });

  it("says why a Continue online did nothing", async () => {
    const m = copyModel();
    const el = await mount<HTMLElementTagNameMap["mc-dossier-page"]>("mc-dossier-page", {
      model: { ...m, copy: { ...m.copy!, notice: "A pack is not installed." } },
    });
    expect(wordsOf(el)).toContain("A pack is not installed.");
  });

  it("a finished copy offers no action at all", async () => {
    const el = await mount<HTMLElementTagNameMap["mc-dossier-page"]>("mc-dossier-page", {
      model: { ...copyModel(), continueOnline: null },
    });
    expect(stops(el)).not.toContain("continue-online");
  });
});

describe("mc-dossier-page", () => {
  it("says it is loading while there is no body, with no tabs", async () => {
    const el = await mount<HTMLElementTagNameMap["mc-dossier-page"]>("mc-dossier-page", { model: model(null) });
    expect(wordsOf(el)).toContain("Loading…");
    expect(stops(el)).toEqual(["back"]);
  });

  it("draws the Overview under the tab rail, with the tabs and Back as stops", async () => {
    const el = await mount<HTMLElementTagNameMap["mc-dossier-page"]>("mc-dossier-page", { model: model(overview) });
    expect(wordsOf(el)).toContain("SPIDER-MAN");
    expect(wordsOf(el)).toContain("MISSION PREP");
    expect(wordsOf(el)).toContain("Delay counters");
    expect(stops(el)).toEqual(["back", "tab:heroes", "tab:issues", "tab:log", "tab:overview"]);
  });

  it("raises one typed event for Back and for a tab", async () => {
    const el = await mount<HTMLElementTagNameMap["mc-dossier-page"]>("mc-dossier-page", { model: model(overview) });
    const seen = events(el);
    findAll(el, "[data-stop='tab:log']")[0]!.click();
    findAll(el, "[data-stop='back']")[0]!.click();
    expect(seen).toEqual([{ type: "tab", tab: "log" }, { type: "back" }]);
  });

  it("draws the Log with its citation, the Heroes tab with its seat stops and edit bar, and the Issues rows", async () => {
    const logEl = await mount<HTMLElementTagNameMap["mc-dossier-page"]>("mc-dossier-page", {
      model: model({ tab: "log", log }),
    });
    expect(wordsOf(logEl)).toContain("p. 7");
    expect(wordsOf(logEl)).toContain("In force now");
    document.body.replaceChildren();

    const heroesEl = await mount<HTMLElementTagNameMap["mc-dossier-page"]>("mc-dossier-page", {
      model: model(
        {
          tab: "heroes",
          heroes: { seats: [seatSwitch, { ...seatSwitch, number: 3, stop: "seat:3", selected: false }], hero },
        },
        true,
      ),
    });
    expect(stops(heroesEl)).toContain("seat:2");
    expect(stops(heroesEl)).toContain("edit-deck");
    const seen = events(heroesEl);
    findAll(heroesEl, "[data-stop='seat:3']")[0]!.click();
    findAll(heroesEl, "[data-stop='edit-deck']")[0]!.click();
    expect(seen).toEqual([{ type: "seat", seat: 3 }, { type: "edit-deck" }]);
    document.body.replaceChildren();

    const issuesEl = await mount<HTMLElementTagNameMap["mc-dossier-page"]>("mc-dossier-page", {
      model: model({
        tab: "issues",
        issues: [
          issueRow,
          { ...issueRow, nodeId: "n2", stop: "issue:n2", status: "sealed", kicker: "#2 · SEALED", result: null },
        ],
      }),
    });
    // Only a finished issue is a stop; a sealed one is a plain row.
    expect(stops(issuesEl)).toContain("issue:n1");
    expect(stops(issuesEl)).not.toContain("issue:n2");
    const issueEvents = events(issuesEl);
    findAll(issuesEl, "[data-stop='issue:n1']")[0]!.click();
    expect(issueEvents).toEqual([{ type: "issue", nodeId: "n1" }]);
  });

  it("is one column on a phone", async () => {
    const el = await mount<HTMLElementTagNameMap["mc-dossier-page"]>("mc-dossier-page", {
      model: model(overview, false, true),
    });
    expect(el.hasAttribute("phone")).toBe(true);
    expect(findAll(el, "mc-dossier-overview")[0]!.hasAttribute("phone")).toBe(true);
  });

  describe("its motion", () => {
    it("arrives once, when there is a run to show, and never again on a redraw or another tab", async () => {
      const el = await mount<HTMLElementTagNameMap["mc-dossier-page"]>("mc-dossier-page", { model: model(null) });
      expect(el.hasAttribute("entering")).toBe(false);
      el.model = model(overview);
      await el.updateComplete;
      expect(el.hasAttribute("entering")).toBe(true);
      window.dispatchEvent(new Event("pointerdown"));
      window.dispatchEvent(new Event("click"));
      expect(el.hasAttribute("entering")).toBe(false);
      el.model = model(log1);
      await el.updateComplete;
      expect(el.hasAttribute("entering")).toBe(false);
    });

    it("turns to another tab from the side it stands on, and not for a redraw of the same one", async () => {
      const el = await mount<HTMLElementTagNameMap["mc-dossier-page"]>("mc-dossier-page", { model: model(overview) });
      el.model = model(overview);
      await el.updateComplete;
      expect(el.hasAttribute("turned")).toBe(false);
      el.model = model(log1);
      await el.updateComplete;
      expect(el.getAttribute("turned")).toBe("next");
      el.model = model(overview);
      await el.updateComplete;
      expect(el.getAttribute("turned")).toBe("prev");
    });

    it("stands still from the first frame with Reduced motion", async () => {
      const el = await mount<HTMLElementTagNameMap["mc-dossier-page"]>("mc-dossier-page", {
        model: { ...model(overview), reducedMotion: true },
      });
      el.model = { ...model(log1), reducedMotion: true };
      await el.updateComplete;
      expect(el.hasAttribute("entering")).toBe(false);
      expect(el.hasAttribute("turned")).toBe(false);
    });
  });
});
