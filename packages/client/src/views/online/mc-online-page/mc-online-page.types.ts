import type { HintGlyph } from "@mc/ui";
import type { OnlineSeatModel } from "../../../components/online/mc-online-seat/mc-online-seat.types.js";
import type { OnlineQuickModel } from "../../../components/online/mc-online-quick/mc-online-quick.types.js";
import type { OnlineLiveModel } from "../../../components/online/mc-online-live/mc-online-live.types.js";

/** Wide (a desktop, a tablet in landscape): "Live now" beside the controls; stacked: one column. */
export type OnlinePageLayout = "split" | "stacked";

/** Everything Play online shows, already computed and translated by the scene. */
export interface OnlinePageModel {
  readonly layout: OnlinePageLayout;
  readonly phone: boolean;
  /** The faded picture behind the panels (the session's title art), or null for the plain page. */
  readonly backdrop: string | null;
  readonly bar: {
    readonly title: string;
    readonly backLabel: string;
    readonly backGlyph: HintGlyph | null;
  };
  /** The player's seat from another device (#886): the card drawn first in the controls, or null for none. */
  readonly seat: OnlineSeatModel | null;
  readonly name: { readonly label: string; readonly changeLabel: string };
  /** Which server the rooms are on. */
  readonly server: { readonly label: string; readonly changeLabel: string };
  readonly host: {
    readonly detail: string;
    readonly label: string;
    /** "Host on this network" (#956), where the desktop app can; null draws no LAN button. */
    readonly lan?: { readonly detail: string; readonly label: string } | null | undefined;
  };
  /** Quick match (#1599): finds a seat in an open room that fits the picks. */
  readonly quick: OnlineQuickModel;
  readonly join: {
    readonly detail: string;
    readonly code: string;
    readonly placeholder: string;
    readonly goLabel: string;
  };
  /** "LAN games: what works where", the quiet button at the end of the Host and Join block, on every platform. */
  readonly lanSupport: string;
  /** A room is opening: every control but Back and `lanSupport` is inert. */
  readonly busy: boolean;
  /** The line under the controls: why the last try did not open a room, or "Connecting...". */
  readonly message: string | null;
  /** The button under that line after a code that was not found ("Try another server"), or null. */
  readonly elsewhere: string | null;
  /** The "LAN games" list above "Live now" (#956), where this device can look for them; null elsewhere. */
  readonly lan?: OnlineLiveModel | null | undefined;
  readonly live: OnlineLiveModel;
}
