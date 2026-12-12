import { t } from "../i18n/translate.js";

/** The card's name in a reminder line ("Counter-Punch: Response: ..." is "Counter-Punch"). */
export const reminderNameOf = (reminder: string): string => reminder.split(": ")[0] ?? reminder;

/**
 * The short form of the windows, for a card with no room for a line each: "2 cards answer this: Counter-Punch, Brazen
 * Defense". Names that do not fit the width and lines given are replaced by "+N", so the count and the first names
 * always show and no name is cut in half; where not even one name fits it says the count alone.
 */
export function defendWindowsShortLine(reminders: readonly string[], fits: (line: string) => boolean): string {
  const names = reminders.map(reminderNameOf);
  const make = (shown: number): string => {
    const head = t(names.length === 1 ? "combat.windowsShortOne" : "combat.windowsShort", {
      count: String(names.length),
      names: names.slice(0, Math.max(1, shown)).join(", "),
    });
    return shown < names.length ? `${head}, +${names.length - shown}` : head;
  };
  for (let shown = names.length; shown >= 1; shown--) if (fits(make(shown))) return make(shown);
  // Not even one name fits: the count alone, whole, rather than a name cut by an ellipsis.
  return t(names.length === 1 ? "combat.windowsCountOne" : "combat.windowsCount", { count: String(names.length) });
}
