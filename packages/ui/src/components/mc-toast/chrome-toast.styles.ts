import { css } from "lit";

/**
 * The chrome toasts (`variant` other than `note`): the layer sets a toast's place, size, opacity and slide on the
 * element; everything inside is placed in px from the toast's own top-left corner, as the canvas drew it.
 */
export const ChromeToastStyles = css`
  :host([variant]:not([variant="note"])) {
    position: absolute;
    bottom: auto;
    transform: none;
    max-width: none;
    width: auto;
    z-index: auto;
    pointer-events: none;
    box-sizing: border-box;
    font-family: var(--mc-font-body);
    color: var(--mc-text-paper);
    -webkit-font-smoothing: antialiased;
  }
  :host([variant="now-playing"]) {
    overflow: hidden;
  }
  :host([variant="achievement-motion"]),
  :host([variant="achievement-list"]) {
    inset: 0;
  }
  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }
  .hit {
    position: absolute;
    inset: 0;
    pointer-events: auto;
    -webkit-tap-highlight-color: transparent;
  }
  .panel {
    position: absolute;
    inset: 0;
    background: var(--mc-fill-ink);
    border: 2px solid var(--mc-line-paper);
  }
  .panel.round {
    border-radius: 10px;
  }
  .panel.backfill {
    background: color-mix(in srgb, var(--mc-fill-ink) 96%, transparent);
  }
  .panel > *:not(.control),
  .np > * {
    position: absolute;
  }
  .control {
    position: absolute;
    pointer-events: auto;
  }
  .heading,
  .notice-heading,
  .a-heading,
  .count,
  .note-line,
  .np-label,
  .row-detail {
    font-weight: 800;
    letter-spacing: 1.2px;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .heading,
  .notice-heading,
  .a-heading,
  .np-label {
    font-size: 11px;
    text-transform: uppercase;
    color: var(--mc-text-caution);
  }
  .controller {
    left: 14px;
    top: 6px;
    width: 52px;
    height: 52px;
  }
  .detail {
    font-size: 12px;
    font-weight: 800;
    line-height: 1.25;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .stripe {
    width: 4px;
    border-radius: 2px;
  }
  .stripe.joined {
    background: var(--mc-fill-caution);
  }
  .stripe.left {
    background: var(--mc-fill-paper);
  }
  .line {
    font-size: 15px;
    font-weight: 800;
    line-height: 1.25;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .note-line,
  .count {
    font-size: 11px;
    color: var(--mc-text-caution);
  }
  .count {
    font-size: 12px;
  }
  .title {
    font-size: 15px;
    font-weight: 800;
    line-height: 1.25;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .track {
    height: 10px;
    border: 1.5px solid var(--mc-line-paper);
  }
  .fill {
    position: absolute;
    left: 2px;
    top: 2px;
    height: calc(100% - 4px);
    background: var(--mc-fill-caution);
  }
  .fine {
    font-size: 11px;
    line-height: 1.45;
    opacity: 0.85;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .panel.notice {
    background: color-mix(in srgb, var(--mc-fill-ink) 97%, transparent);
  }
  .stripe-edge {
    left: -2px;
    top: -2px;
    bottom: -2px;
    width: 6px;
    background: var(--mc-fill-paper);
  }
  .notice.caution .stripe-edge {
    background: var(--mc-fill-caution);
  }
  .battery {
    color: var(--mc-text-paper);
  }
  .notice.caution .battery,
  .notice.caution .notice-heading {
    color: var(--mc-text-caution);
  }
  .notice:not(.caution) .notice-heading {
    color: var(--mc-text-paper);
  }
  .panel.notice {
    position: relative;
    inset: auto;
    height: 100%;
    padding: 12px 12px 14px var(--tx, 22px);
  }
  .panel.notice > .notice-text {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .notice-heading {
    font-size: 9px;
  }
  .notice-body {
    font-size: 14px;
    line-height: 1.45;
    overflow-wrap: anywhere;
  }
  .notice-body.phone {
    font-size: 13px;
  }
  .line-note {
    padding: 8px 14px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-size: 9px;
    font-weight: 800;
    letter-spacing: 1.2px;
    line-height: 1.2;
    white-space: nowrap;
  }
  .art {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .monogram {
    position: absolute;
    font-family: var(--mc-font-display);
    color: var(--mc-text-caution);
    line-height: 1;
    white-space: nowrap;
  }
  .a-title,
  .a-reward {
    position: absolute;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .a-heading {
    position: absolute;
  }
  .a-title {
    font-weight: 800;
    line-height: 1.25;
  }
  .a-reward {
    font-weight: 800;
    letter-spacing: 1.2px;
    line-height: 1.2;
  }
  .dim {
    position: absolute;
    inset: 0;
    background: var(--mc-fill-void);
    pointer-events: none;
  }
  .dim.list-dim {
    pointer-events: auto;
  }
  .motion-panel,
  .list-panel {
    position: absolute;
    background: var(--mc-fill-ink);
    border: 2px solid var(--mc-line-caution);
  }
  .list-panel {
    pointer-events: auto;
  }
  .list-heading {
    position: absolute;
    font-family: var(--mc-font-display);
    font-size: 22px;
    letter-spacing: 2px;
    text-transform: uppercase;
    color: var(--mc-text-caution);
    line-height: 1;
    white-space: nowrap;
    overflow: hidden;
  }
  .list-row {
    position: absolute;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    border-top: 1px solid color-mix(in srgb, var(--mc-line-paper) 18%, transparent);
  }
  .row-title {
    font-size: 15px;
    font-weight: 800;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .row-detail {
    flex: none;
    font-size: 9px;
    color: var(--mc-text-caution);
  }
  .list-more {
    position: absolute;
    display: flex;
    align-items: center;
    font-size: 11px;
    font-weight: 700;
    opacity: 0.75;
  }
  .np {
    position: absolute;
    inset: 0;
    background: var(--mc-fill-ink);
    border: 2px solid var(--mc-line-paper);
  }
  .np.banner {
    background: color-mix(in srgb, var(--mc-fill-ink) 96%, transparent);
  }
  .np-note {
    left: 14px;
    top: 50%;
    translate: 0 -50%;
    color: var(--mc-text-paper);
  }
  .np-name {
    font-size: 13px;
    font-weight: 800;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--mc-text-paper);
  }
  .np-name.phone {
    font-size: 15px;
  }
  .np-words {
    top: 0;
    bottom: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-width: 0;
  }
  .one-line .np-words {
    flex-direction: row;
    align-items: center;
    gap: 8px;
  }
`;
