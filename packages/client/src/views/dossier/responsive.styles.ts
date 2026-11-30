import { css } from "lit";

/**
 * The two arrangements of the Dossier. The scene says which (`phone` on the page: the game's own width after couch scaling, which a
 * media query on the browser window would not see), and every part follows by attribute.
 */
export const DossierResponsive = css`
  :host {
    --gutter: 24px;
    --action-height: 88px;
  }
  :host([phone]) {
    --gutter: 16px;
    --action-height: 80px;
  }
`;
