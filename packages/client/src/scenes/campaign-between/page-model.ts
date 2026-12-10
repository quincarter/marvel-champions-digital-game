/**
 * The Between scenarios page model: everything `views/campaign-between/mc-campaign-between-page` shows, from the room's state
 * (the host's `campaign-between` and its run copy) and the page's own memory (the picks not yet sent, whether a request is on its
 * way). The page and its elements render this and decide nothing: the host judges every request. Pure, so a test can read it
 * without a room: cards, pictures and words come in through `BetweenDeps`.
 *
 * Everyone sees every seat's prompt and answer (owner default A, docs/online-campaigns.md section 5.7). Nothing sealed is ever
 * here: the host's state has already left random draws and sealed slots out.
 */
import type { HintGlyph, PictureSource } from "@mc/ui";
import { CAMPAIGN_ACCEPT } from "@mc/engine";
import type {
  CampaignBetweenProposal,
  CampaignBetweenPrompt,
  CampaignBetweenSeat,
  CampaignBetweenState,
} from "../../live/campaign-between-types.js";
import type { RoomState } from "../../live/room-state.js";
import type {
  BetweenMineModel,
  BetweenOptionModel,
  BetweenPageModel,
  BetweenProposalModel,
  BetweenPromptModel,
  BetweenSeatModel,
} from "../../components/campaign-between/campaign-between.types.js";
import { listAnd, t } from "../../i18n/translate.js";
import type { CampaignFrame } from "../../view/campaign-frame.js";
import { rewardsOfCopy } from "./copy-rewards.js";

/** Below this the questions and proposals do not have room side by side. */
const WIDE_MIN_WIDTH = 1000;

/** What the model reads from outside: card names and pictures, so it stays plain data. */
export interface BetweenDeps {
  /** A card's name, or undefined when the id is not a card (a plain answer). */
  readonly cardName: (id: string) => string | undefined;
  readonly picture: (id: string) => PictureSource | null;
  readonly art: PictureSource | null;
  readonly glyphs: { readonly back: HintGlyph | null; readonly confirm: HintGlyph | null };
}

export interface BetweenInput {
  readonly room: RoomState;
  readonly frame: CampaignFrame;
  /** The picks I have made on my open prompts but not sent, by prompt key. */
  readonly picks: ReadonlyMap<string, readonly string[]>;
  readonly busy: boolean;
  readonly note: string | null;
  readonly deps: BetweenDeps;
}

const STEP_WORDS = {
  aftermath: "between.step.aftermath",
  edit: "between.step.edit",
  briefing: "between.step.briefing",
  done: "between.step.done",
} as const;

/** The room seat ids I hold. */
export const mySeatIdsOf = (room: RoomState): ReadonlySet<string> =>
  new Set([...room.mySeats, ...room.seats.filter((seat) => seat.mine).map((seat) => seat.id)]);

/** The seat's hero as the page names it: the card's name, else "Seat 2". */
const heroNameOf = (seat: CampaignBetweenSeat, deps: BetweenDeps): string =>
  deps.cardName(seat.hero) ?? t("briefing.seatFallback", { number: seat.seatNumber });

const seatOf = (between: CampaignBetweenState, seatNumber: number | null): CampaignBetweenSeat | undefined =>
  between.seats.find((seat) => seat.seatNumber === seatNumber);

/** An answer as the page words it: a card's name, the accept token, or the plain option. */
function wordOf(id: string, deps: BetweenDeps): string {
  if (id === CAMPAIGN_ACCEPT) return t("between.accept");
  return deps.cardName(id) ?? id;
}

function optionOf(
  key: string,
  id: string,
  state: { readonly chosen: boolean; readonly pickable: boolean; readonly tag: string | null },
  deps: BetweenDeps,
): BetweenOptionModel {
  const name = deps.cardName(id);
  return {
    id,
    key,
    stop: `pick:${key}:${id}`,
    name: wordOf(id, deps),
    cardId: name !== undefined ? id : null,
    picture: name !== undefined ? deps.picture(id) : null,
    chosen: state.chosen,
    tag: state.tag,
    pickable: state.pickable,
    action: state.pickable ? "pick" : "none",
  };
}

/**
 * A seat the host calls done may only not have been asked yet (its question opens after an earlier hero's, in seat order): it is
 * done only once none of its own questions is left unanswered, else it waits. Same call as the host's strip (`roomSeatTone`).
 */
export function betweenSeatShownStatus(
  between: CampaignBetweenState,
  seat: CampaignBetweenSeat,
): CampaignBetweenSeat["status"] {
  if (seat.status !== "done") return seat.status;
  const owes = between.prompts.some((prompt) => prompt.seatNumber === seat.seatNumber && prompt.picked === null);
  return owes ? "waiting" : "done";
}

function seatsOf(between: CampaignBetweenState, mine: ReadonlySet<string>, deps: BetweenDeps): BetweenSeatModel[] {
  return between.seats.map((seat) => {
    const status = betweenSeatShownStatus(between, seat);
    return {
      seatNumber: seat.seatNumber,
      heroName: heroNameOf(seat, deps),
      holder: mine.has(seat.seat) ? t("between.you") : (seat.holderName ?? t("between.nobody")),
      status,
      statusLabel: t(`between.status.${status}`),
      mine: mine.has(seat.seat),
    };
  });
}

function promptOf(
  prompt: CampaignBetweenPrompt,
  between: CampaignBetweenState,
  mine: ReadonlySet<string>,
  picks: readonly string[],
  deps: BetweenDeps,
): BetweenPromptModel {
  const seat = seatOf(between, prompt.seatNumber);
  const heroName = seat ? heroNameOf(seat, deps) : t("briefing.seatFallback", { number: prompt.seatNumber });
  const isMine = mine.has(prompt.seat);
  const answered = prompt.picked !== null;
  const answerable = isMine && prompt.open && !answered;
  const shown = answered ? (prompt.picked ?? []) : picks;
  const line = answered
    ? t("between.line.picked", { hero: heroName })
    : !prompt.open
      ? t("between.line.later", { hero: heroName })
      : isMine
        ? t("between.line.yours")
        : t("between.line.choosing", { hero: seat?.holderName ?? heroName });
  const enough = picks.length >= prompt.minSelections && picks.length <= prompt.maxSelections;
  return {
    key: prompt.key,
    heroName,
    text: prompt.text,
    citation: prompt.citation,
    line,
    mine: isMine,
    answered,
    options: prompt.options.map((id) =>
      optionOf(
        prompt.key,
        id,
        {
          chosen: shown.includes(id),
          pickable: answerable,
          tag: shown.includes(id) ? t("between.tag.picked") : null,
        },
        deps,
      ),
    ),
    decline:
      prompt.optional && prompt.minSelections === 0 && (answerable || (answered && (prompt.picked ?? []).length === 0))
        ? { stop: `decline:${prompt.key}`, label: t("between.keepNone"), chosen: answered }
        : null,
    confirm: answerable
      ? {
          stop: `confirm:${prompt.key}`,
          label: t("between.confirm"),
          enabled: enough,
          reason: enough ? null : t("between.reason.pick"),
          glyph: deps.glyphs.confirm,
        }
      : null,
  };
}

/** A first-player question I answer is a prompt of mine; the host's group questions are proposals. */
const answeredByMe = (proposal: CampaignBetweenProposal, between: CampaignBetweenState, mine: ReadonlySet<string>) => {
  if (proposal.chooser !== "firstPlayer" || between.locked.includes(proposal.key) || proposal.locked) return false;
  const seat = seatOf(between, proposal.seatNumber);
  return seat !== undefined && mine.has(seat.seat);
};

function proposalAsPrompt(proposal: CampaignBetweenProposal, seat: CampaignBetweenSeat): CampaignBetweenPrompt {
  return {
    key: proposal.key,
    instructionId: proposal.instructionId,
    slot: proposal.slot,
    seatNumber: seat.seatNumber,
    seat: seat.seat,
    text: proposal.text,
    citation: proposal.citation,
    options: proposal.options,
    count: proposal.count,
    optional: proposal.optional,
    minSelections: proposal.minSelections,
    maxSelections: proposal.maxSelections,
    exclusive: false,
    random: proposal.random,
    open: true,
    picked: null,
  };
}

function proposalOf(
  proposal: CampaignBetweenProposal,
  between: CampaignBetweenState,
  mine: ReadonlySet<string>,
  deps: BetweenDeps,
): BetweenProposalModel {
  const locked = proposal.locked || between.locked.includes(proposal.key);
  const proposed = proposal.proposed ?? [];
  const mySeat = between.seats.find((seat) => mine.has(seat.seat));
  const myMark = mySeat ? (proposal.marks[mySeat.seatNumber] ?? null) : null;
  return {
    key: proposal.key,
    text: proposal.text,
    citation: proposal.citation,
    options: proposal.options.map((id) =>
      optionOf(
        proposal.key,
        id,
        {
          chosen: proposed.includes(id),
          pickable: false,
          tag: proposed.includes(id) ? t(locked ? "between.tag.final" : "between.tag.proposed") : null,
        },
        deps,
      ),
    ),
    line:
      proposal.proposed === null
        ? t("between.noProposal")
        : t("between.proposed", { picks: proposed.map((id) => wordOf(id, deps)).join(", ") || t("between.keepNone") }),
    locked: locked ? t("between.locked") : null,
    marks: between.seats.map((seat) => {
      const mark = proposal.marks[seat.seatNumber] ?? null;
      return {
        hero: heroNameOf(seat, deps),
        mark,
        words:
          mark === "fine" ? t("between.mark.fine") : mark === "wait" ? t("between.mark.wait") : t("between.mark.none"),
      };
    }),
    mine:
      mySeat && !locked
        ? {
            mark: myMark,
            fine: { stop: `mark:${proposal.key}:fine`, label: t("between.fine") },
            wait: { stop: `mark:${proposal.key}:wait`, label: t("between.wait") },
          }
        : null,
  };
}

/** One panel per seat I hold (a participant may hold several), in the host's seat order. */
function mineOf(
  room: RoomState,
  between: CampaignBetweenState,
  mine: ReadonlySet<string>,
  deps: BetweenDeps,
): BetweenMineModel[] {
  const held = between.seats.filter((seat) => mine.has(seat.seat));
  return held.map((seat) => mineSeatOf(room, between, seat, deps, held.length > 1));
}

function mineSeatOf(
  room: RoomState,
  between: CampaignBetweenState,
  seat: CampaignBetweenSeat,
  deps: BetweenDeps,
  several: boolean,
): BetweenMineModel {
  const heroName = heroNameOf(seat, deps);
  // While an issue is being composed (the briefing) the host refuses every deck, reward, switch and freeze edit.
  const editable = between.step !== "briefing";
  const rewards = (editable ? rewardsOfCopy(room.campaignCopy, seat.seatNumber, between.runId) : []).map((reward) => ({
    ...optionOf(
      `reward:${seat.seatNumber}`,
      reward.cardId,
      {
        chosen: reward.included,
        pickable: true,
        tag: reward.included ? t("between.tag.inDeck") : null,
      },
      deps,
    ),
    action: "reward" as const,
    seat: seat.seat,
    stop: `reward:${seat.seat}:${reward.cardId}`,
    included: reward.included,
  }));
  return {
    seat: seat.seat,
    // A participant holding several seats tells the panels apart by hero.
    heading: several ? t("between.mineOf", { hero: heroName }) : t("between.mine"),
    heroName,
    hero: seat.hero,
    rewards,
    rewardsHeading: t("between.rewards"),
    deck: editable ? { stop: `edit:${seat.seat}:deck`, label: t("between.editDeck") } : null,
    switches: (editable ? seat.switchOffers : []).map((hero) => ({
      stop: `edit:${seat.seat}:switch:${hero}`,
      hero,
      label: t("between.switchTo", { hero: deps.cardName(hero) ?? hero }),
    })),
    freeze:
      editable && seat.freezeOffered && !seat.frozen
        ? { stop: `edit:${seat.seat}:freeze`, label: t("between.freeze") }
        : null,
    frozen: seat.frozen ? t("between.frozen") : null,
  };
}

/** Who is holding the step up, in words, for the waiting line ("Ava and Ben"); empty when nobody is. */
function blockersOf(between: CampaignBetweenState, mine: ReadonlySet<string>, deps: BetweenDeps): string {
  const names = between.seats
    .filter((seat) => !mine.has(seat.seat) && (seat.status === "deciding" || seat.status === "away"))
    .map((seat) => seat.holderName ?? heroNameOf(seat, deps));
  return listAnd(names);
}

export function betweenPageModelOf(input: BetweenInput): BetweenPageModel {
  const { room, frame, deps } = input;
  const between = room.campaignBetween;
  const phone = frame.phone;
  const back = t("between.back");
  const bar: BetweenPageModel["bar"] = {
    backLabel: phone ? "◂" : back,
    backName: back.replace(/^◂\s*/, ""),
    title: t("between.title"),
    right: between ? t(STEP_WORDS[between.step]).toLocaleUpperCase() : "",
    backGlyph: deps.glyphs.back,
  };
  const base = {
    phone,
    wide: frame.width >= WIDE_MIN_WIDTH && !phone,
    bar,
    art: deps.art,
    busy: input.busy,
    note: input.note,
    seatsHeading: t("between.seats"),
    promptsHeading: t("between.prompts"),
    proposalsHeading: t("between.proposals"),
  };
  const empty = { seats: [], prompts: [], proposals: [], mine: [], waiting: null };
  if (!between) {
    return { ...base, ...empty, status: { message: t("between.waitHost"), busy: true } };
  }
  const mine = mySeatIdsOf(room);
  const promptSources: CampaignBetweenPrompt[] = [...between.prompts];
  const proposals: BetweenProposalModel[] = [];
  for (const proposal of between.proposals) {
    if (answeredByMe(proposal, between, mine)) {
      promptSources.push(proposalAsPrompt(proposal, seatOf(between, proposal.seatNumber)!));
    } else proposals.push(proposalOf(proposal, between, mine, deps));
  }
  const prompts = promptSources.map((prompt) =>
    promptOf(prompt, between, mine, input.picks.get(prompt.key) ?? [], deps),
  );
  const mineOpen = prompts.some((prompt) => prompt.mine && !prompt.answered && prompt.confirm !== null);
  const blockers = blockersOf(between, mine, deps);
  // A Fine or Wait is advisory, so a proposal I may still mark does not keep this line away.
  const waiting = mineOpen ? null : blockers ? t("between.waitFor", { names: blockers }) : t("between.waitHost");
  return {
    ...base,
    status: null,
    waiting,
    seats: seatsOf(between, mine, deps),
    prompts,
    proposals,
    mine: mineOf(room, between, mine, deps),
  };
}
