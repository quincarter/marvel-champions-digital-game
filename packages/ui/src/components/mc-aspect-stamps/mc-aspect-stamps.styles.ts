import { css } from "lit";

export const McAspectStampsStyles = css`
  :host {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    min-width: 0;
  }
  .stamp {
    background: var(--stamp-fill);
    color: var(--stamp-ink);
    font-weight: 800;
    font-size: var(--mc-small-9);
    text-transform: uppercase;
    white-space: nowrap;
  }

  /* The tag look: small tags with an inset outline. */
  :host([look="tag"]) .stamp {
    padding: 2px 5px;
    letter-spacing: 1px;
    line-height: 1.2;
    box-shadow: inset 0 0 0 1px var(--mc-line-ink);
  }

  /* The foot look: flush against each other along the picture's foot. */
  :host([look="foot"]) {
    gap: 0;
  }
  :host([look="foot"]) .stamp {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    padding: 2px 4px;
    /* Tight, so a long aspect word (LEADERSHIP, PROTECTION) fits a narrow picture whole. */
    letter-spacing: 0.3px;
    line-height: 1.1;
  }

  /* The fit look: one chip per aspect across the width, saying as much of its name as it has room for. */
  :host([look="fit"]) {
    flex-wrap: nowrap;
    gap: 0;
    height: 14px;
    pointer-events: none;
  }
  :host([look="fit"]) .stamp {
    flex: 1 1 0;
    min-width: 0;
    container-type: inline-size;
    display: flex;
    align-items: center;
    justify-content: center;
    outline: 1px solid var(--mc-line-ink);
    outline-offset: -0.5px;
    font-family: var(--mc-font-body);
    font-size: 9px;
    letter-spacing: 0.4px;
    line-height: 1;
    overflow: hidden;
  }
  .code,
  .full {
    display: none;
  }
  @container (min-width: 27px) {
    .letter {
      display: none;
    }
    .code {
      display: inline;
    }
  }
  @container (min-width: 41px) {
    .word[data-fit="short"] .code {
      display: none;
    }
    .word[data-fit="short"] .full {
      display: inline;
    }
  }
  @container (min-width: 55px) {
    .word[data-fit="mid"] .code {
      display: none;
    }
    .word[data-fit="mid"] .full {
      display: inline;
    }
  }
  @container (min-width: 76px) {
    .word[data-fit="long"] .code {
      display: none;
    }
    .word[data-fit="long"] .full {
      display: inline;
    }
  }
`;
