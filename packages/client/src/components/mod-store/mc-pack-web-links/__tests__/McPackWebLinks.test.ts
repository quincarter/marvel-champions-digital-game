// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { PACK_LINK_LABEL_MAX } from "@mc/content";
import "@mc/ui";
import "../mc-pack-web-links.js";
import { hear, mount, press, stop } from "../../shared/__tests__/test-mount.js";
import { webLinkLabel, type McPackWebLinks } from "../McPackWebLinks.js";

const links = {
  heading: "Links",
  links: [
    { key: "weblink:discord", label: "Discord thread", host: "discord.com", url: "https://discord.com/channels/1/2/3" },
    {
      key: "weblink:drive",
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
    press(stop(el, "weblink:discord"));
    press(stop(el, "weblink:drive"));
    expect(heard).toEqual([
      { type: "open-url", url: "https://discord.com/channels/1/2/3" },
      { type: "open-url", url: "https://drive.google.com/drive/folders/x" },
    ]);
    el.remove();
  });

  it("a button stays its link's when a link arrives in front of it, so a press begun on it opens that address", async () => {
    const el = await mount<McPackWebLinks>("mc-pack-web-links", { links });
    const heard = hear(el);
    const buttons = () => [...el.shadowRoot!.querySelectorAll("mc-button")];
    const [discord, drive] = buttons();
    const added = { key: "weblink:blog", label: "Blog", host: "blog.example", url: "https://blog.example/" };
    el.links = { ...links, links: [added, links.links[1]!, links.links[0]!] };
    await el.updateComplete;
    expect(buttons()).toHaveLength(3);
    expect(buttons()[1]).toBe(drive);
    expect(buttons()[2]).toBe(discord);
    press(discord!);
    expect(heard).toEqual([{ type: "open-url", url: "https://discord.com/channels/1/2/3" }]);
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

  it("never cuts a label that fits on some lines, nor the host; the button wraps", async () => {
    const long = {
      label: "Print and play files, rules notes and card list",
      host: "www.hallofheroes-fan-archive.example.com",
    };
    expect(webLinkLabel(long)).toBe(`${long.label} (${long.host}) ↗`);
    const longest = { label: `${"x".repeat(PACK_LINK_LABEL_MAX)} (ES)`, host: "discord.com" };
    expect(webLinkLabel(longest)).toContain(longest.label);
    const huge = webLinkLabel({ label: "x".repeat(200), host: "discord.com" });
    expect(huge.endsWith("… (discord.com) ↗")).toBe(true);
    const el = await mount<McPackWebLinks>("mc-pack-web-links", { links });
    const button = el.shadowRoot!.querySelector("mc-button")!;
    expect(button.hasAttribute("wrap")).toBe(true);
    // The button grows with its lines: a long label is never shrunk to fit a height.
    expect(button.hasAttribute("grow")).toBe(true);
    el.remove();
  });

  it("draws nothing without links", async () => {
    const el = await mount<McPackWebLinks>("mc-pack-web-links", { links: { heading: "Links", links: [] } });
    expect(el.shadowRoot!.querySelector(".label")).toBeNull();
    el.remove();
  });
});
