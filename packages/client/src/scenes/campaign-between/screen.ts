/**
 * The Between scenarios screen of one visit: a guest's side of an online campaign's steps between scenarios (docs/online-campaigns.md
 * section 5). The routed page (`mc-campaign-between-route`) draws what `paint` sets; this module is the room's state as it arrives,
 * the picks a guest has made and not yet sent, the three requests (`sendCampaignAnswer`, `sendCampaignMark`, `sendCampaignEdit`),
 * the host's refusals in words, the focus rules and the navigation.
 *
 * A guest writes nothing: every press is a request the host checks with the calls it uses offline, and the page redraws from the
 * state the host publishes next. Deck edit and hero switch open the room's deck picker for the seat (the same picker a guest
 * chooses its table deck in), which sends the chosen deck as the edit; the freeze and an optional reward are one press.
 *
 * Done: when the host's state says `done` (or the room clears it), the page returns to the lobby. Back from it is the guest's
 * choice to stay in the lobby (`entry.ts`).
 */
import type { CardId } from "@mc/content";
import {
  CAMPAIGN_BETWEEN_EVENT,
  type CampaignBetweenEvent,
} from "../../components/campaign-between/campaign-between.types.js";
import { campaignCardsById } from "../../content/campaign-pool.js";
import { t } from "../../i18n/translate.js";
import type { CampaignRequestOutcome } from "../../live/campaign-requests.js";
import { onRoomState, roomState, sendCampaignAnswer, sendCampaignEdit, sendCampaignMark } from "../../platform/room.js";
import type { RoomState } from "../../live/room-state.js";
import { requestScreenAsync } from "../../ui/transitions.js";
import "../../views/campaign-between/mc-campaign-between-page/mc-campaign-between-page.js";
import { SCENES } from "../keys.js";
import { cardPicture } from "../campaign/briefing/pictures.js";
import { pageArtOf } from "../campaign/shared/page-art.js";
import type { CampaignRouteStart, CampaignScreenView } from "../campaign/shared/campaign-screen-host.js";
import { recordCall } from "../room-lobby/lobby-api.js";
import type { CampaignBetweenData } from "../campaign-between.js";
import { dismissBetween } from "./entry.js";
import { outcomeWords } from "./outcome-words.js";
import { betweenPageModelOf, mySeatIdsOf } from "./page-model.js";

export function startCampaignBetweenScreen(
  start: CampaignRouteStart<"mc-campaign-between-page", CampaignBetweenData>,
): CampaignScreenView<"mc-campaign-between-page"> {
  const { scene, data, host, hints } = start;
  const preview = __MC_TEST_HOOKS__ && data.preview !== undefined;
  let room: RoomState = preview ? data.preview! : roomState();
  /** The picks I have made on my open questions and not sent, by question key. */
  const picks = new Map<string, readonly string[]>();
  let busy = false;
  let note: string | null = null;
  let leaving = false;

  const lobbyData = (): object | undefined => (preview ? { preview: room } : undefined);
  const toLobby = (): void => {
    if (leaving) return;
    leaving = true;
    void host.navigate(async () => {
      const accepted = await requestScreenAsync(scene, SCENES.roomLobby, lobbyData());
      if (accepted === false) leaving = false;
      return accepted;
    });
  };
  const back = (): void => {
    dismissBetween(room);
    toLobby();
  };

  /** The page is done with: the host closed the phase, or cleared it. */
  const finished = (state: RoomState): boolean =>
    !preview && (state.role === "none" || state.campaignBetween === null || state.campaignBetween.step === "done");

  const mySeat = (): string | undefined => room.seats.find((seat) => mySeatIdsOf(room).has(seat.id))?.id;
  /** The seat id when I hold it now (a press names its seat; a stale or foreign one is dropped). */
  const heldSeat = (id: string): string | undefined => (mySeatIdsOf(room).has(id) ? id : undefined);
  const heroOf = (id: string): string | undefined => {
    const card = campaignCardsById().get(id);
    return card?.name as string | undefined;
  };

  /** One request at a time: the page is inert until the host answers, and says in words what it refused. */
  const request = async (call: () => Promise<CampaignRequestOutcome>, recorded: string): Promise<boolean> => {
    if (busy) return false;
    busy = true;
    note = null;
    host.draw();
    const outcome: CampaignRequestOutcome = preview
      ? (recordCall(recorded), { ok: true })
      : await call().catch((): CampaignRequestOutcome => ({ ok: false, refused: "dropped" }));
    if (!host.alive) return false;
    busy = false;
    note = outcomeWords(outcome);
    host.draw();
    return outcome.ok;
  };

  const between = () => room.campaignBetween;
  const base = () => {
    const state = between();
    return state ? { runId: state.runId, rev: state.rev } : null;
  };

  const pick = (key: string, id: string): void => {
    const prompt = between()?.prompts.find((candidate) => candidate.key === key);
    const proposal = between()?.proposals.find((candidate) => candidate.key === key);
    const max = prompt?.maxSelections ?? proposal?.maxSelections ?? 1;
    const now = picks.get(key) ?? [];
    const next = now.includes(id)
      ? now.filter((x) => x !== id)
      : max <= 1
        ? [id]
        : now.length < max
          ? [...now, id]
          : now;
    picks.set(key, next);
    host.draw();
  };

  const answer = async (key: string, picked: readonly string[]): Promise<void> => {
    const at = base();
    const prompt = between()?.prompts.find((candidate) => candidate.key === key);
    const proposal = between()?.proposals.find((candidate) => candidate.key === key);
    const seat = prompt?.seat ?? between()?.seats.find((s) => s.seatNumber === proposal?.seatNumber)?.seat;
    if (!at || !seat) return;
    if (await request(() => sendCampaignAnswer({ ...at, seat, key, picked }), `answer(${key},${picked.join("+")})`))
      picks.delete(key);
  };

  const heard = (detail: CampaignBetweenEvent): void => {
    if (detail.type === "back") return back();
    if (detail.type === "inspect")
      return void start.screen.launch(SCENES.inspect, {
        card: { cardId: detail.cardId as CardId, face: { kind: "front" } },
      });
    if (busy || leaving) return;
    const at = base();
    const seat = mySeat();
    switch (detail.type) {
      case "pick":
        return pick(detail.key, detail.id);
      case "confirm":
        return void answer(detail.key, picks.get(detail.key) ?? []);
      case "decline":
        return void answer(detail.key, []);
      case "mark": {
        if (!at || !seat) return;
        const mark = detail.mark;
        return void request(
          () => sendCampaignMark({ ...at, seat, proposalKey: detail.key, mark }),
          `mark(${detail.key},${mark})`,
        );
      }
      case "reward": {
        // An edit is for the seat its press names (a participant may hold several), and only one I hold.
        const own = heldSeat(detail.seat);
        if (!at || !own) return;
        const { cardId, included } = detail;
        return void request(
          () => sendCampaignEdit({ ...at, seat: own, edit: "reward", payload: { cardId, included } }),
          `reward(${own},${cardId},${included})`,
        );
      }
      case "edit": {
        const own = heldSeat(detail.seat);
        if (!at || !own) return;
        if (detail.kind === "freeze")
          return void request(() => sendCampaignEdit({ ...at, seat: own, edit: "freeze" }), `freeze(${own})`);
        // A deck or a switch is a deck: the room's deck picker, which sends it as this edit and returns here.
        leaving = true;
        return void host.navigate(async () => {
          const accepted = await requestScreenAsync(scene, SCENES.roomDeckPicker, {
            seat: own,
            preset: false,
            campaignEdit: { edit: detail.kind, ...(detail.kind === "switch" ? { hero: detail.hero } : {}) },
            ...(preview ? { preview: room } : {}),
          });
          if (accepted === false) leaving = false;
          return accepted;
        });
      }
    }
  };

  const onState = (state: RoomState): void => {
    if (preview || !host.alive) return;
    room = state;
    // A question that is no longer open takes its unsent picks with it.
    const open = new Set(
      [...(state.campaignBetween?.prompts ?? []), ...(state.campaignBetween?.proposals ?? [])].map((p) => p.key),
    );
    for (const key of [...picks.keys()]) if (!open.has(key)) picks.delete(key);
    if (finished(state)) return toLobby();
    host.draw();
  };
  host.own(onRoomState(onState));
  host.element.addEventListener(CAMPAIGN_BETWEEN_EVENT, (event) =>
    heard((event as CustomEvent<CampaignBetweenEvent>).detail),
  );

  const scrollBy = (top: number): void => {
    if (host.alive) host.element.scroller?.scrollBy({ top });
  };

  return {
    paint: (page, leases, frame) => {
      const campaignId = room.settings?.campaign?.campaignId ?? "";
      page.model = betweenPageModelOf({
        room,
        frame,
        picks,
        busy,
        note,
        deps: {
          cardName: heroOf,
          picture: (id) => cardPicture(leases, id, t("inspect.noScan")),
          art: pageArtOf(leases, campaignId),
          glyphs: { back: hints.glyph("back"), confirm: hints.glyph("confirm") },
        },
      });
    },
    focus: () => ({
      onCancel: back,
      onPage: (direction) => scrollBy(direction * 400),
      onScroll: (_dx, dy) => scrollBy(dy),
      // Start and A with nothing focused: the first Confirm that can be pressed, else the first control.
      primary: () =>
        [...host.stops.keys()].find((key) => key.startsWith("confirm:")) ?? [...host.stops.keys()][0] ?? "",
    }),
  };
}
