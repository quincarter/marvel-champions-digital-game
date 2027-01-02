import { afterEach, describe, expect, it } from "vitest";
import "../mc-deck-row.js";
import type { McDeckRow } from "../McDeckRow.js";
import type { DeckPickDetail, McDeckRowModel } from "../mc-deck-row.types.js";

afterEach(() => document.body.replaceChildren());

const deck = (over: Partial<McDeckRowModel> = {}): McDeckRowModel => ({
  deckId: "precon:core-spider-man-justice",
  name: "Spider-Man (Justice)",
  source: "Precon · 40 cards",
  stamps: [{ label: "Justice", fill: "#f0c040", ink: "#111111" }],
  verdict: "✓ Legal",
  legal: true,
  picture: { src: "/spider.png", retry: "pack:spider" },
  seatLabel: "Seat",
  disabled: null,
  cardId: "01001a",
  ...over,
});

async function mount(model: McDeckRowModel): Promise<McDeckRow> {
  const row = document.createElement("mc-deck-row") as McDeckRow;
  row.model = model;
  document.body.append(row);
  await row.updateComplete;
  return row;
}

const text = (row: McDeckRow, selector: string): string | undefined =>
  row.shadowRoot!.querySelector(selector)?.textContent?.trim();

describe("mc-deck-row", () => {
  it("shows the name, stamps, source and verdict, and gives the picture to its tile", async () => {
    const row = await mount(deck());
    expect(text(row, ".name")).toBe("Spider-Man (Justice)");
    const stamp = row.shadowRoot!.querySelector("mc-aspect-stamps")!.shadowRoot!.querySelector(".stamp")!;
    expect(stamp.textContent).toBe("Justice");
    expect(stamp.getAttribute("style")).toContain("--stamp-fill:#f0c040");
    expect(text(row, ".source")).toBe("Precon · 40 cards");
    expect(text(row, ".verdict")).toBe("✓ Legal");
    const tile = row.shadowRoot!.querySelector("mc-picture-tile") as HTMLElement & { picture: unknown };
    expect(tile.picture).toEqual({ src: "/spider.png", retry: "pack:spider" });
  });

  it("hands a listed deck's record and what it counts to its media row", async () => {
    const listing = { heading: "Tempo", src: null, foot: "5–1 record", footNote: "includes 3 games from Webs" };
    const media = (await mount(deck({ listing }))).shadowRoot!.querySelector("mc-media-row")!;
    expect(media).toMatchObject({ heading: "Tempo", foot: "5–1 record", footNote: "includes 3 games from Webs" });
  });

  it("puts a mark before a verdict that has none, so a problem is not only a colour", async () => {
    const row = await mount(deck({ legal: false, verdict: "Needs 40 cards" }));
    expect(text(row, ".verdict")).toBe("✕ Needs 40 cards");
    expect(row.shadowRoot!.querySelector(".verdict")!.getAttribute("data-status")).toBe("blocked");
    row.model = deck({ status: "locked", legal: false, mark: "Locked ·", verdict: "Beat Rhino" });
    await row.updateComplete;
    expect(text(row, ".verdict")).toBe("Locked · Beat Rhino");
  });

  it("is one stop named by the deck, and a press raises mc-deck-pick once", async () => {
    const row = await mount(deck());
    const stops = [...row.shadowRoot!.querySelectorAll<HTMLElement>("[data-stop]")].map((part) => part.dataset.stop);
    expect(stops).toEqual(["deck:precon:core-spider-man-justice"]);
    const picks: DeckPickDetail[] = [];
    const leaked: Event[] = [];
    row.addEventListener("mc-deck-pick", (event) => picks.push((event as CustomEvent<DeckPickDetail>).detail));
    row.addEventListener("mc-press", (event) => leaked.push(event));
    row.shadowRoot!.querySelector<HTMLElement>("[data-stop]")!.click();
    expect(picks).toEqual([{ deckId: "precon:core-spider-man-justice" }]);
    expect(leaked).toEqual([]);
  });

  it("keeps a disabled deck's button, dimmed with its reason, and raises nothing", async () => {
    const row = await mount(deck({ disabled: "Needs 40 cards", legal: false, verdict: "Needs 40 cards" }));
    const button = row.shadowRoot!.querySelector("mc-button")!;
    expect(button.hasAttribute("disabled")).toBe(true);
    expect(button.getAttribute("reason")).toBe("Needs 40 cards");
    const picks: unknown[] = [];
    row.addEventListener("mc-deck-pick", (event) => picks.push(event));
    (button as HTMLElement).click();
    expect(picks).toEqual([]);
  });

  it("raises the card hover and inspect events for its card from the picture, and none with no card", async () => {
    const row = await mount(deck());
    const thumb = row.shadowRoot!.querySelector<HTMLElement>(".thumb")!;
    const seen: string[] = [];
    row.addEventListener("mc-card-hover", (event) => seen.push(`hover:${(event as CustomEvent).detail.cardId}`));
    row.addEventListener("mc-card-hover-end", (event) => seen.push(`end:${(event as CustomEvent).detail.cardId}`));
    const enter = new Event("pointerenter");
    Object.defineProperty(enter, "pointerType", { value: "mouse" });
    thumb.dispatchEvent(enter);
    thumb.dispatchEvent(new Event("pointerleave"));
    expect(seen).toEqual(["hover:01001a", "end:01001a"]);

    row.model = deck({ cardId: null });
    await row.updateComplete;
    thumb.dispatchEvent(enter);
    expect(seen).toHaveLength(2);
  });

  it("lets a picture's retry event out of its shadow, for the screen's picture leases", async () => {
    const row = await mount(deck());
    const seen: unknown[] = [];
    row.addEventListener("mc-image-error", (event) => seen.push((event as CustomEvent).detail));
    const tile = row.shadowRoot!.querySelector("mc-picture-tile") as HTMLElement & { updateComplete: Promise<boolean> };
    await tile.updateComplete;
    tile.shadowRoot!.querySelector("img")!.dispatchEvent(new Event("error"));
    expect(seen).toEqual([{ src: "/spider.png", key: "pack:spider" }]);
  });

  it("with openStop is itself a press: a tap raises mc-deck-open, the button keeps its own press and its own stop", async () => {
    const row = await mount(deck({ openStop: "deck:a", pickStop: "pick:a", heavy: true }));
    const opened: string[] = [];
    const picked: DeckPickDetail[] = [];
    row.addEventListener("mc-deck-open", (event) =>
      opened.push((event as CustomEvent<{ deckId: string }>).detail.deckId),
    );
    row.addEventListener("mc-deck-pick", (event) => picked.push((event as CustomEvent<DeckPickDetail>).detail));
    const surface = row.shadowRoot!.querySelector<HTMLElement>('.row[data-stop="deck:a"]')!;
    expect(surface.hasAttribute("data-heavy")).toBe(true);
    expect(row.shadowRoot!.querySelector('mc-button[data-stop="pick:a"]')).toBeTruthy();
    surface.click();
    expect(opened).toEqual(["precon:core-spider-man-justice"]);
    row.shadowRoot!.querySelector<HTMLElement>("mc-button")!.click();
    expect(picked).toEqual([{ deckId: "precon:core-spider-man-justice" }]);
    expect(opened).toHaveLength(1);
  });

  it("with pickWhenDisabled a dimmed button still raises mc-deck-pick, marked disabled; without it nothing", async () => {
    const row = await mount(deck({ disabled: "Not legal", pickWhenDisabled: true }));
    const picked: DeckPickDetail[] = [];
    row.addEventListener("mc-deck-pick", (event) => picked.push((event as CustomEvent<DeckPickDetail>).detail));
    const button = row.shadowRoot!.querySelector<HTMLElement>("mc-button")!;
    expect(button.hasAttribute("pressable")).toBe(true);
    button.dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(picked).toEqual([{ deckId: "precon:core-spider-man-justice", disabled: true }]);
    row.model = deck({ disabled: "Not legal" });
    await row.updateComplete;
    row
      .shadowRoot!.querySelector("mc-button")!
      .dispatchEvent(new CustomEvent("mc-press", { bubbles: true, composed: true }));
    expect(picked).toHaveLength(1);
  });

  it("leaves out an empty verdict", async () => {
    const row = await mount(deck({ verdict: "" }));
    expect(row.shadowRoot!.querySelector(".verdict")).toBeNull();
  });

  it("seat look: the eyebrow, the name, the detail and the extra lines, the slots, and no action button", async () => {
    const row = document.createElement("mc-deck-row") as McDeckRow;
    row.look = "seat";
    row.model = deck({
      eyebrow: "SEAT 1 · PRESET",
      source: "Justice · 40 cards",
      lines: ["pack v1"],
      stamps: [],
      verdict: "",
    });
    const words = document.createElement("span");
    words.slot = "words";
    words.textContent = "Ana (you)";
    row.append(words);
    document.body.append(row);
    await row.updateComplete;
    const root = row.shadowRoot!;
    expect(row.getAttribute("look")).toBe("seat");
    expect(text(row, ".eyebrow")).toBe("SEAT 1 · PRESET");
    expect(text(row, ".name")).toBe("Spider-Man (Justice)");
    expect([...root.querySelectorAll(".source")].map((n) => n.textContent)).toEqual(["Justice · 40 cards", "pack v1"]);
    expect(root.querySelector("slot[name='words']")).not.toBeNull();
    expect(root.querySelector("slot[name='actions']")).not.toBeNull();
    expect(root.querySelector("mc-button")).toBeNull();
    expect((root.querySelector("mc-picture-tile") as HTMLElement & { ground: string }).ground).toBe("spent");
  });

  it("seat look: a blank draws a framed mark in place of the picture and quiets the name", async () => {
    const row = await mount(deck({ blank: "?", dim: true, cardId: null, picture: null }));
    expect(text(row, ".blank")).toBe("?");
    expect(row.shadowRoot!.querySelector("mc-picture-tile")).toBeNull();
    expect(row.shadowRoot!.querySelector(".name")!.hasAttribute("data-dim")).toBe(true);
  });
});
