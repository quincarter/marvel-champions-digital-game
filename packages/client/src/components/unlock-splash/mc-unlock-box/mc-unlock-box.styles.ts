import { css } from "lit";

/**
 * The box: a stage that holds the crate (its front, the cavity behind the flap, the flap and the seal) and the light behind it.
 * The flap is hinged on its top edge and swings up; the seal is two halves cut along a jagged crack that drift apart and fall.
 */
export const McUnlockBoxStyles = css`
  :host {
    --box-width: 280px;
    display: block;
    width: var(--box-width);
    max-width: 100%;
    color: var(--mc-text-ink-on-hue);
  }
  :host([compact]) {
    --box-width: 170px;
  }
  .stage {
    position: relative;
    width: 100%;
    aspect-ratio: 1 / 1;
    perspective: 700px;
    perspective-origin: 50% 80%;
    animation: pop 650ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
  }
  .glow {
    position: absolute;
    inset: -12% -16% 0;
    border-radius: 50%;
    background: radial-gradient(closest-side, var(--mc-fill-paper), transparent);
    opacity: 0;
    transition: opacity 600ms ease-out;
  }
  .rays {
    position: absolute;
    inset: -30% -40%;
    background: repeating-conic-gradient(
      from 0deg,
      color-mix(in srgb, var(--mc-fill-paper) 70%, transparent) 0deg 9deg,
      transparent 9deg 24deg
    );
    -webkit-mask-image: radial-gradient(closest-side, #000 30%, transparent);
    mask-image: radial-gradient(closest-side, #000 30%, transparent);
    opacity: 0;
    transition: opacity 600ms ease-out;
  }
  :host([state="open"]) .glow {
    opacity: 0.9;
  }
  :host([state="open"]) .rays {
    opacity: 0.7;
    animation: spin 18s linear infinite;
  }
  .crate {
    position: absolute;
    inset: 22% 0 0;
    transform-style: preserve-3d;
  }
  :host([state="cracked"]) .crate {
    animation: shake 380ms linear 2;
  }
  .front {
    position: absolute;
    inset: 0;
    overflow: hidden;
    background: var(--mc-fill-ink);
    border: 4px solid var(--mc-line-ink-on-hue, #14110f);
    box-shadow: 7px 7px 0 var(--mc-fill-ink);
  }
  .front mc-picture-tile {
    position: absolute;
    inset: 0;
  }
  .ink-cover {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 12%;
    text-align: center;
    font-family: var(--mc-font-display);
    font-size: 30px;
    line-height: 1;
    color: var(--mc-text-paper);
    background: radial-gradient(circle at 50% 70%, var(--mc-fill-red), var(--mc-fill-ink) 90%);
  }
  .volume {
    position: absolute;
    right: 6px;
    bottom: 6px;
    padding: 2px 8px;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink);
    border: 2px solid var(--mc-line-ink-on-hue, #14110f);
    font-family: var(--mc-font-display);
    font-size: 14px;
    letter-spacing: 1px;
  }
  .inside {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    height: 38%;
    background: radial-gradient(
      ellipse at 50% 120%,
      var(--mc-fill-paper) 0%,
      var(--mc-fill-caution) 40%,
      var(--mc-fill-ink) 100%
    );
    border: 4px solid var(--mc-line-ink-on-hue, #14110f);
    border-bottom: 0;
    opacity: 0;
    transition: opacity 300ms 200ms;
  }
  :host([state="open"]) .inside {
    opacity: 1;
  }
  .flap {
    position: absolute;
    left: -3%;
    right: -3%;
    top: 0;
    height: 38%;
    transform-origin: 50% 0;
    transition: transform 800ms cubic-bezier(0.3, 1.5, 0.5, 1);
    background:
      repeating-linear-gradient(
        -45deg,
        transparent 0 14px,
        color-mix(in srgb, var(--mc-fill-ink) 22%, transparent) 14px 28px
      ),
      var(--mc-fill-red);
    border: 4px solid var(--mc-line-ink-on-hue, #14110f);
    box-shadow: 4px 4px 0 var(--mc-fill-ink);
  }
  :host([state="open"]) .flap {
    transform: rotateX(-168deg);
  }
  .seal {
    position: absolute;
    left: 50%;
    top: 38%;
    width: 24%;
    aspect-ratio: 1 / 1;
    transform: translate(-50%, -50%);
  }
  .half {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 30%, var(--mc-fill-red), var(--mc-fill-red-deep) 85%);
    box-shadow: inset 0 0 0 3px color-mix(in srgb, var(--mc-fill-ink) 55%, transparent);
    transition:
      transform 650ms cubic-bezier(0.5, 0, 0.9, 0.6),
      opacity 500ms 150ms;
  }
  .half::before {
    content: "\\2605";
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 28px;
    color: var(--mc-text-paper);
    text-shadow: 0 1px 0 var(--mc-fill-ink);
  }
  .left {
    clip-path: polygon(0 0, 56% 0, 42% 22%, 60% 40%, 44% 62%, 57% 80%, 48% 100%, 0 100%);
  }
  .right {
    clip-path: polygon(56% 0, 100% 0, 100% 100%, 48% 100%, 57% 80%, 44% 62%, 60% 40%, 42% 22%);
  }
  :host([state="cracked"]) .left {
    transform: translate(-22%, 6%) rotate(-12deg);
  }
  :host([state="cracked"]) .right {
    transform: translate(22%, 6%) rotate(12deg);
  }
  :host([state="open"]) .left {
    transform: translate(-90%, 220%) rotate(-55deg);
    opacity: 0;
  }
  :host([state="open"]) .right {
    transform: translate(90%, 220%) rotate(55deg);
    opacity: 0;
  }
  .name {
    margin: 14px 0 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    text-align: center;
  }
  .kicker {
    padding: 2px 10px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-caution);
    font-weight: 800;
    font-size: var(--mc-small-11);
    letter-spacing: 2px;
  }
  .title {
    font-family: var(--mc-font-display);
    font-size: 32px;
    line-height: 1;
    overflow-wrap: anywhere;
    color: var(--mc-text-ink);
    -webkit-text-stroke: 5px var(--mc-fill-paper);
    paint-order: stroke fill;
  }
  :host([compact]) .half::before {
    font-size: 18px;
  }
  :host([compact]) .title {
    font-size: 22px;
  }
  :host([calm]) *,
  :host([calm]) .stage {
    animation: none !important;
    transition: none !important;
  }
  @keyframes pop {
    from {
      transform: scale(0.4) rotate(-6deg);
      opacity: 0;
    }
    to {
      transform: none;
      opacity: 1;
    }
  }
  @keyframes shake {
    0%,
    100% {
      transform: translate(0, 0) rotate(0);
    }
    20% {
      transform: translate(-5px, 2px) rotate(-1.5deg);
    }
    40% {
      transform: translate(5px, -2px) rotate(1.5deg);
    }
    60% {
      transform: translate(-4px, 1px) rotate(-1deg);
    }
    80% {
      transform: translate(4px, -1px) rotate(1deg);
    }
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    :host *,
    :host .stage {
      animation: none !important;
      transition: none !important;
    }
  }
  @media (max-height: 520px) {
    :host {
      --box-width: 170px;
    }
    .title {
      font-size: 24px;
    }
  }
`;
