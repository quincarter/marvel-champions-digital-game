import type { HintGlyph } from "@mc/ui";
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
  readonly name: { readonly label: string; readonly changeLabel: string };
  /** Which server the rooms are on. */
  readonly server: { readonly label: string; readonly changeLabel: string };
  readonly host: { readonly detail: string; readonly label: string };
  readonly join: {
    readonly detail: string;
    readonly code: string;
    readonly placeholder: string;
    readonly goLabel: string;
  };
  /** A room is opening: every control but Back is inert. */
  readonly busy: boolean;
  /** The line under the controls: why the last try did not open a room, or "Connecting...". */
  readonly message: string | null;
  /** The button under that line after a code that was not found ("Try another server"), or null. */
  readonly elsewhere: string | null;
  readonly live: OnlineLiveModel;
}
