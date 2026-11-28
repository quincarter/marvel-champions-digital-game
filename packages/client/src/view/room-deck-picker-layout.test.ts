import { describe, expect, it } from "vitest";
import {
  DEFAULT_PICKER_VIEW,
  PICKER_VIEW_KEY,
  detailsPresentationOf,
  readPickerView,
  tileTitleOf,
  writePickerView,
} from "./room-deck-picker-layout.js";

const memory = (initial: Record<string, string> = {}) => {
  const data = new Map(Object.entries(initial));
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

describe("picker view preference", () => {
  it("defaults to the grid", () => {
    expect(DEFAULT_PICKER_VIEW).toBe("grid");
    expect(readPickerView(memory())).toBe("grid");
    expect(readPickerView(null)).toBe("grid");
  });
  it("remembers the list, and ignores anything it does not know", () => {
    const storage = memory();
    writePickerView("list", storage);
    expect(storage.getItem(PICKER_VIEW_KEY)).toBe("list");
    expect(readPickerView(storage)).toBe("list");
    expect(readPickerView(memory({ [PICKER_VIEW_KEY]: "cards" }))).toBe("grid");
  });
  it("survives storage that refuses", () => {
    const refusing = {
      getItem: () => {
        throw new Error("no");
      },
      setItem: () => {
        throw new Error("no");
      },
    };
    expect(readPickerView(refusing)).toBe("grid");
    expect(() => writePickerView("list", refusing)).not.toThrow();
  });
});

describe("details presentation", () => {
  it("slides out on a desktop and a landscape tablet, a sheet everywhere else", () => {
    expect(detailsPresentationOf("desktop")).toBe("slide");
    expect(detailsPresentationOf("tabletLandscape")).toBe("slide");
    expect(detailsPresentationOf("tabletPortrait")).toBe("sheet");
    expect(detailsPresentationOf("phone")).toBe("sheet");
    expect(detailsPresentationOf("phoneLandscape")).toBe("sheet");
  });
});

describe("tile title", () => {
  it("drops the aspect parenthetical a tile already shows", () => {
    expect(tileTitleOf("Spider-Man (Justice) — Core Set starter deck")).toBe("Spider-Man — Core Set starter deck");
    expect(tileTitleOf("Spider-Woman (Aggression & Justice) — starter")).toBe("Spider-Woman — starter");
    expect(tileTitleOf("Hawkeye (Leadership)")).toBe("Hawkeye");
  });
  it("keeps names with nothing else to say and parentheses that are not aspects", () => {
    expect(tileTitleOf("(Justice)")).toBe("(Justice)");
    expect(tileTitleOf("Iron Man (v2)")).toBe("Iron Man (v2)");
  });
});
