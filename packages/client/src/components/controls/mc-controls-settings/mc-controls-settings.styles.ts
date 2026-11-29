import { css } from "lit";

export const McControlsSettingsStyles = css`
  :host {
    display: block;
  }
  mc-settings-list {
    --settings-gap: 14px;
    --segments-width: 440px;
  }
  .preview {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 40px;
  }
`;
