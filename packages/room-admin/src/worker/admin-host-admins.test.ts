/** The admins page, run in the host against a stand-in for the admin port. */
import type { AdminMe, AdminUser } from "../api/admin-api.types.js";
import { type AdminCommand, type AdminSnapshot, FIRST_SNAPSHOT } from "../protocol/admin-protocol.js";
import { AdminHost } from "./admin-host.js";
import type { AnswerKeeper, KeptAnswers } from "./kept-answers.js";

const NOW = 1_800_000_000_000;
const OWNER: AdminMe = {
  name: "admin",
  role: "owner",
  disabled: false,
  mustChange: false,
  toSetUp: false,
  createdAt: NOW,
};
const MARA: AdminUser = { name: "mara", role: "moderator", disabled: false, mustChange: false, createdAt: NOW };

const json = (body: unknown, status = 200) =>
  new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { date: new Date(NOW).toUTCString() },
  });

function setUp(me: AdminMe = OWNER, keeper?: AnswerKeeper) {
  const state = {
    me,
    users: [me, MARA] as AdminUser[],
    asked: [] as string[],
    sent: [] as unknown[],
    /** Answers that take the place of the usual ones, by method and path. */
    answers: {} as Record<string, () => Response>,
  };
  const fetch = async (path: string, init: RequestInit): Promise<Response> => {
    const at = `${init.method} ${path}`;
    state.asked.push(at);
    if (init.body) state.sent.push(JSON.parse(init.body as string));
    const own = state.answers[at];
    if (own) return own();
    switch (at) {
      case "GET /api/server":
        return json({ name: "Game night" });
      case "GET /api/me":
        return json({ user: state.me });
      case "GET /api/users":
        return json({ users: state.users });
      case "GET /api/log":
        return json({ entries: [] });
      case "POST /api/users":
        state.users = [...state.users, { ...MARA, name: "jonas", mustChange: true }];
        return json({ user: state.users.at(-1), password: "ONE-TIME-1" }, 201);
      case "POST /api/users/mara/password":
        return json({ user: MARA, password: "ONE-TIME-2" });
      case "PATCH /api/users/mara":
        return json({ user: MARA });
      case "DELETE /api/users/mara":
        state.users = state.users.filter(({ name }) => name !== "mara");
        return json(null, 204);
      case "POST /api/password":
        return json({ user: state.me });
      default:
        return json({ reason: "not-found" }, 404);
    }
  };
  let shown: AdminSnapshot = FIRST_SNAPSHOT;
  const host = new AdminHost({
    fetch,
    ...(keeper ? { keeper } : {}),
    now: () => NOW,
    post: ({ patch }) => (shown = { ...shown, ...structuredClone(patch) }),
  });
  onTestFinished(() => host.dispose());
  const run = (command: AdminCommand) => host.handle(command);
  const start = () => run({ type: "start", language: "en", route: { page: "admins" }, visible: true });
  const ask = (question: Extract<AdminCommand, { type: "ask" }>["question"]) => run({ type: "ask", question });
  const yes = (values?: Record<string, string>) => run({ type: "confirm", block: null, ...(values ? { values } : {}) });
  const names = () => (shown.view?.page === "admins" ? shown.view.users.rows.map(({ key }) => key) : null);
  const changes = () => state.asked.filter((at) => !at.startsWith("GET"));
  return { state, host, run, start, ask, yes, names, changes, shown: () => shown };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it("asks for the users and the log, and nothing of the rooms", async () => {
  const { start, names, state } = setUp();
  await start();
  expect(names()).toEqual(["admin", "mara"]);
  expect(state.asked).toEqual(["GET /api/server", "GET /api/me", "GET /api/users", "GET /api/log"]);
});

it("never asks a moderator's page for the users", async () => {
  const { start, state, shown } = setUp({ ...OWNER, role: "moderator" });
  await start();
  expect(state.asked).not.toContain("GET /api/users");
  expect(shown().view).toBeNull();
});

it("adds an admin and shows their one-time password until it is put away", async () => {
  const { start, run, ask, yes, names, shown, state } = setUp();
  await start();
  await ask({ kind: "add-user" });
  expect(shown().dialog?.form?.fields.map(({ key }) => key)).toEqual(["userName", "userRole"]);
  await yes({ userName: " Jonas ", userRole: "moderator" });
  expect(state.sent).toEqual([{ name: "jonas", role: "moderator" }]);
  expect(names()).toContain("jonas");
  expect(shown().dialog).toMatchObject({ title: "One-time password for jonas", secret: { text: "ONE-TIME-1" } });
  // Going back or to another page leaves it up: it is never shown again.
  await run({ type: "route", route: { page: "overview" } });
  expect(shown().dialog).toMatchObject({ secret: { text: "ONE-TIME-1" } });
  await ask(null);
  expect(shown().dialog).toBeNull();
});

it("checks the name before sending, and says what the server refuses by the field", async () => {
  const { start, ask, yes, shown, changes, state } = setUp();
  await start();
  await ask({ kind: "add-user" });
  for (const userName of ["", "a", "no spaces", "-dash"]) {
    await yes({ userName, userRole: "moderator" });
    expect(shown().form.field).toBe("userName");
  }
  expect(changes()).toEqual([]);
  state.answers["POST /api/users"] = () => json({ reason: "name-taken" }, 409);
  await yes({ userName: "mara", userRole: "owner" });
  expect(shown().form).toMatchObject({ field: "userName", error: "There is already an admin with that name." });
  expect(shown().dialog?.form).toBeDefined();
});

it("resets, turns off and removes only after a yes", async () => {
  const { start, ask, yes, names, shown, changes, state } = setUp();
  await start();
  await ask({ kind: "reset-user", name: "mara" });
  expect(changes()).toEqual([]);
  await yes();
  expect(shown().dialog).toMatchObject({ secret: { text: "ONE-TIME-2" } });
  await ask({ kind: "turn-off-user", name: "mara" });
  await yes();
  expect(state.sent).toEqual([{ disabled: true }]);
  await ask({ kind: "remove-user", name: "mara" });
  await yes();
  expect(changes()).toEqual(["POST /api/users/mara/password", "PATCH /api/users/mara", "DELETE /api/users/mara"]);
  expect(names()).toEqual(["admin"]);
  expect(shown().dialog).toBeNull();
});

it("turns someone on and changes a role at once", async () => {
  const { start, run, state } = setUp();
  await start();
  await run({ type: "change-user", name: "mara", change: { disabled: false } });
  await run({ type: "change-user", name: "mara", change: { role: "owner" } });
  expect(state.sent).toEqual([{ disabled: false }, { role: "owner" }]);
});

it("says why the last owner stays", async () => {
  const { start, run, shown, state } = setUp();
  state.answers["PATCH /api/users/mara"] = () => json({ reason: "last-owner" }, 409);
  await start();
  await run({ type: "change-user", name: "mara", change: { role: "moderator" } });
  expect(shown().form.error).toBe("There has to be an owner who can sign in. Make someone else an owner first.");
});

it("changes your own password, saying what was wrong by its field", async () => {
  const { start, ask, yes, shown, changes, state } = setUp();
  await start();
  await ask({ kind: "own-password" });
  const next = "a long enough one";
  await yes({ current: "", password: next, again: next });
  expect(shown().form.field).toBe("current");
  await yes({ current: "old one here", password: next, again: "other words here" });
  expect(shown().form.field).toBe("again");
  expect(changes()).toEqual([]);
  state.answers["POST /api/password"] = () => json({ reason: "wrong-password" }, 403);
  await yes({ current: "not it at all", password: next, again: next });
  expect(shown().form).toMatchObject({ field: "current", error: "That is not your password now." });
  state.answers["POST /api/password"] = () => json({ reason: "same-password" }, 400);
  await yes({ current: next, password: next, again: next });
  expect(shown().form).toMatchObject({ field: "password", error: "That is your password now. Choose another." });
  delete state.answers["POST /api/password"];
  await yes({ current: "old one here", password: next, again: next });
  expect(shown().dialog).toBeNull();
  expect(shown().form.done).toBe("Password changed.");
  expect(state.sent.at(-1)).toEqual({ current: "old one here", next });
});

it("keeps the users for the next visit but no one-time password, and drops both with the owner's role", async () => {
  let kept: KeptAnswers | null = null;
  const keeper: AnswerKeeper = {
    read: async () => kept,
    write: async (answers) => void (kept = answers),
    clear: async () => void (kept = null),
  };
  const stored = () => kept as KeptAnswers | null;
  const { start, ask, yes, run, shown, state } = setUp(OWNER, keeper);
  await start();
  await ask({ kind: "reset-user", name: "mara" });
  await yes();
  expect(stored()?.users?.map(({ name }) => name)).toEqual(["admin", "mara"]);
  expect(JSON.stringify(stored())).not.toContain("ONE-TIME");
  state.me = { ...OWNER, role: "moderator" };
  await run({ type: "visible", visible: true });
  expect(shown().view).toBeNull();
  expect(shown().dialog).toBeNull();
  expect(stored()).toBeNull();
});
