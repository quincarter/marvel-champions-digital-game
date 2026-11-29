// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { findAll, mount, press, stopsOf } from "../../test-support.js";
import type { SagaEvent } from "../../saga.types.js";
import "../mc-saga-actions.js";

afterEach(() => document.body.replaceChildren());

describe("mc-saga-actions", () => {
  it("raises the alt event of the button pressed, and only for one that is enabled", async () => {
    const el = await mount("mc-saga-actions", {
      alts: [
        { label: "Dossier", enabled: true, reason: null },
        { label: "Start over", enabled: false, reason: null },
      ],
    });
    const seen: SagaEvent[] = [];
    el.addEventListener("mc-saga", (event) => seen.push((event as CustomEvent<SagaEvent>).detail));
    expect(stopsOf(el)).toEqual(["alt-0"]);
    for (const button of findAll(el, "mc-button")) press(button);
    expect(seen).toEqual([{ type: "alt", index: 0 }]);
  });

  it("draws nothing for no alternatives", async () => {
    const el = await mount("mc-saga-actions");
    expect(findAll(el, "mc-button")).toHaveLength(0);
  });
});
