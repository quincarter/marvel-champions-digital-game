import { describe, expect, it } from "vitest";
import {
  PACK_LINKS_MAX,
  PACK_LINK_LABEL_MAX,
  isPackLinkUrl,
  packLinkHost,
  packLinkHref,
  packLinkProblems,
  parsePackLinks,
} from "./pack-links.js";

const discord = { label: "Discord thread", url: "https://discord.com/channels/1/2/3", lang: "en" as const };
const drive = { label: "Shared folder", url: "https://drive.google.com/drive/folders/abc" };

describe("pack links", () => {
  it("accepts no links, and a list of https links with an optional language", () => {
    expect(packLinkProblems(undefined)).toEqual([]);
    expect(packLinkProblems([])).toEqual([]);
    expect(packLinkProblems([discord, drive, { ...drive, url: "https://1drv.ms/f/s!x", lang: "es" }])).toEqual([]);
    expect(parsePackLinks([discord, drive])).toEqual([discord, drive]);
  });

  it("refuses http, javascript, data and other schemes, hostless and credentialed addresses", () => {
    for (const url of [
      "http://discord.com/channels/1",
      "javascript:alert(1)",
      "data:text/html,hi",
      "ftp://example.com/x",
      "https://",
      "https://user:pw@example.com/",
      "https:evil.com",
      "https:///evil.com",
      "https://@evil.com/",
      "https://good.com@evil.com/",
      "https:\\\\evil.com",
      "HTTPS://example.com/",
      "https://exa mple.com/",
      "discord.com/channels/1",
      "",
    ]) {
      expect(isPackLinkUrl(url), url).toBe(false);
      expect(packLinkProblems([{ label: "x", url }]).join("; "), url).toMatch(/\[0\] url/);
    }
    expect(parsePackLinks([{ label: "x", url: "javascript:alert(1)" }, drive])).toEqual([drive]);
  });

  it("refuses an over-long label or address, an unknown language or field, a repeat and too many links", () => {
    const bad = packLinkProblems([
      { ...drive, label: "x".repeat(PACK_LINK_LABEL_MAX + 1) },
      { ...drive, url: `https://example.com/${"a".repeat(500)}` },
      { ...drive, lang: "fr" },
      { ...drive, extra: 1 },
      { label: " ", url: "https://example.com/five" },
    ]).join("; ");
    expect(bad).toMatch(/\[0\] label is 61 characters, over the 60 limit/);
    expect(bad).toMatch(/\[1\] url is \d+ characters, over the 500 limit/);
    expect(bad).toMatch(/\[2\] lang must be one of en, es/);
    expect(bad).toMatch(/\[3\] extra is not a link field/);
    expect(bad).toMatch(/\[4\] label must be non-empty text/);
    expect(packLinkProblems([drive, drive]).join("; ")).toMatch(/\[1\] url is used by two links/);
    const many = Array.from({ length: PACK_LINKS_MAX + 1 }, (_, i) => ({ ...drive, url: `https://example.com/${i}` }));
    expect(packLinkProblems(many).join("; ")).toMatch(/has 7 links, over the 6 limit/);
    expect(parsePackLinks(many)).toHaveLength(PACK_LINKS_MAX);
    expect(packLinkProblems("nope")).toEqual(["must be a list of { label, url }"]);
    expect(parsePackLinks("nope")).toEqual([]);
  });

  it("refuses labels with control, bidi or zero-width characters, and parsing drops those links", () => {
    for (const label of [
      "Dis\u0000cord",
      "a\u202Eb",
      "a\u200Fb",
      "a\u2066b",
      "a\u200Bb",
      "a\u0085b",
      "a\u2028b",
      "a\nb",
    ]) {
      expect(packLinkProblems([{ ...drive, label }]).join("; "), JSON.stringify(label)).toMatch(
        /\[0\] label must not hold/,
      );
      expect(parsePackLinks([{ ...drive, label }, discord])).toEqual([discord]);
    }
  });

  it("gives the normalised address and the punycode host to show beside the label", () => {
    expect(packLinkHost("https://Discord.com/channels/1")).toBe("discord.com");
    expect(packLinkHost("https://bücher.example/x")).toBe("xn--bcher-kva.example");
    expect(packLinkHref("https://Discord.com/a b".replace(" ", "%20"))).toBe("https://discord.com/a%20b");
    expect(packLinkHost("https:evil.com")).toBeUndefined();
    expect(packLinkHref("http://x.com/")).toBeUndefined();
  });
});
