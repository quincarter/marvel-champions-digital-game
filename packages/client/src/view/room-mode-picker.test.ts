import { describe, expect, it } from "vitest";
import { en } from "../i18n/en.js";
import { es } from "../i18n/es.js";
import {
  ROOM_MODES,
  ROOM_MODE_COPY,
  modeInFocus,
} from "./room-mode-picker.js";

describe("modes", () => {
  it("shows what is under the pointer, else the pick", () => {
    expect(modeInFocus("epic", null)).toBe("epic");
    expect(modeInFocus("epic", "competitive")).toBe("competitive");
  });

  it("has every line of copy in English and Spanish", () => {
    for (const id of ROOM_MODES) {
      const copy = ROOM_MODE_COPY[id];
      for (const key of [copy.title, copy.tagline, ...copy.facts.flatMap((f) => [f.label, f.text])]) {
        expect(en[key], key).toBeTruthy();
        expect(es[key], key).toBeTruthy();
      }
    }
  });
});
