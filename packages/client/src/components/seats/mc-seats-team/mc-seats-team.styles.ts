import { css } from "lit";

export const McSeatsTeamStyles = css`
  :host {
    display: block;
    min-width: 0;
  }
  .bubble {
    appearance: none;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 14px;
    width: 100%;
    min-height: 56px;
    margin: 0;
    padding: 6px 14px 6px 8px;
    text-align: left;
    background: var(--mc-fill-card);
    color: var(--mc-text-ink);
    border: 2px solid var(--mc-line-ink);
    border-radius: 36px;
    font-family: var(--mc-font-body);
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .bubble[data-open="true"] {
    border-color: var(--mc-line-red);
  }
  .bubble:focus-visible:not([data-route-ring]) {
    outline: 3px solid var(--mc-line-red);
    outline-offset: 2px;
  }
  .avatars {
    flex: none;
    display: flex;
    gap: 8px;
  }
  .avatar {
    position: relative;
    flex: none;
    box-sizing: border-box;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    overflow: hidden;
    background: var(--mc-fill-paper);
    border: 2px dashed var(--mc-line-ink);
  }
  .avatar[data-frame="filled"],
  .avatar[data-frame="activeFilled"] {
    border-style: solid;
  }
  /* The picking seat: the heavy red frame, and a filled number tab below, so it is not told by color alone. */
  .avatar[data-frame="activeEmpty"],
  .avatar[data-frame="activeFilled"] {
    border-width: 4px;
    border-color: var(--mc-line-red);
  }
  .avatar[data-frame="locked"] {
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
  .avatar[data-frame="activeEmpty"] .number,
  .avatar[data-frame="activeFilled"] .number {
    background: var(--mc-line-red);
  }
  .avatar[data-frame="empty"],
  .avatar[data-frame="activeEmpty"] {
    display: grid;
    place-items: center;
  }
  .avatar[data-frame="empty"] .number,
  .avatar[data-frame="activeEmpty"] .number {
    position: static;
    background: none;
    color: inherit;
    font-size: 16px;
    line-height: 1;
  }
  .avatar[data-frame="activeEmpty"] .number {
    color: var(--mc-text-red);
  }
  .summary {
    flex: 1 1 0;
    min-width: 0;
    font-weight: 800;
    font-size: 14px;
    letter-spacing: 0.8px;
    text-transform: uppercase;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .action {
    flex: none;
    font-weight: 800;
    font-size: var(--mc-small-11);
    letter-spacing: 1px;
    text-transform: uppercase;
    color: var(--mc-text-red);
  }
`;
