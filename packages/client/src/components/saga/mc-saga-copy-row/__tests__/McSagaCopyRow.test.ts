// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { findAll, mount, stopsOf, wordsOf } from "../../test-support.js";
import type { SagaCopyModel, SagaEvent } from "../../saga.types.js";
import "../mc-saga-copy-row.js";

afterEach(() => document.body.replaceChildren());

const copy: SagaCopyModel = {
  runId: "run-9",
  stop: "copy:run-9",
  deleteStop: "copy-delete:run-9",
  name: "The Rise of Red Skull",
  chip: "Online copy",
  detail: "MC10 · Scenario 2 of 5",
  who: "Table of Olga · Your seat: #2",
  openLabel: "Open",
  deleteLabel: "Delete",
  confirming: false,
  label: "The Rise of Red Skull, online copy",
  deleteName: "Delete the online copy of The Rise of Red Skull",
};

const events = (el: Element): SagaEvent[] => {
  const seen: SagaEvent[] = [];
  el.addEventListener("mc-saga", (event) => seen.push((event as CustomEvent<SagaEvent>).detail));
  return seen;
};

describe("mc-saga-copy-row", () => {
  it("says the name, the Online copy chip, the place and whose table it was, in words", async () => {
    const el = await mount("mc-saga-copy-row", { model: copy });
    const words = wordsOf(el);
    expect(words).toContain("THE RISE OF RED SKULL");
    expect(words).toContain("MC10 · Scenario 2 of 5");
    expect(words).toContain("Table of Olga · Your seat: #2");
    expect(findAll(el, "mc-stamp")[0]?.getAttribute("label")).toBe("Online copy");
  });

  it("has Open and Delete as the row's two stops, and nothing else", async () => {
    const el = await mount("mc-saga-copy-row", { model: copy });
    expect(stopsOf(el)).toEqual(["copy:run-9", "copy-delete:run-9"]);
  });

  it("raises copy for Open and delete-copy for Delete, each with the run", async () => {
    const el = await mount("mc-saga-copy-row", { model: copy });
    const seen = events(el);
    findAll(el, "[data-stop='copy:run-9']")[0]!.dispatchEvent(new CustomEvent("mc-press", { bubbles: true }));
    findAll(el, "[data-stop='copy-delete:run-9']")[0]!.dispatchEvent(new CustomEvent("mc-press", { bubbles: true }));
    expect(seen).toEqual([
      { type: "copy", runId: "run-9" },
      { type: "delete-copy", runId: "run-9" },
    ]);
  });

  it("asks again in words once Delete was pressed", async () => {
    const el = await mount("mc-saga-copy-row", {
      model: { ...copy, confirming: true, deleteLabel: "Delete? Tap again" },
    });
    expect(wordsOf(el)).toContain("DELETE? TAP AGAIN");
    expect(findAll(el, "[data-stop='copy-delete:run-9']")[0]?.getAttribute("kind")).toBe("primary");
    expect(findAll(el, "[data-stop='copy-delete:run-9']")[0]?.getAttribute("accessible-label")).toBe(copy.deleteName);
  });

  it("draws nothing with no model", async () => {
    const el = await mount("mc-saga-copy-row");
    expect(stopsOf(el)).toEqual([]);
  });
});
