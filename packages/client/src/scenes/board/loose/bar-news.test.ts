import { describe, expect, it } from "vitest";
import { NO_ROOM, type RoomState } from "../../../live/room-state.js";
import { CHAT_NOTICE_MS } from "../../../view/loose-online.js";
import { unreadChatCount } from "../../../view/room-chat-unread.js";
import { promptViewOf, type RoomPrompt } from "../../../view/room-prompts.js";
import { emptyLog } from "../../../view/log-lines.js";
import { shownLines } from "../../../view/log-words.js";
import { roomViewOf } from "../../../view/board-layout-options.js";
import { issueReportText, type ReportInput } from "../../../view/issue-report.js";
import { withRoomLine } from "../../../view/loose-online.js";
import { BarNews, fileRoomLine } from "./bar-news.js";
import { roomLobbyFixture } from "../../../view/room-lobby-fixture.js";

const room = (chatLive: number, chat: unknown[] = []): RoomState =>
  ({ ...NO_ROOM, roomId: "r", chat, chatLive }) as unknown as RoomState;
const said = (live: number) => ({
  from: "p2",
  name: "Cal",
  text: `line ${live}`,
  at: live,
  mine: false,
  seq: live,
  live,
});
const request: RoomPrompt = { kind: "request", id: "a", name: "Ben", what: "undo", note: "" };
const waiting: RoomPrompt = { kind: "answer", what: "undo", status: "waiting" };

const draw = (news: BarNews, prompt: RoomPrompt | null, now: number, pressed: string[] = []) =>
  news.notice({
    prompt: prompt ? promptViewOf([prompt]) : null,
    readyCheck: false,
    now,
    press: (index) => pressed.push(`prompt ${index}`),
    openChat: () => pressed.push("chat"),
  });

describe("the strip's news", () => {
  it("starts a chat line's time when it shows, not while a question is in front of it", () => {
    const news = new BarNews();
    expect(news.heard(room(0), room(1, [said(1)]))).toBe(true);
    expect(draw(news, request, 0)?.key).toBe("request:a");
    expect(draw(news, null, 60_000)?.key).toBe("chat:1");
    expect(news.expiresIn(60_000)).toBe(CHAT_NOTICE_MS);
    expect(draw(news, null, 60_000 + CHAT_NOTICE_MS)).toBeNull();
    expect(news.chatKey(60_000 + CHAT_NOTICE_MS)).toBe("");
  });

  it("lets a line that asks nothing give way to chat, leave, and go to the log once", () => {
    const news = new BarNews();
    news.heard(room(0), room(1, [said(1)]));
    expect(draw(news, waiting, 0)?.key).toBe("chat:1");
    expect(news.takeLogLine()?.id).toBe("room:1");
    expect(draw(news, waiting, CHAT_NOTICE_MS)?.key).toBe("answer:undo:waiting");
    expect(news.takeLogLine()).toBeNull();
    expect(draw(news, waiting, CHAT_NOTICE_MS * 2)).toBeNull();
    expect(draw(news, request, CHAT_NOTICE_MS * 3)?.asks).toBe(true);
    expect(news.asking).toBe("request:a");
  });

  it("counts and tells nothing that was read in the popped-out chat", () => {
    const news = new BarNews();
    news.heard(room(0), room(1, [said(1)]));
    expect(news.heard(room(1), room(2, [said(1), said(2)]), true)).toBe(false);
    expect(unreadChatCount([said(1), said(2)] as never)).toBe(0);
    expect(draw(news, null, 0)).toBeNull();
  });

  it("presses its own buttons itself and leaves a question's to the room", () => {
    const news = new BarNews();
    const pressed: string[] = [];
    news.heard(room(0), room(1, [said(1)]));
    draw(news, null, 0, pressed);
    news.ownAction(0)?.();
    expect(pressed).toEqual(["chat"]);
    draw(news, request, 0, pressed);
    expect(news.ownAction(0)).toBeNull();
  });

  it("starts a new board with nothing to tell and nowhere to go back to", () => {
    const news = new BarNews();
    news.heard(room(0), room(1, [said(1)]));
    draw(news, request, 0);
    news.entered({ kind: "handSort" });
    news.reset();
    expect(draw(news, null, 0)).toBeNull();
    expect(news.focusFor({ kind: "prompt", index: 0 }, 0)).toBeNull();
  });
});

const drawList = (news: BarNews, prompts: readonly RoomPrompt[], now: number) =>
  news.notice({
    prompt: promptViewOf(prompts),
    readyCheck: false,
    now,
    press: () => {},
    openChat: () => {},
  });

describe("an answer to my request", () => {
  const declined: RoomPrompt = { kind: "answer", what: "undo", status: "declined" };
  const left: RoomPrompt = {
    kind: "host",
    host: { kind: "vacant", text: "The host left.", detail: null, claim: { slot: "s", gen: 1 }, decline: null },
  } as never;

  it("is told once, however many questions come in front of it", () => {
    const news = new BarNews();
    drawList(news, [declined], 0);
    expect(news.takeLogLine()).not.toBeNull();
    drawList(news, [left, declined], 100);
    drawList(news, [declined], 200);
    expect(news.takeLogLine()).toBeNull();
    // Gone behind the question, then back: a new one, told again.
    drawList(news, [left], 300);
    drawList(news, [declined], 400);
    expect(news.takeLogLine()).not.toBeNull();
  });

  it("is dismissed once when its time is up", () => {
    const news = new BarNews();
    drawList(news, [declined], 0);
    expect(news.takeExpired()).toBeNull();
    drawList(news, [declined], CHAT_NOTICE_MS);
    expect(news.takeExpired()).toBe("dismiss");
    drawList(news, [declined], CHAT_NOTICE_MS + 100);
    expect(news.takeExpired()).toBeNull();
  });

  it("is passed over while still waiting, so the host leaving is told", () => {
    const news = new BarNews();
    const lobby = roomLobbyFixture("guest", "decks");
    const guest: RoomState = {
      ...lobby,
      started: true,
      seats: lobby.seats.map((seat, i) => ({ ...seat, player: `p${i + 1}` as never })),
      myRequest: { what: "undo", status: "waiting" } as never,
    };
    const view = () =>
      roomViewOf({
        room: guest,
        game: null,
        replay: false,
        waiting: new Set(),
        hostPrompt: { kind: "vacant", text: "The host left.", detail: null, claim: null, decline: null } as never,
        passedOver: news.passedOver(guest),
      }).prompt;
    drawList(news, [view()!.prompt], 0);
    drawList(news, [view()!.prompt], CHAT_NOTICE_MS);
    expect(news.takeExpired()).toBe("passOver");
    expect(view()?.prompt.kind).toBe("host");
    expect(news.passedOver({ myRequest: null })).toBeNull();
  });

  it("goes to the log the table shows, in the reader's language and out of a bug report", () => {
    const news = new BarNews();
    drawList(news, [declined], 0);
    const held = emptyLog();
    let log = emptyLog();
    const session = { gameLog: held };
    fileRoomLine(
      news.takeLogLine(),
      { add: (l) => void (log = withRoomLine(log, l.id, l.words)), shown: () => held },
      session,
    );
    expect(log.lines).toHaveLength(1);
    // The villain phase is not through yet: Pause and the report read what the table shows.
    expect(session.gameLog).toBe(held);
    const lines = shownLines(log);
    expect(lines[0]).toMatchObject({ ref: "ROOM", room: true });
    expect(lines[0]!.text.length).toBeGreaterThan(0);
    const report = issueReportText({
      environment: {
        version: "v",
        platform: "web",
        formFactor: "desktop",
        viewport: { width: 1, height: 1 },
        cardLanguage: "en",
        screens: [],
        userAgent: "u",
        at: "now",
      },
      game: { seed: 1, round: 1, step: null, lines, config: {}, commands: [] },
      snapshot: {},
    } as unknown as ReportInput);
    expect(report).toContain("(empty)");
    expect(report).not.toContain(lines[0]!.text);
  });
});

it("swallows a key press where focus comes back to from an answered question, and nowhere else", () => {
  const news = new BarNews();
  const card = { kind: "card" as const, instanceId: "i1" as never };
  draw(news, request, 0);
  news.entered(card);
  draw(news, null, 1000);
  expect(news.focusFor({ kind: "prompt", index: 0 }, 1000)).toEqual(card);
  expect(news.swallows(card, 1200)).toBe(true);
  expect(news.swallows({ kind: "handSort" }, 1200)).toBe(false);
  expect(news.swallows(card, 1450)).toBe(false);
  const endTurn = { kind: "basic" as const, action: "endTurn" as const };
  draw(news, request, 2000);
  news.entered(endTurn);
  draw(news, null, 3000);
  news.focusFor({ kind: "prompt", index: 0 }, 3000);
  expect(news.swallows(endTurn, 3200)).toBe(true);
});
