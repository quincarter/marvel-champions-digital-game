/** A campaign room's banner (`mc-lobby-campaign`): the run's name, its next issue and heroes, and the log / stop buttons. */
import type { LobbyCampaignModel } from "../../components/room-lobby/room-lobby.types.js";
import { LOBBY_STOP } from "../../components/room-lobby/room-lobby.stops.js";
import { campaignCopyTooLarge, resultToRecord } from "../../campaign/room-binding.js";
import { t } from "../../i18n/translate.js";
import { betweenBlockers } from "../../live/campaign-between.js";
import { campaignSeatNumberOf } from "../../live/campaign-between-room.js";
import { button, type ModelCtx } from "./lobby-buttons.js";
import { resumeModel } from "./lobby-resume-model.js";

/** The run the room plays (the host's `settings.campaign`), or null in a room that plays none. */
export const roomCampaignOf = (ctx: Pick<ModelCtx, "st">) => ctx.st.room.settings?.campaign ?? null;

/** The run is over (the host's summary marks it `finished`): nothing is left to open. */
export const campaignFinished = (campaign: { readonly finished?: true }): boolean => campaign.finished === true;

/**
 * The campaign seat numbers holding the between-scenarios step up: those whose holder is away with a question unanswered, while
 * the host's published state is for this room's run and not yet done (docs/online-campaigns.md section 5.5). Empty otherwise.
 */
export function betweenHoldersOf(ctx: Pick<ModelCtx, "st">): readonly number[] {
  const { room } = ctx.st;
  const campaign = room.settings?.campaign;
  const between = room.campaignBetween;
  if (!campaign || !between || between.runId !== campaign.runId || between.step === "done") return [];
  return betweenBlockers(between);
}

/** The line on a seat row that is holding the between-scenarios step up ("Holding up the between-scenarios step"), else null. */
export function seatHoldingUp(ctx: Pick<ModelCtx, "st">, seatId: string): string | null {
  const number = campaignSeatNumberOf(seatId);
  return number !== null && betweenHoldersOf(ctx).includes(number) ? t("room.seat.holdingUp") : null;
}

/** "Waiting on Storm, Cyclops between scenarios." while heroes hold the step up, else null. */
function holdingUpLine(ctx: Pick<ModelCtx, "st">, heroes: readonly string[]): string | null {
  const holding = betweenHoldersOf(ctx);
  if (holding.length === 0) return null;
  const names = holding.map((number) => heroes[number - 1] ?? t("briefing.seatFallback", { number }));
  return t("room.campaign.holdingUp", { heroes: names.join(", ") });
}

/**
 * "Next: <issue>", or, while that issue was already played to the end and its result waits to be folded (issue #1568), the
 * result and how to record it, on every seat: the played issue is never named as the one to play next.
 */
function issueLine(
  ctx: ModelCtx,
  campaign: { readonly runId: string; readonly issue?: string | undefined; readonly toRecord?: "win" | "loss" },
): string | null {
  if (!campaign.issue) return null;
  // A guest reads it in the room's summary; the host reads its own device, which knows first and also on a room server
  // that predates the field (the summary sent there drops it).
  const own = ctx.st.isHost() ? resultToRecord() : null;
  const result = ctx.st.isHost()
    ? own && own.runId === campaign.runId
      ? own.result
      : null
    : (campaign.toRecord ?? null);
  if (result) {
    // Only the host can open the Briefing: a guest is told the host records it.
    const key = ctx.st.isHost()
      ? result === "win"
        ? "room.campaign.toRecord.win"
        : "room.campaign.toRecord.loss"
      : result === "win"
        ? "room.campaign.toRecord.guest.win"
        : "room.campaign.toRecord.guest.loss";
    return t(key, { issue: campaign.issue });
  }
  return t("room.campaign.next", { issue: campaign.issue });
}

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
    issue: campaignFinished(campaign) ? t("room.campaign.finished") : issueLine(ctx, campaign),
    heroes: t("room.campaign.heroes", { heroes: campaign.heroes.join(", ") }),
    note: ctx.st.isHost() && campaignCopyTooLarge() ? t("room.campaign.tooLarge") : null,
    holdingUp: holdingUpLine(ctx, campaign.heroes),
    buttons,
    resume: campaignFinished(campaign) ? null : resumeModel(ctx),
  };
}

/** "The run was not opened in this room. <why>" while Continue online's bind failed and no run is bound, else null. */
export function bindFailedNote(ctx: Pick<ModelCtx, "st">): string | null {
  const { bindFailed } = ctx.st;
  if (bindFailed === null || roomCampaignOf(ctx) !== null) return null;
  const why = t(`room.campaign.fail.${bindFailed === "error" ? "lobby" : bindFailed}`);
  return t("room.campaign.bindFailed", { why });
}
