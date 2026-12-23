// @vitest-environment happy-dom
/**
 * Every switch between the lobby's game modes, through the real parts (#1651): the settings panel's own Change game mode
 * presses, the room connection (`LiveRoomController`) and the room's own logic (`GameRoomLogic`), with guests in it. Only
 * the wire is a fake. A switch counts when the room took it: the mode changed and it refused nothing.
 */
import { DEFAULT_GAME_ROOM_LIMITS, GameRoomLogic, sha256Hex, type RoomSocket } from "@mc/sync-worker/game-room";
import type { Participant, RoomDeck } from "@mc/sync-worker/room-protocol";
import { MemoryStorage } from "@mc/sync-worker/test-support";
import { describe, expect, it, vi } from "vitest";
import type { CampaignRecord } from "../../engine/campaign-storage.js";
import { campaignLobbyChange, type CampaignRoomView } from "../../live/campaign-room-host.js";
import { LiveRoomController } from "../../live/live-room-controller.js";
import { MemorySeatTokenStore } from "../../live/room-seat-store.js";
import type { RoomState, TeamId } from "../../live/room-state.js";
import type { WebSocketLike } from "../../live/room-socket.js";
import { withTeamSize } from "../../view/competitive-lobby-model.js";
import { withSeatCount, seatSpecsOf } from "../../view/room-table-setup.js";
import { epicStartBlock } from "../../view/epic-lobby-model.js";
import type { RoomModeId } from "../../view/room-mode-picker.js";
import { LOBBY_STOP } from "../../components/room-lobby/room-lobby.stops.js";
import type { ModelCtx } from "./lobby-buttons.js";
import { competitiveModel } from "./lobby-competitive-model.js";
import { epicModel } from "./lobby-epic-model.js";
import { settingsModel } from "./lobby-settings-model.js";

// The Phaser-backed neighbours (a canvas context the test DOM has not got) are not what is under test.
vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: {} } } }));
vi.mock("../../ui/campaign-chrome.js", () => ({ villainPicture: () => null, campaignFrameOf: vi.fn() }));

vi.mock("../../view/lan-room.js", async (original) => ({ ...(await original<object>()), isLanRoom: () => false }));

type RoomCommand = Parameters<LiveRoomController["onRoomCommand"]>[0];

const BUILD = { appVersion: "1.0.0", contentVersion: "p1" };
const TOKEN = "H".repeat(32);
const MODES: readonly RoomModeId[] = ["standard", "epic", "competitive", "campaign"];

const DECK: RoomDeck = {
  name: "Spidey Justice",
  hero: "01001a",
  heroName: "Spider-Man",
  aspects: ["justice"],
  cards: [{ cardId: "01010", quantity: 3 }],
  mods: [],
};

const RUN = {
  id: "run-1",
  campaignId: "rise",
  name: "Rise",
  seats: [
    { seatNumber: 1, identityCardId: "a" },
    { seatNumber: 2, identityCardId: "b" },
  ],
  attempt: { nodeId: "n1" },
  position: { nextNodeId: "n2", resolved: {} },
  status: "active",
} as unknown as CampaignRecord;

/** A room's logic behind a WebSocket: messages go one at a time each way, as the server's do. */
async function newRoom() {
  let now = 1_000;
  const logic = new GameRoomLogic(new MemoryStorage(), DEFAULT_GAME_ROOM_LIMITS, () => now);
  await logic.create(await sha256Hex(TOKEN), now, { code: "ABC234", roomId: "room00000001" });
  let work: Promise<unknown> = Promise.resolve();
  class Wire implements WebSocketLike {
    readyState = 0;
    onopen: ((event: unknown) => void) | null = null;
    onmessage: ((event: { readonly data: unknown }) => void) | null = null;
    onclose: ((event: unknown) => void) | null = null;
    onerror: ((event: unknown) => void) | null = null;
    #who: Participant | null = null;
    readonly #far: RoomSocket = {
      send: (text) => void queueMicrotask(() => this.onmessage?.({ data: text })),
      close: () => undefined,
      getParticipant: () => this.#who,
      setParticipant: (who) => void (this.#who = who),
      clearParticipant: () => void (this.#who = null),
    };
    constructor() {
      queueMicrotask(() => {
        this.readyState = 1;
        this.onopen?.({});
      });
    }
    send(data: string): void {
      work = work.then(() => logic.message(this.#far, data));
    }
    close(): void {
      this.readyState = 3;
    }
  }
  /** Lets everything in flight land, both ways, and a second pass (the lobby's message rate is not under test). */
  const settle = async (): Promise<void> => {
    now += 10_000;
    for (let i = 0; i < 40; i++) {
      await work;
      await new Promise((resolve) => setImmediate(resolve));
    }
  };
  const player = async (enter: RoomCommand) => {
    let state!: RoomState;
    const controller = new LiveRoomController({
      syncUrl: "https://sync.example",
      watchBase: "https://web.example/",
      onStatus: () => undefined,
      socket: { WebSocket: Wire as never, setTimer: () => 0, clearTimer: () => undefined, random: () => 0.5 },
      room: {
        build: BUILD,
        seatStore: new MemorySeatTokenStore(),
        onState: (next) => (state = next),
        createRoom: async () => ({
          ok: true,
          room: { roomId: "room00000001", hostToken: TOKEN, table: "t1", code: "ABC234" },
        }),
        roomPasswordRequired: async () => false,
        resolveRoomCode: async () => ({ ok: true, roomId: "room00000001" }),
      },
    });
    controller.setEnabled(true);
    controller.onRoomCommand(enter);
    await settle();
    return {
      state: () => state,
      do: async (command: RoomCommand) => {
        controller.onRoomCommand(command);
        await settle();
      },
      post: (command: RoomCommand) => controller.onRoomCommand(command),
    };
  };
  const host = await player({ kind: "room-host", name: "Mara" });
  await host.do({ kind: "room-lobby", seats: seatSpecsOf(2) });
  return { logic, host, settle, join: (name: string) => player({ kind: "room-join", target: "ABC234", name }) };
}
type Room = Awaited<ReturnType<typeof newRoom>>;

/** The host's lobby over the room: what its presses would send, sent. */
function lobbyOf(room: Room) {
  const { host } = room;
  const said: string[] = [];
  let choose: ((mode: RoomModeId) => void) | null = null;
  const actions = new Map<string, () => void>();
  const ctx = {
    st: {
      get room() {
        return host.state();
      },
      isHost: () => host.state().role === "host",
      hostPick: null,
      startResult: null,
    },
    installed: [],
    actions,
    api: {
      setLobby: (change: object) => host.post({ kind: "room-lobby", ...change }),
      setTeam: (seat: string, team: TeamId) => host.post({ kind: "room-team", seat, team }),
    },
    ops: {
      say: (text: string) => said.push(text),
      sendPlan: (plan: object) => host.post({ kind: "room-epic", ...plan } as RoomCommand),
      sendCompetitive: (seats: never) => host.post({ kind: "room-competitive", seats }),
      openModePicker: (_now: RoomModeId, pick: (mode: RoomModeId) => void) => (choose = pick),
      // What `hostCampaignRunWith` sends for the run the host picks, and what `clearCampaignRun` does.
      openRunPicker: () => {
        const state = host.state();
        const view = {
          campaign: state.settings?.campaign ?? null,
          mods: state.settings?.mods ?? [],
          modsAllowed: null,
          seats: state.seats,
          mode: state.mode,
        } as unknown as CampaignRoomView;
        const change = campaignLobbyChange(RUN, view, {
          heroName: (id) => `Hero ${id}`,
          issueName: () => "Issue One",
          choiceLabel: "chosen",
        });
        if (change) host.post({ kind: "room-lobby", ...change, ifRev: state.rev } as RoomCommand);
      },
      stopCampaign: async () => {
        host.post({ kind: "room-lobby", settings: { campaign: null, mods: [] }, seats: seatSpecsOf(2) });
        return true;
      },
    },
  } as unknown as ModelCtx;
  const change = () => {
    const groups = settingsModel(ctx, true, true).groups;
    const item = groups.flatMap((group) => group.items).find((one) => one.kind === "mode");
    return item?.kind === "mode" ? item.change! : null;
  };
  return {
    said,
    change,
    /** Change game mode, and the box in the picker. */
    async switchTo(mode: RoomModeId): Promise<void> {
      expect(change()!.enabled).not.toBe(false);
      actions.get(LOBBY_STOP.modeChange)!();
      choose!(mode);
      await room.settle();
    },
    /** A press on one of the Epic or Competitive panel's own buttons. */
    async press(key: string): Promise<void> {
      if (host.state().epic) epicModel(ctx, true);
      if (host.state().competitive) competitiveModel(ctx, true);
      actions.get(key)!();
      await room.settle();
    },
  };
}

const modeOf = (state: RoomState): RoomModeId => (state.settings?.campaign ? "campaign" : state.mode);
const holders = (state: RoomState): (string | null)[] => state.seats.map((seat) => seat.holderName);

/** Seats the host and, when there is one, the guest at seats of different tables or sides where the mode has them. */
async function sitDown(room: Room, guest: Awaited<ReturnType<Room["join"]>> | null): Promise<void> {
  const [first, second] = room.host.state().seats;
  await room.host.do({ kind: "room-seat", op: "request", seat: first!.id });
  if (guest)
    await room.host.do({ kind: "room-seat", op: "assign", seat: second!.id, participant: guest.state().me!.id });
}

describe("changing the lobby's game mode", () => {
  for (const from of MODES) {
    for (const to of MODES) {
      if (from === to) continue;
      it.each(["an empty table", "everyone seated"])(`${from} to ${to} and back, with %s`, async (who) => {
        const room = await newRoom();
        const guest = who === "everyone seated" ? await room.join("Ava") : null;
        const lobby = lobbyOf(room);
        if (from !== "standard") await lobby.switchTo(from);
        for (const mode of [to, from, to]) {
          if (guest) await sitDown(room, guest);
          await lobby.switchTo(mode);
          expect(room.host.state().refusal).toBeNull();
          expect(modeOf(room.host.state())).toBe(mode);
          if (guest) expect(modeOf(guest.state())).toBe(mode);
        }
      });
    }
  }

  it("leaves Epic with more tables, pods and seats, and with a guest hosting a table", async () => {
    for (const to of ["standard", "competitive", "campaign"] as const) {
      const room = await newRoom();
      const guest = await room.join("Ava");
      const lobby = lobbyOf(room);
      await lobby.switchTo("epic");
      await lobby.press("epic:more");
      await lobby.press("pod:t3");
      await lobby.press("more:t1");
      expect(room.host.state().epic!.tables).toHaveLength(3);
      await room.host.do({ kind: "room-seat", op: "request", seat: "t1s1" });
      await room.host.do({ kind: "room-seat", op: "assign", seat: "t2s1", participant: guest.state().me!.id });
      await room.host.do({ kind: "room-table-host", table: "t1", participant: room.host.state().me!.id });
      await room.host.do({ kind: "room-table-host", table: "t2", participant: guest.state().me!.id });
      expect(room.host.state().epic!.tables.map((table) => table.hostName)).toEqual(["Mara", "Ava", null]);
      await lobby.switchTo(to);
      expect(room.host.state().refusal).toBeNull();
      expect(modeOf(room.host.state())).toBe(to);
      expect(guest.state().participants.find((p) => p.me)!.role).toBe("watcher");
      if (to !== "campaign") expect(holders(room.host.state())).toEqual(["Mara", "Ava"]);
    }
  });

  it("carries a player on two seats into Competitive on one side only", async () => {
    const room = await newRoom();
    const guest = await room.join("Ava");
    const lobby = lobbyOf(room);
    await room.host.do({ kind: "room-lobby", settings: { multiSeat: true }, seats: seatSpecsOf(3) });
    await room.host.do({ kind: "room-seat", op: "request", seat: "s1" });
    await room.host.do({ kind: "room-seat", op: "request", seat: "s2" });
    await room.host.do({ kind: "room-seat", op: "assign", seat: "s3", participant: guest.state().me!.id });
    expect(holders(room.host.state())).toEqual(["Mara", "Mara", "Ava"]);
    await lobby.switchTo("competitive");
    expect(room.host.state().refusal).toBeNull();
    expect(room.host.state().seats.map((s) => [s.holderName, s.team])).toEqual([
      ["Mara", "registration"],
      ["Ava", "resistance"],
    ]);
  });
});

describe("what a switch to Competitive keeps", () => {
  it("the deck the host set on an open seat, and the seat's label", async () => {
    const room = await newRoom();
    const lobby = lobbyOf(room);
    await room.host.do({ kind: "room-lobby", seats: [{ id: "s1" }, { id: "s2" }, { id: "s3", label: "For Ava" }] });
    await room.host.do({ kind: "room-seat", op: "request", seat: "s1" });
    await room.host.do({ kind: "room-deck", seat: "s3", deck: DECK });
    expect(room.host.state().seats[2]!.deck).not.toBeNull();
    await lobby.switchTo("competitive");
    expect(room.host.state().refusal).toBeNull();
    expect(room.host.state().seats.map((s) => [s.id, s.label, s.deck !== null, s.team])).toEqual([
      ["s1", "", false, "registration"],
      ["s3", "For Ava", true, "resistance"],
    ]);
  });

  it("everyone's seat: three or four players make it 2 v 2", async () => {
    for (const names of [
      ["Ava", "Ben"],
      ["Ava", "Ben", "Cho"],
    ]) {
      const room = await newRoom();
      const lobby = lobbyOf(room);
      await room.host.do({ kind: "room-lobby", seats: seatSpecsOf(4) });
      await room.host.do({ kind: "room-seat", op: "request", seat: "s1" });
      for (const [index, name] of names.entries()) {
        const guest = await room.join(name);
        const participant = guest.state().me!.id;
        await room.host.do({ kind: "room-seat", op: "assign", seat: `s${index + 2}`, participant });
      }
      await lobby.switchTo("competitive");
      expect(room.host.state().refusal).toBeNull();
      expect(room.host.state().seats).toHaveLength(4);
      expect(holders(room.host.state()).filter(Boolean).sort()).toEqual([...names, "Mara"].sort());
    }
  });

  it("both players when 2 v 2 with everyone on one side becomes 1 v 1", () => {
    const plan = (["registration", "registration", "resistance", "resistance"] as const).map((team, index) => ({
      id: `s${index + 1}`,
      team,
    }));
    const next = withTeamSize(plan, 1, (id) => ({ s1: "a", s2: "b" })[id] ?? null);
    expect(next).toEqual([
      { id: "s1", team: "registration" },
      { id: "s2", team: "resistance" },
    ]);
  });
});

describe("a change that raced another", () => {
  it("a campaign picked as a guest takes a seat is refused whole, with the host hosting an Epic table", async () => {
    const room = await newRoom();
    const guest = await room.join("Ava");
    await lobbyOf(room).switchTo("epic");
    await room.host.do({ kind: "room-seat", op: "request", seat: "t1s1" });
    await room.host.do({ kind: "room-table-host", table: "t1", participant: room.host.state().me!.id });
    const rev = room.host.state().rev;
    await guest.do({ kind: "room-seat", op: "request", seat: "t2s1" });
    expect(room.host.state().rev).toBe(rev + 1);
    await room.host.do({ kind: "room-lobby", settings: { mode: "standard" }, ifRev: rev } as RoomCommand);
    expect(room.host.state().refusal).toMatchObject({ reason: "lobby-changed" });
    expect(modeOf(room.host.state())).toBe("epic");
  });
});

describe("the lobby's other controls after a switch", () => {
  it("the seat count keeps who sits where in a room that was Epic", async () => {
    const room = await newRoom();
    const guest = await room.join("Ava");
    const lobby = lobbyOf(room);
    await lobby.switchTo("epic");
    await sitDown(room, guest);
    await lobby.switchTo("standard");
    for (const count of [3, 4, 2]) {
      await room.host.do({ kind: "room-lobby", seats: withSeatCount(room.host.state().seats, count) });
      expect(room.host.state().seats).toHaveLength(count);
      expect(holders(room.host.state()).slice(0, 2)).toEqual(["Mara", "Ava"]);
    }
  });

  it("the team size keeps each player's seat and side", async () => {
    const room = await newRoom();
    const guest = await room.join("Ava");
    const lobby = lobbyOf(room);
    await lobby.switchTo("competitive");
    await sitDown(room, guest);
    const sides = () =>
      Object.fromEntries(room.host.state().seats.flatMap((s) => (s.holderName ? [[s.holderName, s.team]] : [])));
    for (const size of ["comp:size2", "comp:size1", "comp:size2"]) {
      await lobby.press(size);
      expect(room.host.state().refusal).toBeNull();
      expect(sides()).toEqual({ Mara: "registration", Ava: "resistance" });
    }
  });

  it("Epic comes back as a fresh two-table plan whose own controls work", async () => {
    const room = await newRoom();
    const lobby = lobbyOf(room);
    for (const mode of ["epic", "standard", "epic"] as const) await lobby.switchTo(mode);
    for (const key of ["epic:more", "epic:fewer", "diff:t2", "more:t2", "less:t2", "pod:t2", "epic:limit"]) {
      await lobby.press(key);
      expect(room.host.state().refusal, key).toBeNull();
    }
    expect(room.host.state().epic!.tables.map((table) => table.seats.length)).toEqual([1, 1]);
    expect(epicStartBlock(room.host.state())).toMatchObject({ key: "epic.start.deckNotSet" });
  });
});

describe("a mode that is fixed", () => {
  const lobbyIn = (over: Partial<RoomState>, room: Room) => {
    const now = { ...room.host.state(), ...over };
    return lobbyOf({ ...room, host: { ...room.host, state: () => now } });
  };

  it("Change game mode says so while a game runs, and once an Epic game has been started", async () => {
    const room = await newRoom();
    expect(lobbyIn({}, room).change()!.enabled).toBeUndefined();
    expect(lobbyIn({ started: true }, room).change()).toMatchObject({ enabled: false, reason: expect.any(String) });
    expect(lobbyIn({ started: true, gameOver: true }, room).change()!.enabled).toBeUndefined();
    await lobbyOf(room).switchTo("epic");
    const epic = { ...room.host.state().epic!, start: { id: "a", seed: 1 } };
    expect(lobbyIn({ epic }, room).change()).toMatchObject({ enabled: false });
  });

  it("a room that has played a game says it cannot become Epic, and keeps its campaign", async () => {
    const room = await newRoom();
    await lobbyOf(room).switchTo("campaign");
    const lobby = lobbyIn({ started: true, gameOver: true }, room);
    const sent = vi.spyOn(room.logic, "message");
    await lobby.switchTo("epic");
    expect(lobby.said).toHaveLength(1);
    expect(sent).not.toHaveBeenCalled();
  });
});
