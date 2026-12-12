import { beforeEach, describe, expect, it, vi } from "vitest";
import { declinePassword, oncePasswordSettled, onPasswordDeclined, setPasswordWait } from "./room-password.js";

vi.mock("./room.js", () => ({ onRoomState: () => () => undefined }));
vi.mock("./live-watch.js", () => ({ onLiveStatus: () => () => undefined }));

const MINE = "https://mine.example";
const OTHER = "https://other.example";

beforeEach(() => {
  for (const who of ["room", "stream", "watch"] as const) setPasswordWait(who, null);
});

describe("the password question", () => {
  it("is settled once nothing waits for that server, whatever waits for another", () => {
    setPasswordWait("room", MINE);
    setPasswordWait("stream", MINE);
    setPasswordWait("watch", OTHER);
    const settled = vi.fn();
    oncePasswordSettled(MINE, settled);
    setPasswordWait("room", null);
    expect(settled).not.toHaveBeenCalled();
    setPasswordWait("stream", null);
    setPasswordWait("room", MINE);
    setPasswordWait("room", null);
    expect(settled).toHaveBeenCalledOnce();
  });

  it("is settled at once when the password was entered before its dialog was up", () => {
    const settled = vi.fn();
    oncePasswordSettled(MINE, settled);
    expect(settled).toHaveBeenCalledOnce();
  });

  it("is declined for everything that waits for that server", () => {
    const declined = vi.fn();
    const off = onPasswordDeclined(declined);
    setPasswordWait("stream", MINE);
    setPasswordWait("room", MINE);
    setPasswordWait("watch", OTHER);
    declinePassword(MINE);
    expect(declined.mock.calls).toEqual([[{ who: "room", server: MINE }], [{ who: "stream", server: MINE }]]);
    off();
  });
});
