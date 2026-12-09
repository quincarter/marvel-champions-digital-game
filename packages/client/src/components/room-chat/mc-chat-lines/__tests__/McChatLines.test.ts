// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { HOLD_MS } from "@mc/ui/tap";
import "../mc-chat-lines.js";
import type { McChatLines } from "../McChatLines.js";
import type { ChatLinesModel } from "../mc-chat-lines.types.js";

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  delete (document as unknown as { execCommand?: unknown }).execCommand;
});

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

  describe("context menu", () => {
    const lines = [{ id: "0", who: "Ava", text: "hello there", mine: false }];
    const withCopy = (): ChatLinesModel => ({ lines, empty: "", toEnd: 0, copy: "Copy", cancel: "Cancel" });
    const menuOf = (el: McChatLines) =>
      el.shadowRoot!.querySelector("mc-context-menu") as HTMLElement & {
        model: { x: number; y: number; sheet?: boolean; items: { key: string; label: string }[] } | null;
        updateComplete: Promise<boolean>;
      };
    const rightClick = (el: McChatLines) => {
      const event = new MouseEvent("contextmenu", {
        bubbles: true,
        composed: true,
        cancelable: true,
        clientX: 30,
        clientY: 40,
      });
      el.shadowRoot!.querySelector(".line")!.dispatchEvent(event);
      return event;
    };

    it("opens an anchored menu with Copy on a right-click and cancels the browser's", async () => {
      vi.stubGlobal("matchMedia", () => ({ matches: false }));
      const el = await mount(withCopy());
      const event = rightClick(el);
      await el.updateComplete;
      expect(event.defaultPrevented).toBe(true);
      expect(menuOf(el).model).toMatchObject({ x: 30, y: 40, sheet: false, items: [{ key: "copy", label: "Copy" }] });
    });

    it("opens no menu without the label", async () => {
      const el = await mount({ lines, empty: "", toEnd: 0 });
      rightClick(el);
      await el.updateComplete;
      expect(menuOf(el).model).toBeNull();
    });

    it("Copy writes the line's text without the name, and closes the menu", async () => {
      const writeText = vi.fn(() => Promise.resolve());
      vi.stubGlobal("navigator", { clipboard: { writeText } });
      const el = await mount(withCopy());
      rightClick(el);
      await el.updateComplete;
      menuOf(el).dispatchEvent(
        new CustomEvent("mc-activate", { detail: { key: "copy" }, bubbles: true, composed: true }),
      );
      await el.updateComplete;
      expect(writeText).toHaveBeenCalledWith("hello there");
      expect(menuOf(el).model).toBeNull();
    });

    it("a dismissal copies nothing", async () => {
      const writeText = vi.fn(() => Promise.resolve());
      vi.stubGlobal("navigator", { clipboard: { writeText } });
      const el = await mount(withCopy());
      rightClick(el);
      await el.updateComplete;
      menuOf(el).dispatchEvent(
        new CustomEvent("mc-activate", { detail: { key: "outside" }, bubbles: true, composed: true }),
      );
      await el.updateComplete;
      expect(writeText).not.toHaveBeenCalled();
      expect(menuOf(el).model).toBeNull();
    });

    it("a touch hold on a line opens the sheet, and a scrolled column does not", async () => {
      vi.useFakeTimers();
      vi.stubGlobal("matchMedia", () => ({ matches: false }));
      const el = await mount(withCopy());
      const line = el.shadowRoot!.querySelector(".line")!;
      const down = (id: number) =>
        line.dispatchEvent(
          new PointerEvent("pointerdown", {
            bubbles: true,
            composed: true,
            pointerId: id,
            pointerType: "touch",
            button: 0,
            clientX: 20,
            clientY: 20,
          }),
        );
      down(1);
      vi.advanceTimersByTime(HOLD_MS + 10);
      await el.updateComplete;
      expect(menuOf(el).model).toMatchObject({ sheet: true });
      el.menu = null;
      await el.updateComplete;
      down(2);
      el.scroller!.scrollTop = 50;
      vi.advanceTimersByTime(HOLD_MS + 10);
      await el.updateComplete;
      expect(menuOf(el).model).toBeNull();
    });

    it("leaves the browser's menu alone when no menu would open (no label, or off a line)", async () => {
      const el = await mount({ lines, empty: "", toEnd: 0 });
      expect(rightClick(el).defaultPrevented).toBe(false);
      el.model = withCopy();
      await el.updateComplete;
      const off = new MouseEvent("contextmenu", { bubbles: true, composed: true, cancelable: true });
      el.scroller!.dispatchEvent(off);
      expect(off.defaultPrevented).toBe(false);
    });

    it("a held left mouse button does not open the menu", async () => {
      vi.useFakeTimers();
      const el = await mount(withCopy());
      el.shadowRoot!.querySelector(".line")!.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          composed: true,
          pointerId: 1,
          pointerType: "mouse",
          button: 0,
        }),
      );
      vi.advanceTimersByTime(HOLD_MS + 10);
      await el.updateComplete;
      expect(menuOf(el).model).toBeNull();
    });

    describe("Copy with a selection", () => {
      const two = [
        { id: "0", who: "Ava", text: "hello there", mine: false },
        { id: "1", who: "Bo", text: "general kenobi", mine: false },
      ];
      async function copyWith(
        text: string,
        ranges: (el: McChatLines) => { startContainer: Node; endContainer: Node }[],
      ) {
        const writeText = vi.fn(() => Promise.resolve());
        vi.stubGlobal("navigator", { clipboard: { writeText } });
        const el = await mount({ lines: two, empty: "", toEnd: 0, copy: "Copy" });
        vi.spyOn(window, "getSelection").mockReturnValue({
          toString: () => text,
          getComposedRanges: () => ranges(el),
        } as unknown as Selection);
        rightClick(el);
        await el.updateComplete;
        menuOf(el).dispatchEvent(
          new CustomEvent("mc-activate", { detail: { key: "copy" }, bubbles: true, composed: true }),
        );
        return writeText;
      }
      const textOf = (el: McChatLines, n: number) =>
        el.shadowRoot!.querySelectorAll(".line")[n]!.querySelector("span")!.firstChild!;

      it("copies a selection that lies inside the line", async () => {
        const write = await copyWith("there", (el) => [{ startContainer: textOf(el, 0), endContainer: textOf(el, 0) }]);
        expect(write).toHaveBeenCalledWith("there");
      });

      it("copies the line's text when the selection spans two lines", async () => {
        const write = await copyWith("there Bo: general", (el) => [
          { startContainer: textOf(el, 0), endContainer: textOf(el, 1) },
        ]);
        expect(write).toHaveBeenCalledWith("hello there");
      });
    });

    it("hands focus back to the real control that had it, through nested shadow roots", async () => {
      const host = document.createElement("div");
      const inner = host.attachShadow({ mode: "open" });
      const button = document.createElement("button");
      inner.append(button);
      document.body.append(host);
      button.focus();
      const el = await mount(withCopy());
      rightClick(el);
      await el.updateComplete;
      button.blur();
      const spy = vi.spyOn(button, "focus");
      menuOf(el).dispatchEvent(
        new CustomEvent("mc-activate", { detail: { key: "outside" }, bubbles: true, composed: true }),
      );
      expect(spy).toHaveBeenCalled();
    });

    it("keeps opening the menu after being moved (disconnect and reconnect)", async () => {
      const el = await mount(withCopy());
      el.remove();
      document.body.append(el);
      await el.updateComplete;
      expect(rightClick(el).defaultPrevented).toBe(true);
      await el.updateComplete;
      expect(menuOf(el).model).not.toBeNull();
    });

    describe("copy feedback and fallback", () => {
      const model = (): ChatLinesModel => ({ ...withCopy(), copied: "Copied", copyFailed: "Couldn't copy" });
      const status = (el: McChatLines) => el.shadowRoot!.querySelector(".status")!;
      async function press(el: McChatLines): Promise<void> {
        rightClick(el);
        await el.updateComplete;
        menuOf(el).dispatchEvent(
          new CustomEvent("mc-activate", { detail: { key: "copy" }, bubbles: true, composed: true }),
        );
        await vi.waitFor(() => expect(status(el).textContent).not.toBe(""));
        await el.updateComplete;
      }

      it("says Copied after a successful write, then goes quiet", async () => {
        vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn(() => Promise.resolve()) } });
        const el = await mount(model());
        await press(el);
        expect(status(el).textContent).toBe("Copied");
        expect(status(el).getAttribute("role")).toBe("status");
        expect(status(el).hasAttribute("data-show")).toBe(true);
        await vi.waitFor(() => expect(status(el).textContent).toBe(""), { timeout: 3000 });
      });

      it("falls back to execCommand when the write is rejected", async () => {
        vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn(() => Promise.reject(new Error("no"))) } });
        const exec = vi.fn(() => true);
        (document as unknown as { execCommand: unknown }).execCommand = exec;
        const el = await mount(model());
        await press(el);
        expect(exec).toHaveBeenCalledWith("copy");
        expect(status(el).textContent).toBe("Copied");
        expect(el.shadowRoot!.querySelector(".scratch")).toBeNull();
      });

      it("leaves focus where the player moved it while a slow write was pending", async () => {
        let settle!: () => void;
        vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn(() => new Promise<void>((r) => (settle = r))) } });
        const first = document.createElement("button");
        const other = document.createElement("input");
        document.body.append(first, other);
        first.focus();
        const el = await mount(model());
        rightClick(el);
        await el.updateComplete;
        menuOf(el).dispatchEvent(
          new CustomEvent("mc-activate", { detail: { key: "copy" }, bubbles: true, composed: true }),
        );
        // The player moves on before the clipboard answers.
        other.focus();
        settle();
        await vi.waitFor(() => expect(status(el).textContent).toBe("Copied"));
        expect(document.activeElement).toBe(other);
        first.remove();
        other.remove();
      });

      it("a slow refused write that falls back hands focus back to where the player moved it", async () => {
        let refuse!: () => void;
        vi.stubGlobal("navigator", {
          clipboard: { writeText: vi.fn(() => new Promise<void>((_, no) => (refuse = () => no(new Error("no"))))) },
        });
        (document as unknown as { execCommand: unknown }).execCommand = vi.fn(() => true);
        const first = document.createElement("button");
        const other = document.createElement("input");
        document.body.append(first, other);
        first.focus();
        const el = await mount(model());
        rightClick(el);
        await el.updateComplete;
        menuOf(el).dispatchEvent(
          new CustomEvent("mc-activate", { detail: { key: "copy" }, bubbles: true, composed: true }),
        );
        other.focus();
        refuse();
        await vi.waitFor(() => expect(status(el).textContent).toBe("Copied"));
        expect(document.activeElement).toBe(other);
        first.remove();
        other.remove();
      });

      it("an older copy that settles last does not overwrite the newer copy's answer", async () => {
        const answers: { ok: () => void; no: () => void }[] = [];
        vi.stubGlobal("navigator", {
          clipboard: {
            writeText: vi.fn(
              () => new Promise<void>((ok, no) => answers.push({ ok: () => ok(), no: () => no(new Error("no")) })),
            ),
          },
        });
        (document as unknown as { execCommand: unknown }).execCommand = vi.fn(() => false);
        const el = await mount(model());
        const copy = async (): Promise<void> => {
          rightClick(el);
          await el.updateComplete;
          menuOf(el).dispatchEvent(
            new CustomEvent("mc-activate", { detail: { key: "copy" }, bubbles: true, composed: true }),
          );
        };
        await copy();
        await copy();
        answers[1]!.ok();
        await vi.waitFor(() => expect(status(el).textContent).toBe("Copied"));
        answers[0]!.no();
        await new Promise((r) => setTimeout(r, 80));
        await el.updateComplete;
        expect(status(el).textContent).toBe("Copied");
      });

      it("an older copy refused after a newer one copied runs no fallback, so the clipboard keeps the newer text", async () => {
        const answers: { ok: () => void; no: () => void }[] = [];
        const writeText = vi.fn(
          (_: string) => new Promise<void>((ok, no) => answers.push({ ok: () => ok(), no: () => no(new Error("no")) })),
        );
        vi.stubGlobal("navigator", { clipboard: { writeText } });
        const exec = vi.fn(() => true);
        (document as unknown as { execCommand: unknown }).execCommand = exec;
        const el = await mount({
          ...model(),
          lines: [
            { id: "0", who: "Ava", text: "first message", mine: false },
            { id: "1", who: "Ben", text: "second message", mine: false },
          ],
        });
        const copyLine = async (index: number): Promise<void> => {
          const line = el.shadowRoot!.querySelectorAll(".line")[index]!;
          line.dispatchEvent(
            new PointerEvent("pointerdown", { bubbles: true, composed: true, clientX: 5, clientY: 5 }),
          );
          line.dispatchEvent(
            new MouseEvent("contextmenu", { bubbles: true, composed: true, cancelable: true, clientX: 5, clientY: 5 }),
          );
          await el.updateComplete;
          menuOf(el).dispatchEvent(
            new CustomEvent("mc-activate", { detail: { key: "copy" }, bubbles: true, composed: true }),
          );
        };
        await copyLine(0);
        await copyLine(1);
        expect(writeText.mock.calls.map((call) => call[0])).toEqual(["first message", "second message"]);
        answers[1]!.ok();
        await vi.waitFor(() => expect(status(el).textContent).toBe("Copied"));
        answers[0]!.no();
        await new Promise((r) => setTimeout(r, 80));
        expect(exec).not.toHaveBeenCalled();
        expect(el.shadowRoot!.querySelector(".scratch")).toBeNull();
        expect(status(el).textContent).toBe("Copied");
      });

      it("a shown status is cleared when the chat closes, so it is not stuck there when put back", async () => {
        vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn(() => Promise.resolve()) } });
        const el = await mount(model());
        await press(el);
        expect(status(el).textContent).toBe("Copied");
        el.remove();
        document.body.append(el);
        await el.updateComplete;
        expect(status(el).textContent).toBe("");
      });

      it("a copy still pending when the chat closes says nothing and sets no timer", async () => {
        let settle!: () => void;
        vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn(() => new Promise<void>((r) => (settle = r))) } });
        const el = await mount(model());
        rightClick(el);
        await el.updateComplete;
        menuOf(el).dispatchEvent(
          new CustomEvent("mc-activate", { detail: { key: "copy" }, bubbles: true, composed: true }),
        );
        el.remove();
        const timers = vi.spyOn(globalThis, "setTimeout");
        settle();
        await new Promise((r) => queueMicrotask(() => r(undefined)));
        await Promise.resolve();
        expect(timers).not.toHaveBeenCalled();
        timers.mockRestore();
        expect(el.status).toBe("");
      });

      it("falls back when there is no clipboard API, and says it failed only when both fail", async () => {
        vi.stubGlobal("navigator", {});
        const exec = vi.fn(() => false);
        (document as unknown as { execCommand: unknown }).execCommand = exec;
        const el = await mount(model());
        await press(el);
        expect(exec).toHaveBeenCalledWith("copy");
        expect(status(el).textContent).toBe("Couldn't copy");
      });
    });

    it("writes the text taken when the menu opened, not a later selection", async () => {
      const writeText = vi.fn(() => Promise.resolve());
      vi.stubGlobal("navigator", { clipboard: { writeText } });
      const el = await mount(withCopy());
      vi.spyOn(window, "getSelection").mockReturnValue({ toString: () => "" } as unknown as Selection);
      rightClick(el);
      await el.updateComplete;
      vi.spyOn(window, "getSelection").mockReturnValue({
        toString: () => "late",
        getComposedRanges: () => [
          {
            startContainer: el.shadowRoot!.querySelector(".line span")!.firstChild!,
            endContainer: el.shadowRoot!.querySelector(".line span")!.firstChild!,
          },
        ],
      } as unknown as Selection);
      menuOf(el).dispatchEvent(
        new CustomEvent("mc-activate", { detail: { key: "copy" }, bubbles: true, composed: true }),
      );
      expect(writeText).toHaveBeenCalledWith("hello there");
    });
  });
});
