import { css } from "lit";

/** The printed resource pips row ("generates 2 energy when spent"), shared by the Inspect card and the phone sheet. */
export const InspectPipsStyles = css`
  .pips {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 26px;
  }
  .pip {
    display: grid;
    place-items: center;
    width: 18px;
    height: 18px;
    /* An unknown type: neutral ink, never a resource's hue. */
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
    outline: 1px solid var(--mc-line-ink);
    outline-offset: -1px;
    font-family: var(--mc-font-icons, var(--mc-font-display));
    font-size: 12px;
  }
  /* The printed resource colors; the glyph names the type too. Ink on the yellow, as the energy hue needs. */
  .pip[data-resource="mental"] {
    background: var(--mc-fill-resource-mental);
  }
  .pip[data-resource="physical"] {
    background: var(--mc-fill-resource-physical);
  }
  .pip[data-resource="energy"] {
    background: var(--mc-fill-resource-energy);
    color: var(--mc-text-ink-on-hue);
  }
  .pip[data-resource="wild"] {
    background: var(--mc-fill-resource-wild);
  }
  .pips-label {
    font-size: var(--mc-small-10, 10px);
    font-weight: 800;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    opacity: 0.7;
  }
`;
