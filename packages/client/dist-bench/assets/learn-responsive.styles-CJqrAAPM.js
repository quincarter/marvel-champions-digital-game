import { X as i } from "./dom-ring-DIjOu6gq.js";
// src/views/learn-responsive.styles.ts
/**
* The responsive rules the learning screens' pages share: how much room is left at the page's sides (`--pad`), by the
* `mode` attribute the scene sets from the screen's shape. Each page spreads this into its `static styles`.
*/
var LearnResponsiveStyles = i`
  :host {
    --pad: 16px;
  }
  :host([mode="wide"]) {
    --pad: 24px;
  }
`;
export { LearnResponsiveStyles as t };
