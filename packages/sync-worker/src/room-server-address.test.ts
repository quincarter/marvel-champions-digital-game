import { normalizeRoomServer } from "./room-server-address.js";

describe("normalizeRoomServer", () => {
  it("adds https, keeps a path, drops trailing slashes", () => {
    expect(normalizeRoomServer(" rooms.example.com ")).toBe("https://rooms.example.com");
    expect(normalizeRoomServer("https://rooms.example.com/mc/")).toBe("https://rooms.example.com/mc");
    expect(normalizeRoomServer("http://192.168.1.20:8787")).toBe("http://192.168.1.20:8787");
  });

  it("refuses what is not a server address", () => {
    for (const bad of [
      "",
      "   ",
      "ftp://x.com",
      "https://a b.com",
      "https://u:p@x.com",
      "https://x.com/?a=1",
      "https://x.com/#h",
      "javascript:alert(1)",
    ]) {
      expect(normalizeRoomServer(bad), bad).toBeNull();
    }
  });
});
