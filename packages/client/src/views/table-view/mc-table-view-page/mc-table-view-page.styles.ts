import { css } from "lit";

/**
 * The whole screen, clear and taking no press but on the panel. A side panel: paper down the right, an ink edge, the
 * footer's pair. A sheet: rounded at the top, Done beside the title. The body scrolls natively when the panel is short.
 */
export const McTableViewPageStyles = css`
  :host {
    display: block;
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
  }
  .panel {
    position: absolute;
    display: flex;
    flex-direction: column;
    gap: 12px;
    pointer-events: auto;
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    box-shadow: 0 0 50px color-mix(in srgb, var(--mc-fill-void) 65%, transparent);
  }
  :host([panel="side"]) .panel {
    padding: 26px 24px 24px;
    border-left: 4px solid var(--mc-line-ink);
  }
  :host([panel="sheet"]) .panel {
    padding: 12px 10px 10px;
    gap: 8px;
    border-top: 4px solid var(--mc-line-ink);
    border-radius: 16px 16px 0 0;
  }
  header,
  footer {
    flex: none;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 4px;
  }
  h2,
  h3 {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    line-height: 1.1;
  }
  h2 {
    flex: 1 1 auto;
    min-width: 0;
    font-size: 38px;
  }
  h3 {
    padding: 0 4px;
    margin-bottom: 4px;
    font-size: 25px;
  }
  :host([panel="sheet"]) h2 {
    font-size: 27px;
  }
  :host([panel="sheet"]) h3 {
    font-size: 20px;
  }
  .body {
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
  }
  .note {
    margin: 8px 4px 0;
    font-family: var(--mc-font-body);
    font-size: 15px;
    font-weight: 700;
    line-height: 1.35;
  }
  .minions {
    display: block;
    margin: 12px 4px 0;
  }
  .note:empty {
    margin: 0;
  }
  mc-button {
    --mc-button-size: 14px;
    height: 50px;
  }
  .done {
    position: relative;
    --mc-primary-label-size: 25px;
  }
  .done mc-button {
    width: 100%;
  }
  :host([panel="side"]) .done {
    flex: 1 1 0;
  }
  :host([panel="sheet"]) .done {
    flex: none;
    min-width: 100px;
    --mc-primary-label-size: 21px;
  }
  :host([panel="sheet"]) .done mc-button {
    height: 44px;
  }
  .all-settings {
    --mc-button-size: 15px;
    flex: 1 1 0;
    min-width: 0;
  }
  .live {
    position: absolute;
    left: 0;
    margin: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 16px;
    text-align: center;
    font-family: var(--mc-font-body);
    font-size: 16px;
    font-weight: 700;
    color: var(--mc-text-paper);
  }
  /* A short screen (a phone held sideways): a tighter side panel, so the tiles and both buttons stay on it. */
  @container mc-screen (max-height: 480px) {
    :host([panel="side"]) .panel {
      padding: 10px 12px;
      gap: 8px;
    }
    :host([panel="side"]) h2 {
      font-size: 28px;
    }
    :host([panel="side"]) h3 {
      font-size: 20px;
    }
    :host([panel="side"]) mc-button {
      height: 44px;
    }
  }
  /* An upright screen's sheet is short: the sample pictures leave each layout's name and sentence in sight. */
  mc-layout-picker {
    --mc-layout-picture-max: 17vh;
  }
`;
