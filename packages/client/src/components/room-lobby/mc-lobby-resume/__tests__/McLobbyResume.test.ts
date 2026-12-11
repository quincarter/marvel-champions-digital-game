// @vitest-environment happy-dom
import "@mc/ui";
import { afterEach, describe, expect, it } from "vitest";
import "../mc-lobby-resume.js";
import type { McLobbyResume } from "../McLobbyResume.js";
import type { LobbyResumeModel } from "../mc-lobby-resume.types.js";
import type { LobbyEvent } from "../../room-lobby.types.js";

afterEach(() => document.body.replaceChildren());

const HOST: LobbyResumeModel = {
  heading: "RESUME",
  rows: [
    { seat: "h1", hero: "Storm", holder: "Ava", standing: "Catching up", tone: "wait", hint: null },
    {
      seat: "h2",
      hero: "Cyclops",
      holder: "Ben",
      standing: "Newer than yours",
      tone: "warn",
      hint: "Last played Storm",
    },
  ],
  blocked: { heading: "Start is blocked", reasons: ["Ben's copy is newer than yours."], how: [] },
  hostBehind: "Your copy is older than Ben's.",
  handTo: "Hand the table to Ben.",
  own: null,
  prompt: null,
};

const GUEST: LobbyResumeModel = {
  heading: "RESUME",
  rows: [],
  blocked: null,
  hostBehind: null,
  handTo: null,
  own: { text: "Your copy differs from the table's.", tone: "warn", notKept: "No copy is kept: ..." },
  prompt: {
    title: "Replace your copy?",
    body: "They differ.",
    replace: {
      stop: "campaign-replace",
      label: "Replace",
      kind: "primary",
      command: { type: "campaign", what: "replace" },
    },
    keep: { stop: "campaign-keep", label: "Keep mine", kind: "secondary", command: { type: "campaign", what: "keep" } },
  },
};

async function mount(model: LobbyResumeModel | null): Promise<McLobbyResume> {
  const element = document.createElement("mc-lobby-resume") as McLobbyResume;
  element.model = model;
  document.body.append(element);
  await element.updateComplete;
  for (const child of element.shadowRoot!.querySelectorAll<HTMLElement & { updateComplete?: Promise<unknown> }>("*")) {
    await child.updateComplete;
  }
  return element;
}

describe("mc-lobby-resume", () => {
  it("draws nothing without a model", async () => {
    expect((await mount(null)).shadowRoot!.querySelector(".resume")).toBeNull();
  });

  it("host: a row per holder with the standing in words and a mark, and the seat hint", async () => {
    const root = (await mount(HOST)).shadowRoot!;
    const rows = root.querySelectorAll(".row");
    expect(rows).toHaveLength(2);
    expect(rows[0]!.querySelector(".hero")?.textContent).toBe("Storm");
    expect(rows[0]!.querySelector(".holder")?.textContent).toBe("Ava");
    expect(rows[1]!.querySelector(".standing")?.textContent).toContain("Newer than yours");
    expect(rows[1]!.getAttribute("data-tone")).toBe("warn");
    expect(rows[1]!.querySelector(".mark")?.textContent).toBe("!");
    expect(rows[0]!.querySelector(".hint")).toBeNull();
    expect(rows[1]!.querySelector(".hint")?.textContent).toBe("Last played Storm");
  });

  it("host: says why Start is blocked, that the host is behind, and who should host", async () => {
    const root = (await mount(HOST)).shadowRoot!;
    expect(root.querySelector(".blocked-heading")?.textContent).toBe("Start is blocked");
    expect(root.querySelector(".blocked .line")?.textContent).toBe("Ben's copy is newer than yours.");
    expect(root.querySelector(".behind")?.textContent).toBe("Your copy is older than Ben's.");
    expect(root.querySelector(".hand")?.textContent).toBe("Hand the table to Ben.");
    expect(root.querySelector(".own")).toBeNull();
    expect(root.querySelector(".prompt")).toBeNull();
  });

  it("host: no blocked box, behind line or hand line when none applies", async () => {
    const root = (await mount({ ...HOST, blocked: null, hostBehind: null, handTo: null })).shadowRoot!;
    expect(root.querySelector(".blocked")).toBeNull();
    expect(root.querySelector(".behind")).toBeNull();
    expect(root.querySelector(".hand")).toBeNull();
  });

  it("guest: the status line, the no-copy-kept line and the conflict prompt", async () => {
    const root = (await mount(GUEST)).shadowRoot!;
    expect(root.querySelector(".own")?.textContent).toBe("Your copy differs from the table's.");
    expect(root.querySelector(".own")?.getAttribute("role")).toBe("status");
    expect(root.querySelector(".not-kept")?.textContent).toBe("No copy is kept: ...");
    expect(root.querySelector(".prompt-title")?.textContent).toBe("Replace your copy?");
    expect(root.querySelectorAll(".prompt mc-lobby-button")).toHaveLength(2);
    expect(root.querySelector(".rows")).toBeNull();
  });

  it("guest: leaves the no-copy-kept line out while a copy is kept", async () => {
    const root = (await mount({ ...GUEST, own: { ...GUEST.own!, notKept: null }, prompt: null })).shadowRoot!;
    expect(root.querySelector(".not-kept")).toBeNull();
    expect(root.querySelector(".prompt")).toBeNull();
  });

  it("says the prompt's pressed command as one mc-room-lobby event", async () => {
    const element = await mount(GUEST);
    const seen: LobbyEvent[] = [];
    element.addEventListener("mc-room-lobby", (event) => seen.push(event.detail));
    const buttons = element.shadowRoot!.querySelectorAll("mc-lobby-button");
    for (const [i, model] of [GUEST.prompt!.replace, GUEST.prompt!.keep].entries()) {
      buttons[i]!.dispatchEvent(
        new CustomEvent("mc-pressed", {
          detail: { action: model.command, hold: false },
          bubbles: true,
          composed: true,
        }),
      );
    }
    expect(seen).toEqual([
      { type: "campaign", what: "replace" },
      { type: "campaign", what: "keep" },
    ]);
  });
});
