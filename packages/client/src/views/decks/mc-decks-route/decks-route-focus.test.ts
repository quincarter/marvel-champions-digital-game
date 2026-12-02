// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { decksFocusHandlers, type DecksFocusHooks } from "./decks-route-focus.js";

vi.mock("../../../scenes/board/input.js", () => ({ currentKeyboardHand: () => "right" }));

function setup(over: { wide?: boolean; tab?: string; paneCard?: boolean; importOpen?: boolean; cardBack?: boolean }) {
  const scroller = { clientHeight: 400, scrollBy: vi.fn(), scrollTo: vi.fn() };
  const st = {
    activeTab: over.tab ?? "decks",
    paneCard: over.paneCard ? {} : null,
    importExportOpen: over.importOpen ? "paste" : null,
  };
  const actions = { setTab: vi.fn(), setPaneTab: vi.fn(), closePaneCard: vi.fn() };
  const activateKey = vi.fn();
  const rebuild = vi.fn();
  const hooks = {
    host: { runningKeys: () => [], getScene: () => null },
    page: () => ({ section: () => ({ scroller, grid: scroller }) }),
    st: () => st,
    build: () => ({ wide: over.wide ?? false }),
    actions: () => actions,
    stops: () => new Map(),
    rebuild,
    activateKey,
    hasStop: (key: string) => key === "card-back" && over.cardBack === true,
  } as unknown as DecksFocusHooks;
  return { handlers: decksFocusHandlers(["a"], hooks), st, actions, activateKey, rebuild, scroller };
}

afterEach(() => document.body.replaceChildren());

describe("decksFocusHandlers", () => {
  it("B leaves the pane card first, then the open Paste box, then the screen", () => {
    const a = setup({ paneCard: true, cardBack: true, importOpen: true });
    a.handlers.onCancel?.();
    expect(a.actions.closePaneCard).toHaveBeenCalledWith(true);
    expect(a.activateKey).not.toHaveBeenCalled();
    const b = setup({ importOpen: true });
    b.handlers.onCancel?.();
    expect(b.st.importExportOpen).toBeNull();
    expect(b.rebuild).toHaveBeenCalled();
    expect(b.activateKey).not.toHaveBeenCalled();
    const c = setup({});
    c.handlers.onCancel?.();
    expect(c.activateKey).toHaveBeenCalledWith("back");
  });

  it("LB / RB step the tabs on a narrow screen and page the list on three panes", () => {
    const narrow = setup({ wide: false, tab: "decks" });
    narrow.handlers.onTab?.(1);
    expect(narrow.actions.setTab).toHaveBeenCalledWith("cards");
    narrow.handlers.onTab?.(-1);
    expect(narrow.actions.setTab).toHaveBeenCalledTimes(1);
    const wide = setup({ wide: true });
    wide.handlers.onTab?.(1);
    expect(wide.actions.setTab).not.toHaveBeenCalled();
    expect(wide.scroller.scrollBy).toHaveBeenCalledWith({ top: 340 });
  });

  it("LT / RT switch the stats pane's two tabs", () => {
    const s = setup({});
    s.handlers.onTrigger?.("lt");
    s.handlers.onTrigger?.("rt");
    expect(s.actions.setPaneTab.mock.calls).toEqual([["deck"], ["games"]]);
  });

  it("the right stick scrolls the list, and not while a field has the caret", () => {
    const s = setup({});
    s.handlers.onScroll?.(0, 30, 16);
    expect(s.scroller.scrollBy).toHaveBeenCalledWith({ top: 30 });
    const input = document.createElement("input");
    document.body.append(input);
    input.focus();
    s.handlers.onScroll?.(0, 30, 16);
    expect(s.scroller.scrollBy).toHaveBeenCalledTimes(1);
  });
});
