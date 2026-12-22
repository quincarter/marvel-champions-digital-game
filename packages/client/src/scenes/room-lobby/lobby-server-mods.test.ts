// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { roomLobbyFixture } from "../../view/room-lobby-fixture.js";
import type { ModelCtx } from "./lobby-buttons.js";
import { settingsModel } from "./lobby-settings-model.js";

vi.mock("../../platform/room-server.js", () => ({ roomServiceUrl: () => "https://rooms.example.com" }));
vi.mock("../../ui/campaign-chrome.js", () => ({ villainPicture: () => null }));
vi.mock("../../session.js", () => ({ appSession: () => ({ settings: { reducedMotion: false } }) }));

const pack = (id: string) => ({ id, version: "1.0.0", name: `Pack ${id}` });

function mods(modsAllowed: readonly string[] | null, on: readonly string[] = []) {
  const base = roomLobbyFixture("host");
  const room = { ...base, modsAllowed, settings: base.settings && { ...base.settings, mods: on.map(pack) } };
  const setLobby = vi.fn();
  const actions = new Map<string, () => void>();
  const ctx = { st: { room, linkCopied: false, isHost: () => true }, ops: {}, actions, api: { setLobby } };
  const model = settingsModel(
    { ...ctx, installed: ["a", "b"].map(pack), phone: false, gutter: 0 } as unknown as ModelCtx,
    true,
    false,
  );
  const items = model.groups.flatMap((group) => group.items);
  const row = (id: string) => items.find((item) => "stop" in item && item.stop === `mod:${id}`);
  const said = items.flatMap((item) => (item.kind === "text" ? [item.text] : []));
  return { row, said: said.join("\n"), actions, setLobby };
}

describe("mods a self-hosted server's owner does not let rooms use (#1454)", () => {
  it("are off and not pressable, with the reason, while the others are the host's to press", () => {
    const { row, said, actions, setLobby } = mods(["a"]);
    expect(row("a")).toMatchObject({ kind: "toggle", on: false, pressable: true });
    expect(row("b")).toMatchObject({ kind: "toggle", on: false, pressable: false });
    expect(said).toContain("chose which mods rooms can use");
    actions.get("mod:a")!();
    expect(setLobby).toHaveBeenCalledTimes(1);
  });

  it("can still be turned off in a room that had one before the rule", () => {
    const { row, said } = mods([], ["b"]);
    expect(row("b")).toMatchObject({ on: true, pressable: true });
    expect(row("a")).toMatchObject({ on: false, pressable: false });
    expect(said).toContain("does not allow mods");
  });

  it("are not spoken of on a server without the rule", () => {
    const { row, said } = mods(null);
    expect([row("a"), row("b")]).toMatchObject([{ pressable: true }, { pressable: true }]);
    expect(said).not.toContain("this server");
  });
});
