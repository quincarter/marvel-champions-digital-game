/**
 * The lobby's host hand-over (#884): the banner every device reads and the host's own settings group (co-host picker and Hand
 * over). Both exist only in a room that offers `succession`; the words and rules are `view/host-handover-model.ts`.
 */
import type {
  LobbyHostBannerModel,
  LobbySettingsGroup,
  LobbySettingsItem,
} from "../../components/room-lobby/room-lobby.types.js";
import { t } from "../../i18n/translate.js";
import {
  canArrangeHosts,
  hostBannerView,
  hostCandidates,
  HOST_SLOT,
  hostSlotOf,
  presentOrder,
  roomCoHostOrder,
  toggleCoHost,
} from "../../view/host-handover-model.js";
import { keyed, type ModelCtx } from "./lobby-buttons.js";
import type { LobbyState } from "./lobby-state.js";

export const HOST_CLAIM_KEY = "host:claim";
export const HOST_DECLINE_KEY = "host:decline";

const sameOrder = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((seat, at) => seat === b[at]);

/** How long a sent order is shown before the room has answered. */
export const CO_HOST_PENDING_MS = 4000;

/** The order the picker shows: the room's, or the one just sent while the room has not answered yet. */
export function shownCoHostOrder(st: Pick<LobbyState, "room" | "coHostsSent">, now: number): readonly string[] {
  const held = roomCoHostOrder(st.room);
  const sent = st.coHostsSent;
  return sent && sameOrder(sent.from, held) && sent.until > now ? sent.order : held;
}

/** The hand-over line under the header, or null while the room is not changing hands. */
export function hostBannerModel(ctx: ModelCtx, now: number = Date.now()): LobbyHostBannerModel | null {
  const { st, api } = ctx;
  const view = hostBannerView(st.room, st.hostChanged, now);
  if (!view) return null;
  const slot = hostSlotOf(st.room);
  const claim =
    view.kind === "vacant" && view.mayClaim && slot
      ? keyed(ctx, "setting", HOST_CLAIM_KEY, t("room.host.banner.claim"), "primary", () =>
          api.claimHost(HOST_SLOT, slot.gen),
        )
      : null;
  const decline = view.offer
    ? keyed(ctx, "setting", HOST_DECLINE_KEY, t("room.host.banner.decline"), "secondary", () =>
        api.declineHost(view.offer!.slot, view.offer!.gen, "declined"),
      )
    : null;
  return {
    kind: view.kind,
    heading: view.heading,
    detail: view.detail,
    reasons: view.reasons,
    claimsFrom: view.claimsFrom,
    countdown: t("room.host.banner.countdown"),
    claim,
    decline,
  };
}

/** The host's Co-hosts and Hand over groups (none for a guest, or a room without `succession`). */
export function hostingGroups(ctx: ModelCtx): LobbySettingsGroup[] {
  const { st, api, ops } = ctx;
  const room = st.room;
  if (!canArrangeHosts(room)) return [];
  const candidates = hostCandidates(room);
  const order = shownCoHostOrder(st, Date.now());
  const present = presentOrder(order, candidates);
  const handing = hostSlotOf(room)?.state === "handing-over";

  const coHosts: LobbySettingsItem[] =
    candidates.length === 0
      ? [{ kind: "text", text: t("room.host.coHosts.none") }]
      : [
          { kind: "text", text: t("room.host.coHosts.note") },
          ...candidates.map((who): LobbySettingsItem => {
            const key = `cohost:${who.seat}`;
            const at = present.indexOf(who.seat);
            ctx.actions.set(key, () => {
              // From what the room holds (or just got from us), never from a pruned copy: absent co-hosts keep their place.
              const base = shownCoHostOrder(st, Date.now());
              const next = toggleCoHost(base, who.seat);
              if (sameOrder(next, base)) return;
              st.coHostsSent = { from: roomCoHostOrder(st.room), order: next, until: Date.now() + CO_HOST_PENDING_MS };
              api.orderHosts(HOST_SLOT, next);
            });
            return {
              kind: "choice",
              stop: key,
              title: who.name,
              detail: at >= 0 ? t("room.host.coHosts.slot", { n: at + 1 }) : t("room.host.coHosts.not"),
              selected: at >= 0,
              pressable: true,
              command: { type: "setting", key },
            };
          }),
        ];

  const handOver: LobbySettingsItem[] =
    candidates.length === 0
      ? [{ kind: "text", text: t("room.host.handOver.none") }]
      : [
          { kind: "text", text: handing ? t("room.host.handingOver") : t("room.host.handOver.note"), bold: handing },
          ...candidates.map((who): LobbySettingsItem => {
            const key = `handover:${who.seat}`;
            ctx.actions.set(key, () =>
              ops.confirm(
                t("room.host.handOver.confirmTitle"),
                t("room.host.handOver.confirmBody", { name: who.name }),
                t("room.host.handOver.confirm"),
                () => api.handOffHost(HOST_SLOT, who.seat),
              ),
            );
            return {
              kind: "choice",
              stop: key,
              title: who.name,
              detail: t("room.host.handOver.detail"),
              selected: false,
              pressable: !handing,
              command: { type: "setting", key },
            };
          }),
        ];

  return [
    { id: "cohosts", heading: t("room.host.coHosts.heading"), items: coHosts },
    { id: "handover-host", heading: t("room.host.handOver.heading"), items: handOver },
  ];
}
