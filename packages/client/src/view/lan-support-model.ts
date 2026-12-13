/** What the "LAN games: what works where" dialog shows (`scenes/lan-support.ts`), already translated. */
import { t } from "../i18n/translate.js";
import type {
  LanSupportCell,
  LanSupportDialogModel,
} from "../views/online/mc-lan-support-dialog/mc-lan-support-dialog.types.js";
import { LAN_SUPPORT_ROWS, type LanSupport } from "./lan-support-table.js";

const WORD = {
  yes: "lanSupport.yes",
  no: "lanSupport.no",
  untested: "lanSupport.untested",
} as const satisfies Record<LanSupport, string>;

const cell = (value: LanSupport): LanSupportCell => ({ value, text: t(WORD[value]) });

/** The dialog's words and rows, already translated. */
export function lanSupportModelOf(glyphs: LanSupportDialogModel["glyphs"]): LanSupportDialogModel {
  return {
    title: t("lanSupport.title"),
    intro: t("lanSupport.intro"),
    caption: t("lanSupport.caption"),
    columns: [t("lanSupport.where"), t("lanSupport.host"), t("lanSupport.finds"), t("lanSupport.joins")],
    rows: LAN_SUPPORT_ROWS.map((row) => ({
      label: t(`lanSupport.row.${row.platform}`),
      cells: [cell(row.host), cell(row.finds), cell(row.joins)],
    })),
    notes: [t("lanSupport.noteBrowser"), t("lanSupport.noteIphone")],
    buttons: [
      { key: "guide", label: t("lanSupport.guide"), kind: "secondary" },
      { key: "close", label: t("lanSupport.close"), kind: "primary" },
    ],
    glyphs,
  };
}
