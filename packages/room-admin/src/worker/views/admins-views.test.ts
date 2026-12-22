import type { AdminLogEntry, AdminUser } from "../../api/admin-api.types.js";
import { textOf } from "../../i18n/index.js";
import { formatOf } from "../format.js";
import { adminDialog, adminsView } from "./admins-views.js";

const NOW = new Date(2026, 11, 12, 19, 30).getTime();
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
const user = (name: string, over: Partial<AdminUser> = {}): AdminUser => ({
  name,
  role: "moderator",
  disabled: false,
  mustChange: false,
  createdAt: at(1, 12),
  ...over,
});
const format = formatOf("en", textOf("en"));
const view = (users: readonly AdminUser[], log: readonly AdminLogEntry[] | null = []) =>
  adminsView(users, log, "quin", format, NOW);
const rowOf = (users: readonly AdminUser[], name: string) => {
  const row = view(users).users.rows.find(({ key }) => key === name)!;
  const [first, role, signedIn, actions] = row.cells;
  return {
    detail: first!.detail,
    badge: first!.badge?.label,
    role: role!.text,
    signedIn: signedIn!.text,
    actions: actions!.actions!.map(({ label }) => label),
  };
};

const QUIN = user("quin", { role: "owner", lastSignInAt: at(1, 9) });
const MARA = user("mara", { lastSignInAt: at(11, 21, 10) });
const JONAS = user("jonas", { mustChange: true });

describe("the admins page", () => {
  it("says who you are, and offers only your own password", () => {
    expect(rowOf([QUIN, MARA], "quin")).toEqual({
      detail: "You",
      badge: undefined,
      role: "Owner",
      signedIn: "Now",
      actions: ["Change password"],
    });
  });

  it("says when another last signed in, and what can be done to them", () => {
    expect(rowOf([QUIN, MARA], "mara")).toEqual({
      detail: undefined,
      badge: undefined,
      role: "Moderator",
      signedIn: expect.stringMatching(/^Yesterday, 9:10\sPM$/),
      actions: ["Reset password", "Turn off", "Make owner", "Remove"],
    });
  });

  it("marks someone who never signed in, and offers a new one-time password", () => {
    expect(rowOf([QUIN, JONAS], "jonas")).toMatchObject({
      badge: "Has not signed in yet",
      signedIn: "Never",
      actions: ["New one-time password", "Turn off", "Make owner", "Remove"],
    });
  });

  it("says who is turned off and offers to turn them on", () => {
    expect(rowOf([QUIN, user("mara", { disabled: true })], "mara")).toMatchObject({
      detail: "Turned off",
      actions: ["Reset password", "Turn on", "Make owner", "Remove"],
    });
  });

  it("never offers to turn off, remove or demote the last owner who can sign in", () => {
    const other = user("ana", { role: "owner" });
    expect(rowOf([other, user("zed", { role: "owner", disabled: true })], "ana").actions).toEqual(["Reset password"]);
    expect(rowOf([QUIN, other], "ana").actions).toEqual(["Reset password", "Turn off", "Make moderator", "Remove"]);
  });

  it("says what each role can do, and shows the newest twenty of the log", () => {
    const log = Array.from({ length: 25 }, (_, id): AdminLogEntry => ({
      id,
      at: NOW,
      actor: "quin",
      action: "sign-in",
    }));
    const shown = view([QUIN], log);
    expect(shown.roles.rows.map(({ owner, moderator }) => `${owner} ${moderator}`)).toEqual([
      ...Array.from({ length: 4 }, () => "Yes Yes"),
      "Yes No",
      "Yes No",
    ]);
    expect(shown.log).toMatchObject({ heading: "Admin log", note: "Kept for 90 days" });
    expect(shown.log!.table.rows).toHaveLength(20);
    expect(view([QUIN], null).log).toBeNull();
  });

  it("asks in the words of the button, and about nobody who is gone", () => {
    const ask = (name: string) => adminDialog({ kind: "reset-user", name }, [MARA, JONAS], format);
    expect(ask("mara")).toMatchObject({ title: "Reset the password of mara?", button: "Reset password" });
    expect(ask("jonas")).toMatchObject({ title: "New one-time password for jonas?", button: "New one-time password" });
    expect(ask("noor")).toBeNull();
    expect(adminDialog({ kind: "remove-user", name: "noor" }, [MARA], format)).toBeNull();
  });
});
