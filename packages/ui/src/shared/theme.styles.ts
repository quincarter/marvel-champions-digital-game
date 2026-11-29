import { BaseStyles } from "./styles/base.styles.js";
import { InkTextStyles } from "./styles/ink-text.styles.js";
import { ScrollerStyles } from "./styles/scroller.styles.js";
import { TypographyStyles } from "./styles/typography.styles.js";

/**
 * The look every component shares, from the design tokens (`styles/tokens.styles.ts`, on the document root): the shared
 * layers in their order, `[BaseStyles, InkTextStyles, TypographyStyles, ScrollerStyles]`. A component that needs only
 * some of them lists those layers itself, ahead of its own rules (ARCHITECTURE.md, "Style layers").
 */
export const ThemeStyles = [BaseStyles, InkTextStyles, TypographyStyles, ScrollerStyles];
