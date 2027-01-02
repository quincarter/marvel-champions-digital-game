import { describe, expect, it } from "vitest";
import { firstStopOf } from "./settings-compose.js";

const part = (id: string, download: boolean) => ({
  id,
  download: download ? { label: "d", disabled: true, reason: "" } : null,
  remove: null,
});
const item = (parts: unknown[], progress: object | null) =>
  ({ row: { kind: "media", media: { parts, progress } } }) as never;

describe("firstStopOf for the media row", () => {
  it("names Cancel only while a download runs, else a stop that is drawn", () => {
    expect(firstStopOf(item([part("music", true)], { cancelLabel: "Cancel" }), "media")).toBe("row:media:cancel");
    // A bar that can't be cancelled draws no Cancel.
    expect(firstStopOf(item([part("music", true)], { cancelLabel: "" }), "media")).toBe("row:media:music:download");
    expect(firstStopOf(item([part("music", true)], null), "media")).toBe("row:media:music:download");
    expect(firstStopOf(item([part("music", false)], null), "media")).toBe("row:media");
  });
});

describe("firstStopOf for the table layout", () => {
  it("names the tile of the layout in use, so opening Settings on the row puts the focus ring on it", () => {
    const layouts = {
      row: {
        kind: "layouts",
        choices: [
          { id: "a", selected: false },
          { id: "b", selected: true },
        ],
      },
    };
    expect(firstStopOf(layouts as never, "table-layout")).toBe("row:table-layout:b");
  });
});
