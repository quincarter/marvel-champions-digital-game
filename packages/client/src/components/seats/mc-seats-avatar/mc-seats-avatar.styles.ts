import { css } from "lit";

export const McSeatsAvatarStyles = css`
  :host {
    position: relative;
    flex: none;
    box-sizing: border-box;
    display: block;
    width: var(--avatar, 44px);
    height: var(--avatar, 44px);
    border-radius: 50%;
    overflow: hidden;
    background: var(--mc-fill-paper);
    border: 2px dashed var(--mc-line-ink);
    font-family: var(--mc-font-body);
  }
  :host([data-frame="filled"]),
  :host([data-frame="activeFilled"]) {
    border-style: solid;
  }
  /* The picking seat: the heavy red frame, and a filled number tab, so it is not told by color alone. */
  :host([data-frame="activeEmpty"]),
  :host([data-frame="activeFilled"]) {
    border-width: 4px;
    border-color: var(--mc-line-red);
  }
  :host([data-frame="locked"]) {
    opacity: 0.5;
  }
  .art {
    position: absolute;
    inset: 0;
  }
  .number {
    position: absolute;
    right: 0;
    bottom: 0;
    min-width: 16px;
    padding: 0 3px;
    text-align: center;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    font-weight: 800;
    font-size: var(--mc-small-11);
    line-height: 16px;
  }
  :host([data-frame="activeEmpty"]) .number,
  :host([data-frame="activeFilled"]) .number {
    background: var(--mc-line-red);
  }
  :host([data-frame="empty"]),
  :host([data-frame="activeEmpty"]) {
    display: grid;
    place-items: center;
  }
  :host([data-frame="empty"]) .number,
  :host([data-frame="activeEmpty"]) .number {
    position: static;
    background: none;
    color: inherit;
    font-size: 16px;
    line-height: 1;
  }
  :host([data-frame="activeEmpty"]) .number {
    color: var(--mc-text-red);
  }
  /* The small size (the narrow bubble): thinner frames, a smaller number tab. */
  :host([small]) {
    border-width: 1.5px;
  }
  :host([small][data-frame="activeEmpty"]),
  :host([small][data-frame="activeFilled"]) {
    border-width: 3px;
  }
  :host([small]) .number {
    min-width: 12px;
    font-size: 9px;
    line-height: 12px;
  }
  :host([small][data-frame="empty"]) .number,
  :host([small][data-frame="activeEmpty"]) .number {
    font-size: 13px;
  }
`;
