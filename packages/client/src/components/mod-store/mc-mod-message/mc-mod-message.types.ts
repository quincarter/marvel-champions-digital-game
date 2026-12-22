/**
 * `plain`: a line in place of a list; `offline`: the ink strip that says the list is the saved copy; `synced`: the quiet
 * offer over the list to install the mods the player's other devices have (issue #1159).
 */
export type ModMessageKind = "plain" | "offline" | "synced";

export interface McModMessageProps {
  kind: ModMessageKind;
  /** What it says, already translated. */
  text: string;
  /** Try again's words; empty for none (only the failed-load message has it). */
  retryLabel: string;
  /** The `synced` offer's button words; empty for none. */
  actionLabel: string;
}
