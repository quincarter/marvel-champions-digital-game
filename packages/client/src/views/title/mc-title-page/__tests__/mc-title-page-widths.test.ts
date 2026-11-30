import { describe, expect, it } from "vitest";
import { ONLINE_SIDE_GAP, ONLINE_SIDE_WIDTH } from "../../../../view/title-online-panel.js";
import { TitlePageStyles } from "../mc-title-page.styles.js";

const cssText = TitlePageStyles.map((sheet) => sheet.cssText).join("\n");

describe("the Title page's side layout widths", () => {
  it("keeps the panel and gap the canvas's picture sizing (sideArtWidth) reads", () => {
    expect(cssText).toContain(`--title-promo-width: ${ONLINE_SIDE_WIDTH}px`);
    expect(cssText).toContain(`--title-col-gap: ${ONLINE_SIDE_GAP}px`);
  });

  it("reads the block width from the shared properties, not a literal", () => {
    expect(cssText).not.toMatch(/848px/);
    expect(cssText).toContain("var(--title-block-width)");
  });
});
