import { css } from "lit";
import { DossierBoxStyles } from "../shared/dossier.styles.js";

export const McDossierSeatCardStyles = [
  DossierBoxStyles,
  css`
    :host {
      width: 100%;
      max-width: 456px;
    }
    mc-card-art {
      display: block;
      height: 200px;
    }
    .plate {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      min-height: 34px;
      padding: 4px 10px;
      background: var(--mc-fill-parchment);
      border-top: 4px solid var(--aspect, transparent);
    }
    .plate[data-aspect="aggression"] {
      --aspect: var(--mc-fill-aggression);
    }
    .plate[data-aspect="justice"] {
      --aspect: var(--mc-fill-justice);
    }
    .plate[data-aspect="leadership"] {
      --aspect: var(--mc-fill-leadership);
    }
    .plate[data-aspect="protection"] {
      --aspect: var(--mc-fill-protection);
    }
    .plate[data-aspect="pool"] {
      --aspect: var(--mc-fill-pool);
    }
    .name {
      font-size: 16px;
      min-width: 0;
    }
    .plate-note {
      flex: none;
      opacity: 0.6;
      font-size: var(--mc-small-10);
    }
    .rows {
      border-top: 0;
    }
    .row {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-height: 40px;
      padding: 6px 10px;
    }
    .row[data-empty] > * {
      opacity: 0.4;
    }
    .row[data-empty] .body {
      opacity: 0.45;
    }
  `,
];
