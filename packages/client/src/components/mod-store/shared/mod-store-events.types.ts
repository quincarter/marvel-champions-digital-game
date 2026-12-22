/**
 * Everything the Mod Store's elements say to the scene: one `mc-mod-store` event (bubbles and composed) whose `detail`
 * is one of these, so the region guard (`GUARDED_EVENTS`) holds the lot back while the scene is not taking input. The
 * search box's own `mc-search` and `mc-search-focus` pass through as they are (the guard restores a field it refuses).
 */
import type { PackActionId } from "../../../view/mod-store-model.js";
import type { BulkActionId, UpdateAllActionId } from "../../../view/mod-store-update-all.js";
import type { ModNoticeAnswer } from "../../../view/mod-notice.js";

export type ModStoreEventDetail =
  /** Back: to the store from a pack's page, else to where the store was opened from. */
  | { readonly type: "back" }
  /** About mods: the heads-up opens. */
  | { readonly type: "about" }
  /** A tab of the browse view. */
  | { readonly type: "tab"; readonly tab: string }
  /** A phone's magnifier: the search box, sort and chips show or fold away. */
  | { readonly type: "toggle-finders" }
  /** The sort button. */
  | { readonly type: "sort" }
  /** A tag chip (`tag:<name>`) or the picked creator's chip (`creator`): `id` is the chip's id. */
  | { readonly type: "chip"; readonly id: string }
  /** Clear: every narrowing goes. */
  | { readonly type: "clear" }
  /** A button of the Update all bar. */
  | { readonly type: "update-all"; readonly action: UpdateAllActionId }
  /** A button of the bar's install side: Install all, Select and what Select mode offers (issue #1274). */
  | { readonly type: "bulk"; readonly action: BulkActionId }
  /** A tile tapped in Select mode: it joins or leaves the picks (a pack that cannot be installed says nothing). */
  | { readonly type: "toggle-select"; readonly id: string }
  /** "Install them" on the offer of the mods the player's other devices have (issue #1159). */
  | { readonly type: "synced-mods" }
  /** Try again, after the store could not be reached. */
  | { readonly type: "retry" }
  /** A pack tile or a linked pack's tile: its page opens. `from` is a link tile's focus key (`link:<group>:<id>`), for Back. */
  | { readonly type: "open-pack"; readonly id: string; readonly from?: string }
  /** A link out of the store, on the browse view's footer row: `discord` (the fan-content server) or `drive` (the shared fan packs folder). */
  | { readonly type: "link"; readonly id: "discord" | "drive" }
  /** One of a pack's own links (`pack.json` `links`) on its page: the scene opens the https address outside the game. */
  | { readonly type: "open-url"; readonly url: string }
  /** A creator on Credits: their packs show on All. */
  | { readonly type: "creator"; readonly name: string }
  /** A button of a pack's page. */
  | { readonly type: "pack-action"; readonly action: PackActionId }
  /** A tap on one of the page's cards: the scene opens Inspect (`key` is the gallery's own key for it). */
  | { readonly type: "card"; readonly key: string }
  /** The gear on an installed pack's page: that pack's settings open in a sheet over the store (#1424). */
  | { readonly type: "mod-settings"; readonly pack: string }
  /** The settings sheet's close button (also B and Back while it is open). */
  | { readonly type: "mod-settings-close" }
  /** A switch or cell in the settings sheet, the same press the Extras Mod settings tab raises. */
  | {
      readonly type: "mod-setting";
      readonly pack: string;
      readonly setting: string;
      readonly value: boolean | string | Readonly<Record<string, boolean>>;
    }
  /** An answer to the heads-up about mods. */
  | { readonly type: "notice"; readonly answer: ModNoticeAnswer };

export const MOD_STORE_EVENT = "mc-mod-store";

/** Not a press, so not guarded: the page or one of its parts finished drawing, and the focus stops may have changed. */
export const MOD_STORE_RENDERED = "mc-mod-store-rendered";

declare global {
  interface HTMLElementEventMap {
    "mc-mod-store": CustomEvent<ModStoreEventDetail>;
  }
}

declare global {
  interface FeatureEvents {
    [MOD_STORE_EVENT]: ModStoreEventDetail;
  }
}
