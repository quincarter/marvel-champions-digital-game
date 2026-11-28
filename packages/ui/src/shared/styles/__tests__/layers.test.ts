// @vitest-environment happy-dom
import { css, html, LitElement, type CSSResult } from "lit";
import { afterEach, describe, expect, it } from "vitest";
import {
  BaseStyles,
  BlockStyles,
  GroundStyles,
  InkTextStyles,
  PressHostStyles,
  PressSurfaceStyles,
  ScrollerStyles,
  TextClipStyles,
  TokensStyles,
  TypographyStyles,
  adoptTokens,
} from "../index.js";

class SampleLayered extends LitElement {
  static override styles = [
    BaseStyles,
    BlockStyles,
    InkTextStyles,
    TypographyStyles,
    PressSurfaceStyles,
    TextClipStyles,
    ScrollerStyles,
    GroundStyles,
    css`
      .own {
        padding: 4px;
      }
    `,
  ];
  override render() {
    return html`<div class="own display clip scroller ink paper">x</div>`;
  }
}
if (!customElements.get("sample-layered")) customElements.define("sample-layered", SampleLayered);

afterEach(() => document.body.replaceChildren());

describe("the shared style layers", () => {
  it("resolve in the order the component lists them, its own rules last", () => {
    const sheets = (SampleLayered.elementStyles as CSSResult[]).map((s) => s.cssText);
    expect(sheets).toHaveLength(9);
    expect(sheets[0]).toContain("box-sizing: border-box");
    expect(sheets[0]).toContain("var(--mc-font-body)");
    expect(sheets[1]).toContain("display: block");
    expect(sheets[2]).toContain("var(--mc-text-ink)");
    expect(sheets[3]).toContain(".display");
    expect(sheets[4]).toContain(":host([data-stop])");
    expect(sheets[5]).toContain("text-overflow: ellipsis");
    expect(sheets[6]).toContain(".scroller");
    expect(sheets[7]).toContain(".paper");
    expect(sheets[8]).toContain(".own");
  });

  it("read only inherited tokens: no layer writes :root (the tokens sheet alone does)", () => {
    for (const layer of [
      BaseStyles,
      BlockStyles,
      InkTextStyles,
      TypographyStyles,
      PressSurfaceStyles,
      PressHostStyles,
      TextClipStyles,
      ScrollerStyles,
      GroundStyles,
    ])
      expect(layer.cssText).not.toContain(":root");
    expect(TokensStyles.cssText).toContain(":root");
  });

  it("render a sample component that uses them, with the tokens adopted", async () => {
    adoptTokens(document);
    const el = document.createElement("sample-layered") as SampleLayered;
    document.body.append(el);
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".own")!.className).toContain("display");
    expect((el.constructor as typeof LitElement).elementStyles.length).toBe(9);
  });
});
