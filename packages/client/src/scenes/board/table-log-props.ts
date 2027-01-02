/**
 * What `mc-table-log` is handed for the log's rows (`view/table-log.ts`): each row's picture cut to the art of its card,
 * a pack picture held while the log shows it, and the panel's words. No Phaser.
 */
import type { TableLogGroup, TableLogPicture, TableLogRow, TableLogWords } from "@mc/ui";
import { artFor, CARD_BACKS } from "../../art/art-source.js";
import { isPackArtKey } from "../../art/pack-art.js";
import type { PictureLeases } from "../../dom/picture-leases.js";
import { t } from "../../i18n/translate.js";
import { currentCardsById } from "../../content/pool.js";
import { artCutOf, BACK_CUT } from "../../view/art-window.js";
import type { LogPicture } from "../../view/log-facts.js";
import type { LogRow, LogRowGroup } from "../../view/table-log.js";

const refOf = (picture: LogPicture) => ({ cardId: picture.cardId, ...(picture.face ? { face: picture.face } : {}) });

function pictureOf(picture: NonNullable<LogRow["picture"]>, leases: PictureLeases): TableLogPicture | null {
  if ("back" in picture) {
    return { card: null, source: { ...leases.image(CARD_BACKS[picture.back]), cover: BACK_CUT } };
  }
  const card = currentCardsById().get(picture.cardId);
  if (!card) return null;
  const art = artFor(card, picture.face ?? { kind: "front" });
  const held = leases.image(art);
  // A pack's own card may have its art anywhere, so its picture is not cut to a printed card's (as `drawTileArt`).
  return {
    card: refOf(picture),
    source: art && isPackArtKey(art.key) ? held : { ...held, cover: artCutOf(card.type) },
  };
}

const rowProps = (row: LogRow, leases: PictureLeases): TableLogRow => ({
  id: row.id,
  text: row.text,
  lead: row.lead,
  cards: row.cards,
  tags: row.tags,
  voice: row.voice,
  picture: row.picture ? pictureOf(row.picture, leases) : null,
  amount: row.amount,
  sum: row.sum
    ? {
        rows: row.sum.rows.map(({ label, value, card }) => ({ label, value, ...(card ? { card: refOf(card) } : {}) })),
        total: row.sum.total,
      }
    : null,
  kinds: row.kinds,
  undo: row.undo === null ? null : String(row.undo),
});

export const tableLogGroups = (groups: readonly LogRowGroup[], leases: PictureLeases): readonly TableLogGroup[] =>
  groups.map((group) => ({
    id: group.id,
    heading: group.heading,
    rows: group.rows.map((row) => rowProps(row, leases)),
  }));

export const tableLogWords = (close: string): TableLogWords => ({
  heading: t("logLine.row.title"),
  close,
  empty: t("log.empty"),
  emptyFilter: t("logLine.row.emptyFilter"),
  newer: t("logLine.row.newer"),
  latest: t("logLine.row.latest"),
  undo: t("logLine.row.undo"),
  filtersLabel: t("logLine.row.filters"),
  filters: {
    all: t("logLine.row.filter.all"),
    damage: t("logLine.row.filter.damage"),
    threat: t("logLine.row.filter.threat"),
    cards: t("logLine.row.filter.cards"),
  },
  statusNames: {
    stunned: t("log.status.stunned"),
    confused: t("log.status.confused"),
    tough: t("log.status.tough"),
    weakened: t("log.status.weakened"),
    empowered: t("log.status.empowered"),
  },
});
