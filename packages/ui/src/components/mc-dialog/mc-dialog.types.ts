/** Where a movable box's top left corner is, in the host's own pixels. */
export interface DialogPlace {
  readonly x: number;
  readonly y: number;
}

/** What the dialog is given besides its slots. */
export interface McDialogProps {
  readonly heading: string;
  /** The box's widest, px. */
  readonly width: number;
  /** The box fills the height. */
  readonly tall: boolean;
  /** The box is a draggable window. */
  readonly movable: boolean;
  /** The move handle's assistive name. */
  readonly moveLabel: string;
  /** Where a movable box is; null for its starting place. */
  readonly place: DialogPlace | null;
}
