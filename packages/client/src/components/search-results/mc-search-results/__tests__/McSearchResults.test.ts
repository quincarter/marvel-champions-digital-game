// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-search-results";
import type { SearchResultsInput } from "../mc-search-results.types";

afterEach(() => document.body.replaceChildren());

const input: SearchResultsInput = {
  note: "",
  groups: [
    {
      id: "settings",
      title: "Settings",
      rows: [
        {
          kind: "switch",
          row: {
            stop: "result:sound",
            title: "Sound",
            detail: "",
            state: "OFF",
            on: false,
            unavailable: false,
            action: { type: "setting", id: "sound" },
          },
        },
        {
          kind: "choice",
          row: {
            id: "card-size",
            title: "Card size",
            detail: "How big.",
            look: "cell",
            options: [
              {
                stop: "result:card-size:small",
                label: "Small",
                selected: true,
                action: { type: "setting", id: "card-size", value: "small" },
              },
            ],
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

async function results(i: SearchResultsInput) {
  const el = document.createElement("mc-search-results");
  el.input = i;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-search-results", () => {
  it("draws each group's heading and its rows by kind, and a note only when there is one", async () => {
    const el = await results(input);
    const root = el.shadowRoot!;
    expect([...root.querySelectorAll(".heading")].map((h) => h.textContent)).toEqual(["Settings", "Rules"]);
    expect(root.querySelector("mc-switch-row")).not.toBeNull();
    expect(root.querySelector("mc-segments")).not.toBeNull();
    expect(root.querySelector("mc-link-row")).not.toBeNull();
    expect(root.querySelector(".note")).toBeNull();
    el.input = { note: "Searching…", groups: [] };
    await el.updateComplete;
    expect(root.querySelector(".note")!.textContent).toBe("Searching…");
  });

  it("raises no event vocabulary of its own: a press reaches the owner as the row's own action", async () => {
    const el = await results(input);
    const seen: unknown[] = [];
    el.addEventListener("mc-pressed", (e) => seen.push((e as CustomEvent<{ action: unknown }>).detail.action));
    el.addEventListener("mc-pause", () => seen.push("mc-pause"));
    el.shadowRoot!.querySelector<HTMLElement>('[data-stop="result:sound"]')!.click();
    el.shadowRoot!.querySelector<HTMLElement>('[data-stop="result:glossary"]')!.click();
    expect(seen).toEqual([
      { type: "setting", id: "sound" },
      { type: "result", id: "glossary" },
    ]);
  });

  it("keeps each group and row element by its stable id when the results reorder or shrink under a held press", async () => {
    const el = await results(input);
    const root = el.shadowRoot!;
    const sound = root.querySelector('[data-stop="result:sound"]')!;
    const glossary = root.querySelector('[data-stop="result:glossary"]')!;
    const choice = root.querySelector(".choice")!;
    const [settings, rules] = input.groups;
    // The query changes: Rules now comes first, the choice is gone, and the switch is the settings group's only row.
    el.input = { note: "", groups: [rules!, { ...settings!, rows: [settings!.rows[0]!] }] };
    await el.updateComplete;
    expect(root.querySelector('[data-stop="result:glossary"]')).toBe(glossary);
    expect(root.querySelector('[data-stop="result:sound"]')).toBe(sound);
    expect(root.querySelector(".choice")).toBeNull();
    expect(choice.isConnected).toBe(false);
    expect([...root.querySelectorAll(".heading")].map((h) => h.textContent)).toEqual(["Rules", "Settings"]);
  });
});
