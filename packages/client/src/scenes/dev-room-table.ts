/**
 * Dev only: a made-up room laid beside a real game on the board, so the table's online states can be looked at with no
 * room server. `?screen=board&fixture=...&online=host|guest[&turn=other|away][&ask=undo][&chat=1][&ready=1][&left=1]
 * [&eyes=2]`, and `window.__mcRoomTable(patch)` to change it in place. A production build never loads it.
 */
import { cardOf } from "@mc/engine";
import { previewRoomState, roomState } from "../platform/room.js";
import type { RoomSeat, RoomState } from "../live/room-state.js";
import { appSession } from "../session.js";
import { actingOf } from "../view/whose-turn.js";
import { setHostPromptEntry } from "../view/room-host-prompt.js";
import { roomLobbyFixture } from "../view/room-lobby-fixture.js";

const NAMES = ["Mara", "Ava", "Ben", "Cal"];

function roomFor(params: URLSearchParams): RoomState | null {
  const game = appSession().store.state.game;
  if (!game) return null;
  const host = params.get("online") !== "guest";
  const base = roomLobbyFixture(host ? "host" : "guest", "decks");
  const turn = params.get("turn");
  const acting = actingOf(game)?.playerId ?? game.players[0]!.playerId;
  // The seat this device holds: the acting hero's, unless someone else is to have the turn.
  const others = game.players.map((p) => p.playerId).filter((id) => id !== acting);
  const mine = turn ? others[0] : acting;
  const seats: RoomSeat[] = game.players.map((player, i) => {
    const isMine = player.playerId === mine;
    const away = turn === "away" && player.playerId === acting;
    return {
      ...base.seats[0]!,
      id: `s${i + 1}`,
      deck: null,
      label: cardOf(game, player.identity.instanceId)?.name ?? "",
      holder: isMine ? (base.me?.id ?? "p0") : `p${i + 2}`,
      holderName: isMine ? (base.me?.name ?? "Mara") : (NAMES[(i % 3) + 1] ?? "Ava"),
      holderConnected: !away,
      away,
      mine: isMine,
      player: player.playerId,
    };
  });
  const chat = params.get("chat")
    ? base.chat.slice(0, 3).map((line, i) => ({
        ...line,
        mine: i === 1,
        live: i + 1,
        text: ["I can take the next attack", "Thanks, I need one more turn", "I have a stun ready for Sandman"][i]!,
      }))
    : [];
  return {
    ...base,
    seats,
    chat,
    chatLive: chat.length,
    started: true,
    requests:
      params.get("ask") === "undo"
        ? [{ id: "ask-1", from: "p3", name: "Ben", what: "undo", note: params.get("note") ?? "" }]
        : [],
    ...(params.get("ready")
      ? {
          readyCheckOffered: true,
          participants: base.participants.map((person) => ({ ...person, readyCheck: true as const })),
          readyCheck: { check: { id: 1, durationMs: 30_000, leftMs: 30_000, answers: {} }, receivedAt: Date.now() },
        }
      : {}),
  };
}

export async function openDevRoomTable(params: URLSearchParams): Promise<void> {
  const booted = (): boolean =>
    Boolean(appSession().store.state.game && (window as { __mcBoardDebug?: unknown }).__mcBoardDebug);
  for (let i = 0; i < 300 && !booted(); i += 1) await new Promise((resolve) => setTimeout(resolve, 100));
  const room = roomFor(params);
  if (!room) return;
  previewRoomState(room);
  // `&peek=1`: the player looks back at their own side while another has the turn.
  const own = room.seats.find((seat) => seat.mine)?.player;
  if (own && params.get("peek")) appSession().store.peekAtSeat(own as never);
  const g = window as unknown as Record<string, unknown>;
  g["__mcRoomTable"] = (patch: Partial<RoomState>) => previewRoomState({ ...roomState(), ...patch });
  g["__mcRoomTableState"] = () => roomState();
  if (params.get("left")) {
    setHostPromptEntry({
      kind: "vacant",
      text: "The host left",
      detail: "Anyone seated can take over",
      claim: { slot: "host", gen: 1 },
      decline: null,
    });
  }
  const watching = Number(params.get("eyes"));
  if (watching > 0) {
    (g["__mcLiveStatus"] as ((status: object) => void) | undefined)?.({
      watchUrl: "https://example.invalid/watch",
      watchers: watching,
      locked: null,
      connected: true,
    });
  }
}
