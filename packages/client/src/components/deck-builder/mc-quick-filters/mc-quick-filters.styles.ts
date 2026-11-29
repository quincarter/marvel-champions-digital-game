import { css } from "lit";
import { BaseStyles, BlockStyles, PressSurfaceStyles } from "@mc/ui";
import { BuilderTypeStyles } from "../shared/builder-type.styles.js";

export const McQuickFiltersStyles = [
  BaseStyles,
  BlockStyles,
  PressSurfaceStyles,
  BuilderTypeStyles,
  css`
    :host {
      container-type: inline-size;
    }
    .rows {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .group {
      --chips-wrap: nowrap;
      --chip-min: 0px;
      --chip-height: 44px;
    }
    mc-stepper {
      width: 100%;
    }
    /* A wide column takes every chip on one row with the trait stepper at its end. */
    @container (min-width: 720px) {
      .rows {
        flex-direction: row;
        align-items: stretch;
      }
      .costs {
        flex: 0 0 auto;
      }
      .costs {
        --chip-grow: 0;
        --chip-min: 36px;
      }
      .icons {
        flex: 1 1 auto;
      }
      mc-stepper {
        flex: 0 0 200px;
        width: 200px;
      }
    }
  `,
];
