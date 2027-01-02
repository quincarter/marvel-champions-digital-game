// @vitest-environment happy-dom
import { afterEach, expect, it } from "vitest";
import { builderEvents, inner, mount, stopKeys } from "../../shared/test-support.js";
import "../mc-keep-record.js";
import type { McKeepRecord } from "../McKeepRecord.js";

afterEach(() => document.body.replaceChildren());

it("is a checkbox that says the other answer when pressed", async () => {
  const model = { label: "Keep the record (7 games)", detail: "2 cards changed from Webs", keep: true };
  const el = await mount<McKeepRecord>("mc-keep-record", { model });
  expect(stopKeys(el)).toEqual(["keep-record"]);
  const seen = builderEvents(el);
  const row = inner<HTMLElement>(el, "mc-check-row")!;
  expect(row.getAttribute("aria-checked")).toBe("true");
  row.click();
  expect(seen).toEqual([{ type: "keep-record", keep: false }]);
});

it("draws nothing, and no stop, with nothing to carry on", async () => {
  const el = await mount<McKeepRecord>("mc-keep-record", { model: null });
  expect(stopKeys(el)).toEqual([]);
});
