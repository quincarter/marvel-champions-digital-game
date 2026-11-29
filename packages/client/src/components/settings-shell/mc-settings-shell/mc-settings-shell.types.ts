/** The one event the shell raises: its bar's own Back (or close) was pressed. Pages translate it into their feature's event. */
export const SETTINGS_SHELL_BACK = "mc-shell-back";

export const settingsShellBack = (): CustomEvent<undefined> =>
  new CustomEvent(SETTINGS_SHELL_BACK, { bubbles: true, composed: true });

declare global {
  interface HTMLElementEventMap {
    "mc-shell-back": CustomEvent<undefined>;
  }
}
