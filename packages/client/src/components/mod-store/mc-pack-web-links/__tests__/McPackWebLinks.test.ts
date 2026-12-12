// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-pack-web-links.js";
import { hear, mount, press, stop } from "../../shared/__tests__/test-mount.js";
import { webLinkLabel, type McPackWebLinks } from "../McPackWebLinks.js";

const links = {
  heading: "Links",
  links: [
    { key: "weblink:0", label: "Discord thread", host: "discord.com", url: "https://discord.com/channels/1/2/3" },
    {
      key: "weblink:1",
      label: "Shared folder (ES)",
      host: "drive.google.com",
      url: "https://drive.google.com/drive/folders/x",
    },
  ],
};

describe("mc-pack-web-links", () => {
  it("says the heading and a stop for each link, and a press says which address", async () => {
    const el = await mount<McPackWebLinks>("mc-pack-web-links", { links });
    expect(el.shadowRoot!.querySelector(".label")!.textContent).toBe("Links");
    expect(el.shadowRoot!.querySelectorAll("mc-button")).toHaveLength(2);
    const heard = hear(el);
    press(stop(el, "weblink:0"));
    press(stop(el, "weblink:1"));
    expect(heard).toEqual([
      { type: "open-url", url: "https://discord.com/channels/1/2/3" },
      { type: "open-url", url: "https://drive.google.com/drive/folders/x" },
    ]);
    el.remove();
  });

  it("shows the host beside each label and in its accessible name, and the address of a refused link", async () => {
    const el = await mount<McPackWebLinks>("mc-pack-web-links", {
      links: { ...links, refused: "Copy: https://x.test/" },
    });
    const first = el.shadowRoot!.querySelector("mc-button")!;
    expect(first.getAttribute("accessible-label")).toBe("Discord thread, discord.com");
    expect((first as unknown as { label: string }).label).toBe("Discord thread (discord.com) ↗");
    expect(el.shadowRoot!.querySelector(".refused")!.textContent).toBe("Copy: https://x.test/");
    el.remove();
  });

  it("cuts a long label, never its host, and lets the button wrap", async () => {
    const long = {
      label: "Print and play files, rules notes and card list",
      host: "www.hallofheroes-fan-archive.example.com",
    };
    const text = webLinkLabel(long);
    expect(text.endsWith("(www.hallofheroes-fan-archive.example.com) ↗")).toBe(true);
    expect(text).toContain("…");
    expect(webLinkLabel({ label: "Discord thread", host: "discord.com" })).toBe("Discord thread (discord.com) ↗");
    const el = await mount<McPackWebLinks>("mc-pack-web-links", { links });
    expect(el.shadowRoot!.querySelector("mc-button")!.hasAttribute("wrap")).toBe(true);
    el.remove();
  });

  it("draws nothing without links", async () => {
    const el = await mount<McPackWebLinks>("mc-pack-web-links", { links: { heading: "Links", links: [] } });
    expect(el.shadowRoot!.querySelector(".label")).toBeNull();
    el.remove();
  });
});
