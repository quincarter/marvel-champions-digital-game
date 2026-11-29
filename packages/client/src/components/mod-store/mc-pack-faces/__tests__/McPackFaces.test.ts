// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-pack-faces.js";
import { mount } from "../../shared/__tests__/test-mount.js";
import type { McPackFaces } from "../McPackFaces.js";

describe("mc-pack-faces", () => {
  it("draws the cover, then each featured face, and names what each says while it has no picture", async () => {
    const el = await mount<McPackFaces>("mc-pack-faces", {
      pictures: {
        cover: { src: "blob:cover", missing: "" },
        faces: [
          { src: "blob:a", missing: "Hero", hover: { cardId: "c1", face: { kind: "hero" } } },
          { src: null, missing: "Alter-ego", hover: { cardId: "c1", face: { kind: "alterEgo" } } },
        ],
        square: null,
      },
    });
    expect(el.shadowRoot!.querySelectorAll(".cover").length).toBe(1);
    const faces = el.shadowRoot!.querySelectorAll(".face");
    expect(faces.length).toBe(2);
    const second = faces[1]!.querySelector<HTMLElement & { picture: { missing: string } }>("mc-picture-tile")!;
    expect(second.picture.missing).toBe("Alter-ego");
    el.remove();
  });

  it("raises the card hover when the mouse moves onto a face, and not for a finger", async () => {
    const el = await mount<McPackFaces>("mc-pack-faces", {
      pictures: {
        cover: null,
        faces: [{ src: "blob:a", missing: "Hero", hover: { cardId: "c1", face: { kind: "hero" } } }],
        square: null,
      },
    });
    const heard: unknown[] = [];
    el.addEventListener("mc-card-hover", (event) => heard.push((event as CustomEvent).detail.cardId));
    const face = el.shadowRoot!.querySelector(".face")!;
    const enter = (pointerType: string): void => {
      const event = new Event("pointerenter");
      Object.assign(event, { pointerType });
      face.dispatchEvent(event);
    };
    enter("touch");
    enter("mouse");
    expect(heard).toEqual(["c1"]);
    el.remove();
  });

  it("draws one square slot, with the pack's initial, for a pack with neither a cover nor a card", async () => {
    const el = await mount<McPackFaces>("mc-pack-faces", {
      pictures: { cover: null, faces: [], square: { src: null, missing: "W", fit: "contain" } },
    });
    expect(el.shadowRoot!.querySelectorAll(".square").length).toBe(1);
    expect(el.shadowRoot!.querySelector(".face")).toBeNull();
    el.remove();
  });

  it("keeps the hover through a redraw under the pointer, and follows a changed card", async () => {
    const faces = (cardId: string) => ({
      cover: null,
      faces: [{ src: "blob:a", missing: "Hero", hover: { cardId } }],
      square: null,
    });
    const el = await mount<McPackFaces>("mc-pack-faces", { pictures: faces("c1") });
    const heard: string[] = [];
    el.addEventListener("mc-card-hover", (event) => heard.push(`in:${(event as CustomEvent).detail.cardId}`));
    el.addEventListener("mc-card-hover-end", (event) => heard.push(`out:${(event as CustomEvent).detail.cardId}`));
    const face = el.shadowRoot!.querySelector(".face")!;
    const enter = new Event("pointerenter");
    Object.assign(enter, { pointerType: "mouse" });
    face.dispatchEvent(enter);
    // An unchanged redraw under the resting pointer does not drop or repeat the hover.
    el.pictures = faces("c1");
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".face")).toBe(face);
    expect(heard).toEqual(["in:c1"]);
    // A changed card ends the old hover and raises the new one.
    el.pictures = faces("c2");
    await el.updateComplete;
    expect(heard).toEqual(["in:c1", "out:c1", "in:c2"]);
    // Re-attached with nothing changed: the picture is watched again.
    const parent = el.parentElement!;
    el.remove();
    parent.append(el);
    await el.updateComplete;
    const again = new Event("pointerenter");
    Object.assign(again, { pointerType: "mouse" });
    el.shadowRoot!.querySelector(".face")!.dispatchEvent(again);
    expect(heard.at(-1)).toBe("in:c2");
    el.remove();
  });
});
