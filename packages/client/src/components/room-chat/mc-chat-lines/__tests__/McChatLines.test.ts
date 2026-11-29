// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "../mc-chat-lines.js";
import type { McChatLines } from "../McChatLines.js";
import type { ChatLinesModel } from "../mc-chat-lines.types.js";

afterEach(() => document.body.replaceChildren());

async function mount(model: ChatLinesModel): Promise<McChatLines> {
  const el = document.createElement("mc-chat-lines") as McChatLines;
  el.model = model;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-chat-lines", () => {
  it("says the empty words while nobody has spoken", async () => {
    const el = await mount({ lines: [], empty: "No messages yet", toEnd: 0 });
    expect(el.shadowRoot!.querySelector(".empty")!.textContent).toBe("No messages yet");
    expect(el.scroller!.getAttribute("data-key")).toBe("list:chat");
  });

  it("lists each line as who: text and marks mine in a heavier frame", async () => {
    const el = await mount({
      lines: [
        { id: "0", who: "Ava", text: "hi", mine: false },
        { id: "1", who: "Me", text: "yo", mine: true },
      ],
      empty: "",
      toEnd: 1,
    });
    const lines = [...el.shadowRoot!.querySelectorAll(".line")];
    expect(lines.map((l) => l.textContent!.trim())).toEqual(["Ava: hi", "Me: yo"]);
    expect(lines.map((l) => l.hasAttribute("data-mine"))).toEqual([false, true]);
  });

  it("takes the key it is given for its scroller", async () => {
    const el = await mount({ lines: [], empty: "", toEnd: 0 });
    el.listKey = "chat-list";
    await el.updateComplete;
    expect(el.scroller!.getAttribute("data-key")).toBe("chat-list");
  });

  it("is a labelled polite log that announces additions only, and a new remote line is added without redrawing the history", async () => {
    const history = [{ id: "0", who: "Ava", text: "hi", mine: false }];
    const el = await mount({ lines: history, empty: "", toEnd: 1, label: "Chat" });
    const log = el.scroller!;
    expect(log.getAttribute("role")).toBe("log");
    expect(log.getAttribute("aria-label")).toBe("Chat");
    expect(log.getAttribute("aria-live")).toBe("polite");
    expect(log.getAttribute("aria-relevant")).toBe("additions");
    const first = log.querySelector(".line")!;
    el.model = {
      lines: [...history, { id: "1", who: "Bo", text: "yo", mine: false }],
      empty: "",
      toEnd: 2,
      label: "Chat",
    };
    await el.updateComplete;
    const rows = [...log.querySelectorAll(".line")];
    // The same log element, the old line untouched, the new one the only addition.
    expect(el.scroller).toBe(log);
    expect(rows[0]).toBe(first);
    expect(rows.map((row) => row.textContent!.trim())).toEqual(["Ava: hi", "Bo: yo"]);
  });

  it("at capacity, the oldest line leaving keeps every other line's element and adds exactly one", async () => {
    const line = (n: number) => ({ id: String(n), who: "Ava", text: `line ${n}`, mine: false });
    const el = await mount({ lines: [line(1), line(2), line(3)], empty: "", toEnd: 1 });
    const [, two, three] = [...el.scroller!.querySelectorAll(".line")];
    el.model = { lines: [line(2), line(3), line(4)], empty: "", toEnd: 2 };
    await el.updateComplete;
    const rows = [...el.scroller!.querySelectorAll(".line")];
    expect(rows.slice(0, 2)).toEqual([two, three]);
    expect(rows.map((row) => row.textContent!.trim())).toEqual(["Ava: line 2", "Ava: line 3", "Ava: line 4"]);
  });
});
