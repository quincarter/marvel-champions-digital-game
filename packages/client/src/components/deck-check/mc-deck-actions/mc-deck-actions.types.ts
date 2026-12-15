export interface McDeckActionsProps {
  /** "stack": one over the other (the wide panel's foot); "row": side by side (the narrow footer). */
  layout: "stack" | "row";
  editLabel: string;
  showcaseLabel: string;
  /** True while the picture is being made: the button is disabled and says `showcaseBusyLabel`. */
  showcaseBusy: boolean;
  showcaseBusyLabel: string;
  /** A one-line result under the buttons; empty for none. */
  showcaseStatus: string;
  showcaseTone: "success" | "error" | "";
  startLabel: string;
  /** Why Start game cannot be pressed (the screen was not opened from a setup flow); empty when it can. */
  startUnavailable: string;
}
