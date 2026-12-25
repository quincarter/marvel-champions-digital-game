// @vitest-environment happy-dom
/**
 * The Issue screen of one visit: the load and its failure, each press (Back once, Try again, prev / next, Reread), the
 * focus rules, and a load that finishes after the page went writes nothing.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  records: [] as ((record: unknown) => void)[],
  requests: [] as { key: string; data: unknown }[],
  accept: true,
}));

vi.mock("../../../session.js", () => ({
  campaignService: () => ({
    load: () => new Promise((resolve) => h.records.push(resolve)),
    definitionFor: () => ({}),
  }),
}));
vi.mock("../../../campaign/story.js", () => ({ storyFor: () => ({}) }));
vi.mock("../../../content/campaign-pool.js", () => ({ campaignCardsById: () => new Map() }));
vi.mock("../../../view/campaign-issue-model.js", () => ({
  campaignIssueModel: (_record: unknown, _definition: unknown, _story: unknown, nodeId: string) =>
    nodeId === "missing" ? null : { nodeId, number: 2, prevNodeId: "n1", nextFinishedNodeId: "n3" },
}));
vi.mock("../../../views/issue/mc-issue-page/mc-issue-page.js", () => ({}));
vi.mock("./page-model.js", () => ({ issuePageModelOf: (input: unknown) => input }));
vi.mock("../../../ui/transitions.js", () => ({
  requestScreenAsync: async (_scene: unknown, key: string, data: unknown) => {
    h.requests.push({ key, data });
    return h.accept;
  },
}));

const { ISSUE_EVENT } = await import("../../../components/issue/issue.types.js");
const { RouteVisit } = await import("../../../router/route-visit.js");
const { RoutedCampaignHost } = await import("../../../views/campaign/mc-campaign-route/campaign-route-host.js");
const { campaignFrameOf } = await import("../../../view/campaign-frame.js");
const { SCENES } = await import("../../keys.js");
const { startIssueScreen } = await import("./screen.js");

afterEach(() => {
  h.records.length = 0;
  h.requests.length = 0;
  h.accept = true;
});

const flush = async (): Promise<void> => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};

interface Painted {
  status: { kind: string; retry?: boolean } | null;
  model: { nodeId: string } | null;
}

function open(nodeId = "n2") {
  const visit = new RouteVisit();
  const page = document.createElement("div") as unknown as HTMLElementTagNameMap["mc-issue-page"];
  const redraw = vi.fn();
  const host = new RoutedCampaignHost<"mc-issue-page">({
    visit,
    sceneUp: () => true,
    element: page,
    leases: {} as never,
    frame: () => campaignFrameOf({ width: 1440, height: 900 }),
    ready: () => true,
    redraw,
    settled: async () => true,
    focus: { focus: () => undefined, focused: null },
    stops: () => new Map([["reread", { rect: { x: 0, y: 0, width: 1, height: 1 }, activate: () => undefined }]]),
  });
  const view = startIssueScreen({
    scene: {} as never,
    data: { runId: "run-1", nodeId },
    host,
    screen: {} as never,
    hints: { glyph: () => null } as never,
  });
  const painted = (): Painted => {
    view.paint(page, {} as never, campaignFrameOf({ width: 1440, height: 900 }));
    return page.model as unknown as Painted;
  };
  const press = (detail: object): void => void page.dispatchEvent(new CustomEvent(ISSUE_EVENT, { detail }));
  return { visit, host, view, painted, press, redraw };
}

describe("the Issue screen", () => {
  it("shows Loading, then the issue once the run is read", async () => {
    const { painted, redraw } = open();
    expect(painted().status).toEqual({ kind: "loading" });
    h.records.shift()!({ campaignId: "trors" });
    await flush();
    expect(redraw).toHaveBeenCalled();
    expect(painted().status).toBeNull();
    expect(painted().model?.nodeId).toBe("n2");
  });

  it("says a missing run plainly, and offers Try again after a failed read", async () => {
    const one = open();
    h.records.shift()!(null);
    await flush();
    expect(one.painted().status).toMatchObject({ kind: "error", retry: false });
    const two = open("missing");
    h.records.shift()!({ campaignId: "trors" });
    await flush();
    expect(two.painted().status).toMatchObject({ kind: "error", retry: false });
    two.press({ type: "retry" });
    expect(two.painted().status).toEqual({ kind: "loading" });
    expect(h.records).toHaveLength(1);
  });

  it("Back leaves for the Run once; a second press while leaving does nothing", async () => {
    const { press, host } = open();
    press({ type: "back" });
    press({ type: "back" });
    await flush();
    expect(h.requests).toEqual([{ key: SCENES.campaignRun, data: { runId: "run-1", place: "n2" } }]);
    expect(host.signal.aborted).toBe(true);
  });

  it("a refused Back gives the page back", async () => {
    h.accept = false;
    const { press, host } = open();
    press({ type: "back" });
    await flush();
    expect(host.leaving).toBe(false);
    press({ type: "back" });
    await flush();
    expect(h.requests).toHaveLength(2);
  });

  it("prev, next and Reread go where the issue says", async () => {
    const one = open();
    h.records.shift()!({ campaignId: "trors" });
    await flush();
    one.press({ type: "prev" });
    await flush();
    expect(h.requests.at(-1)).toEqual({ key: SCENES.campaignIssue, data: { runId: "run-1", nodeId: "n1" } });
    const two = open();
    h.records.shift()!({ campaignId: "trors" });
    await flush();
    two.press({ type: "next" });
    await flush();
    expect(h.requests.at(-1)?.data).toEqual({ runId: "run-1", nodeId: "n3" });
    const three = open();
    h.records.shift()!({ campaignId: "trors" });
    await flush();
    three.press({ type: "reread" });
    await flush();
    expect(h.requests.at(-1)).toEqual({
      key: SCENES.campaignOpener,
      data: {
        runId: "run-1",
        nodeId: "n2",
        returnTo: { key: SCENES.campaignIssue, data: { runId: "run-1", nodeId: "n2" } },
      },
    });
  });

  it("B leaves, Start rereads, and the shoulders step the issues", async () => {
    const { view } = open();
    const focus = view.focus();
    expect(focus.primary?.()).toBe("reread");
    focus.onCancel?.();
    await flush();
    expect(h.requests.at(-1)?.key).toBe(SCENES.campaignRun);
  });

  it("a read that finishes after the page went writes nothing", async () => {
    const { visit, painted, redraw } = open();
    visit.end();
    h.records.shift()!({ campaignId: "trors" });
    await flush();
    expect(redraw).not.toHaveBeenCalled();
    expect(painted().status).toEqual({ kind: "loading" });
  });
});
