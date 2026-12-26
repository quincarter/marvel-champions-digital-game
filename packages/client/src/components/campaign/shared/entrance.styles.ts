import { css } from "lit";

/**
 * The campaign pages' comic entrance (#1680): the keyframes and the staggered list. A page holds `entering` with an
 * `EntranceController` and, under `:host([entering])`, sets the animations; without it every value below falls back to
 * `none`, so a finished page is the plain page. Adopt this layer in every shadow root that animates (keyframe names are
 * per tree). Only transform and opacity move, and nothing moves down or right, so no scroller grows a scrollbar.
 *
 *   mc-enter          arrives in place; mc-enter-pulse one beat; mc-enter-stamp slams down like a rubber stamp
 *
 *   --mc-enter-row        the `animation` of each item of a `.mc-enter-rows` list
 *   --mc-enter-row-delay  when the first item starts (default 0ms)
 *   --mc-enter-step-ms    the gap between items (default 0ms); the seventh and later start together
 */
export const EntranceStyles = css`
  @keyframes mc-enter {
    from {
      opacity: 0;
      transform: translateY(-8px);
    }
  }
  @keyframes mc-enter-pulse {
    50% {
      transform: scale(1.04);
    }
  }
  @keyframes mc-enter-stamp {
    0% {
      opacity: 0;
      transform: scale(1.9) rotate(-9deg);
    }
    60% {
      opacity: 1;
      transform: scale(0.94) rotate(1deg);
    }
    100% {
      transform: none;
    }
  }
  .mc-enter-rows > * {
    animation: var(--mc-enter-row, none);
    animation-delay: calc(var(--mc-enter-row-delay, 0ms) + var(--mc-enter-step, 0) * var(--mc-enter-step-ms, 0ms));
  }
  .mc-enter-rows > :nth-child(1) {
    --mc-enter-step: 0;
  }
  .mc-enter-rows > :nth-child(2) {
    --mc-enter-step: 1;
  }
  .mc-enter-rows > :nth-child(3) {
    --mc-enter-step: 2;
  }
  .mc-enter-rows > :nth-child(4) {
    --mc-enter-step: 3;
  }
  .mc-enter-rows > :nth-child(5) {
    --mc-enter-step: 4;
  }
  .mc-enter-rows > :nth-child(6) {
    --mc-enter-step: 5;
  }
  .mc-enter-rows > :nth-child(n + 7) {
    --mc-enter-step: 6;
  }
`;
