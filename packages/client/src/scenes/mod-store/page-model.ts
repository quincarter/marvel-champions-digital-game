/**
 * The Mod Store page's model from the controller's state (`views/mod-store/mc-mod-store-page` draws it): the header, either
 * the browse view or one pack's page, and the heads-up about mods while it is open. Reads the controller and the glyphs, and
 * touches no page: the route sets `size` and `model` on the element.
 */
import type { ControlGlyphs } from "../../dom/control-glyphs.js";
import { isPhoneWidth } from "../../ui/campaign-chrome.js";
import { formFactorFor } from "../../view/layout.js";
import { browseModelOf, headerModelOf, noticeModelOf } from "../../view/mod-store-page-model.js";
import type {
  ModStoreSize,
  ModStorePageModel,
} from "../../views/mod-store/mc-mod-store-page/mc-mod-store-page.types.js";
import { buildDetail, type DetailBuild } from "./detail.js";
import { settingsSheetOf } from "./settings-sheet.js";
import { noticePortraitsOf } from "./notice-portraits.js";
import type { StorePictures } from "./pictures.js";
import type { ModStoreController } from "./store-controller.js";

/** The heights the glyphs hung on Back, About and Got it are drawn for. */
const BAR_BUTTON = 44;
const NOTICE_BUTTON = 56;

export interface ModStorePageBuild {
  readonly model: ModStorePageModel;
  /** The pack page drawn (its records and pictures, for the hover and Inspect), or null in the browse view. */
  readonly detail: DetailBuild | null;
  /** The layout the page draws in. */
  readonly size: ModStoreSize;
}

export interface ModStorePageInput {
  readonly size: { readonly width: number; readonly height: number };
  readonly ctl: ModStoreController;
  readonly noticeOpen: boolean;
  /** The pack whose settings sheet is open, or null. */
  readonly settingsPack?: string | null;
  readonly glyphs: ControlGlyphs;
  readonly pictures: StorePictures;
}

/** Whether a page of this size is the phone's layout. */
export const modStorePhone = (size: { readonly width: number; readonly height: number }): boolean =>
  isPhoneWidth(formFactorFor(size.width, size.height));

export function buildModStorePage(input: ModStorePageInput): ModStorePageBuild {
  const { ctl, glyphs, pictures } = input;
  const phone = modStorePhone(input.size);
  const tile = ctl.openTile();
  const detail = tile ? buildDetail(ctl, tile, pictures) : null;
  const model: ModStorePageModel = {
    header: headerModelOf({
      phone,
      inPack: tile !== null,
      installedCount: ctl.installed.size,
      // A phone's bar carries no glyphs: its buttons are 44px squares.
      backGlyph: phone ? undefined : glyphs.glyph("back", ["cancel"], "ink", BAR_BUTTON),
      aboutGlyph: phone ? undefined : glyphs.glyph("about", ["guide"], "ink", BAR_BUTTON),
    }),
    browse: tile
      ? null
      : browseModelOf({
          tab: ctl.tab,
          status: ctl.status,
          offline: ctl.offline,
          phone,
          findersOpen: ctl.findersOpen,
          filter: ctl.filter,
          tabTiles: ctl.tilesOf(ctl.tab),
          updateBar: ctl.storeBar(),
          syncedMissing: ctl.syncedMissing(),
          select: ctl.selecting ? { picked: ctl.pickedIds() } : null,
          failedIds: ctl.failedIds(),
          scrollFrom: ctl.scrollFrom,
          thumbOf: (one) => pictures.thumbOf(one),
        }),
    detail: detail?.model ?? null,
    settings: input.settingsPack ? settingsSheetOf(input.settingsPack) : null,
    notice: input.noticeOpen
      ? noticeModelOf(noticePortraitsOf, glyphs.glyph("notice-close", ["activate"], "paper", NOTICE_BUTTON))
      : null,
  };
  return { model, detail, size: phone ? "phone" : "wide" };
}
