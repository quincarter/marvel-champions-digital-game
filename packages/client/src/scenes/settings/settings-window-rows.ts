/**
 * The desktop app's Window rows: Window mode, and the Resolution dropdown with its Apply (a pick is pending until applied).
 */
import { desktopMonitor, resolutionOptionsFor } from "../../platform/desktop-window.js";
import { t } from "../../i18n/translate.js";
import { appSession } from "../../session.js";
import type { Settings } from "../../settings.js";
import {
  displayModeRowInfoOf,
  nextSettingsAfterDisplayMode,
  nextSettingsAfterResolution,
  resolutionRowInfoOf,
} from "../../view/settings-rows.js";
import type { SettingsItemId } from "../../view/settings-sections.js";
import type { SettingsHost, SettingsItem } from "./settings-items.js";

/** Window mode, and the Resolution dropdown with its Apply. */
export function windowRows(
  host: SettingsHost,
  settings: Settings,
  items: Map<SettingsItemId, SettingsItem>,
  choice: <V extends string>(
    id: SettingsItemId,
    info: {
      title: string;
      detail: string;
      options: readonly { value: V; label: string }[];
      selected: V;
    },
    pick: (value: V) => void,
  ) => void,
  setWindow: (next: Settings) => void,
): void {
  const monitor = desktopMonitor();
  const sizes = monitor === null ? [] : resolutionOptionsFor(monitor, settings.displayMode);
  choice("display-mode", displayModeRowInfoOf(settings), (v) => {
    host.resolution.pending = null;
    setWindow(nextSettingsAfterDisplayMode(appSession().settings, v));
  });
  const info = resolutionRowInfoOf(settings, sizes, monitor, monitor?.displayModes !== undefined);
  const picked = host.resolution.pending ?? info.selected;
  const pending = host.resolution.pending !== null && host.resolution.pending !== info.selected;
  const press: Record<string, () => void> = {
    "resolution:field": () => {
      host.resolution.open = true;
      host.redraw();
    },
    "resolution:apply": () => {
      if (host.resolution.pending === null) return;
      const next = nextSettingsAfterResolution(appSession().settings, host.resolution.pending);
      host.resolution.pending = null;
      setWindow(next);
    },
    "list:close": () => {
      host.resolution.open = false;
      host.redraw();
    },
  };
  info.options.forEach((option, index) => {
    press[`list:${index}`] = () => {
      // The pick is pending, which Apply puts into effect (none when it is already the one in effect).
      host.resolution.pending = option.value === info.selected ? null : option.value;
      host.resolution.open = false;
      host.redraw();
    };
  });
  items.set("resolution", {
    title: info.title,
    detail: info.detail,
    row: {
      kind: "resolution",
      resolution: {
        title: info.title,
        detail: info.detail,
        picked: info.options.find((option) => option.value === picked)?.label ?? "",
        applyLabel: t("settings.apply"),
        pending,
        open: host.resolution.open,
        options: info.options.map((option) => ({ label: option.label, selected: option.value === picked })),
      },
    },
    press,
  });
}
