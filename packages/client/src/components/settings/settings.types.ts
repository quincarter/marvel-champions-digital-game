import type { ControlGlyph, HintGlyph, TabRailTab } from "@mc/ui";
import type { CardLanguage } from "../../art/card-language.js";
import type { PartDownloadOffer } from "../../view/part-download-offer.js";
import type { LayoutChoice } from "../../view/table-view-model.js";
import type { SearchResultsInput } from "../search-results/mc-search-results/mc-search-results.types.js";

/**
 * Everything Settings' elements say to the scene: one `mc-settings` event (bubbles and composed), listed in
 * `GUARDED_EVENTS`. A row's control raises `mc-pressed` with `{ type: "press", key }` as its action; `FeatureRelay` turns
 * that into the event. (The search field's own `mc-search` and `mc-search-focus` pass through as they are.)
 */
export const SETTINGS_EVENT = "mc-settings";

export type SettingsEventDetail =
  | { readonly type: "back" }
  /** The search toggle in the bar. */
  | { readonly type: "search" }
  | { readonly type: "tab"; readonly id: string }
  /**
   * A row's control, by its key: a switch or door `<id>`, a choice cell `<id>:<value>`, the resolution row's
   * `resolution:field`, `resolution:apply`, `list:<i>` and `list:close`; a layout tile `<id>:<layoutId>`; a choice's
   * download offer `<id>:download` and `<id>:download-wifi`.
   */
  | { readonly type: "press"; readonly key: string }
  /** A search result that opens its page or its setting, by the search entry's id. */
  | { readonly type: "result"; readonly id: string };

declare global {
  interface HTMLElementEventMap {
    "mc-settings": CustomEvent<SettingsEventDetail>;
  }
}

/** One row of a section, already worded. */
export type SettingsRowInput =
  /** A switch (ON, OFF, "—" when unavailable) or a door (Open, Use). */
  | {
      readonly kind: "switch";
      readonly id: string;
      readonly title: string;
      readonly detail: string;
      readonly state: string;
      readonly on: boolean;
      readonly unavailable: boolean;
    }
  /** A title, a detail and one choice: its cells are the stops `row:<id>:<value>`. */
  | {
      readonly kind: "choice";
      readonly id: string;
      readonly title: string;
      readonly detail: string;
      readonly options: readonly { readonly value: string; readonly label: string; readonly detail?: string }[];
      readonly selected: string;
      /** Tiles with a second line each (the guide level, the villain's auto advance), or plain cells. */
      readonly tiles: boolean;
      /** A download the choice needs, offered under it: its keys are `<id>:download` and `<id>:download-wifi`. */
      readonly offer?: PartDownloadOffer;
    }
  /**
   * The table layout picker (Table view): its tiles are the stops `row:<id>:<layoutId>`, pressed as `<id>:<layoutId>`.
   */
  | {
      readonly kind: "layouts";
      readonly id: string;
      readonly title: string;
      readonly detail: string;
      readonly choices: readonly LayoutChoice[];
      /** The app's language, for the layout's own options. */
      readonly language: CardLanguage;
    }
  | { readonly kind: "resolution"; readonly resolution: SettingsResolutionInput }
  /** The installed app's Downloaded media: each part with its Download / Remove, and a running download. */
  | { readonly kind: "media"; readonly media: SettingsMediaInput };

/** One button of a media part: its words, whether it can be pressed now and, when not, why. */
export interface SettingsMediaAction {
  readonly label: string;
  readonly disabled: boolean;
  /** Said under the part while the button is off ("these are your language's cards"). */
  readonly reason: string;
}

/** One downloadable part (the cards, the English cards, the music). `download` / `remove` are null where they make no sense. */
export interface SettingsMediaPartInput {
  readonly id: string;
  readonly name: string;
  readonly sub: string;
  /** "Installed · 450 MB", "Not downloaded · 696 MB", "Downloading…". */
  readonly status: string;
  readonly state: "installed" | "partial" | "missing";
  readonly downloading: boolean;
  readonly download: SettingsMediaAction | null;
  /** On mobile data: Download is the "now" choice and this the "wait for Wi-Fi" one; null otherwise. */
  readonly waitWifi?: SettingsMediaAction | null;
  readonly remove: SettingsMediaAction | null;
}

/** A download under way: the bar, one line of numbers, Cancel. */
export interface SettingsMediaProgressInput {
  readonly fraction: number;
  readonly percent: string;
  readonly line: string;
  /** What happens to it when the game closes, or "". */
  readonly note?: string;
  readonly label: string;
  /** "" while it can't be cancelled: no button then. */
  readonly cancelLabel: string;
}

/** A line of its own under the parts ("Repair", "Run first launch again"): the button, a line saying what it does, and, while it cannot be pressed, why. */
export interface SettingsMediaLineInput {
  readonly label: string;
  readonly detail: string;
  readonly disabled: boolean;
  readonly reason: string;
  /** Why this button alone cannot be pressed (the others on its line can), or "". */
  readonly blocked?: string;
  /** What the last press did, or "". */
  readonly status?: string;
  /** A second button that opens a web page (`media:<line>:link`): its label. */
  readonly link?: string;
  /** A path, on a line of its own under the detail. */
  readonly path?: string;
  /** More buttons (`media:<line>:<id>`). */
  readonly more?: readonly { readonly id: string; readonly label: string }[];
}

/** The Downloaded media row: the installed app's card pictures and music. Keys: `media:<part>:download|remove`, `media:file`, `media:file:link`, `media:repair`, `media:restart`, `media:folder`, `media:folder:<button>`, `media:cancel`. */
export interface SettingsMediaInput {
  readonly title: string;
  readonly detail: string;
  readonly parts: readonly SettingsMediaPartInput[];
  readonly progress: SettingsMediaProgressInput | null;
  /** "Free space: 12.4 GB", or "". */
  readonly free: string;
  /** A notice (a failed download, cards missing for the language), or "". */
  readonly notice: string;
  /** The folder the media is kept in and the way to change it, or the question about that change; on the desktop. */
  readonly folder?: SettingsMediaLineInput | null;
  /** Install the parts from one file the player downloaded by hand. */
  readonly file?: SettingsMediaLineInput | null;
  /** Check the installed files and download damaged ones again, where anything is installed. */
  readonly repair?: SettingsMediaLineInput | null;
  /** The first-launch flow again, where Settings can open it; absent elsewhere. */
  readonly restart?: SettingsMediaLineInput | null;
  /** Delete everything downloaded, before deleting the game; on the desktop, where anything is installed. */
  readonly clear?: SettingsMediaLineInput | null;
}

/** The Resolution row: a dropdown field showing the pick, Apply, and the open list. */
export interface SettingsResolutionInput {
  readonly title: string;
  readonly detail: string;
  /** The size picked (pending until applied). */
  readonly picked: string;
  readonly applyLabel: string;
  /** The pick differs from what is in effect: Apply is live. */
  readonly pending: boolean;
  readonly open: boolean;
  readonly options: readonly { readonly label: string; readonly selected: boolean }[];
}

export interface SettingsSectionInput {
  readonly id: string;
  /** The heading, or "" (a tab's only section is already named by the tab). */
  readonly title: string;
  readonly rows: readonly SettingsRowInput[];
}

export interface SettingsPageModel {
  readonly phone: boolean;
  /** Key hints are switched on, so the bar and the tabs keep a hint's room while it is folded or put away. */
  readonly hints: boolean;
  readonly bar: {
    readonly title: string;
    readonly backLabel: string;
    readonly backGlyph: HintGlyph | null;
    /** The search toggle's name and its Y glyph (a pad only). */
    readonly searchLabel: string;
    readonly searchGlyph: ControlGlyph | null;
  };
  /** The search is open: the field stands where the tabs were. */
  readonly searchOpen: boolean;
  readonly search: { readonly value: string; readonly placeholder: string; readonly clearLabel: string };
  readonly tabs: readonly TabRailTab[];
  readonly tab: string;
  /** LB / RB (R / F on the keyboard) beside the tabs. */
  readonly tabGlyph: ControlGlyph | null;
  readonly sections: readonly SettingsSectionInput[];
  /** What the search found, while something is typed; null shows the tab's rows. */
  readonly results: SearchResultsInput | null;
}

declare global {
  interface FeatureEvents {
    [SETTINGS_EVENT]: SettingsEventDetail;
  }
}
