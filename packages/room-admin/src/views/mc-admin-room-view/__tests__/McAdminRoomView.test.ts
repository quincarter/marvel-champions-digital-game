import type { RoomView } from "../../../protocol/admin-protocol.js";
import type { AdminWorkerLike } from "../../../store/admin.store.js";
import "../../../elements.js";

const sent: unknown[] = [];

beforeEach(() => void (sent.length = 0));
afterEach(() => void vi.unstubAllGlobals());

const VIEW: RoomView = {
  page: "room",
  id: "r1",
  title: "Friday (ABC234)",
  subtitle: "In lobby",
  people: { caption: "People", empty: "", columns: [], rows: [] },
  peopleNote: "",
  facts: [],
  chat: null,
  access: { name: "Friday", locked: true, fallback: "Mara's room" },
};

async function page(view: RoomView) {
  const { startAdmin } = await import("../../../store/admin.store.js");
  const stop = startAdmin((): AdminWorkerLike => ({
    postMessage: (message) => void sent.push(message),
    onmessage: null,
    onerror: null,
    terminate: () => {},
  }));
  sent.length = 0;
  const element = document.createElement("mc-admin-room-view");
  element.view = view;
  document.body.append(element);
  await element.updateComplete;
  onTestFinished(() => {
    element.remove();
    stop();
  });
  return element;
}

describe("mc-admin-room-view", () => {
  it("sends a name or password change for this room", async () => {
    const element = await page(VIEW);
    const access = element.renderRoot.querySelector("mc-admin-room-access")!;
    expect(access).toMatchObject({ name: "Friday", locked: true });
    const detail = { password: null };
    access.dispatchEvent(new CustomEvent("mc-admin-room-change", { detail, bubbles: true, composed: true }));
    expect(sent).toEqual([{ type: "change-room", room: "r1", change: { password: null } }]);
  });

  it("shows nothing of names and passwords for a watch room, which has no code", async () => {
    const element = await page({ ...VIEW, access: null });
    expect(element.renderRoot.querySelector("mc-admin-room-access")).toBeNull();
  });
});
