import { css } from "lit";
import { CardFrameStyles, PressBaseStyles } from "../../../shared/press/press.styles.js";

export const McPressCardStyles = [
  PressBaseStyles,
  CardFrameStyles,
  css`
    :host {
      min-width: 0;
    }
    .frame {
      height: 100%;
      padding: var(--press-card-pad, 8px 10px);
    }
    .inner {
      height: var(--press-card-inner-height, auto);
    }
  `,
];
