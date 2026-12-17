import { expect, type Page } from "@playwright/test";

/**
 * The room lobby's footer (#1544), measured through the shadow roots: each footer button's box, whether its label is cut,
 * and the label's font and size.
 */
export const footerFit = (page: Page) =>
  page.evaluate(() => {
    const deep = (root: Document | ShadowRoot, selector: string): Element | null => {
      const hit = root.querySelector(selector);
      if (hit) return hit;
      for (const el of root.querySelectorAll("*")) {
        const found = el.shadowRoot ? deep(el.shadowRoot, selector) : null;
        if (found) return found;
      }
      return null;
    };
    const footer = deep(document, "mc-lobby-footer");
    if (!footer?.shadowRoot) return null;
    const box = footer.getBoundingClientRect();
    const buttons = [...footer.shadowRoot.querySelectorAll("mc-lobby-button")].map((b) => {
      const inner = b.shadowRoot!.querySelector("mc-button")!;
      const label = inner.shadowRoot!.querySelector<HTMLElement>(".label")!;
      const r = b.getBoundingClientRect();
      return {
        stop: inner.getAttribute("data-key"),
        text: label.textContent,
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
        cut: label.scrollWidth > label.clientWidth + 0.5,
        font: getComputedStyle(label).fontFamily,
        size: getComputedStyle(label).fontSize,
      };
    });
    return {
      footer: { left: box.left, right: box.right, top: box.top, bottom: box.bottom },
      viewport: { width: innerWidth, height: innerHeight },
      buttons,
    };
  });

export type FooterFit = NonNullable<Awaited<ReturnType<typeof footerFit>>>;

/** Every button inside the footer and the footer inside the window, with no label cut. */
export function expectFooterFits(fit: FooterFit, name: string): void {
  for (const b of fit.buttons) {
    const where = `${name}: ${b.stop} "${b.text}"`;
    expect(b.left, where).toBeGreaterThanOrEqual(fit.footer.left - 0.5);
    expect(b.right, where).toBeLessThanOrEqual(fit.footer.right + 0.5);
    expect(b.bottom, where).toBeLessThanOrEqual(fit.footer.bottom + 0.5);
    expect(fit.footer.right, where).toBeLessThanOrEqual(fit.viewport.width + 0.5);
    expect(b.cut, where).toBe(false);
  }
}
