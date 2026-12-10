/** One of the host's campaign runs, as the picker lists it. */
export interface RoomRunRowModel {
  readonly id: string;
  /** "Rise of the Mutants". */
  readonly name: string;
  /** The box and where the run stands. */
  readonly detail: string;
  /** The run's heroes, joined. */
  readonly heroes: string;
  /** "Choose", or "In this room" for the run the room already plays. */
  readonly chooseLabel: string;
  /** Why Choose does nothing (the run is the room's, or a choice is being made), or undefined. */
  readonly disabled: string | undefined;
}

/** Everything the run picker shows, already translated. */
export interface RoomRunPickerModel {
  /** "Choose a campaign run". */
  readonly title: string;
  readonly intro: string;
  /** Loading, an empty shelf or a read error: the words that stand in for the list; null while rows show. */
  readonly status: string | null;
  /** Why the last choice failed (or that one is being made), under the list; null otherwise. */
  readonly note: string | null;
  readonly rows: readonly RoomRunRowModel[];
  readonly cancelLabel: string;
}
