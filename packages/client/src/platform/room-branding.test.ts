// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { clearRoomBranding, onRoomBranding, receiveRoomBranding, roomBranding } from "./room-branding.js";

const made: string[] = [];
const revoked: string[] = [];

vi.stubGlobal(
  "URL",
  Object.assign(URL, {
    createObjectURL: () => {
      const url = `blob:test/${made.length}`;
      made.push(url);
      return url;
    },
    revokeObjectURL: (url: string) => revoked.push(url),
  }),
);

afterEach(() => {
  clearRoomBranding();
  made.length = 0;
  revoked.length = 0;
});

const pictures = { name: "Own", logo: new Blob(["l"]), background: new Blob(["b"]) };

describe("the room branding on the page", () => {
  it("keeps the worker's pictures as object URLs and tells the listeners", () => {
    const heard = vi.fn();
    const off = onRoomBranding(heard);
    receiveRoomBranding({ kind: "room-branding", server: "https://rooms.example.com", pictures });
    expect(roomBranding()).toEqual({
      server: "https://rooms.example.com",
      name: "Own",
      logo: "blob:test/0",
      background: "blob:test/1",
    });
    expect(heard).toHaveBeenCalledOnce();
    off();
  });

  it("revokes the URLs it replaces and the ones it drops", () => {
    receiveRoomBranding({ kind: "room-branding", server: "https://a.example.com", pictures });
    receiveRoomBranding({
      kind: "room-branding",
      server: "https://a.example.com",
      pictures: { ...pictures, logo: null },
    });
    expect(revoked).toEqual(["blob:test/0", "blob:test/1"]);
    receiveRoomBranding({ kind: "room-branding", server: null, pictures: null });
    expect(roomBranding()).toBeNull();
    expect(revoked).toEqual(["blob:test/0", "blob:test/1", "blob:test/2"]);
  });

  it("says nothing when there was nothing to clear", () => {
    const heard = vi.fn();
    onRoomBranding(heard);
    clearRoomBranding();
    expect(heard).not.toHaveBeenCalled();
  });
});
