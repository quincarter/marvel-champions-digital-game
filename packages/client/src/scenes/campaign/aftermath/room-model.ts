/**
 * The online host's additions to the Aftermath (docs/online-campaigns.md sections 5.4 and 5.5), as plain logic: from the between state
 * the host's driver would publish, the room's roster and what the host's screen is doing, it builds the seat strip, the waiting lines
 * that replace a guest's column, and what the bar's one button says. Nothing here runs offline: the screen passes no input unless the
 * run is bound to a room this device hosts. No DOM, no socket.
 */
import type { CampaignPendingChoice } from "@mc/engine";
import type {
  AftermathBarModel,
  AftermathRoomModel,
  AftermathRoomProposalModel,
  AftermathRoomSeatModel,
} from "../../../components/aftermath/aftermath.types.js";
import { t } from "../../../i18n/translate.js";
import type {
  CampaignBetweenProposal,
  CampaignBetweenSeat,
  CampaignBetweenState,
} from "../../../live/campaign-between-types.js";

export interface AftermathRoomInput {
  readonly between: CampaignBetweenState;
  /** The room's host participant (this device). */
  readonly hostId: string | null;
  /** The question the fold is blocked on, or null (the summary). */
  readonly pending: Pick<
    CampaignPendingChoice,
    "chooser" | "seatNumber" | "instructionId" | "slot" | "sittingOut"
  > | null;
  /** The key of `pending` (`campaignChoiceKey`). */
  readonly pendingKey: string | null;
  readonly heroNameOf: (seatNumber: number) => string;
  readonly cardName: (cardId: string) => string;
  /** The seat the host is answering for now, or null. */
  readonly answering: number | null;
  /** The seat whose hand-over list is open, or null. */
  readonly handing: number | null;
  readonly candidates: readonly { readonly id: string; readonly name: string }[];
  /** What the last refused request said, or null. */
  readonly refusal: string | null;
  /** Whether the hero being answered for has a card (or "keep none") picked. */
  readonly answeringDecided?: boolean;
}

/** What the bar says in a room: the label, whether it can be pressed and why not. `lock`: it locks the host's proposal. */
export interface AftermathRoomBar {
  readonly label: string | null;
  readonly enabled: boolean | null;
  readonly reason: string | null;
  readonly lock: string | null;
  /** The away hero the host is answering for: the bar confirms that hero's picked card (`reason` while none is picked). */
  readonly answer?: number;
}

export interface AftermathRoomView {
  readonly model: AftermathRoomModel | null;
  /** Columns that say a line in place of their cards, by seat: a guest still deciding, or a hero nobody can answer for. */
  readonly waiting: Readonly<Record<number, string>>;
  readonly bar: AftermathRoomBar;
  /** The group (or host-decided first-player) question the bar locks, else null. */
  readonly lockKey: string | null;
}

export type RoomSeatTone = AftermathRoomSeatModel["tone"];

/** How a seat stands for the host: its own hero, a guest's, an away or unheld one, or already answered. */
export function roomSeatTone(seat: CampaignBetweenSeat, hostId: string | null, answered = true): RoomSeatTone {
  if (hostId !== null && seat.holder === hostId) return "yours";
  // A seat the published state calls done may simply not have been asked yet (its question opens after an earlier hero's): it has
  // answered only once its own pick is in the state.
  if (seat.status === "done") return answered ? "done" : "waiting";
  if (seat.status === "away") return "away";
  return "waiting";
}

const nameOf = (seat: CampaignBetweenSeat): string => seat.holderName ?? t("aftermath.room.somePlayer");

function lineOf(seat: CampaignBetweenSeat, tone: RoomSeatTone, hero: string, asking: boolean): string {
  switch (tone) {
    case "yours":
      return t("aftermath.room.yours");
    case "done":
      return asking ? t("aftermath.room.answered") : t("aftermath.room.playedBy", { name: nameOf(seat) });
    case "waiting":
      return t("aftermath.room.waitingFor", { name: nameOf(seat) });
    case "away":
      return seat.holder === null
        ? t("aftermath.room.nobody", { hero })
        : t("aftermath.room.away", { name: nameOf(seat) });
  }
}

/** The key a group question's seat control carries, so the focus route reaches each one. */
export const ROOM_STOP = {
  answer: (seat: number): string => `room-answer:${seat}`,
  hand: (seat: number): string => `room-hand:${seat}`,
  give: (seat: number, participant: string): string => `room-give:${seat}:${participant}`,
} as const;

function proposalOf(proposal: CampaignBetweenProposal, input: AftermathRoomInput): AftermathRoomProposalModel {
  const picked = proposal.proposed;
  return {
    key: proposal.key,
    text: proposal.text,
    proposed:
      picked === null
        ? t("aftermath.room.noProposal")
        : t("aftermath.room.proposed", {
            pick: picked.length === 0 ? t("aftermath.room.nothing") : picked.map(input.cardName).join(", "),
          }),
    marks: input.between.seats
      .filter((seat) => seat.holder !== input.hostId)
      .map((seat) => {
        const mark = proposal.marks[seat.seatNumber];
        const hero = input.heroNameOf(seat.seatNumber);
        return {
          seat: seat.seatNumber,
          tone: mark ?? ("none" as const),
          text: t(
            mark === "fine"
              ? "aftermath.room.markFine"
              : mark === "wait"
                ? "aftermath.room.markWait"
                : "aftermath.room.markNone",
            { hero },
          ),
        };
      }),
    advice: t("aftermath.room.advice"),
    locked: proposal.locked ? t("aftermath.room.locked") : null,
  };
}

/**
 * What the host's Aftermath adds in a room. The strip shows only while some hero is not the host's own (a table of one device
 * looks like the offline screen).
 */
export function aftermathRoomViewOf(input: AftermathRoomInput): AftermathRoomView {
  const { between, hostId, pending } = input;
  // Only a hero's own question can be waiting on its player; a group question is the host's.
  const askingSeats = !pending || pending.chooser === "eachSeat";
  const answeredBy = (number: number): boolean =>
    !askingSeats || between.prompts.some((prompt) => prompt.seatNumber === number && prompt.picked !== null);
  const tones = new Map<number, RoomSeatTone>(
    between.seats.map((seat) => [seat.seatNumber, roomSeatTone(seat, hostId, answeredBy(seat.seatNumber))]),
  );
  const seatOf = (number: number | null): CampaignBetweenSeat | undefined =>
    number === null ? undefined : between.seats.find((seat) => seat.seatNumber === number);

  const waiting: Record<number, string> = {};
  // A hero defeated in a won expert scenario is never asked, so the strip leaves them out as the columns do.
  const askable = between.seats.filter((seat) => !(askingSeats && pending?.sittingOut?.includes(seat.seatNumber)));
  const seats: AftermathRoomSeatModel[] = askable.map((seat) => {
    const tone = tones.get(seat.seatNumber) ?? "waiting";
    const hero = input.heroNameOf(seat.seatNumber);
    const open = between.prompts.some((prompt) => prompt.seatNumber === seat.seatNumber && prompt.picked === null);
    const answering = input.answering === seat.seatNumber && tone === "away";
    const line = lineOf(seat, tone, hero, askingSeats);
    // A guest's column, or an away hero's, shows the line in place of its cards (the host answering for it sees the cards).
    if ((tone === "waiting" || tone === "away") && !answering) waiting[seat.seatNumber] = line;
    const asked = tone === "away" && open;
    return {
      seat: seat.seatNumber,
      hero,
      tone,
      line: answering ? t("aftermath.room.answering", { hero }) : line,
      answer: asked
        ? {
            stop: ROOM_STOP.answer(seat.seatNumber),
            label: t(answering ? "aftermath.room.cancelAnswer" : "aftermath.room.answerFor", { hero }),
            active: answering,
          }
        : null,
      hand:
        tone === "away"
          ? {
              button: {
                stop: ROOM_STOP.hand(seat.seatNumber),
                label: t("aftermath.room.handTo"),
                active: input.handing === seat.seatNumber,
              },
              open: input.handing === seat.seatNumber,
              candidates: input.candidates.map((candidate) => ({
                stop: ROOM_STOP.give(seat.seatNumber, candidate.id),
                label: candidate.name,
                participant: candidate.id,
              })),
              nobody: t("aftermath.room.handNobody"),
            }
          : null,
    };
  });

  // A group question has no seat to wait for: every column stays the host's to pick in, whoever holds the heroes.
  if (pending && pending.chooser !== "eachSeat") for (const key of Object.keys(waiting)) delete waiting[Number(key)];

  const proposals = between.proposals.map((proposal) => proposalOf(proposal, input));
  const guests = seats.some((seat) => seat.tone !== "yours");

  // The bar: a group question is locked by the host; a seat's own question is confirmed by whoever holds that seat.
  let bar: AftermathRoomBar = { label: null, enabled: null, reason: null, lock: null };
  const answeringTone = input.answering === null ? undefined : tones.get(input.answering);
  let lockKey: string | null = null;
  const proposal = pending && input.pendingKey ? between.proposals.find((p) => p.key === input.pendingKey) : undefined;
  if (input.answering !== null && answeringTone === "away" && pending?.chooser === "eachSeat") {
    // The host is answering for an away hero: its card is confirmed like any hero's, then goes to the driver.
    const decided = input.answeringDecided === true;
    bar = {
      label: null,
      enabled: decided,
      reason: decided ? null : t("aftermath.reason.pick"),
      lock: null,
      answer: input.answering,
    };
  } else if (pending && pending.chooser !== "eachSeat" && proposal) {
    const owner = pending.chooser === "firstPlayer" ? seatOf(proposal.seatNumber) : undefined;
    const ownerTone = owner ? (tones.get(owner.seatNumber) ?? "waiting") : "yours";
    if (owner && ownerTone !== "yours") {
      // The first player's holder answers it; the host only waits (or answers for them when they are away).
      bar = {
        label: t("aftermath.room.lock"),
        enabled: false,
        reason:
          ownerTone === "away"
            ? t("aftermath.room.reason.away", { hero: input.heroNameOf(owner.seatNumber) })
            : t("aftermath.room.reason.waitingFor", { name: nameOf(owner) }),
        lock: null,
      };
    } else {
      const ready = proposal.proposed !== null && !proposal.locked;
      bar = {
        label: t("aftermath.room.lock"),
        enabled: ready,
        reason: ready ? null : t("aftermath.room.reason.propose"),
        lock: proposal.key,
      };
      lockKey = proposal.key;
    }
  } else if (pending && pending.chooser === "eachSeat" && pending.seatNumber !== null) {
    const seat = seatOf(pending.seatNumber);
    const tone = tones.get(pending.seatNumber) ?? "yours";
    if (seat && tone !== "yours") {
      bar = {
        label: null,
        enabled: false,
        reason:
          tone === "away"
            ? t("aftermath.room.reason.away", { hero: input.heroNameOf(pending.seatNumber) })
            : t("aftermath.room.reason.waitingFor", { name: nameOf(seat) }),
        lock: null,
      };
    } else {
      bar = { label: null, enabled: null, reason: null, lock: null };
    }
  }

  const note = input.refusal === null ? null : t("aftermath.room.refused", { reason: input.refusal });
  return {
    model: guests ? { heading: t("aftermath.room.heading"), seats, proposals, note } : null,
    waiting,
    bar,
    lockKey,
  };
}

/** The bar as a room's host sees it: a group question's Lock, or a hero's own confirm held back while its player decides. */
export function roomBarOf(bar: AftermathBarModel, room: AftermathRoomView | null, busy: boolean): AftermathBarModel {
  if (!room || bar.action !== "commit") return bar;
  const { label, enabled, reason, lock, answer } = room.bar;
  // Lock stands on its own proposal (the host picks in one column, so the offline "every hero decided" rule does not apply).
  if (lock !== null || answer !== undefined) {
    return {
      ...bar,
      label: label ?? bar.label,
      enabled: enabled === true && !busy,
      reason: enabled === true ? null : reason,
    };
  }
  return {
    ...bar,
    label: label ?? bar.label,
    enabled: enabled === null ? bar.enabled : bar.enabled && enabled,
    reason: enabled === false ? reason : bar.reason,
  };
}
