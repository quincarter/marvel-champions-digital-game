import { css } from "lit";

export const McLobbyHeaderStyles = css`
  :host {
    display: block;
    container-type: inline-size;
  }
  :host([hidden]) {
    display: none;
  }
  .strip {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    grid-template-areas: "eyebrow listed copy" "code listed copy" "ping ping ping" "line line line";
    align-items: center;
    column-gap: 10px;
    margin: 12px 16px 0;
    padding: 8px 12px;
    background: var(--mc-fill-ink);
    color: var(--mc-text-paper);
  }
  :host([compact]) .strip {
    margin: 10px 16px 0;
  }
  .eyebrow {
    grid-area: eyebrow;
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: var(--mc-small-11, 11px);
    letter-spacing: 1.1px;
    text-transform: uppercase;
    opacity: 0.7;
  }
  .name {
    margin-inline-start: 8px;
    font-size: var(--mc-small-12, 12px);
    letter-spacing: 0.4px;
    text-transform: none;
    overflow-wrap: anywhere;
  }
  .lock {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    margin-inline-start: 8px;
    font-size: var(--mc-small-11, 11px);
  }
  .code {
    grid-area: code;
    font-family: var(--mc-font-display);
    font-size: 44px;
    line-height: 1.1;
    letter-spacing: 4px;
  }
  :host([compact]) .code {
    font-size: 36px;
  }
  .copy {
    grid-area: copy;
    width: 160px;
  }
  :host([compact]) .copy {
    width: 120px;
  }
  .strip.lan {
    grid-template-areas: "eyebrow copy" "code qr" "ping ping" "line line";
    grid-template-columns: minmax(0, 1fr) auto;
    row-gap: 4px;
  }
  .qr {
    grid-area: qr;
    width: 160px;
  }
  :host([compact]) .qr {
    width: 120px;
  }
  .listed {
    grid-area: listed;
    width: 210px;
  }
  .ping {
    grid-area: ping;
    margin-top: 2px;
    font-family: var(--mc-font-body);
    font-weight: 700;
    font-size: var(--mc-small-11, 11px);
    opacity: 0.8;
    overflow-wrap: anywhere;
  }
  /* A server's own mark (#1454): left of the code when the strip is wide, a row of its own above it when narrow. */
  .strip.branded {
    grid-template-columns: minmax(0, auto) minmax(max-content, 1fr) auto auto;
    grid-template-areas: "brand eyebrow listed copy" "brand code listed copy" "brand ping ping ping" "brand line line line";
    column-gap: 16px;
  }
  .strip.branded .code {
    white-space: nowrap;
  }
  .brand {
    grid-area: brand;
    /* A long name wraps and is clipped, never pushes the code and the buttons aside. */
    max-width: 350px;
    --mc-lobby-logo-size: 72px;
  }
  @container (min-width: 1000px) {
    .brand {
      max-width: 440px;
    }
  }
  @container (max-width: 800px) {
    .strip.branded {
      grid-template-columns: minmax(0, 1fr) auto auto;
      grid-template-areas: "brand brand brand" "eyebrow listed copy" "code listed copy" "ping ping ping" "line line line";
      column-gap: 10px;
    }
    .brand {
      max-width: none;
      margin-bottom: 10px;
      --mc-lobby-name-grow: 1;
      --mc-lobby-logo-size: 56px;
    }
  }
  @container (max-width: 560px) {
    .brand {
      --mc-lobby-logo-size: 44px;
    }
  }
  /*
   * A phone held sideways has no height to spare: the mark keeps the strip's one row, a small logo and a one-line name in the
   * column beside the code, taking what width is left; the button is in the settings panel.
   */
  .strip.short {
    grid-template-columns: minmax(36px, 1fr) auto auto auto;
    grid-template-areas: "brand eyebrow listed copy" "brand code listed copy" "brand ping ping ping" "brand line line line";
    column-gap: 12px;
  }
  .strip.short .brand {
    max-width: none;
    margin-bottom: 0;
    overflow: hidden;
    --mc-lobby-name-grow: 0;
    --mc-lobby-logo-size: 36px;
    --mc-lobby-name-size: 16px;
    --mc-lobby-name-lines: 1;
  }
  .connection {
    grid-area: line;
    justify-self: start;
    margin-top: 4px;
    padding: 2px 6px;
    background: var(--mc-fill-caution);
    color: var(--mc-text-ink-on-hue);
    font-family: var(--mc-font-body);
    font-weight: 800;
    font-size: 12px;
  }
`;
