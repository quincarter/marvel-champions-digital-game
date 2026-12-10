/** The run picker dialog's model from what the scene knows (plain data, no Phaser): the shelf's state, the room's run, the last answer. */
import { t } from "../i18n/translate.js";
import { campaignFailureKey, type CampaignBindFailure, type RunPickRow } from "../view/room-campaign-model.js";
import type { RoomRunPickerModel } from "../views/room-mode/mc-room-run-picker/mc-room-run-picker.types.js";

export interface RunPickerState {
  /** The host's runs: `null` while they are being read, "error" when they could not be. */
  readonly runs: readonly RunPickRow[] | "error" | null;
  /** The run the room plays now. */
  readonly current: string | null;
  /** A choice is being made (the room has not answered). */
  readonly busy: boolean;
  /** Why the last choice failed. */
  readonly failure: CampaignBindFailure | null;
}

export function runPickerModelOf(state: RunPickerState): RoomRunPickerModel {
  const rows = Array.isArray(state.runs) ? (state.runs as readonly RunPickRow[]) : [];
  const status =
    state.runs === null
      ? t("room.campaign.pick.loading")
      : state.runs === "error"
        ? t("room.campaign.pick.error")
        : rows.length === 0
          ? t("room.campaign.pick.none")
          : null;
  return {
    title: t("room.campaign.pick.title"),
    intro: t("room.campaign.pick.intro"),
    status,
    note: state.busy ? t("room.campaign.pick.working") : state.failure ? t(campaignFailureKey(state.failure)) : null,
    rows: rows.map((row) => {
      const here = row.id === state.current;
      const { copy, ...own } = row;
      return {
        ...own,
        copyChip: copy ? t("online.copy.chip") : null,
        chooseLabel: here ? t("room.campaign.pick.current") : t("room.campaign.pick.choose"),
        disabled: here ? t("room.campaign.pick.current") : state.busy ? t("room.campaign.pick.working") : undefined,
      };
    }),
    cancelLabel: t("epic.sheet.close"),
  };
}
