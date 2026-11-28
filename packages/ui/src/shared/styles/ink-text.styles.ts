import { css } from "lit";

/** Ink words: the token a host's text takes unless a rule of its own says otherwise. */
export const InkTextStyles = css`
  :host {
    color: var(--mc-text-ink);
  }
`;
