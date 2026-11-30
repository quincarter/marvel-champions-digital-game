import { describe, expect, it } from "vitest";
import { applyAudioSession, audioSessionTypeFor } from "./ios-audio-session.js";

describe("iOS audio session (#1085)", () => {
  it("plays over the silent switch while the sound is on, and goes back to ambient when it is off", () => {
    expect(audioSessionTypeFor(true)).toBe("playback");
    expect(audioSessionTypeFor(false)).toBe("ambient");
  });

  it("sets the session's type, and follows the setting when it changes", () => {
    const session = { type: "auto" };
    applyAudioSession(true, session);
    expect(session.type).toBe("playback");
    applyAudioSession(false, session);
    expect(session.type).toBe("ambient");
  });

  it("does nothing in a browser without an audio session", () => {
    expect(() => applyAudioSession(true, undefined)).not.toThrow();
  });

  it("leaves the sound as it was if the browser refuses the type", () => {
    const session = {
      get type(): string {
        return "auto";
      },
      set type(_value: string) {
        throw new TypeError("unsupported");
      },
    };
    expect(() => applyAudioSession(true, session)).not.toThrow();
  });
});
