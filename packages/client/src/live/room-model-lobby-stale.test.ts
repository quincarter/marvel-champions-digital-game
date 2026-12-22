import { expect, it } from "vitest";
import { RoomModel } from "./room-model.js";

it("says the lobby is from before a drop until the room sends it again (#1481)", () => {
  const model = new RoomModel({
    role: "guest",
    name: "Ava",
    build: { appVersion: "1", contentVersion: "1" },
    linkBase: "https://example.test/",
    roomId: "room",
  });
  const lobby = () =>
    model.onMessage({
      v: 1,
      ch: "room",
      kind: "lobby",
      code: "ABC234",
      rev: 1,
      seats: [],
      settings: { appVersion: "1", contentVersion: "1" },
    } as never);
  model.connected();
  model.dropped();
  expect(model.state().lobbyStale).toBeUndefined();
  model.connected();
  lobby();
  expect(model.state().lobbyStale).toBeUndefined();
  model.dropped();
  model.connected();
  expect(model.state()).toMatchObject({ connection: "connected", lobbyStale: true });
  lobby();
  expect(model.state().lobbyStale).toBeUndefined();
});
