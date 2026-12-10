/** A campaign room's banner (`mc-lobby-campaign`): the run's name, its next issue and heroes, and the log / stop buttons. */
import type { LobbyCampaignModel } from "../../components/room-lobby/room-lobby.types.js";
import { LOBBY_STOP } from "../../components/room-lobby/room-lobby.stops.js";
import { campaignCopyTooLarge } from "../../campaign/room-binding.js";
import { t } from "../../i18n/translate.js";
import { button, type ModelCtx } from "./lobby-buttons.js";

/** The run the room plays (the host's `settings.campaign`), or null in a room that plays none. */
export const roomCampaignOf = (ctx: Pick<ModelCtx, "st">) => ctx.st.room.settings?.campaign ?? null;

/** The run is over (the host's summary marks it `finished`): nothing is left to open. */
export const campaignFinished = (campaign: { readonly finished?: true }): boolean => campaign.finished === true;

export function campaignBannerModel(ctx: ModelCtx): LobbyCampaignModel | null {
  const campaign = roomCampaignOf(ctx);
  if (!campaign) return null;
  const { room } = ctx.st;
  const buttons = [];
  // The log is read from the copy the host sent: none yet (or none for this run), no button.
  if (room.campaignCopy && room.campaignCopy.runId === campaign.runId) {
    buttons.push(
      button(LOBBY_STOP.campaignLog, t("room.campaign.log"), "secondary", { type: "campaign", what: "log" }),
    );
  }
  if (ctx.st.isHost()) {
    buttons.push(
      button(
        LOBBY_STOP.campaignStop,
        t("room.campaign.stop"),
        "secondary",
        { type: "campaign", what: "stop" },
        { enabled: room.connection !== "ended" },
      ),
    );
  }
  return {
    heading: t("room.campaign.heading").toUpperCase(),
    name: campaign.name,
    issue: campaignFinished(campaign)
      ? t("room.campaign.finished")
      : campaign.issue
        ? t("room.campaign.next", { issue: campaign.issue })
        : null,
    heroes: t("room.campaign.heroes", { heroes: campaign.heroes.join(", ") }),
    note: ctx.st.isHost() && campaignCopyTooLarge() ? t("room.campaign.tooLarge") : null,
    buttons,
  };
}
