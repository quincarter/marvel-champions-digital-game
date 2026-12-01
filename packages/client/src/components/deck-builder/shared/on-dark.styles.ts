import { css } from "lit";

/**
 * A builder panel on the ink rail (`on-dark`) reads in paper. `ThemeStyles` gives every host ink words, which does not
 * inherit the rail's own colour, so without this the panel's plain text is ink on ink (issue #1114: the deck list's card
 * names, copies and group heads were invisible on the wide layout).
 */
export const OnDarkTextStyles = css`
  :host([on-dark]) {
    color: var(--mc-text-paper);
  }
`;
