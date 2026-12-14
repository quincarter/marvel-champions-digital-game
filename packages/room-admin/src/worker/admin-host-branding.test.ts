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

function setUp(put: (init: RequestInit) => Response | Promise<Response>) {
  const state = {
    branding: {} as Record<string, string>,
    asked: [] as string[],
    signedIn: true,
    types: [] as string[],
  };
  let shown: AdminSnapshot = FIRST_SNAPSHOT;
  const host = new AdminHost({
    drawing,
    now: () => 0,
    post: ({ patch }) => void (shown = { ...shown, ...structuredClone(patch) }),
    fetch: async (path, init) => {
      const at = `${init.method} ${path}`;
      state.asked.push(at);
      if (at === "GET /api/server") return json({ name: "Attic", branding: state.branding });
      if (!state.signedIn) return json({ reason: "signed-out" }, 401);
      if (at === "GET /api/me") return json({ user: OWNER });
      if (at === "GET /api/settings") return json(SETTINGS);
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
      form: { busy: false, field: "logo", done: "Logo saved.", error: "" },
    });
    await t.host.handle({ type: "remove-picture", picture: "logo" });
    expect(t.shown()).toMatchObject({ branding: {}, form: { field: "logo", done: "Logo removed." } });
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
    expect(t.shown().form).toMatchObject({ field: "logo", error: "That is not a PNG, JPEG or WebP picture." });
    await t.host.handle({ type: "set-picture", picture: "logo", file: FILE });
    expect(t.shown().form).toMatchObject({
      field: "logo",
      error: "The server won't take a picture that large. Try a smaller one.",
    });
    expect(t.shown().picturing).toBeNull();
  });

  it("does not take a dropped connection mid-upload for a server that is gone", async () => {
    const t = setUp(() => Promise.reject(new TypeError("Failed to fetch")));
    await t.start();
    await t.host.handle({ type: "set-picture", picture: "logo", file: FILE });
    expect(t.shown().form).toMatchObject({ field: "logo", error: expect.stringContaining("did not get through") });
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
