import { describe, expect, it, vi } from "vitest";
import type { RoomBrandingPictures } from "./room-branding.js";
import { RoomBrandingFeed, type RoomBrandingOut } from "./room-branding-feed.js";
import { NO_ROOM, type RoomState } from "./room-state.js";

const OFFICIAL = "https://official.example.com";
const OWN = "https://rooms.example.com";
const PICTURES: RoomBrandingPictures = { name: "Own", logo: new Blob(["x"]), background: null };

const room = (patch: Partial<RoomState> = {}): RoomState => ({
  ...NO_ROOM,
  role: "guest",
  roomId: "room-1",
  connection: "connected",
  ...patch,
});

function setup(pictures: RoomBrandingPictures | null = PICTURES, chosen: string | null = OWN) {
  const posted: RoomBrandingOut[] = [];
  const load = vi.fn(async (_server: string) => pictures);
  const feed = new RoomBrandingFeed({
    load,
    post: (m) => posted.push(m),
    official: () => OFFICIAL,
    chosen: () => chosen,
  });
  return { feed, load, posted };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("RoomBrandingFeed", () => {
  it("reads a self-hosted server once the room is up and the page wants it, and says so", async () => {
    const { feed, load, posted } = setup();
    feed.setWanted(true);
    feed.onRoom(room({ connection: "connecting" }), OWN);
    expect(load).not.toHaveBeenCalled();
    feed.onRoom(room(), OWN);
    await settle();
    expect(load).toHaveBeenCalledWith(OWN);
    expect(posted).toEqual([{ kind: "room-branding", server: OWN, pictures: PICTURES }]);
  });

  it("asks nothing while the page does not want it, and reads when it comes to", async () => {
    const { feed, load } = setup();
    feed.onRoom(room(), OWN);
    await settle();
    expect(load).not.toHaveBeenCalled();
    feed.setWanted(true);
    expect(load).toHaveBeenCalledOnce();
  });

  it("tries once per room connection, however many states and reconnects follow", async () => {
    const { feed, load } = setup(null);
    feed.setWanted(true);
    for (const connection of ["connected", "reconnecting", "connected", "connected"] as const)
      feed.onRoom(room({ connection }), OWN);
    await settle();
    feed.onRoom(room(), OWN);
    expect(load).toHaveBeenCalledOnce();
  });

  it("reads again for the next room, and drops the last room's pictures first", async () => {
    const { feed, load, posted } = setup();
    feed.setWanted(true);
    feed.onRoom(room(), OWN);
    await settle();
    feed.onRoom(room({ roomId: "room-2" }), OWN);
    expect(posted.at(-1)).toEqual({ kind: "room-branding", server: null, pictures: null });
    await settle();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("never asks the official server, a LAN game's server, or when there is no room", async () => {
    const { feed, load } = setup();
    feed.setWanted(true);
    feed.onRoom(room(), OFFICIAL);
    feed.onRoom(room(), `${OFFICIAL}/`);
    feed.onRoom(room({ roomId: "r2" }), "http://192.168.1.20:8787");
    feed.onRoom(room({ roomId: "r3" }), null);
    feed.onRoom({ ...NO_ROOM }, OWN);
    await settle();
    expect(load).not.toHaveBeenCalled();
  });

  it("does read a server on the player's own network when it is the one they chose", async () => {
    const { feed, load } = setup(PICTURES, "http://192.168.1.20:8787/");
    feed.setWanted(true);
    feed.onRoom(room(), "http://192.168.1.20:8787");
    expect(load).toHaveBeenCalledOnce();
  });

  it("throws away a read that the page no longer wants, and reads again when asked again", async () => {
    const { feed, load, posted } = setup();
    feed.setWanted(true);
    feed.onRoom(room(), OWN);
    feed.setWanted(false);
    await settle();
    expect(posted).toEqual([]);
    feed.setWanted(true);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("says there is nothing when the server has none, and never rejects", async () => {
    const posted: RoomBrandingOut[] = [];
    const feed = new RoomBrandingFeed({
      load: () => Promise.reject(new Error("down")),
      post: (m) => posted.push(m),
      official: () => OFFICIAL,
      chosen: () => null,
    });
    feed.setWanted(true);
    feed.onRoom(room(), OWN);
    await settle();
    expect(posted).toEqual([{ kind: "room-branding", server: OWN, pictures: null }]);
  });

  it("drops a read in flight when the lobby closes, and starts it again when a lobby asks again", async () => {
    const { feed, load, posted } = setup();
    feed.setWanted(true);
    feed.onRoom(room(), OWN);
    feed.setWanted(false);
    await settle();
    expect(posted).toEqual([]);
    feed.setWanted(true);
    expect(load).toHaveBeenCalledTimes(2);
    await settle();
    expect(posted).toHaveLength(1);
  });

  it("keeps a finished read when the lobby closes: the same room's lobby does not read again", async () => {
    const { feed, load } = setup();
    feed.setWanted(true);
    feed.onRoom(room(), OWN);
    await settle();
    feed.setWanted(false);
    feed.setWanted(true);
    feed.onRoom(room({ connection: "reconnecting" }), OWN);
    feed.onRoom(room(), OWN);
    expect(load).toHaveBeenCalledOnce();
  });

  it("reads again after the player turned it off and on, though the room is the same", async () => {
    const { feed, load } = setup();
    feed.setWanted(true);
    feed.onRoom(room(), OWN);
    await settle();
    feed.setWanted(false, true);
    feed.setWanted(true);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("reads nothing in a room entered while no lobby is open", async () => {
    const { feed, load } = setup();
    feed.setWanted(true);
    feed.setWanted(false);
    feed.onRoom(room({ roomId: "room-9" }), OWN);
    await settle();
    expect(load).not.toHaveBeenCalled();
  });
});
