import type { AdminMe } from "../api/admin-api.types.js";
import { type AdminSnapshot, FIRST_SNAPSHOT } from "../protocol/admin-protocol.js";
import { AdminHost } from "./admin-host.js";
import type { DrawnPicture } from "./picture-prepare.js";

const OWNER = { name: "admin", role: "owner", disabled: false, mustChange: false, toSetUp: false } as AdminMe;
const ID = "0123456789abcdef0123456789abcdef";
const SETTINGS = {
  name: "Attic",
  reach: null,
  address: "",
  password: "x",
  join: "name",
  canConfirm: false,
  locked: {},
  homeAddresses: [],
  inContainer: false,
  liveList: false,
  proxy: false,
  origins: null,
  port: 8787,
};

const png = new Uint8Array(33);
png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
new DataView(png.buffer).setUint32(8, 13);
png.set([0x49, 0x48, 0x44, 0x52], 12);
new DataView(png.buffer).setUint32(16, 10);
new DataView(png.buffer).setUint32(20, 10);

const drawing = {
  open: async (): Promise<DrawnPicture> => ({
    width: 10,
    height: 10,
    transparent: () => false,
    encode: async (_w, _h, type) => new Blob([new Uint8Array(20)], { type }),
    close: () => {},
  }),
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

function setUp(put: (init: RequestInit) => Response | Promise<Response>, draw = drawing) {
  const state = {
    branding: {} as Record<string, string>,
    asked: [] as string[],
    signedIn: true,
    types: [] as string[],
    who: OWNER,
    patch: (): Response | Promise<Response> => json(SETTINGS),
  };
  let shown: AdminSnapshot = FIRST_SNAPSHOT;
  const host = new AdminHost({
    drawing: draw,
    now: () => 0,
    post: ({ patch }) => void (shown = { ...shown, ...structuredClone(patch) }),
    fetch: async (path, init) => {
      const at = `${init.method} ${path}`;
      state.asked.push(at);
      if (at === "GET /api/server") return json({ name: "Attic", branding: state.branding });
      if (!state.signedIn) return json({ reason: "signed-out" }, 401);
      if (at === "GET /api/me") return json({ user: state.who });
      if (at === "POST /api/sign-out") {
        state.signedIn = false;
        return new Response(null, { status: 204 });
      }
      if (at === "GET /api/settings") return json(SETTINGS);
      if (at === "PATCH /api/settings") return state.patch();
      if (at === "PUT /api/branding/logo") {
        state.types.push(new Headers(init.headers).get("content-type") ?? "");
        return put(init);
      }
      if (at === "DELETE /api/branding/logo") return json({ branding: (state.branding = {}) });
      return json({ reason: "not-found" }, 404);
    },
  });
  onTestFinished(() => host.dispose());
  const start = () => host.handle({ type: "start", language: "en", route: { page: "settings" }, visible: true });
  return { host, state, start, shown: () => shown };
}

const FILE = new Blob([png as BlobPart], { type: "image/png" });

describe("the branding", () => {
  it("shows the pictures the server has, sends a new one with its own type, and takes it off", async () => {
    const t = setUp(() => json({ branding: (t.state.branding = { logo: ID }) }));
    await t.start();
    await t.host.handle({ type: "set-picture", picture: "logo", file: FILE });
    expect(t.state.types).toEqual(["image/jpeg"]);
    expect(t.shown()).toMatchObject({
      branding: { logo: ID },
      picturing: null,
      form: { busy: false },
      pictured: { picture: "logo", done: "Logo saved.", error: "" },
    });
    await t.host.handle({ type: "remove-picture", picture: "logo" });
    expect(t.shown()).toMatchObject({ branding: {}, pictured: { done: "Logo removed." } });
  });

  it("learns of another owner's change with the settings page's own refresh", async () => {
    const t = setUp(() => json({}));
    await t.start();
    t.state.branding = { logo: ID };
    await t.host.handle({ type: "route", route: { page: "settings" } });
    expect(t.shown().branding).toEqual({ logo: ID });
  });

  it("says what is wrong with a picture, beside its own row", async () => {
    const t = setUp(() => json({ reason: "too-large" }, 413));
    await t.start();
    await t.host.handle({ type: "set-picture", picture: "logo", file: new Blob(["no"]) });
    expect(t.shown().pictured).toMatchObject({ picture: "logo", error: "That is not a PNG, JPEG or WebP picture." });
    await t.host.handle({ type: "set-picture", picture: "logo", file: FILE });
    expect(t.shown().pictured).toMatchObject({
      picture: "logo",
      error: "The server won't take a picture that large. Try a smaller one.",
    });
    expect(t.shown().picturing).toBeNull();
  });

  it("does not take a dropped connection mid-upload for a server that is gone", async () => {
    const t = setUp(() => Promise.reject(new TypeError("Failed to fetch")));
    await t.start();
    await t.host.handle({ type: "set-picture", picture: "logo", file: FILE });
    expect(t.shown().pictured).toMatchObject({ error: expect.stringContaining("did not get through") });
    expect(t.shown().offline).toBe(false);
  });

  it("asks the server again for the sign-in page after signing out", async () => {
    const t = setUp(() => json({}));
    await t.start();
    t.state.branding = { background: ID };
    t.state.signedIn = false;
    await t.host.handle({ type: "remove-picture", picture: "logo" });
    await vi.waitFor(() => expect(t.shown().branding).toEqual({ background: ID }));
    expect(t.shown().gate).toBe("sign-in");
  });
});

describe("an upload on its way", () => {
  /** A PUT that waits to be answered, and notes whether it was ended. */
  function slow() {
    const held = { release: (_answer?: Response) => {}, aborted: false };
    const put = (init: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        init.signal?.addEventListener("abort", () => {
          held.aborted = true;
          reject(new DOMException("aborted", "AbortError"));
        });
        held.release = (answer = json({ branding: { logo: ID } })) => resolve(answer);
      });
    return { held, put };
  }

  it("lets the pages and the forms carry on, and keeps only the branding rows waiting", async () => {
    const { held, put } = slow();
    const t = setUp(put);
    await t.start();
    const upload = t.host.handle({ type: "set-picture", picture: "logo", file: FILE });
    await vi.waitFor(() => expect(t.state.types).toHaveLength(1));
    expect(t.shown()).toMatchObject({ picturing: { picture: "logo" }, form: { busy: false } });
    await t.host.handle({ type: "route", route: { page: "overview" } });
    expect(t.state.asked).toContain("GET /api/rooms");
    // One at a time: a second press while it is on its way does nothing.
    await t.host.handle({ type: "set-picture", picture: "logo", file: FILE });
    expect(t.state.types).toHaveLength(1);
    held.release();
    await upload;
    expect(t.shown()).toMatchObject({ picturing: null, branding: { logo: ID }, form: { done: "" } });
  });

  it("is ended by signing out, and says nothing of it afterwards", async () => {
    const { held, put } = slow();
    const t = setUp(put);
    await t.start();
    const upload = t.host.handle({ type: "set-picture", picture: "logo", file: FILE });
    await vi.waitFor(() => expect(t.state.types).toHaveLength(1));
    await t.host.handle({ type: "sign-out" });
    expect(t.shown().gate).toBe("sign-in");
    await upload;
    expect(held.aborted).toBe(true);
    expect(t.shown()).toMatchObject({ picturing: null, pictured: null });
    // Signing in is not held up by it.
    t.state.signedIn = true;
    await t.host.handle({ type: "sign-in", name: "admin", password: "pw" });
    expect(t.state.asked).toContain("POST /api/sign-in");
  });

  it("is not sent under whoever signed in meanwhile", async () => {
    let drawn = () => {};
    const waiting = new Promise<void>((resolve) => (drawn = resolve));
    const t = setUp(() => json({ branding: { logo: ID } }), {
      open: async () => {
        await waiting;
        return drawing.open();
      },
    });
    await t.start();
    const upload = t.host.handle({ type: "set-picture", picture: "logo", file: FILE });
    // Another person signs in, in another tab: the next question says so.
    t.state.who = { ...OWNER, name: "other" };
    await t.host.handle({ type: "route", route: { page: "overview" } });
    drawn();
    await upload;
    expect(t.state.asked.filter((at) => at.startsWith("PUT"))).toEqual([]);
    expect(t.shown()).toMatchObject({ picturing: null, pictured: null });
  });

  const refused = () => json({ reason: "too-large" }, 413);
  const TOO_LARGE = "The server won't take a picture that large. Try a smaller one.";

  it("says nothing of a refusal on another page, nor in its dialog, and says it once Settings is open again", async () => {
    const { held, put } = slow();
    const t = setUp(put);
    await t.start();
    await t.host.handle({ type: "route", route: { page: "settings" } });
    const upload = t.host.handle({ type: "set-picture", picture: "logo", file: FILE });
    await vi.waitFor(() => expect(t.state.types).toHaveLength(1));
    await t.host.handle({ type: "route", route: { page: "people" } });
    held.release(refused());
    await upload;
    expect(t.shown()).toMatchObject({ form: { field: null, error: "" } });
    await t.host.handle({ type: "route", route: { page: "settings" } });
    expect(t.shown().pictured).toMatchObject({ picture: "logo", error: TOO_LARGE });
    // Seen, so it goes with the page.
    await t.host.handle({ type: "route", route: { page: "people" } });
    expect(t.shown().pictured).toBeNull();
  });

  it("says it beside the row when the page was left and opened again meanwhile", async () => {
    const { held, put } = slow();
    const t = setUp(put);
    await t.start();
    await t.host.handle({ type: "route", route: { page: "settings" } });
    const upload = t.host.handle({ type: "set-picture", picture: "logo", file: FILE });
    await vi.waitFor(() => expect(t.state.types).toHaveLength(1));
    await t.host.handle({ type: "route", route: { page: "overview" } });
    await t.host.handle({ type: "route", route: { page: "settings" } });
    held.release(refused());
    await upload;
    expect(t.shown()).toMatchObject({ picturing: null, pictured: { picture: "logo", error: TOO_LARGE } });
  });

  it("keeps the picture's failure and the form's own apart, whichever answers first", async () => {
    const { held, put } = slow();
    const t = setUp(put);
    let answer = () => {};
    t.state.patch = () => new Promise((resolve) => (answer = () => resolve(json({ reason: "name-empty" }, 400))));
    await t.start();
    const upload = t.host.handle({ type: "set-picture", picture: "logo", file: FILE });
    await vi.waitFor(() => expect(t.state.types).toHaveLength(1));
    const save = t.host.handle({ type: "save-settings", change: { name: "Cellar" } });
    await vi.waitFor(() => expect(t.shown().form.busy).toBe(true));
    held.release(refused());
    await upload;
    answer();
    await save;
    expect(t.shown().pictured).toMatchObject({ picture: "logo", error: TOO_LARGE });
    expect(t.shown().form).toMatchObject({ field: "name", error: "Fill this in." });
  });

  it("drops the old refusal as soon as the next picture starts", async () => {
    const { held, put } = slow();
    const t = setUp(put);
    await t.start();
    await t.host.handle({ type: "set-picture", picture: "logo", file: new Blob(["no"]) });
    expect(t.shown().pictured?.error).not.toBe("");
    const upload = t.host.handle({ type: "set-picture", picture: "logo", file: FILE });
    await vi.waitFor(() => expect(t.state.types).toHaveLength(1));
    expect(t.shown().pictured).toBeNull();
    held.release();
    await upload;
    expect(t.shown().pictured).toMatchObject({ done: "Logo saved.", error: "" });
  });

  it("leaves a form's refusal showing when a picture finishes", async () => {
    const { held, put } = slow();
    const t = setUp(put);
    t.state.patch = () => json({ reason: "name-empty" }, 400);
    await t.start();
    const upload = t.host.handle({ type: "set-picture", picture: "logo", file: FILE });
    await vi.waitFor(() => expect(t.state.types).toHaveLength(1));
    await t.host.handle({ type: "save-settings", change: { name: "Cellar" } });
    expect(t.shown().form).toMatchObject({ field: "name", error: "Fill this in." });
    held.release();
    await upload;
    expect(t.shown().form).toMatchObject({ field: "name", error: "Fill this in." });
    expect(t.shown().pictured).toMatchObject({ done: "Logo saved." });
  });
});
