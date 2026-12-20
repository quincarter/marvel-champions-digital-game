/** The standard seats panel's model, and the pieces Epic and Competitive reuse: a seat row, the people, the start result. */
import { artFor } from "../../art/art-source.js";
import { HERO_ART, heroArtForIdentity } from "../../art/hero-art.js";
import { POOL_CARDS } from "../../content/pool-cards.js";
import { heroPictureOf } from "../../dom/hero-picture.js";
import { currentCardsById, currentEncounterSets, currentScenarios } from "../../content/pool.js";
import type {
  LobbyButtonModel,
  LobbyPeopleModel,
  LobbyPlanModel,
  LobbySeatCountModel,
  LobbySeatRowModel,
  LobbySeatsModel,
  LobbyStartResultModel,
  PictureSource,
} from "../../components/room-lobby/room-lobby.types.js";
import { LOBBY_STOP } from "../../components/room-lobby/room-lobby.stops.js";
import { t, tPlural } from "../../i18n/translate.js";
import { pingQuality, pingShort, pingValue } from "../../view/connection-ping.js";
import { planPicturesCached } from "../../view/room-table-plan.js";
import {
  myBuildReason,
  reasonText,
  participantRows,
  seatRows,
  wordsText,
  type SeatRowView,
  type StartResultView,
} from "../../view/room-lobby-model.js";
import { ROOM_SEATS_MAX, ROOM_SEATS_MIN, roomDraft } from "../../view/room-table-setup.js";
import { button, keyed, type ModelCtx } from "./lobby-buttons.js";
import { readyAnswerForSeat, readyAnswersOf } from "./lobby-ready.js";
import { bindFailedNote, campaignBannerModel, roomCampaignOf, seatHoldingUp } from "./lobby-campaign-model.js";

/** Where the face usually is in a hero picture: the upper third. */
const FACE_FOCUS_Y = 0.22;

/** The hero a seat's deck is, as a picture: its own picture, else the identity card's hero scan (leased). */
function heroPicture(ctx: ModelCtx, cardId: string, printing?: string): PictureSource {
  const identity = currentCardsById().get(cardId);
  // A printing's own hero face (issue #1186) stands in for the hero's bundled picture.
  if (printing) {
    const printed = heroPictureOf(identity, ctx.leases, "tile", undefined, printing);
    if (printed.src !== null)
      return {
        src: printed.src,
        cover: printed.cover,
        ...(printed.retry !== undefined ? { retry: printed.retry } : {}),
      };
  }
  const picture = identity ? heroArtForIdentity(HERO_ART, identity.id, POOL_CARDS, () => 0) : null;
  if (picture) return { src: picture.url, cover: { x: picture.focus?.x ?? 0.5, y: picture.focus?.y ?? FACE_FOCUS_Y } };
  const held = ctx.leases.image(identity ? artFor(identity, { kind: "hero" }) : null);
  return { src: held.src, ...(held.retry !== undefined ? { retry: held.retry } : {}), cover: { x: 0.5, y: 0.3 } };
}

/** One seat's card: the deck in it, who holds it, its buttons, a refused deck, missing mods and requests. */
export function seatRowModel(row: SeatRowView, ctx: ModelCtx): LobbySeatRowModel {
  const { st } = ctx;
  const host = st.isHost();
  const deck = row.deck;
  const held = row.holderName !== null;
  const device = row.holderDevice ? ` · ${row.holderDevice}` : "";
  const who = held
    ? `${row.holderName}${row.mine ? ` (${t("room.you")})` : ""}${row.holderConnected ? "" : ` · ${t("room.seat.away")}`}${row.takenOver ? ` · ${t("room.seat.takenOver")}` : ""}${device}`
    : t("room.seat.open");
  const action = row.action;
  const play = row.play;
  const canGive = row.candidates.length > 0 || (host && !held);
  const picking = canGive && st.picking === row.id;
  // A campaign room plays the run's own decks: there is no deck to choose or set.
  const campaign = roomCampaignOf(ctx) !== null;
  return {
    id: row.id,
    mine: row.mine,
    tag: [row.name, ...(deck?.preset ? [t("room.deck.preset")] : [])].join(" · ").toUpperCase(),
    deck: deck
      ? {
          cardId: deck.cardId,
          ...(deck.identityPrinting ? { identityPrinting: deck.identityPrinting } : {}),
          hero: deck.heroName,
          detail: [deck.aspects, deck.name, tPlural("room.deck.cards", deck.cards)].filter((p) => p !== "").join(" · "),
          mods:
            deck.mods.length > 0
              ? t("room.deck.mods", { mods: deck.mods.map((m) => `${m.id} v${m.version}`).join(", ") })
              : null,
          picture: heroPicture(ctx, deck.cardId, deck.identityPrinting),
        }
      : null,
    noDeck: t(campaign ? "room.campaign.seatDeck" : "room.deck.none"),
    holder: { text: who, held, connected: row.holderConnected },
    requestedByMe: row.requestedByMe ? t("room.seat.requestedByMe") : null,
    holdingUp: seatHoldingUp(ctx, row.id),
    mismatch: row.mismatch ? t("room.differentVersion") : null,
    ready: readyAnswerForSeat(ctx.st.room, row.id),
    action: action
      ? button(
          LOBBY_STOP.seat(row.id),
          t(action.labelKey),
          action.kind === "leave" || action.kind === "withdraw" || action.kind === "remove" ? "secondary" : "primary",
          {
            type: "seat",
            seat: row.id,
            action: action.kind as "ask" | "take" | "leave" | "withdraw" | "remove",
            ...(action.participant ? { participant: action.participant } : {}),
          },
          { enabled: action.enabled, ...(action.reason ? { reason: reasonText(action.reason) } : {}) },
        )
      : null,
    play: play
      ? button(LOBBY_STOP.play(row.id), t(play.labelKey), "primary", {
          type: "seat-play",
          seat: row.id,
          kind: play.kind === "giveBack" ? "giveBack" : "takeOver",
        })
      : null,
    give: canGive
      ? {
          toggle: button(
            LOBBY_STOP.give(row.id),
            t("room.seat.give"),
            "secondary",
            { type: "seat-give", seat: row.id },
            { selected: picking },
          ),
          open: picking,
          candidates: row.candidates.map((person) =>
            button(LOBBY_STOP.giveTo(row.id, person.id), person.name, "primary", {
              type: "seat-give",
              seat: row.id,
              participant: person.id,
            }),
          ),
          nobody: t("room.seat.giveNobody"),
        }
      : null,
    problem: row.problem
      ? {
          heading: t("room.deckProblem.heading").toUpperCase(),
          title: t(row.problem.titleKey),
          reason: row.problem.reason,
        }
      : null,
    missingMods: row.missingMods.map((mod) => ({
      text: t("room.deck.needMod", { mod: `${mod.id} v${mod.version}` }),
      store: button(LOBBY_STOP.seatModStore(row.id, mod.id), t("room.mods.store"), "secondary", {
        type: "mod-store",
        mod: mod.id,
        seat: row.id,
      }),
    })),
    deckButton:
      row.deckButton && !campaign
        ? button(
            LOBBY_STOP.deck(row.id),
            t(row.deckButton.labelKey),
            row.deckButton.kind === "choose" && !row.deck ? "primary" : "secondary",
            { type: "seat-deck", seat: row.id, kind: row.deckButton.kind },
            {
              enabled: row.deckButton.enabled,
              ...(row.deckButton.reason ? { reason: reasonText(row.deckButton.reason) } : {}),
            },
          )
        : null,
    requests: row.requests.map((request) => ({
      text: t("room.seat.asks", { name: request.name }),
      approve: button(
        LOBBY_STOP.approve(row.id, request.participant),
        t("room.seat.approve"),
        "primary",
        { type: "seat-answer", seat: row.id, participant: request.participant, answer: "approve" },
        { enabled: request.approvable, ...(request.reason ? { reason: reasonText(request.reason) } : {}) },
      ),
      deny: button(LOBBY_STOP.deny(row.id, request.participant), t("room.seat.deny"), "secondary", {
        type: "seat-answer",
        seat: row.id,
        participant: request.participant,
        answer: "deny",
      }),
    })),
  };
}

/** The seat rows of the room as the standard panel (and, by team or table, the others) shows them. */
export function seatRowModels(ctx: ModelCtx, only?: readonly string[]): readonly LobbySeatRowModel[] {
  const rows = seatRows(ctx.st.room, { installed: ctx.installed, refused: ctx.st.refused });
  return rows.filter((r) => only === undefined || only.includes(r.id)).map((r) => seatRowModel(r, ctx));
}

/**
 * The host's Remove button on a person (a room that offers `remove`; never the host's own card or the person that is me): a
 * keyed button whose press asks first, with Remove, Remove and keep out, and Cancel (#1598).
 */
function removeButton(ctx: ModelCtx, id: string, name: string): LobbyButtonModel {
  const { api, ops } = ctx;
  return keyed(
    ctx,
    "setting",
    LOBBY_STOP.remove(id),
    t("room.remove.button"),
    "secondary",
    () =>
      ops.confirm(
        t("room.remove.title", { name }),
        `${t("room.remove.body", { name })}\n\n${t("room.remove.keepOutNote")}`,
        t("room.remove.confirm"),
        () => api.removeParticipant(id, false),
        { label: t("room.remove.keepOut"), run: () => api.removeParticipant(id, true) },
      ),
    { aria: t("room.remove.aria", { name }) },
  );
}

export function peopleModel(ctx: ModelCtx, compact: boolean): LobbyPeopleModel {
  const answers = readyAnswersOf(ctx.st.room);
  const mayRemove =
    ctx.st.isHost() &&
    (ctx.st.room.epic === null || ctx.st.room.epic.organizer) &&
    ctx.st.room.canRemove &&
    ctx.st.room.connection === "connected";
  return {
    heading: t("room.people"),
    compact,
    rows: participantRows(ctx.st.room).map((person) => {
      const name = person.me ? `${person.name} (${t("room.you")})` : person.name;
      const more = [...person.seats];
      if (person.differentVersion) more.push(t(person.buildBadge));
      const seats = person.seats.length > 0 ? ` · ${person.seats.join(", ")}` : "";
      const ping = person.ping === null ? null : pingShort(person.ping);
      const ready = answers.get(person.id) ?? null;
      return {
        id: person.id,
        name,
        role: t(person.roleKey).toUpperCase(),
        device: person.device,
        platform: person.platform,
        more: more.length > 0 ? more.join(" · ") : null,
        ping,
        pingQuality: person.ping === null ? null : pingQuality(person.ping),
        line: `${name} · ${t(person.roleKey)}${seats}${person.ping === null ? "" : ` · ${pingValue(person.ping)}`}${ready === null ? "" : ` · ${ready}`}`,
        ready,
        remove:
          mayRemove && !person.me && !person.organizer && (ctx.st.room.epic !== null || person.role !== "host")
            ? removeButton(ctx, person.id, person.name)
            : null,
      };
    }),
  };
}

export function startResultModel(result: StartResultView): LobbyStartResultModel {
  return {
    headline: wordsText(result.headline),
    lines: result.lines.map((line) =>
      t("room.startResult.seatLine", {
        seat: line.seat,
        who: line.holder === "" ? "" : ` (${line.holder})`,
        title: line.title,
        reason: line.reason,
      }),
    ),
    dismiss: button(LOBBY_STOP.resultDismiss, t("room.startResult.dismiss"), "secondary", { type: "dismiss-result" }),
  };
}

/** "The table": what the host picked, so everyone knows what they are up against. */
function planModel(ctx: ModelCtx): LobbyPlanModel | null {
  const plan = ctx.st.room.tablePlan;
  if (!plan) return null;
  const facts = [t("room.table.difficulty", { difficulty: t(`room.table.difficulty.${plan.difficulty}` as const) })];
  if (plan.heroicLevel) facts.push(t("room.table.heroic", { level: String(plan.heroicLevel) }));
  if (plan.skirmish) facts.push(t("room.table.skirmish"));
  const pictures = planPicturesCached(plan, {
    scenarios: currentScenarios(),
    cards: currentCardsById(),
    encounterSets: currentEncounterSets(),
  });
  return {
    heading: t("room.table"),
    facts: facts.join(" · "),
    noSets: pictures.sets.length === 0 ? t("room.table.noSets") : null,
    items: [pictures.villain, ...pictures.sets].map((item) => ({
      key: item.key,
      name: `${item.key === "villain" ? `${t("room.table.villain").toUpperCase()} · ` : ""}${item.name}`,
      picture: { src: item.artUrl, cover: { x: 0.5, y: 0.12 } },
      ...(item.cardId ? { cardId: item.cardId } : {}),
      ...(item.face ? { face: item.face } : {}),
    })),
  };
}

/** The host's seat count: fewer / more (one to four). A seat somebody holds is never dropped by a press. */
function seatCountModel(ctx: ModelCtx): LobbySeatCountModel {
  const room = ctx.st.room;
  const count = room.seats.length;
  const lastHeld = room.seats[count - 1]?.holder != null;
  return {
    label: `${t("room.seats.count")}: ${count}`,
    less: button(
      LOBBY_STOP.seatsLess,
      "−",
      "secondary",
      { type: "seat-count", to: count - 1 },
      {
        enabled: count > ROOM_SEATS_MIN && !lastHeld,
        ...(count > ROOM_SEATS_MIN && lastHeld ? { reason: t("room.seats.lastHeld") } : {}),
        aria: t("room.seats.fewer"),
      },
    ),
    more: button(
      LOBBY_STOP.seatsMore,
      "+",
      "secondary",
      { type: "seat-count", to: count + 1 },
      { enabled: count < ROOM_SEATS_MAX, aria: t("room.seats.more") },
    ),
    hint: t("room.seats.countHint"),
  };
}

export function seatsModel(ctx: ModelCtx, titled: boolean): LobbySeatsModel {
  const { st } = ctx;
  const host = st.isHost();
  const campaign = campaignBannerModel(ctx);
  // A campaign room has no table to set up and no seat count to change: the run's heroes are the seats.
  const plan = campaign ? null : planModel(ctx);
  const rows = seatRowModels(ctx);
  const notes: string[] = [];
  if (!host && !plan && !campaign) notes.push(t("room.table.none"));
  const bindFailed = host ? bindFailedNote(ctx) : null;
  if (bindFailed) notes.push(bindFailed);
  if (!host && !st.room.buildMatches) notes.push(reasonText(myBuildReason(st.room)));
  return {
    kind: "seats",
    title: titled ? t("room.seats") : null,
    host,
    hint: host
      ? t(
          campaign
            ? "room.campaign.hostHint"
            : st.room.settings?.askToSit === true
              ? "room.hostHint"
              : "room.hostHintClaim",
        )
      : null,
    setup:
      host && !campaign
        ? button(
            LOBBY_STOP.setup,
            roomDraft() ? t("room.setupAgain") : t("room.setup"),
            roomDraft() ? "secondary" : "primary",
            { type: "setup" },
            // The shared primary call to action (kind primary with the display face), as Start game uses.
            { display: true },
          )
        : null,
    seatCount: host && !campaign ? seatCountModel(ctx) : null,
    plan,
    note: notes.length > 0 ? notes.join(" ") : null,
    result: st.startResult ? startResultModel(st.startResult) : null,
    noSeats: rows.length === 0 ? t(host ? "room.seats.noneHost" : "room.seats.none") : null,
    rows,
    people: peopleModel(ctx, false),
    ...(campaign ? { campaign } : {}),
  };
}
