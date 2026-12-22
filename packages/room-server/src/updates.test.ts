import {
  IMAGE_READY_MS,
  isNewer,
  isRelease,
  LATEST_RELEASE_URL,
  RETRY_MS,
  UPDATE_CHECK_MS,
  UpdateCheck,
} from "./updates.js";

const START = Date.UTC(2026, 11, 22);
const release = (tag_name: string, over: object = {}) =>
  Response.json({ tag_name, draft: false, prerelease: false, published_at: "2026-12-01T00:00:00Z", ...over });

beforeEach(() => void vi.useFakeTimers({ now: START }));
afterEach(() => void vi.useRealTimers());

function check(version: string, answer: () => Response | Promise<Response>) {
  const state = { answer };
  const ask = vi.fn<typeof fetch>(async () => state.answer());
  const updates = new UpdateCheck({ version, fetch: ask });
  onTestFinished(() => updates.turn(false));
  const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  return { state, ask, updates, pass };
}

it.each([
  ["1.10.0", "1.9.0", true],
  ["2.0.0", "1.99.99", true],
  ["1.9.1", "1.9.0", true],
  ["1.9.0", "1.9.0", false],
  ["1.9.0", "1.10.0", false],
  ["1.9.9", "2.0.0", false],
])("%s newer than %s: %s", (version, than, newer) => expect(isNewer(version, than)).toBe(newer));

it("counts only full releases as releases", () => {
  expect(["1.9.0", "v1.9.0"].map(isRelease)).toEqual([true, true]);
  expect(["dev", "1.9.0-dev", "1.9", "", "1.9.0.1"].map(isRelease)).toEqual([false, false, false, false, false]);
});

describe("looking for a newer release", () => {
  it("asks at the start and every 12 hours, and names the newer one with its page", async () => {
    const { state, ask, updates, pass } = check("1.9.0", () => release("v1.9.0"));
    updates.turn(true);
    await pass(0);
    expect(ask.mock.calls.map(([url]) => url)).toEqual([LATEST_RELEASE_URL]);
    expect(updates.newer).toBeNull();
    state.answer = () => release("v1.10.0");
    await pass(UPDATE_CHECK_MS - 1);
    expect(ask).toHaveBeenCalledTimes(1);
    await pass(1);
    expect(ask).toHaveBeenCalledTimes(2);
    expect(updates.newer).toEqual({
      version: "1.10.0",
      url: "https://github.com/quincarter/marvel-champions-digital-game/releases/tag/v1.10.0",
    });
  });

  it.each(["dev", "1.9.0-dev"])("never asks for a server that is not a release (%s)", async (version) => {
    const { ask, updates, pass } = check(version, () => release("v9.0.0"));
    updates.turn(true);
    await pass(UPDATE_CHECK_MS * 3);
    expect(ask).not.toHaveBeenCalled();
    expect(updates.newer).toBeNull();
  });

  it("says nothing with no internet, keeps what it knew, and asks again, ever less often", async () => {
    const said = (["log", "warn", "error"] as const).map((way) => vi.spyOn(console, way).mockImplementation(() => {}));
    onTestFinished(() => void said.forEach((spy) => spy.mockRestore()));
    const { state, ask, updates, pass } = check("1.9.0", () => release("v1.10.0"));
    updates.turn(true);
    await pass(0);
    const failures = [
      () => Promise.reject(new TypeError("fetch failed")),
      () => new Response("rate limited", { status: 403 }),
      () => new Response("<html>a hotel's sign-in page</html>"),
    ];
    state.answer = failures[0]!;
    await pass(UPDATE_CHECK_MS);
    for (const [i, failure] of failures.entries()) {
      state.answer = failure;
      const asked = ask.mock.calls.length;
      await pass(RETRY_MS * 2 ** i - 1);
      expect(ask).toHaveBeenCalledTimes(asked);
      await pass(1);
      expect(ask).toHaveBeenCalledTimes(asked + 1);
      expect(updates.newer?.version).toBe("1.10.0");
    }
    // Never longer apart than usual.
    await pass(UPDATE_CHECK_MS * 20);
    const asked = ask.mock.calls.length;
    await pass(UPDATE_CHECK_MS);
    expect(ask).toHaveBeenCalledTimes(asked + 1);
    for (const spy of said) expect(spy).not.toHaveBeenCalled();
  });

  it("names the newer one minutes after a start before the network was up, then waits 12 hours again", async () => {
    const { state, ask, updates, pass } = check("1.9.0", () => Promise.reject(new TypeError("fetch failed")));
    updates.turn(true);
    await pass(0);
    state.answer = () => release("v1.10.0");
    await pass(RETRY_MS);
    expect(updates.newer?.version).toBe("1.10.0");
    await pass(UPDATE_CHECK_MS - 1);
    expect(ask).toHaveBeenCalledTimes(2);
    await pass(1);
    expect(ask).toHaveBeenCalledTimes(3);
  });

  it.each([["null", () => Response.json(null)] as const, ["another kind of tag", () => release("nightly")] as const])(
    "takes nothing from an answer that names no release (%s)",
    async (_what, answer) => {
      const { updates, pass } = check("1.9.0", answer);
      updates.turn(true);
      await pass(0);
      expect(updates.newer).toBeNull();
    },
  );

  it("gives up on an answer that never comes, and asks again", async () => {
    const { ask, updates, pass } = check("1.9.0", () => release("v1.10.0"));
    ask.mockImplementationOnce(
      (_url, init) =>
        new Promise((_, reject) => init!.signal!.addEventListener("abort", () => reject(init!.signal!.reason))),
    );
    // Node's own timeout signal does not run on the test's clock.
    vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
      const late = new AbortController();
      setTimeout(() => late.abort(), ms);
      return late.signal;
    });
    onTestFinished(() => void vi.restoreAllMocks());
    updates.turn(true);
    await pass(RETRY_MS);
    expect(ask).toHaveBeenCalledTimes(1);
    await pass(60_000);
    expect(updates.newer?.version).toBe("1.10.0");
  });

  it.each([
    ["a pre-release", { prerelease: true }],
    ["a draft", { draft: true }],
  ])("does not name %s", async (_what, over) => {
    const { updates, pass } = check("1.9.0", () => release("v1.10.0", over));
    updates.turn(true);
    await pass(0);
    expect(updates.newer).toBeNull();
  });

  it("holds back one whose image may not be there yet, and names it once the hour is up", async () => {
    const published_at = new Date(START - IMAGE_READY_MS / 2).toISOString();
    const { updates, pass } = check("1.9.0", () => release("v1.10.0", { published_at }));
    updates.turn(true);
    await pass(IMAGE_READY_MS / 2 - 1);
    expect(updates.newer).toBeNull();
    await pass(1);
    expect(updates.newer?.version).toBe("1.10.0");
  });

  it("names a release that seems to be from the future, since the machine's clock is behind", async () => {
    const published_at = new Date(START + 14 * 24 * 60 * 60 * 1000).toISOString();
    const { updates, pass } = check("1.9.0", () => release("v1.10.0", { published_at }));
    updates.turn(true);
    await pass(0);
    expect(updates.newer?.version).toBe("1.10.0");
  });

  it("stops when turned off, says nothing then, and does not ask again early when turned on", async () => {
    const { ask, updates, pass } = check("1.9.0", () => release("v1.10.0"));
    updates.turn(true);
    await pass(0);
    updates.turn(false);
    expect(updates.newer).toBeNull();
    await pass(1000);
    updates.turn(true);
    expect(updates.newer?.version).toBe("1.10.0");
    await pass(UPDATE_CHECK_MS - 1001);
    expect(ask).toHaveBeenCalledTimes(1);
    await pass(1);
    expect(ask).toHaveBeenCalledTimes(2);
    updates.turn(false);
    await pass(UPDATE_CHECK_MS * 2);
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it("ends a question under way when turned off, and asks it again at once when turned back on", async () => {
    const answers: ((response: Response) => void)[] = [];
    const { ask, updates, pass } = check("1.9.0", () => new Promise((resolve) => answers.push(resolve)));
    updates.turn(true);
    await pass(0);
    updates.turn(false);
    expect(ask.mock.calls[0]![1]!.signal!.aborted).toBe(true);
    updates.turn(true);
    await pass(0);
    expect(ask).toHaveBeenCalledTimes(2);
    answers[0]!(release("v1.9.0"));
    answers[1]!(release("v1.10.0"));
    await pass(0);
    expect(updates.newer?.version).toBe("1.10.0");
    await pass(UPDATE_CHECK_MS - 1);
    expect(ask, "one line of questions, not two").toHaveBeenCalledTimes(2);
  });
});
