import type { SwitchView } from "../../protocol/admin-protocol.js";
import type { Format } from "../format.js";

/** A setting that is on or off. `variable`: what sets it where the server is started, when something does. Pure. */
export function switchView(
  key: SwitchView["key"],
  label: string,
  on: boolean,
  detail: string,
  note: string,
  variable: string | undefined,
  format: Format,
): SwitchView {
  return { key, label, on, detail, note, locked: variable === undefined ? "" : format.text.settings.locked(variable) };
}
