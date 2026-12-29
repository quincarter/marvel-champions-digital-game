import { afterEach, describe, expect, it } from "vitest";
import "./mc-picture-tile.js";

afterEach(() => document.body.replaceChildren());

describe("mc-picture-tile", () => {
  it("fills its box cropped around the focal point, lazily", async () => {
    const tile = document.createElement("mc-picture-tile");
    tile.src = "/a.png";
    tile.subject = { x: 0.5, y: 0.2 };
    document.body.append(tile);
    await tile.updateComplete;
    const img = tile.shadowRoot!.querySelector("img")!;
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(img.getAttribute("style")).toContain("object-fit:cover;object-position:50% 20%");
  });

  it("fits the whole picture with fit contain, and draws or drops the frame", async () => {
    const tile = document.createElement("mc-picture-tile");
    tile.src = "/a.png";
    tile.fit = "contain";
    document.body.append(tile);
    await tile.updateComplete;
    expect(tile.shadowRoot!.querySelector("img")!.getAttribute("style")).toBe("object-fit:contain");
    expect(tile.shadowRoot!.querySelector(".tile")!.getAttribute("style")).toBe("outline-width:2px");
    tile.frame = 0;
    await tile.updateComplete;
    expect(tile.shadowRoot!.querySelector(".tile")!.getAttribute("style")).toBe("outline:none");
  });

  it("cuts a card scan's own corners where it sits in the box, once its shape is known", async () => {
    const tile = document.createElement("mc-picture-tile");
    tile.src = "/card.png";
    tile.fit = "contain";
    tile.corners = true;
    document.body.append(tile);
    await tile.updateComplete;
    const img = tile.shadowRoot!.querySelector("img")!;
    // Before it loads there is no shape to cut to.
    expect(img.classList.contains("cut")).toBe(false);
    Object.defineProperty(img, "naturalWidth", { value: 600 });
    Object.defineProperty(img, "naturalHeight", { value: 840 });
    img.dispatchEvent(new Event("load"));
    await tile.updateComplete;
    expect(img.classList.contains("cut")).toBe(true);
    expect(img.getAttribute("style")).toBe(`object-fit:contain;--mc-picture-aspect:${600 / 840}`);
    expect(tile.hasAttribute("corners")).toBe(true);
  });

  it("treats a tile that stands for a card as a scan, and rounds its frame with the picture", async () => {
    const tile = document.createElement("mc-picture-tile");
    tile.src = "/card.png";
    tile.fit = "contain";
    tile.cardId = "01001a";
    document.body.append(tile);
    await tile.updateComplete;
    const img = tile.shadowRoot!.querySelector("img")!;
    Object.defineProperty(img, "naturalWidth", { value: 600 });
    Object.defineProperty(img, "naturalHeight", { value: 840 });
    img.dispatchEvent(new Event("load"));
    await tile.updateComplete;
    expect(img.classList.contains("cut")).toBe(true);
    const frame = tile.shadowRoot!.querySelector(".tile")!.getAttribute("style");
    expect(frame).toContain(
      "border-radius:calc(var(--mc-card-corner, 0) * 100%) / calc(var(--mc-card-corner, 0) * 100% * ",
    );
    // No frame drawn, no rounded box: only the picture is cut.
    tile.frame = 0;
    await tile.updateComplete;
    expect(tile.shadowRoot!.querySelector(".tile")!.getAttribute("style")).toBe("outline:none");
  });

  it("leaves a cropped picture and a picture that is not a card scan uncut", async () => {
    const cover = document.createElement("mc-picture-tile");
    cover.src = "/face.png";
    cover.corners = true;
    const plain = document.createElement("mc-picture-tile");
    plain.src = "/page.png";
    plain.fit = "contain";
    document.body.append(cover, plain);
    await Promise.all([cover.updateComplete, plain.updateComplete]);
    for (const tile of [cover, plain]) {
      const img = tile.shadowRoot!.querySelector("img")!;
      Object.defineProperty(img, "naturalWidth", { value: 600 });
      Object.defineProperty(img, "naturalHeight", { value: 840 });
      img.dispatchEvent(new Event("load"));
      await tile.updateComplete;
      expect(img.classList.contains("cut")).toBe(false);
    }
  });

  it("draws a closer crop as the whole picture hung over the box, by its short side", async () => {
    const styleOf = async (width: number, height: number): Promise<string> => {
      const tile = document.createElement("mc-picture-tile");
      tile.picture = { src: `${width}.webp`, cover: { x: 0.65, y: 0.2, zoom: 1.8 } };
      document.body.append(tile);
      await tile.updateComplete;
      const img = tile.shadowRoot!.querySelector("img")!;
      Object.defineProperty(img, "naturalWidth", { value: width });
      Object.defineProperty(img, "naturalHeight", { value: height });
      img.dispatchEvent(new Event("load"));
      await tile.updateComplete;
      return img.getAttribute("style")!;
    };
    const upright = await styleOf(600, 840);
    expect(upright).toContain("width:180%;height:auto");
    expect(upright).toContain("left:65%;top:20%;transform:translate(-65%, -20%)");
    // `object-fit: cover` is what comes out as grain.
    expect(upright).not.toContain("object-fit");
    expect(await styleOf(840, 600)).toContain("height:180%;width:auto");
  });

  it("ghosts a dim picture and reflects its ground", async () => {
    const tile = document.createElement("mc-picture-tile");
    tile.src = "/a.png";
    tile.dim = true;
    tile.ground = "parchment";
    document.body.append(tile);
    await tile.updateComplete;
    expect(tile.shadowRoot!.querySelector("img")!.classList.contains("dim")).toBe(true);
    expect(tile.getAttribute("ground")).toBe("parchment");
    expect(tile.hasAttribute("dim")).toBe(true);
  });

  it("says the missing word with no picture, and again once its picture fails to load", async () => {
    const tile = document.createElement("mc-picture-tile");
    tile.missing = "No scan";
    document.body.append(tile);
    await tile.updateComplete;
    expect(tile.shadowRoot!.querySelector(".missing")?.textContent).toBe("No scan");
    tile.src = "/gone.png";
    await tile.updateComplete;
    const errors: unknown[] = [];
    tile.addEventListener("mc-image-error", (event) => errors.push((event as CustomEvent).detail));
    tile.shadowRoot!.querySelector("img")!.dispatchEvent(new Event("error"));
    await tile.updateComplete;
    expect(errors).toEqual([{ src: "/gone.png" }]);
    expect(tile.shadowRoot!.querySelector("img")).toBeNull();
    expect(tile.shadowRoot!.querySelector(".missing")?.textContent).toBe("No scan");
    // A fresh URL for the same box is tried again.
    tile.src = "/fresh.png";
    await tile.updateComplete;
    expect(tile.shadowRoot!.querySelector("img")?.getAttribute("src")).toBe("/fresh.png");
  });

  it("raises mc-image-load when the picture loads", async () => {
    const tile = document.createElement("mc-picture-tile");
    tile.src = "/a.png";
    document.body.append(tile);
    await tile.updateComplete;
    let loaded = 0;
    tile.addEventListener("mc-image-load", () => loaded++);
    tile.shadowRoot!.querySelector("img")!.dispatchEvent(new Event("load"));
    expect(loaded).toBe(1);
  });

  it("with a card id it is a card picture: hover raises the card with its face, and none once the id is cleared", async () => {
    const tile = document.createElement("mc-picture-tile");
    tile.src = "/a.png";
    tile.cardId = "01001a";
    tile.cardFace = { kind: "hero" };
    document.body.append(tile);
    await tile.updateComplete;
    const seen: unknown[] = [];
    tile.addEventListener("mc-card-hover", (event) => seen.push((event as CustomEvent).detail.face));
    const enter = new Event("pointerenter") as Event & { pointerType?: string };
    enter.pointerType = "mouse";
    tile.dispatchEvent(enter);
    expect(seen).toEqual([{ kind: "hero" }]);
    tile.cardId = "";
    await tile.updateComplete;
    tile.dispatchEvent(enter);
    expect(seen).toHaveLength(1);
  });

  it("swaps the hover when its card id changes from one card to another under a resting mouse", async () => {
    const tile = document.createElement("mc-picture-tile");
    tile.cardId = "01001a";
    document.body.append(tile);
    await tile.updateComplete;
    const seen: string[] = [];
    tile.addEventListener("mc-card-hover", (e) => seen.push(`hover:${(e as CustomEvent).detail.cardId}`));
    tile.addEventListener("mc-card-hover-end", (e) => seen.push(`end:${(e as CustomEvent).detail.cardId}`));
    tile.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
    tile.cardId = "01002a";
    await tile.updateComplete;
    expect(seen).toEqual(["hover:01001a", "end:01001a", "hover:01002a"]);
  });

  it("takes pointer events only while it stands for a card, so the hover can reach it", async () => {
    const tile = document.createElement("mc-picture-tile");
    document.body.append(tile);
    await tile.updateComplete;
    expect(tile.hasAttribute("card-id")).toBe(true);
    expect(tile.getAttribute("card-id")).toBe("");
    tile.cardId = "01001a";
    await tile.updateComplete;
    expect(tile.getAttribute("card-id")).toBe("01001a");
    tile.cardId = "";
    await tile.updateComplete;
    expect(tile.getAttribute("card-id")).toBe("");
  });
});
