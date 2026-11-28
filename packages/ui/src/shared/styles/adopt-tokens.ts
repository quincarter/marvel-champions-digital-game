import { TokensStyles } from "./tokens.styles.js";

/**
 * Adopts the design tokens (`TokensStyles`: custom properties on `:root`) on `doc`, once. Called at app boot, so every
 * component below it, shadow roots included, inherits `--mc-*`. Where constructible stylesheets are missing it adds a
 * `<style>` element instead.
 */
export function adoptTokens(doc: Document = document): void {
  const sheet = TokensStyles.styleSheet;
  if (sheet) {
    if (!doc.adoptedStyleSheets.includes(sheet)) doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
    return;
  }
  if (doc.querySelector("style[data-mc-tokens]")) return;
  const style = doc.createElement("style");
  style.dataset.mcTokens = "";
  style.textContent = TokensStyles.cssText;
  doc.head.append(style);
}
