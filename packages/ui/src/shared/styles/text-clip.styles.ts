import { css } from "lit";

/** One line that ends in an ellipsis rather than wrapping (`class="clip"`). */
export const TextClipStyles = css`
  .clip {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;
