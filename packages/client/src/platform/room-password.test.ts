import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  declinePassword,
  oncePasswordSettled,
  onPasswordDeclined,
  onPasswordWait,
  passwordWait,
  passwordWaitKey,
  passwordWaits,
  setPasswordWait,
  watchPasswordWait,
} from "./room-password.js";

vi.mock("./room.js", () => ({ onRoomState: () => () => undefined, answerRoomPassword: () => undefined }));
vi.mock("./live-watch.js", () => ({ onLiveStatus: () => () => undefined }));

const MINE = "https://mine.example";
const OTHER = "https://other.example";

beforeEach(() => {
  for (const who of ["room", "stream", "watch", "open"] as const) setPasswordWait(who, null);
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

  it("keeps a room's own password out of what a server password offers again, and out of what Cancel declines", () => {
    const declined = vi.fn();
    const off = onPasswordDeclined(declined);
    setPasswordWait("room", MINE, "ask");
    expect(passwordWait()).toBeNull();
    expect(watchPasswordWait()).toBeNull();
    expect(passwordWaits()).toEqual([{ who: "room", server: MINE, room: "ask" }]);
    declinePassword(MINE);
    expect(declined).not.toHaveBeenCalled();
    const settled = vi.fn();
    oncePasswordSettled(MINE, settled);
    expect(settled, "the server's password is not what waits").toHaveBeenCalledOnce();
    off();
  });

  it("is a new question when the room's password was refused", () => {
    const changed = vi.fn();
    const off = onPasswordWait(changed);
    setPasswordWait("room", MINE, "ask");
    setPasswordWait("room", MINE, "ask");
    setPasswordWait("room", MINE, "wrong");
    expect(changed).toHaveBeenCalledTimes(2);
    off();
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

describe("a room question's key (#1454)", () => {
  it("is one per room: a watch link and the room session on one server ask apart", () => {
    setPasswordWait("open", MINE, "ask", "LINKROOM");
    setPasswordWait("room", MINE, "ask", "SESSIONROOM");
    const [room, open] = passwordWaits();
    expect(room!.who).toBe("room");
    expect(passwordWaitKey(room!)).not.toBe(passwordWaitKey(open!));
  });

  it("is one per waiter even for the same room, as an answer goes only to the waiter the dialog opened for", () => {
    setPasswordWait("open", MINE, "ask", "LINKROOM");
    setPasswordWait("room", MINE, "ask", "LINKROOM");
    const [room, open] = passwordWaits();
    expect(passwordWaitKey(room!)).not.toBe(passwordWaitKey(open!));
  });

  it("is one for everyone who waits for the server's own password", () => {
    setPasswordWait("stream", MINE);
    setPasswordWait("room", MINE);
    const [room, stream] = passwordWaits();
    expect(passwordWaitKey(room!)).toBe(passwordWaitKey(stream!));
  });
});
