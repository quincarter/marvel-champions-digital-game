import { css } from "lit";

/** `--aspect`, the fill of the aspect a `[data-aspect]` element names, for the campaign pages' name plates. */
export const AspectStyles = css`
  [data-aspect="aggression"] {
    --aspect: var(--mc-fill-aggression);
  }
  [data-aspect="justice"] {
    --aspect: var(--mc-fill-justice);
  }
  [data-aspect="leadership"] {
    --aspect: var(--mc-fill-leadership);
  }
  [data-aspect="protection"] {
    --aspect: var(--mc-fill-protection);
  }
  [data-aspect="pool"] {
    --aspect: var(--mc-fill-pool);
  }
`;
