import { css } from "lit";

/**
 * What the campaign moments share (#1682): a host that is its own size container, and `.frame`, the inked panel with its
 * heading, the sentence under it and the rules line at its foot. An element sets its ground on `.frame` after this.
 */
export const MomentStyles = css`
  :host {
    display: block;
    min-width: 0;
    container-type: inline-size;
    font-family: var(--mc-font-body);
    color: var(--mc-text-paper);
  }
  h2,
  h3,
  p {
    margin: 0;
    overflow-wrap: anywhere;
  }
  .frame {
    margin: 0 5px 5px 0;
    border: 3px solid var(--mc-line-paper);
    box-shadow: 5px 5px 0 var(--mc-line-void);
    overflow: hidden;
  }
  .frame h2 {
    padding: 8px 12px 0;
    font-family: var(--mc-font-display);
    font-weight: 400;
    font-size: 26px;
    letter-spacing: 1px;
    color: var(--mc-text-caution);
  }
  .frame .summary {
    padding: 0 12px 6px;
    font-weight: 800;
    font-size: 15px;
    line-height: 1.3;
  }
  .frame .foot {
    padding: 8px 12px 10px;
    border-top: 1px solid color-mix(in srgb, var(--mc-line-paper) 25%, transparent);
    font-size: 12px;
    line-height: 1.4;
  }
`;
