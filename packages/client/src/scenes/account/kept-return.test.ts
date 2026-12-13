import { describe, expect, it } from "vitest";
import { SCENES } from "../keys.js";
import { forgetReturn, openedFrom } from "./kept-return.js";

function tabStorage(): Storage {
  const kept = new Map<string, string>();
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  } as unknown as Storage;
}

const join = { from: SCENES.online, backData: { join: "ABC234", joinServer: "https://rooms.example.com" } };

describe("Account after a sign-in that left the page", () => {
  it("goes back to the room that was being joined, until Back is pressed", () => {
    const storage = tabStorage();
    expect(openedFrom({}, storage), "a first visit by address").toEqual({});
    expect(openedFrom(join, storage)).toBe(join);
    expect(openedFrom({}, storage)).toEqual(join);
    expect(openedFrom({}, storage), "a second try at signing in").toEqual(join);
    forgetReturn(storage);
    expect(openedFrom({}, storage)).toEqual({});
  });

  it("forgets the room once Account is opened from somewhere else", () => {
    const storage = tabStorage();
    openedFrom(join, storage);
    openedFrom({ from: SCENES.title }, storage);
    expect(openedFrom({}, storage)).toEqual({});
  });

  it("does without storage, and with something else in it", () => {
    const none = { getItem: () => null, setItem: () => fail(), removeItem: () => fail() } as unknown as Storage;
    expect(openedFrom(join, none)).toBe(join);
    expect(() => forgetReturn(none)).not.toThrow();
    const storage = tabStorage();
    for (const odd of ["{", "5", '{"join":5}', '{"join":"ABC234"}']) {
      storage.setItem("mc-account-return", odd);
      expect(openedFrom({}, storage)).toEqual({});
    }
  });
});

it("opens and leaves Account in a browser that blocks storage", () => {
  const had = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    get: () => {
      throw new DOMException("blocked", "SecurityError");
    },
  });
  try {
    expect(openedFrom({})).toEqual({});
    expect(openedFrom(join)).toBe(join);
    expect(() => forgetReturn()).not.toThrow();
  } finally {
    if (had) Object.defineProperty(globalThis, "sessionStorage", had);
    else Reflect.deleteProperty(globalThis, "sessionStorage");
  }
});

function fail(): never {
  throw new DOMException("full", "QuotaExceededError");
}
