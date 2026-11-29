/** `log`: a beat tag (R3.2) and its words, optionally with an Undo target. `history`: a ruled line under a heading (a card history). */
export type McLogLineLook = "log" | "history";

export interface McLogLineProps {
  readonly tag: string;
  readonly text: string;
  readonly look: McLogLineLook;
  readonly stop: string | null;
  readonly action: unknown;
}
