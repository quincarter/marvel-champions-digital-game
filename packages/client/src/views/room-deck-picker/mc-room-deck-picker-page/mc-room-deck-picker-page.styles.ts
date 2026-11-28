import { css } from "lit";

/**
 * The ink bar across the top over a paper body. Wide: the controls and decks fill the width and the details slide in at the
 * right, the decks narrowing to make room. Sheet (a phone, a portrait tablet): the details cover the body under the bar, and
 * the controls and decks stay in place (their scroll kept) but hidden and inert while it is open.
 */
export const McRoomDeckPickerPageStyles = css`
  :host {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--mc-fill-paper);
    color: var(--mc-text-ink);
    --gutter: 24px;
  }
  :host([compact]) {
    --gutter: 16px;
  }
  .content {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
  }
  .bar {
    flex: none;
    height: 60px;
  }
  :host([compact]) .bar {
    height: 52px;
  }
  .body {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    display: flex;
    gap: 12px;
    padding: 12px var(--gutter) var(--gutter);
  }
  .main {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .main[data-covered] {
    visibility: hidden;
  }
  .decks {
    flex: 1 1 0;
    min-height: 0;
  }
  .details {
    flex: 0 0 clamp(360px, 30vw, 440px);
    min-width: 0;
    animation: slide-in 220ms ease-out;
  }
  :host([presentation="sheet"]) .details {
    position: absolute;
    inset: 0;
    z-index: 2;
    flex: none;
    animation-name: rise-in;
  }
  :host([presentation="sheet"]) .body {
    padding: 0;
  }
  :host([presentation="sheet"]) .main {
    padding: 12px var(--gutter) var(--gutter);
  }
  :host([still]) .details {
    animation: none;
  }
  mc-toast {
    --mc-toast-bottom: 24px;
  }
  @keyframes slide-in {
    from {
      transform: translateX(100%);
    }
  }
  @keyframes rise-in {
    from {
      transform: translateY(35%);
      opacity: 0;
    }
  }
`;
