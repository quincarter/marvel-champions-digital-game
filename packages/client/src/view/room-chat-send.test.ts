import { describe, expect, test } from "vitest";
import { chatSendBlock } from "./room-chat-send.js";

describe("chatSendBlock", () => {
  test("only a connected room takes a line; reconnecting and connecting are offline, an ended room is ended", () => {
    expect(chatSendBlock("connected")).toBeNull();
    expect(chatSendBlock("reconnecting")).toBe("offline");
    expect(chatSendBlock("connecting")).toBe("offline");
    expect(chatSendBlock("idle")).toBe("offline");
    expect(chatSendBlock("ended")).toBe("ended");
  });
});
