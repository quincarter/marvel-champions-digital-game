/**
 * A made-up room for the Between scenarios page's dev preview (`?screen=campaign-between&as=guest[&v=waiting]`,
 * `scenes/boot-dev-jump.ts`): the guest Ava holds Spider-Man with an open reward question, a hero switch, an optional reward in
 * and one out, and a deck freeze; She-Hulk has answered; Captain Marvel's holder is away; and the host has proposed a group pick
 * that She-Hulk has marked Fine. `v=waiting` leaves the guest nothing to answer (the host's turn). `v=two` has the guest hold two
 * seats (Spider-Man and Captain Marvel), each with its own rewards, switch and freeze. Screenshots and the e2e
 * specs use it, so no room service has to run. Dev only: a production build never loads it.
 */
import type {
  CampaignBetweenPrompt,
  CampaignBetweenProposal,
  CampaignBetweenSeat,
  CampaignBetweenState,
} from "../live/campaign-between-types.js";
import type { RoomState } from "../live/room-state.js";
import { roomLobbyFixture } from "./room-lobby-fixture.js";

export type BetweenVariant = "open" | "waiting" | "two";

const REWARDS = ["27040", "27041", "27043", "27044"] as const;

const seat = (over: Partial<CampaignBetweenSeat> & Pick<CampaignBetweenSeat, "seatNumber" | "seat" | "hero">) =>
  ({
    holder: null,
    holderName: null,
    status: "waiting",
    switchOffers: [],
    freezeOffered: false,
    frozen: false,
    ...over,
  }) satisfies CampaignBetweenSeat;

export function campaignBetweenFixture(variant: BetweenVariant = "open"): RoomState {
  const room = roomLobbyFixture("guest", "open", { campaign: true });
  const two = variant === "two";
  const open = variant !== "waiting";
  const question = {
    instructionId: "reward",
    slot: "victory",
    citation: "MC27 p. 22",
    count: 1,
    optional: true,
    minSelections: 0,
    maxSelections: 1,
    random: false,
  };
  const prompts: CampaignBetweenPrompt[] = [
    {
      ...question,
      key: "reward:victory:1",
      seatNumber: 1,
      seat: "s1",
      text: "Each hero takes one of these cards and adds it to their deck.",
      options: [...REWARDS],
      exclusive: true,
      open: open,
      picked: open ? null : [REWARDS[0]],
    },
    {
      ...question,
      key: "reward:victory:2",
      seatNumber: 2,
      seat: "s2",
      text: "Each hero takes one of these cards and adds it to their deck.",
      options: REWARDS.filter((card) => card !== REWARDS[0]),
      exclusive: true,
      open: true,
      picked: [REWARDS[1]],
    },
    {
      ...question,
      key: "reward:victory:3",
      seatNumber: 3,
      seat: "s3",
      text: "Each hero takes one of these cards and adds it to their deck.",
      options: REWARDS.filter((card) => card !== REWARDS[0] && card !== REWARDS[1]),
      exclusive: true,
      open: false,
      picked: null,
    },
  ];
  const proposals: CampaignBetweenProposal[] = [
    {
      key: "pick:group:next",
      instructionId: "pick",
      slot: "group",
      chooser: "group",
      seatNumber: null,
      text: "The group picks the villain for the next issue.",
      citation: "MC27 p. 23",
      options: ["27043", "27044"],
      count: 1,
      optional: false,
      minSelections: 1,
      maxSelections: 1,
      random: false,
      proposed: ["27043"],
      marks: { 2: "fine" },
      locked: false,
    },
  ];
  const between: CampaignBetweenState = {
    runId: "run-1",
    rev: 3,
    step: "aftermath",
    prompts,
    proposals,
    locked: [],
    seats: [
      seat({
        seatNumber: 1,
        seat: "s1",
        hero: "01001a",
        holder: "p1",
        holderName: "Ava",
        status: open ? "deciding" : "waiting",
        switchOffers: open ? ["01010a"] : [],
        freezeOffered: open,
      }),
      seat({ seatNumber: 2, seat: "s2", hero: "01019a", holder: "p0", holderName: "Mara (host)", status: "done" }),
      two
        ? seat({
            seatNumber: 3,
            seat: "s3",
            hero: "01010a",
            holder: "p1",
            holderName: "Ava",
            status: "waiting",
            switchOffers: ["01001a"],
            freezeOffered: true,
          })
        : seat({ seatNumber: 3, seat: "s3", hero: "01010a", holder: "gone", holderName: "Cleo", status: "away" }),
    ],
  };
  const record = JSON.stringify({
    seats: [
      {
        seatNumber: 1,
        grants: [
          { cardId: "27044", optional: true },
          { cardId: "27045", optional: true, leftOut: true },
        ],
      },
      ...(two ? [{ seatNumber: 3, grants: [{ cardId: "27041", optional: true }] }] : []),
    ],
  });
  return {
    ...room,
    ...(two ? { mySeats: ["s1", "s3"] } : {}),
    campaignBetween: between,
    campaignCopy: { runId: "run-1", rev: 3, record },
  };
}
