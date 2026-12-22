import { css } from "lit";

/**
 * Four boxes: two by two on a phone, a row of four from 560px, with the info under them; from 900px the info sits beside the
 * boxes.
 */
export const McRoomModePickerStyles = css`
  :host {
    display: block;
    position: absolute;
    inset: 0;
    container-type: inline-size;
  }
  .layout {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  /* A short screen (a phone held sideways) caps the boxes so the info and the buttons stay in reach. */
  mc-room-mode-tile {
    aspect-ratio: 1 / 1;
    width: 100%;
    max-height: max(150px, 30cqh);
  }
  .buttons {
    display: grid;
    grid-template-columns: 2fr 3fr;
    gap: 12px;
    height: 48px;
  }
  @container (min-width: 560px) {
    .tiles {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
    mc-room-mode-tile {
      aspect-ratio: 1 / 1.5;
      max-height: max(180px, 48cqh);
    }
  }
  @container (min-width: 900px) {
    .layout {
      display: grid;
      grid-template-columns: 62% minmax(0, 1fr);
      gap: 18px;
      align-items: center;
    }
    mc-room-mode-tile {
      aspect-ratio: 1 / 1.7;
    }
  }
`;
