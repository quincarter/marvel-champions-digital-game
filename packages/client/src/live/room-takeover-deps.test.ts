import { describe, expect, it, vi } from "vitest";
import type { PackRuntime } from "../packs/pack-runtime.js";
import type { SaveMeta } from "../engine/game-storage.js";
import { TakeoverPacks, importTakeoverGame, packsForTakeover, takeoverPacksKey } from "./room-takeover-deps.js";

const pack = (id: string, requires: string[] = [], version = "1.0.0"): PackRuntime =>
  ({ id, version, name: id, requires, cards: [], abilities: {}, decks: [] }) as unknown as PackRuntime;

const room = (succession: boolean, mods: { id: string; version: string }[]) =>
  ({ succession, settings: { mods } }) as unknown as Parameters<typeof packsForTakeover>[0];

describe("packsForTakeover", () => {
  const loaded = [pack("a", ["b"]), pack("b"), pack("c"), pack("a", [], "2.0.0")];

  it("sends nothing to a room without succession", () => {
    expect(packsForTakeover(room(false, [{ id: "a", version: "1.0.0" }]), loaded)).toEqual([]);
  });

  it("sends nothing when the room names no mods", () => {
    expect(packsForTakeover(room(true, []), loaded)).toEqual([]);
  });

  it("sends the named packs and what they require, not the rest", () => {
    const sent = packsForTakeover(room(true, [{ id: "a", version: "1.0.0" }]), loaded);
    expect(takeoverPacksKey(sent)).toBe("a@1.0.0|b@1.0.0|a@2.0.0");
  });
});

describe("TakeoverPacks", () => {
  it("starts empty and serves the packs main sent", () => {
    const packs = new TakeoverPacks(
      () => 7,
      () => "id-1",
    );
    expect(packs.save().packs).toEqual([]);
    const sent = [pack("a")];
    packs.set(sent);
    const deps = packs.save();
    expect(deps.packs).toBe(sent);
    expect(deps.now()).toBe(7);
    expect(deps.newId()).toBe("id-1");
  });
});

describe("importTakeoverGame", () => {
  const save = { meta: { id: "g1" } as SaveMeta, initialState: {} as never, commands: [] };

  it("writes the game and returns its id", async () => {
    const importGame = vi.fn(async () => {});
    expect(await importTakeoverGame({ importGame }, save)).toBe("g1");
    expect(importGame).toHaveBeenCalledWith(save.meta, save.initialState, save.commands);
  });

  it("returns null when the write fails", async () => {
    expect(
      await importTakeoverGame(
        {
          importGame: async () => {
            throw new Error("quota");
          },
        },
        save,
      ),
    ).toBeNull();
  });
});
