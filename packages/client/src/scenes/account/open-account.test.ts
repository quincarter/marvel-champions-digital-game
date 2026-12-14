import type Phaser from "phaser";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SCENES } from "../keys.js";

const goToScreen = vi.hoisted(() => vi.fn());
const route = vi.hoisted(() => ({ current: { kind: "panel", scene: "Online" } }));
vi.mock("../../ui/transitions.js", () => ({ goToScreen }));
vi.mock("../../router/app-router.js", () => ({ appRouter: () => route }));

const { openAccountFrom } = await import("./open-account.js");

const overlay = () => {
  const under = { key: SCENES.online };
  const scene = { isActive: () => true, get: () => under, stop: vi.fn() };
  return { under, scene, overlay: { scene } as unknown as Phaser.Scene };
};

describe("opening Account from an overlay", () => {
  beforeEach(() => void goToScreen.mockClear());

  it("closes the overlays, and Back gets what the screen needs to pick up where it was", () => {
    const at = overlay();
    const backData = { join: "ABC234", joinServer: "https://rooms.example.com" };
    openAccountFrom(at.overlay, backData);
    expect(at.scene.stop).toHaveBeenCalledWith(SCENES.roomServer);
    expect(goToScreen).toHaveBeenCalledExactlyOnceWith(at.under, SCENES.account, { from: SCENES.online, backData });
    openAccountFrom(at.overlay);
    expect(goToScreen).toHaveBeenLastCalledWith(at.under, SCENES.account, { from: SCENES.online });
  });

  it("does nothing over the table", () => {
    route.current = { kind: "table", scene: "Board" };
    const at = overlay();
    openAccountFrom(at.overlay);
    expect(goToScreen).not.toHaveBeenCalled();
    expect(at.scene.stop).not.toHaveBeenCalled();
  });
});
