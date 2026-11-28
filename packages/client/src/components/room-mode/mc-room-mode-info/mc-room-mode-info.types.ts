/** The info panel for one game mode, already translated. */
export interface RoomModeInfoModel {
  readonly title: string;
  readonly tagline: string;
  /** Who plays, how it plays, what is different, how long. */
  readonly facts: readonly { readonly label: string; readonly text: string }[];
}
