/**
 * The Saga's online copies (docs/online-campaigns.md 6.4): the copy rows `view/campaign-list-model.ts` lists, as the models
 * `mc-saga-copy-row` draws. Every word is translated here; the element decides nothing.
 */
import type { SagaCopyModel } from "../../../components/saga/saga.types.js";
import { t } from "../../../i18n/translate.js";
import type { CampaignListRow } from "../../../view/campaign-list-model.js";

export const copyStop = (runId: string): string => `copy:${runId}`;
export const copyDeleteStop = (runId: string): string => `copy-delete:${runId}`;

/** "Table of Olga · Your seat: #2": the host's name and the seat this device held, each only when the copy knows it. */
export function copyWhoOf(copy: NonNullable<CampaignListRow["copy"]>): string {
  const parts = [
    copy.hostName ? t("online.copy.by", { host: copy.hostName }) : t("online.copy.byUnknown"),
    ...(copy.seatNumber !== null ? [t("online.copy.seat", { number: copy.seatNumber })] : []),
  ];
  return parts.join(" · ");
}

/** One model for a copy row; `confirming` is the run whose Delete was pressed once. */
export function copyModelOf(row: CampaignListRow, confirming: string | null): SagaCopyModel {
  const detail = `${row.box} · ${row.positionLabel}`;
  const who = row.copy ? copyWhoOf(row.copy) : "";
  const asking = confirming === row.id;
  return {
    runId: row.id,
    stop: copyStop(row.id),
    deleteStop: copyDeleteStop(row.id),
    name: row.name,
    chip: t("online.copy.chip"),
    detail,
    who,
    openLabel: t("online.copy.open"),
    deleteLabel: asking ? t("online.copy.confirmDelete") : t("online.copy.delete"),
    confirming: asking,
    label: t("online.copy.label", { name: row.name, detail: [detail, who].filter(Boolean).join(", ") }),
    deleteName: t("online.copy.deleteLabel", { name: row.name }),
  };
}
