import { expect, test, vi } from "vitest";

const h = vi.hoisted(() => ({ coming: false }));
vi.mock("../../../campaign/box-art.js", () => ({ campaignBoxArt: () => null, campaignCoverComing: () => h.coming }));
// The buttons start scenes, so their module brings Phaser in; the page model needs only the main one's words.
vi.mock("./actions.js", () => ({ ctaOf: () => ({ title: "Begin", enabled: true }) }));
vi.mock("../briefing/pictures.js", () => ({ sourcePicture: () => null }));

import type { PictureLeases } from "../../../dom/picture-leases.js";
import { coverModelOf } from "../../../view/campaign-cover-model.js";
import { coverPageModelOf } from "./page-model.js";

const pageOf = (boxCode: string, name: string) =>
  coverPageModelOf(
    coverModelOf({ campaignId: "demo", boxCode, name, record: null, definition: undefined, expertUnlocked: false }),
    { phone: false, width: 1280, height: 720 } as never,
    {} as PictureLeases,
    { back: null, cta: null },
  );

test("only a pack campaign has a letter to stand in for its picture", () => {
  expect(pageOf("", "élan vital").glyph).toBe("É");
  expect(pageOf("", "🔥 Hot Streak").glyph).toBe("🔥");
  expect(pageOf("MC10", "The Rise of Red Skull").glyph).toBe("");
});

test("the letter waits while the picture is still being read", () => {
  h.coming = true;
  expect(pageOf("", "Hot Streak").glyph).toBe("");
  h.coming = false;
});
