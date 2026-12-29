// @vitest-environment happy-dom
import "@mc/ui";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { McMatShelf } from "../McMatShelf.js";
import "../mc-mat-shelf.js";

afterEach(() => document.body.replaceChildren());

describe("mc-mat-shelf", () => {
  it("still raises a locked tile's press, naming its side and mat, so the owner can say what opens it", async () => {
    const el = document.createElement("mc-mat-shelf") as McMatShelf;
    el.side = "villain";
    el.stopPrefix = "option:";
    el.lockedWord = "Locked";
    el.tiles = [
      { id: "vault", name: "Vault", about: "", thumb: { kind: "swatch", hue: null }, selected: false, locked: true },
    ];
    document.body.append(el);
    await el.updateComplete;
    const tile = el.shadowRoot!.querySelector<HTMLElement>('[data-stop="option:villain-vault"]')!;
    const pressed = vi.fn();
    el.addEventListener("mc-pressed", (event) => pressed((event as CustomEvent).detail.action));
    tile.click();
    expect(pressed).toHaveBeenCalledWith({ type: "mat", side: "villain", id: "vault" });
    expect(tile.textContent).toContain("Locked");
  });
});
