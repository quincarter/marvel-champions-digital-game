import { css } from "lit";

export const McShowcasePreviewStyles = css`
  :host {
    position: absolute;
    inset: 0;
    z-index: 5;
    display: block;
  }
  /* The picture is shown whole, never scrolled: the dialog's body holds it at its own height. */
  .frame {
    position: relative;
    box-sizing: border-box;
    height: 100%;
    min-height: 120px;
    display: grid;
    place-items: center;
    background: var(--mc-fill-ink);
    border-radius: 4px;
    overflow: hidden;
  }
  .picture {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .frame[data-busy] .picture {
    opacity: 0.5;
  }
  .making {
    margin: 0;
    color: var(--mc-text-paper);
    font: 600 16px/1.3 var(--mc-font-body);
  }
  .failed {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    padding: 16px;
    text-align: center;
  }
  .failed mc-button {
    min-width: 180px;
    height: 48px;
  }
  /* A phone held sideways: the picture at the full height on the left, the title and controls stacked on its right. */
  .side-by-side {
    box-sizing: border-box;
    height: 100%;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(200px, 260px);
    gap: 12px;
  }
  .side {
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
    overflow-y: auto;
  }
  .title {
    margin: 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 20px;
    letter-spacing: 1.5px;
    text-transform: uppercase;
    line-height: 1.1;
  }
  .side .buttons {
    flex-direction: column;
    flex-wrap: nowrap;
  }
  .side .buttons mc-button {
    flex: none;
    height: 44px;
  }
  .footer {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .buttons {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
  .buttons mc-button {
    flex: 1 1 140px;
    height: 48px;
  }
  .status {
    margin: 0;
    font: 600 13px/1.3 var(--mc-font-body);
    color: var(--mc-text-ink);
  }
  .status[data-empty] {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .status[data-tone="error"] {
    color: var(--mc-text-red-deep);
  }
`;
