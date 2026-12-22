/** The admins page and its dialogs: who can sign in, what each role can do and the log. Pure. */
import type { AdminLogEntry, AdminUser } from "../../api/admin-api.types.js";
import type { AdminsView, DialogView, RolesView, TableView } from "../../protocol/admin-protocol.js";
import type { Format } from "../format.js";
import type { Asked } from "./dialog-view.js";
import { activityTable } from "./page-views.js";

/** The log card shows this many of the newest entries. */
const LOG_SHOWN = 20;

function usersTable(users: readonly AdminUser[], me: string, format: Format, now: number): TableView {
  const t = format.text.admins;
  /** Owners who can sign in: the server keeps at least one. */
  const owners = users.filter(({ role, disabled }) => role === "owner" && !disabled).length;
  const action = (key: string, label: string, name: string = label) => ({ key, label, name });
  return {
    caption: t.title,
    empty: "",
    columns: [
      { key: "user", label: t.user, narrow: "title" },
      { key: "role", label: t.role, narrow: "line" },
      { key: "signedIn", label: t.lastSignIn, narrow: "line" },
      { key: "actions", label: t.actions, narrow: "foot" },
    ],
    rows: users.map((user) => {
      const { name, role, disabled, mustChange, lastSignInAt } = user;
      const you = name === me;
      const lastOwner = role === "owner" && !disabled && owners === 1;
      const detail = [you ? t.you : "", disabled ? t.off : ""].filter(Boolean).join(", ");
      const notYet = mustChange && lastSignInAt === undefined;
      const actions = you
        ? [action("password", t.changePassword)]
        : [
            mustChange ? action("reset", t.oneTime, t.oneTimeName(name)) : action("reset", t.reset, t.resetName(name)),
            ...(disabled
              ? [action("turn-on", t.turnOn, t.turnOnName(name))]
              : lastOwner
                ? []
                : [action("turn-off", t.turnOff, t.turnOffName(name))]),
            ...(lastOwner
              ? []
              : [
                  role === "owner"
                    ? action("make-moderator", t.makeModerator, t.makeModeratorName(name))
                    : action("make-owner", t.makeOwner, t.makeOwnerName(name)),
                  action("remove", t.remove, t.removeName(name)),
                ]),
          ];
      return {
        key: name,
        cells: [
          {
            text: name,
            ...(detail ? { detail } : {}),
            ...(notYet ? { badge: { label: t.notYet, tone: "caution" as const } } : {}),
          },
          { text: format.text.role[role] },
          { text: you ? t.now : lastSignInAt === undefined ? t.never : format.when(lastSignInAt, now) },
          { text: "", actions },
        ],
      };
    }),
  };
}

function rolesView(format: Format): RolesView {
  const t = format.text.admins.roles;
  const row = (key: string, action: string, moderator: boolean) => ({
    key,
    action,
    owner: t.yes,
    moderator: moderator ? t.yes : t.no,
  });
  return {
    heading: t.heading,
    columns: [t.action, format.text.role.owner, format.text.role.moderator],
    rows: [
      row("see", t.see, true),
      row("block", t.block, true),
      row("chat", t.chat, true),
      row("rooms", t.rooms, true),
      row("settings", t.settings, false),
      row("admins", t.admins, false),
    ],
  };
}

/** `me`: the owner looking. `log`: null until the server has said. */
export function adminsView(
  users: readonly AdminUser[],
  log: readonly AdminLogEntry[] | null,
  me: string,
  format: Format,
  now: number,
): AdminsView {
  const t = format.text.admins;
  return {
    page: "admins",
    title: t.title,
    subtitle: t.subtitle,
    add: t.add,
    users: usersTable(users, me, format, now),
    roles: rolesView(format),
    log: log && {
      heading: t.log.heading,
      note: t.log.kept,
      table: activityTable(log, format, now, { caption: t.log.heading, shown: LOG_SHOWN }),
    },
  };
}

/** The page's dialogs. Null when the admin asked about is gone. */
export function adminDialog(
  question: Exclude<Asked, { kind: "close" | "remove" | "restore" }>,
  users: readonly AdminUser[],
  format: Format,
): DialogView | null {
  const t = format.text.admins;
  switch (question.kind) {
    case "add-user": {
      const d = t.addDialog;
      return {
        title: d.title,
        body: d.body,
        button: d.button,
        blocks: null,
        form: {
          fields: [
            { key: "userName", label: d.name, type: "text", autocomplete: "off", help: d.nameHelp },
            {
              key: "userRole",
              label: d.role,
              type: "choice",
              value: "moderator",
              options: [
                { key: "moderator", label: format.text.role.moderator, detail: d.moderator },
                { key: "owner", label: format.text.role.owner, detail: d.owner },
              ],
            },
          ],
        },
      };
    }
    case "own-password": {
      const d = t.own;
      const next = format.text.choose;
      return {
        title: d.title,
        body: d.body,
        button: d.button,
        blocks: null,
        form: {
          fields: [
            { key: "current", label: d.current, type: "password", autocomplete: "current-password" },
            { key: "password", label: next.next, type: "password", autocomplete: "new-password", help: next.help },
            { key: "again", label: next.again, type: "password", autocomplete: "new-password" },
          ],
        },
      };
    }
    case "secret": {
      const d = t.secret;
      return {
        title: d.title(question.name),
        body: [question.added ? d.added(question.name) : "", d.body].filter(Boolean).join(" "),
        button: d.done,
        blocks: null,
        secret: { label: d.label, text: question.password },
      };
    }
    case "reset-user": {
      const user = users.find(({ name }) => name === question.name);
      if (!user) return null;
      const d = t.resetDialog;
      // In the words of the button that was pressed.
      return {
        title: user.mustChange ? d.oneTimeTitle(user.name) : d.title(user.name),
        body: d.body,
        button: user.mustChange ? t.oneTime : t.reset,
        blocks: null,
      };
    }
    case "remove-user":
    case "turn-off-user": {
      if (!users.some(({ name }) => name === question.name)) return null;
      const d = question.kind === "remove-user" ? t.removeDialog : t.turnOffDialog;
      return { title: d.title(question.name), body: d.body, button: d.button(question.name), blocks: null };
    }
  }
}
