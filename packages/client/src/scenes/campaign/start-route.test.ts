import { expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ closed: [] as string[] }));
vi.mock("../../progression/progression.js", () => ({
  unlocks: () => ({ campaignClosed: (id: string) => h.closed.includes(id) }),
}));
vi.mock("../../ui/transitions.js", () => ({ goToScreen: () => undefined }));
vi.mock("../../packs/game-packs.js", () => ({ balancedModInstalled: () => false }));

const { campaignStartTarget } = await import("./start-route.js");
const { SCENES } = await import("../keys.js");

it("starts no run of a campaign switched off under Free picks, whoever asks (#1833)", () => {
  expect(campaignStartTarget("trors", true)).toEqual({
    key: SCENES.campaignRoster,
    data: { campaignId: "trors", expertCampaign: true },
  });
  h.closed = ["trors"];
  expect(campaignStartTarget("trors", true).key).toBe(SCENES.campaignSaga);
  expect(campaignStartTarget("gmw").key).toBe(SCENES.campaignRoster);
});
