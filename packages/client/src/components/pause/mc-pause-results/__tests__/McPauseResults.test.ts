// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-pause-results";
import type { PauseResultsInput } from "../../pause.types";
import type { PauseEventDetail } from "../../shared/pause-events.types";

afterEach(() => document.body.replaceChildren());

const input: PauseResultsInput = {
  note: "",
  groups: [
    {
      id: "settings",
      title: "Settings",
      rows: [
        {
          kind: "switch",
          row: {
            id: "result:sound",
            stop: "result:sound",
            title: "Sound",
            detail: "",
            state: "OFF",
            on: false,
            unavailable: false,
            action: { type: "setting", id: "sound" },
          },
        },
      ],
    },
    {
      id: "rules",
      title: "Rules",
      rows: [
        {
          kind: "link",
          row: {
            stop: "result:glossary",
            title: "Search in the glossary",
            detail: "",
            variant: "result",
            action: { type: "result", id: "glossary" },
          },
        },
      ],
    },
  ],
};

describe("mc-pause-results", () => {
  it("raises a setting's press and a link's press from the neutral list as mc-pause", async () => {
    const el = document.createElement("mc-pause-results");
    el.input = input;
    document.body.append(el);
    await el.updateComplete;
    const list = el.shadowRoot!.querySelector("mc-search-results")!;
    await list.updateComplete;
    const seen: PauseEventDetail[] = [];
    el.addEventListener("mc-pause", (e) => seen.push(e.detail));
    list.shadowRoot!.querySelector<HTMLElement>('[data-stop="result:sound"]')!.click();
    list.shadowRoot!.querySelector<HTMLElement>('[data-stop="result:glossary"]')!.click();
    expect(seen).toEqual([
      { type: "setting", id: "sound" },
      { type: "result", id: "glossary" },
    ]);
  });
});
