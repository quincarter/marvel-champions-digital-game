import { css } from "lit";

/**
 * The design tokens, as CSS custom properties on the document root: one stylesheet, adopted once at app boot on
 * `document` (`adoptTokens`), never listed in a component's `static styles`. Custom properties inherit through shadow
 * roots, so every component reads `var(--mc-...)` and sets its own defaults and overrides on `:host`.
 *
 * Generated from the same sources the client's `dom/ui-layer.ts` computes (`tokens.ts`, the color scheme map and the
 * desktop type bump); the client's `ui-layer.test.ts` fails if a value here drifts from them.
 *
 * - Colors, per channel: `--mc-text-*`, `--mc-fill-*`, `--mc-line-*`. Dark mode is `:root[data-theme="dark"]`.
 * - Aspect frame fills and the word's ink on each: `--mc-fill-<aspect>`, `--mc-text-on-<aspect>`.
 * - Fonts: `--mc-font-display`, `--mc-font-body`, `--mc-font-mono`.
 * - Type scale: `--mc-small-8` to `--mc-small-12`; `:root[data-desktop]` grows them as the desktop bump does.
 * - Shape and motion: `--mc-border-width`, `--mc-radius`, `--mc-z-popover`, `--mc-motion-fast`, `--mc-motion-slow`.
 */
export const TokensStyles = css`
  :root {
    --mc-text-void: #0e0c0a;
    --mc-fill-void: #0e0c0a;
    --mc-line-void: #0e0c0a;
    --mc-text-ink: #14110e;
    --mc-fill-ink: #14110e;
    --mc-line-ink: #14110e;
    --mc-text-paper: #f4efe3;
    --mc-fill-paper: #f4efe3;
    --mc-line-paper: #f4efe3;
    --mc-text-parchment: #eae3d3;
    --mc-fill-parchment: #eae3d3;
    --mc-line-parchment: #eae3d3;
    --mc-text-card: #ffffff;
    --mc-fill-card: #ffffff;
    --mc-line-card: #ffffff;
    --mc-text-red: #c8102e;
    --mc-fill-red: #c8102e;
    --mc-line-red: #c8102e;
    --mc-text-red-deep: #8e0b20;
    --mc-fill-red-deep: #8e0b20;
    --mc-line-red-deep: #8e0b20;
    --mc-text-cost: #1f5fa8;
    --mc-fill-cost: #1f5fa8;
    --mc-line-cost: #1f5fa8;
    --mc-text-heal: #1f7a4c;
    --mc-fill-heal: #1f7a4c;
    --mc-line-heal: #1f7a4c;
    --mc-text-caution: #f2b01e;
    --mc-fill-caution: #f2b01e;
    --mc-line-caution: #f2b01e;
    --mc-text-spent: #2b241c;
    --mc-fill-spent: #2b241c;
    --mc-line-spent: #2b241c;
    --mc-text-ink-on-hue: #14110f;
    --mc-fill-ink-on-hue: #14110f;
    --mc-line-ink-on-hue: #14110f;
    --mc-text-stunned: #6e9b2f;
    --mc-fill-stunned: #6e9b2f;
    --mc-line-stunned: #6e9b2f;
    --mc-text-confused: #8e5aa0;
    --mc-fill-confused: #8e5aa0;
    --mc-line-confused: #8e5aa0;
    --mc-text-tough: #d9741f;
    --mc-fill-tough: #d9741f;
    --mc-line-tough: #d9741f;
    --mc-fill-aggression: #c62828;
    --mc-text-on-aggression: #ffffff;
    --mc-fill-justice: #f4c20d;
    --mc-text-on-justice: #14110d;
    --mc-fill-protection: #2e9e4f;
    --mc-text-on-protection: #14110d;
    --mc-fill-leadership: #4fb3e8;
    --mc-text-on-leadership: #14110d;
    --mc-fill-pool: #f48fb1;
    --mc-text-on-pool: #14110d;
    --mc-fill-basic: #9a948a;
    --mc-text-on-basic: #14110d;
    --mc-font-display: "Bangers", sans-serif;
    --mc-font-body: "Public Sans", sans-serif;
    --mc-font-mono: "IBM Plex Mono", monospace;
    --mc-small-8: 8px;
    --mc-small-9: 9px;
    --mc-small-10: 10px;
    --mc-small-11: 11px;
    --mc-small-12: 12px;
    --mc-border-width: 2px;
    --mc-radius: 0;
    --mc-z-popover: 10;
    --mc-motion-fast: 120ms;
    --mc-motion-slow: 240ms;
  }
  :root[data-theme="dark"] {
    --mc-text-ink: #f0e9db;
    --mc-line-ink: #d8cfbd;
    --mc-fill-paper: #3a342d;
    --mc-fill-parchment: #2e2924;
    --mc-fill-card: #48413a;
    --mc-text-red: #ffadb8;
  }
  :root[data-desktop] {
    --mc-small-8: 10px;
    --mc-small-9: 11px;
    --mc-small-10: 12px;
    --mc-small-11: 13px;
    --mc-small-12: 13px;
  }
`;
