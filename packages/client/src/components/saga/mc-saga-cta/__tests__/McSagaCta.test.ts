// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { find, mount, press, stopsOf } from "../../test-support.js";
import type { SagaEvent } from "../../saga.types.js";
import "../mc-saga-cta.js";

afterEach(() => document.body.replaceChildren());

const model = { label: "Continue ▸", enabled: true, reason: null, glyph: null };

describe("mc-saga-cta", () => {
  it("is the cta stop and raises one cta event when pressed", async () => {
    const el = await mount("mc-saga-cta", { model });
    const seen: SagaEvent[] = [];
    el.addEventListener("mc-saga", (event) => seen.push((event as CustomEvent<SagaEvent>).detail));
    expect(stopsOf(el)).toEqual(["cta"]);
    press(find(el, "mc-hint-button")!);
    expect(seen).toEqual([{ type: "cta" }]);
  });

  it("is no stop and says nothing while it cannot be pressed", async () => {
    const el = await mount("mc-saga-cta", { model: { ...model, enabled: false, reason: "Not in this build yet" } });
    const seen: SagaEvent[] = [];
    el.addEventListener("mc-saga", (event) => seen.push((event as CustomEvent<SagaEvent>).detail));
    expect(stopsOf(el)).toEqual([]);
    press(find(el, "mc-hint-button")!);
    expect(seen).toEqual([]);
    expect((find(el, "mc-hint-button") as HTMLElement & { reason: string }).reason).toBe("Not in this build yet");
  });
});
