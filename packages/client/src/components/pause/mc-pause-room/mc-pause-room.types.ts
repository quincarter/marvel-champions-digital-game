import type { PauseRoomInput } from "../pause.types.js";

export interface McPauseRoomProps {
  readonly input: PauseRoomInput | null;
  /** The ground the section sits on: the wide pane is paper, the phone's sheet is ink. */
  readonly tone: "paper" | "ink";
}
