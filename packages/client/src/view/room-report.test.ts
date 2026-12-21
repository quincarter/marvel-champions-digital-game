import { describe, expect, it } from "vitest";
import { codeSpan, roomReportUrl } from "./room-report.js";

describe("Report a Live now room (#1598)", () => {
  it("opens a new issue on the game's repository filled in with what the listing shows", () => {
    const url = new URL(
      roomReportUrl(
        {
          code: "ABCDEF",
          host: "Peter",
          hostId: "h".repeat(20),
          scenario: "Rhino",
          mode: "strict",
          seatsTaken: 1,
          seatsTotal: 2,
          started: false,
          updatedAt: 1,
        },
        new Date(Date.UTC(2026, 11, 20)),
      ),
    );
    expect(url.origin + url.pathname).toBe("https://github.com/quincarter/marvel-champions-digital-game/issues/new");
    expect(url.searchParams.get("title")).toBe("Room report: ABCDEF");
    const body = url.searchParams.get("body") ?? "";
    for (const line of [
      "Room code: ABCDEF",
      "Host: ` Peter `",
      `Host id: ${"h".repeat(20)}`,
      "Scenario: ` Rhino `",
      "Server: official",
    ])
      expect(body).toContain(line);
  });

  it("puts the names a player chose in code spans, so an @name pings nobody", () => {
    const url = new URL(
      roomReportUrl({
        code: "ABCDEF",
        host: "@quincarter",
        name: "hi @everyone `x`\nmore",
        scenario: "@team",
        mode: "strict",
        seatsTaken: 1,
        seatsTotal: 2,
        started: false,
        updatedAt: 1,
      }),
    );
    const body = url.searchParams.get("body") ?? "";
    expect(body).toContain("Host: `` @quincarter ``".replace("`` @quincarter ``", "` @quincarter `"));
    expect(body).toContain("Room name: `` hi @everyone `x` more ``");
    expect(body).toContain("Scenario: ` @team `");
  });

  it("says official: a self-hosted server's room is never reported here", () => {
    const url = new URL(
      roomReportUrl({
        code: "ABCDEF",
        host: "P",
        mode: "strict",
        seatsTaken: 1,
        seatsTotal: 2,
        started: false,
        updatedAt: 1,
        server: "official",
      }),
    );
    expect(url.searchParams.get("body")).toContain("Server: official");
  });

  it("fences a name longer than any run of backticks in it", () => {
    expect(codeSpan("a``b")).toBe("``` a``b ```");
    expect(codeSpan("plain")).toBe("` plain `");
  });
});
