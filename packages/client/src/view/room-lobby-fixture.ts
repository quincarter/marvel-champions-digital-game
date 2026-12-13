/**
 * A made-up room for the lobby's dev preview (`?screen=room-lobby&as=host|guest`, `scenes/boot-dev-jump.ts`): four seats,
 * a pending request, a seat held by someone away and one on another version, a dozen people and enough chat to scroll.
 * Screenshots and the e2e specs use it, so no room service has to run. Dev only: a production build never loads it.
 */
import type { CampaignHave } from "../live/campaign-resume.js";
import {
  NO_ROOM,
  NO_SEAT_MOVE,
  type RoomChatLine,
  type RoomDeckSummary,
  type RoomDevice,
  type RoomHostActivity,
  type RoomParticipant,
  type RoomSeat,
  type RoomState,
  type TablePlan,
} from "../live/room-state.js";

const NAMES = ["Ava", "Ben", "Cleo", "Dev", "Esi", "Finn", "Gus", "Hana", "Ivo", "Jun", "Kai"];

/** Varied devices for the made-up people (the last one sent none: an older client shows nothing). */
const DEVICES: readonly (RoomDevice | undefined)[] = [
  { platform: "android", form: "phone" },
  { platform: "web", form: "tablet" },
  { platform: "macos", form: "desktop" },
  { platform: "ios", form: "tablet" },
  undefined,
];

/** `open`: nobody has a seat or a deck yet; `decks`: seats with decks; `problem`: my deck was turned down at Start. */
export type FixtureVariant = "open" | "decks" | "problem";

/** Extras the dev preview can add: the host's setup step, and how many of the latest chat lines arrived live (unread). */
export interface FixtureExtras {
  readonly hostActivity?: RoomHostActivity;
  readonly unread?: number;
  /** The host's table plan: a made-up one (Rhino, Standard, Bomb Scare) unless `null` (the host has not picked yet). */
  readonly tablePlan?: TablePlan | null;
  /** A room that plays a campaign run (`?campaign=1`): the run's heroes are the seats, the host has sent a copy of the log. */
  readonly campaign?: boolean;
  /**
   * With `campaign`: whose copy of the run stands where (`&resume=`). The host's view: `blocked` (one holder catching up,
   * one newer), `diverged` (one holder on another line) or `current`. A guest's own copy: `catching`, `newer`, `diverged`,
   * `current` or `none` (`blocked` reads as `newer`).
   */
  readonly resume?: "blocked" | "diverged" | "catching" | "newer" | "current" | "none";
  /** With `campaign`: the host is between scenarios and the heroes after the first are held up by an away player (`&between=1`). */
  readonly between?: boolean;
  /**
   * The player's seat on another device (#886, `&seatmove=`): `available` (the room can move it, nothing said), `elsewhere`
   * (this device is offered it), `moved` (it moved, and can be taken back), `byCode` (it moved by code, no way back here),
   * `problem` (a claim was refused: `claimed`) or `moving` (a claim is unanswered).
   */
  readonly seatMove?: FixtureSeatMove;
}

export type FixtureSeatMove = "available" | "elsewhere" | "moved" | "byCode" | "problem" | "moving";

const SEAT_MOVE_STATES: Readonly<Record<FixtureSeatMove, Partial<RoomState["seatMove"]>>> = {
  available: {},
  elsewhere: { elsewhere: { seats: ["s1"], device: { platform: "windows", form: "desktop" } } },
  moved: {
    moved: { seats: ["s1"], device: { platform: "android", form: "phone" } },
    elsewhere: { seats: ["s1"], device: { platform: "android", form: "phone" } },
  },
  byCode: { moved: { seats: ["s1"], device: { platform: "android", form: "phone" } } },
  problem: {
    problem: { what: "claim", reason: "claimed", seq: 1 },
    elsewhere: { seats: ["s1"], device: { platform: "windows", form: "desktop" } },
  },
  moving: { claiming: true },
};

/** Whether `value` names a seat move state the fixture can show. */
export const seatMoveOf = (value: string | null): FixtureSeatMove | undefined =>
  value !== null && value in SEAT_MOVE_STATES ? (value as FixtureSeatMove) : undefined;

/** What the preview shows when it is not told otherwise. */
export const FIXTURE_TABLE_PLAN: TablePlan = {
  scenarioId: "rhino",
  modularSetIds: ["bomb_scare"],
  difficulty: "standard",
};

const FIXTURE_PINGS: readonly (number | undefined)[] = [72, 164, 312];

const stampAt = (rev: number, writeId = `w${rev}`) => ({ branch: "run-1", rev, writeId, ancestry: [] });

/**
 * The made-up `campaign-have`s: the table (host) is at revision 5. Seat holders are p1 (Ava, seat h1), p2 (Ben, h2) and p3
 * (Cleo, h3); Ben's device last held seat h3.
 */
function resumeHaves(as: "host" | "guest", resume: NonNullable<FixtureExtras["resume"]>): CampaignHave[] {
  const mine = as === "guest";
  const standing = (kind: "behind" | "ahead" | "diverged" | "equal" | "none") =>
    kind === "none"
      ? null
      : kind === "behind"
        ? stampAt(4)
        : kind === "ahead"
          ? stampAt(7)
          : kind === "diverged"
            ? stampAt(5, "other")
            : stampAt(5);
  const [p1, p2, p3] = mine
    ? ([
        standing(
          resume === "none"
            ? "none"
            : resume === "catching"
              ? "behind"
              : resume === "diverged"
                ? "diverged"
                : resume === "current"
                  ? "equal"
                  : "ahead",
        ),
        standing("equal"),
        standing("equal"),
      ] as const)
    : ([
        standing(resume === "blocked" ? "behind" : resume === "none" ? "none" : "equal"),
        standing(resume === "blocked" ? "ahead" : resume === "diverged" ? "diverged" : "equal"),
        standing("equal"),
      ] as const);
  return [
    { from: "p0", stamp: stampAt(5) },
    { from: "p1", stamp: p1 },
    { from: "p2", stamp: p2, seatHint: "h3" },
    { from: "p3", stamp: p3 },
  ];
}

export function roomLobbyFixture(
  as: "host" | "guest",
  variant: FixtureVariant = "decks",
  extras: FixtureExtras = {},
): RoomState {
  const host = as === "host";
  const participants: RoomParticipant[] = [
    {
      id: "p0",
      name: host ? "Mara (host)" : "Ava the host",
      role: "host",
      me: host,
      buildMatches: true,
      device: { platform: "windows", form: "desktop" },
      seats: [],
      ping: 38,
    },
    ...NAMES.map((name, i): RoomParticipant => ({
      id: `p${i + 1}`,
      name,
      role: "watcher",
      me: !host && i === 0,
      buildMatches: i !== 3,
      ...(DEVICES[i] ? { device: DEVICES[i] } : {}),
      seats: i === 0 ? ["s1"] : [],
      // A spread of connections for the People list's ping lines (#1419); the last joiner has not reported yet.
      ...(FIXTURE_PINGS[i] !== undefined ? { ping: FIXTURE_PINGS[i] } : {}),
    })),
  ];
  const deck = (
    hero: string,
    heroName: string,
    aspect: string,
    name: string,
    over: Partial<RoomDeckSummary> = {},
  ): RoomDeckSummary => ({
    hero,
    heroName,
    aspects: [aspect],
    name,
    cards: 40,
    mods: [],
    ...over,
  });
  const open = variant === "open";
  const seats: RoomSeat[] = [
    {
      id: "s1",
      label: "",
      holder: "p1",
      holderName: "Ava",
      holderConnected: true,
      mismatch: false,
      mine: !host,
      player: null,
      takenOver: false,
      away: false,
      requests: [],
      requestedByMe: false,
      deck: open ? null : deck("01001a", "Spider-Man", "justice", "Webs and Justice"),
      deckProblem:
        variant === "problem" && !host
          ? { code: "illegal", reason: "Spider-Man (Justice) needs 40 to 50 cards; this deck has 38." }
          : null,
    },
    {
      id: "s2",
      label: "",
      holder: null,
      holderName: null,
      holderConnected: false,
      mismatch: false,
      mine: false,
      player: null,
      takenOver: false,
      away: false,
      requests: open
        ? []
        : [
            { participant: "p2", name: "Ben" },
            { participant: "p4", name: "Dev" },
          ],
      requestedByMe: false,
      deck: open ? null : deck("01019a", "She-Hulk", "aggression", "Smash", { preset: true }),
      deckProblem: null,
    },
    {
      id: "s3",
      label: "",
      holder: open ? null : "gone",
      holderName: open ? null : "Cleo",
      holderConnected: false,
      mismatch: false,
      mine: false,
      player: null,
      takenOver: false,
      away: true,
      requests: [],
      requestedByMe: false,
      deck: open
        ? null
        : deck("01010a", "Captain Marvel", "leadership", "Higher, Further, Faster", {
            mods: [{ id: "fan-pack", version: "1.2.0" }],
          }),
      deckProblem: null,
    },
    {
      id: "s4",
      label: "",
      holder: open ? null : "p5",
      holderName: open ? null : "Esi",
      holderConnected: !open,
      mismatch: !open,
      mine: false,
      player: null,
      takenOver: false,
      away: false,
      requests: [],
      requestedByMe: false,
      deck: null,
      deckProblem: null,
    },
  ];
  const chat: RoomChatLine[] = Array.from({ length: 40 }, (_, i) => ({
    from: `p${i % 3}`,
    name: NAMES[i % 3] ?? "Ava",
    text: `Message number ${i + 1}: who takes which hero, and are we playing the standard Rhino set?`,
    at: i,
    mine: i % 3 === 0,
    seq: i,
  }));
  const heroes = ["Spider-Man", "She-Hulk", "Captain Marvel"];
  // A campaign room's seats are the run's heroes, `h<n>` (`campaignSeatId`).
  const campaignSeats = seats.slice(0, heroes.length).map((seat, i) => ({
    ...seat,
    id: `h${i + 1}`,
    label: heroes[i]!,
    deck: null,
    // A resume fixture: every hero is held by a connected player (Ava, Ben, Cleo), so each has a copy to compare.
    ...(extras.resume ? { holder: `p${i + 1}`, holderName: NAMES[i]!, holderConnected: true, away: false } : {}),
  }));
  return {
    ...NO_ROOM,
    role: host ? "host" : "guest",
    connection: "connected",
    roomId: "preview",
    code: "8F2CH9",
    link: "https://marvel.champions-digital-game.com/#join=8F2CH9",
    me: { id: host ? "p0" : "p1", name: host ? "Mara (host)" : "Ava" },
    participants: extras.campaign && extras.resume ? withCampaignSeats(participants) : participants,
    myPing: host ? 38 : (FIXTURE_PINGS[0] ?? null),
    settings: {
      playMode: "host",
      undo: "ask",
      cheats: true,
      tableRules: {},
      mods: [{ id: "fan-pack", version: "1.2.0" }],
      multiSeat: false,
      chat: true,
      appVersion: "preview",
      contentVersion: "preview",
      ...(extras.campaign
        ? {
            campaign: {
              runId: "run-1",
              campaignId: "rise-of-the-mutants",
              name: "Rise of the Mutants",
              issue: "Issue 2: The Mansion Attack",
              heroes,
            },
          }
        : {}),
    },
    seats: extras.campaign ? campaignSeats : seats,
    campaignCopy: extras.campaign ? { runId: "run-1", rev: 3, record: "{}" } : null,
    campaignBetween:
      extras.campaign && extras.between
        ? {
            runId: "run-1",
            rev: 3,
            step: "aftermath",
            prompts: [],
            proposals: [],
            locked: [],
            seats: heroes.map((hero, i) => ({
              seatNumber: i + 1,
              seat: `h${i + 1}`,
              hero,
              holder: `p${i}`,
              holderName: NAMES[i % 3] ?? null,
              status: i === 0 ? ("deciding" as const) : ("away" as const),
              switchOffers: [],
              freezeOffered: false,
              frozen: false,
            })),
          }
        : null,
    mySeats: host ? [] : [extras.campaign && extras.resume ? "h1" : "s1"],
    campaignHaves: extras.campaign && extras.resume ? resumeHaves(as, extras.resume) : [],
    chat: chat.map((line, at) => {
      const live = at + 1 - chat.length + (extras.unread ?? 0);
      return live > 0 ? { ...line, live } : line;
    }),
    chatLive: extras.unread ?? 0,
    hostActivity: extras.hostActivity ?? null,
    tablePlan: extras.tablePlan === undefined ? FIXTURE_TABLE_PLAN : extras.tablePlan,
    buildMatches: true,
    // Only when asked for, so the other previews stay as they were: a room that can move a seat, and what the player is told.
    seatMove: extras.seatMove
      ? { ...NO_SEAT_MOVE, available: true, ...SEAT_MOVE_STATES[extras.seatMove] }
      : NO_SEAT_MOVE,
  };
}

/** The fixture's seat holders in a campaign resume room: Ava, Ben and Cleo hold the three heroes. */
const withCampaignSeats = (participants: RoomParticipant[]): RoomParticipant[] =>
  participants.map((p) => (["p1", "p2", "p3"].includes(p.id) ? { ...p, seats: [`h${Number(p.id.slice(1))}`] } : p));
