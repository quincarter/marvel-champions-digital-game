/**
 * What the Civil War Competitive lobby shows (issue #883, plan M8/M9; docs/live-game-rooms.md section 11), as plain data
 * worked out from the room's `RoomState`. The room decides everything (who may sit where, whether the teams are sized,
 * whether Start is answered); this words it and turns buttons off with the reason. It never holds a sealed scenario: the
 * room only reports `submitted` and `ready` per team, and the other team's scenario is never read here.
 */
import type { LobbySeatSpec } from "@mc/sync-worker/room-protocol";
import type { MessageKey } from "../i18n/translate.js";
import type { RoomState, TeamId } from "../live/room-state.js";
import type { Words } from "./room-lobby-model.js";

export const TEAMS: readonly TeamId[] = ["registration", "resistance"];

/** The table rule the lobby keeps the Q13 A "expert, agreed by the whole table" choice in (opaque to the room). */
export const EXPERT_RULE = "competitiveExpert";

export const sideKey = (team: TeamId): MessageKey =>
  team === "registration" ? "comp.side.registration" : "comp.side.resistance";

/** The other team: the one this team builds a scenario for, and whose leader it fights. */
export const otherTeam = (team: TeamId): TeamId => (team === "registration" ? "resistance" : "registration");

/** One seat of the plan the host edits: its id, optional label and the side it plays (the hero is the seat's deck). */
export type CompetitivePlan = readonly (LobbySeatSpec & { readonly team: TeamId })[];

/** 1 v 1 or 2 v 2 (plan Q14 A): registration's seats first, then resistance's. */
export function newCompetitivePlan(perTeam: 1 | 2 = 1): CompetitivePlan {
  const seats: (LobbySeatSpec & { team: TeamId })[] = [];
  for (const team of TEAMS) {
    for (let i = 0; i < perTeam; i++) seats.push({ id: `s${seats.length + 1}`, team });
  }
  return seats;
}

/** The plan the room reports now: seats in the room's order with the team and label each carries. */
export function planOf(state: RoomState): CompetitivePlan {
  return state.seats.map((seat) => ({
    id: seat.id,
    ...(seat.label === "" ? {} : { label: seat.label }),
    team: seat.team ?? "registration",
  }));
}

/** `count` seat ids of the plan's usual shape (`s1`, `s2`, ...) that `taken` does not have; each is added to it. */
function freshIds(taken: Set<string>, count: number): string[] {
  const ids: string[] = [];
  for (let n = 1; ids.length < count; n++) {
    const id = `s${n}`;
    if (taken.has(id)) continue;
    taken.add(id);
    ids.push(id);
  }
  return ids;
}

/**
 * The same plan at `perTeam` seats a side. A seat that stays keeps its id, label and side: the room keeps a seat's holder
 * and deck by its id, so a renamed seat would empty it or carry its player to the other side. A side that is short takes
 * a held seat the other has too many of (in place of an open one of its own if need be), then a new one. `holderOf` says
 * who sits where, so nobody loses a seat while an open one stays.
 */
export function withTeamSize(
  plan: CompetitivePlan,
  perTeam: 1 | 2,
  holderOf: (seat: string) => string | null = () => null,
): CompetitivePlan {
  const ofTeam = (team: TeamId): CompetitivePlan => {
    const seats = plan.filter((s) => s.team === team);
    const held = seats.filter((s) => holderOf(s.id) !== null);
    const keep = new Set([...held, ...seats.filter((s) => !held.includes(s))].slice(0, perTeam));
    return seats.filter((s) => keep.has(s));
  };
  const kept = TEAMS.flatMap(ofTeam);
  const spare = plan.filter((s) => !kept.includes(s) && holderOf(s.id) !== null);
  const seated = new Set(kept.flatMap((s) => holderOf(s.id) ?? []));
  const taken = new Set(plan.map((s) => s.id));
  return TEAMS.flatMap((team) => {
    const seats = kept.filter((s) => s.team === team);
    for (const seat of spare) {
      const holder = holderOf(seat.id)!;
      if (seat.team === team || seated.has(holder)) continue;
      const open = seats.length < perTeam ? seats.length : seats.findIndex((s) => holderOf(s.id) === null);
      if (open < 0) continue;
      seated.add(holder);
      seats[open] = { ...seat, team };
    }
    return [...seats, ...freshIds(taken, perTeam - seats.length).map((id) => ({ id, team }))];
  });
}

/** The seats a room's plan is made from: what `RoomState.seats` says of each. */
type SeatNow = Pick<RoomState["seats"][number], "id" | "label" | "holder" | "deck">;

/**
 * What a room becomes when its host picks Competitive: 1 v 1, or 2 v 2 when three or more people are seated. The people
 * seated keep their seats, alternating sides; a seat with a deck, then an open one, fills what is left, each under its own
 * id, since the room keeps a seat's holder and deck by it. Nobody plays both sides, so a second seat of the same player's
 * is left behind (the room refuses the change otherwise, #1651).
 */
export function competitivePlanFrom(seats: readonly SeatNow[]): CompetitivePlan {
  const holders = new Set<string>();
  const held = seats.filter(({ holder }) => holder !== null && !holders.has(holder) && holders.add(holder));
  const open = seats.filter((seat) => seat.holder === null);
  const decked = open.filter((seat) => seat.deck !== null);
  const size = TEAMS.length * (held.length > TEAMS.length ? 2 : 1);
  const kept = [...held, ...decked, ...open.filter((seat) => seat.deck === null)].slice(0, size);
  const fresh = freshIds(new Set(seats.map((seat) => seat.id)), size - kept.length);
  const all = [...kept.map(({ id, label }) => ({ id, ...(label ? { label } : {}) })), ...fresh.map((id) => ({ id }))];
  return TEAMS.flatMap((team, side) =>
    all.filter((_, index) => index % TEAMS.length === side).map((seat) => ({ ...seat, team })),
  );
}

/** Seats a side has in the plan: 2 for a 2 v 2, else 1. */
export const perTeamOf = (plan: CompetitivePlan): 1 | 2 =>
  plan.filter((s) => s.team === "registration").length >= 2 ? 2 : 1;

export interface TeamSeatView {
  readonly id: string;
  /** The hero's name from the seat's deck summary, or null while the seat has no deck. */
  readonly hero: string | null;
  readonly cardId: string | null;
  readonly holderName: string | null;
  readonly mine: boolean;
  /** The seat could move to the other side (the room's team-size and other-team rules still decide). */
  readonly canSwitch: boolean;
}

export interface TeamView {
  readonly team: TeamId;
  readonly nameKey: MessageKey;
  readonly seats: readonly TeamSeatView[];
  readonly submitted: boolean;
  readonly ready: boolean;
  /** The seat holder of this side (or the host with no seat) may build and ready it. */
  readonly mine: boolean;
  readonly buildBlock: MessageKey | null;
  readonly readyBlock: MessageKey | null;
}

/** Which team I speak for: the team I hold a seat on, else (a host holding no seat) the one it picked. */
export function speakingFor(state: RoomState, hostPick: TeamId | null = null): TeamId | null {
  const mine = state.competitive?.myTeam ?? null;
  if (mine) return mine;
  return state.role === "host" && state.mySeats.length === 0 ? hostPick : null;
}

export function teamViews(state: RoomState, speaking: TeamId | null): readonly TeamView[] {
  const competitive = state.competitive;
  if (!competitive) return [];
  return TEAMS.map((team) => {
    const info = competitive.teams[team];
    const seats = info.seats.flatMap((id) => {
      const seat = state.seats.find((s) => s.id === id);
      if (!seat) return [];
      return [
        {
          id,
          hero: seat.deck?.heroName ?? null,
          cardId: seat.deck?.hero ?? null,
          holderName: seat.holderName,
          mine: seat.mine,
          canSwitch: state.role === "host" || seat.mine,
        },
      ];
    });
    const mine = speaking === team;
    const deckMissing = seats.some((s) => s.hero === null);
    return {
      team,
      nameKey: sideKey(team),
      seats,
      submitted: info.submitted,
      ready: info.ready,
      mine,
      buildBlock: !mine ? "comp.block.notYourSide" : state.started ? "comp.block.started" : null,
      readyBlock: !mine
        ? "comp.block.notYourSide"
        : !info.submitted
          ? "comp.block.sealFirst"
          : deckMissing
            ? "comp.block.deckFirst"
            : null,
    };
  });
}

/** The tie-break option, on unless the host turned it off (plan Q9 C). */
export const tieBreaksOn = (state: RoomState): boolean => state.competitive?.tieBreaks !== false;

/** The table agrees on expert leaders (plan Q13 A). */
export const expertOn = (state: RoomState): boolean => state.settings?.tableRules?.[EXPERT_RULE] === true;

/** `tableRules` with expert toggled, for a `lobby-set` patch (the room clears both readiness on a rules change). */
export function expertPatch(state: RoomState): { readonly tableRules: Record<string, unknown> } {
  const rules: Record<string, unknown> = { ...state.settings?.tableRules };
  if (rules[EXPERT_RULE] === true) delete rules[EXPERT_RULE];
  else rules[EXPERT_RULE] = true;
  return { tableRules: rules };
}

const sideWords = (team: TeamId): string => (team === "registration" ? "Registration" : "Resistance");

/** Why Start is off, or null when the host may press it (the room answers the same at the reveal). */
export function competitiveStartBlock(state: RoomState): Words | null {
  const competitive = state.competitive;
  if (state.role !== "host") return { key: "room.start.hostOnly" };
  if (state.connection !== "connected") return { key: "room.start.notConnected" };
  if (state.started) return { key: "room.start.started" };
  if (!competitive || !competitive.sized) return { key: "comp.start.sizes" };
  const open = state.seats.filter((s) => s.holder === null).length;
  if (open > 0) return { key: "room.start.openSeats", params: { count: open } };
  if (state.seats.some((s) => s.deck === null)) return { key: "comp.start.noDeck" };
  const mismatched = state.seats.find((s) => s.mismatch);
  if (mismatched) return { key: "room.start.versionMismatch", params: { name: mismatched.holderName ?? "" } };
  const away = state.seats.find((s) => !s.holderConnected);
  if (away) return { key: "room.start.holderAway", params: { name: away.holderName ?? "" } };
  for (const team of TEAMS) {
    const info = competitive.teams[team];
    if (!info.submitted) return { key: "comp.start.notSealed", params: { side: sideWords(team) } };
    if (!info.ready) return { key: "comp.start.notReady", params: { side: sideWords(team) } };
  }
  return competitive.canStart ? null : { key: "comp.start.sizes" };
}
