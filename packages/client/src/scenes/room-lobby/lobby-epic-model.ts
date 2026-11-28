/** The Epic seats panel's model (issue #882): the tables, the organizer's controls, and each table's seats. */
import type {
  LobbyButtonRow,
  LobbyEpicModel,
  LobbyEpicTableModel,
} from "../../components/room-lobby/room-lobby.types.js";
import { withEpicTimeLimit } from "../../live/epic-start.js";
import { t } from "../../i18n/translate.js";
import {
  MAX_EPIC_TABLES,
  MIN_EPIC_TABLES,
  epicTableViews,
  minutesText,
  nextTimeLimit,
  planOf,
  statusKey,
  withNextDifficulty,
  withNextPod,
  withSeatCount,
  withTableCount,
  type EpicPlan,
  type EpicTableView,
} from "../../view/epic-lobby-model.js";
import { epicRetryExhausted } from "../../view/epic-start-retry.js";
import { keyed, type ModelCtx } from "./lobby-buttons.js";
import { peopleModel, seatRowModel } from "./lobby-seats-model.js";

function tableModel(view: EpicTableView, plan: EpicPlan | null, ctx: ModelCtx): LobbyEpicTableModel {
  const { st, ops } = ctx;
  const organizer = st.isHost();
  const editable = organizer && plan !== null && !st.room.epic?.start;
  const id = view.id;
  const rows: LobbyButtonRow[] = [];
  const one = (key: string, label: string, run: () => void, extras = {}) =>
    keyed(ctx, "epic", key, label, "secondary", run, extras);
  if (editable && plan) {
    const other = view.difficulty === "expert" ? "standard" : "expert";
    rows.push(
      [
        one(`rename:${id}`, t("epic.table.rename"), () => ops.epicSheet({ kind: "rename", table: id })),
        one(`pod:${id}`, t("epic.table.podNext"), () => ops.sendPlan(withNextPod(plan, id))),
      ],
      [
        one(`diff:${id}`, t(`epic.difficulty.${other}` as const), () => ops.sendPlan(withNextDifficulty(plan, id))),
        one(`host:${id}`, t("epic.table.hostPick"), () => ops.epicSheet({ kind: "host", table: id })),
      ],
      [
        one(`less:${id}`, t("epic.table.seatLess"), () => ops.sendPlan(withSeatCount(plan, id, view.seatCount - 1)), {
          enabled: view.canRemoveSeat,
        }),
        one(`more:${id}`, t("epic.table.seatMore"), () => ops.sendPlan(withSeatCount(plan, id, view.seatCount + 1)), {
          enabled: view.canAddSeat,
        }),
      ],
    );
  }
  // An organizer who hosts no table watches any table that has a game (no seat, no board of its own).
  if (organizer && !st.room.epic?.hostsTable && view.status !== "lobby" && !st.preview)
    rows.push([one(`watch:${id}`, t("epic.sheet.watch"), () => ops.watchTable(id))]);
  const startId = st.room.epic?.start?.id;
  if (view.mine && startId && epicRetryExhausted(st.epicRetry, startId) && !st.preview)
    rows.push([one(`retry:${id}`, t("epic.table.retry"), () => ops.retryStart())]);
  if (organizer && view.status === "waiting")
    rows.push([
      one(`drop:${id}`, t("epic.sheet.drop"), () =>
        ops.confirm(
          t("epic.sheet.dropTitle", { table: view.name }),
          t("epic.sheet.dropBody", { table: view.name, name: view.hostName ?? "" }),
          t("epic.sheet.dropConfirm"),
          () => ops.dropTable(id),
        ),
      ),
    ]);
  const hostLine = view.hostName
    ? t(view.hostConnected ? "epic.table.host" : "epic.table.hostAway", { name: view.hostName })
    : t("epic.table.hostNone");
  return {
    id,
    mine: view.mine,
    name: view.name,
    facts: [
      t("epic.table.pod", { pod: view.podName }),
      t(`epic.difficulty.${view.difficulty}` as const),
      t(statusKey(view.status)),
    ].join(" · "),
    hostLine: view.mine ? t("epic.table.hostYou") : hostLine,
    controls: rows,
    seats: view.seats.map((seat) => seatRowModel(seat, ctx)),
  };
}

export function epicModel(ctx: ModelCtx, titled: boolean): LobbyEpicModel {
  const { st, ops } = ctx;
  const state = st.room;
  const epic = state.epic!;
  const organizer = st.isHost();
  const plan = planOf(state);
  const tables = epicTableViews(state, { installed: ctx.installed });
  const limit = epic.timeLimitMinutes;
  return {
    kind: "epic",
    title: titled ? t("epic.tables.title") : null,
    hint: t(organizer ? "epic.hint.organizer" : "epic.hint.player"),
    organizer:
      organizer && plan && !epic.start
        ? {
            tables: [
              keyed(
                ctx,
                "epic",
                "epic:fewer",
                t("epic.tables.fewer"),
                "secondary",
                () => ops.sendPlan(withTableCount(plan, plan.tables.length - 1)),
                { enabled: plan.tables.length > MIN_EPIC_TABLES },
              ),
              keyed(
                ctx,
                "epic",
                "epic:more",
                t("epic.tables.more"),
                "secondary",
                () => ops.sendPlan(withTableCount(plan, plan.tables.length + 1)),
                { enabled: plan.tables.length < MAX_EPIC_TABLES },
              ),
            ],
            limit: keyed(
              ctx,
              "epic",
              "epic:limit",
              `${t("epic.timeLimit.title")}: ${limit === null ? t("epic.timeLimit.none") : minutesText(limit)}`,
              "secondary",
              () =>
                ctx.api.setLobby({
                  settings: { tableRules: withEpicTimeLimit(state.settings?.tableRules, nextTimeLimit(limit)) },
                }),
            ),
            note: t("epic.timeLimit.note"),
          }
        : null,
    limitLine:
      !(organizer && plan && !epic.start) && limit !== null
        ? `${t("epic.timeLimit.title")}: ${minutesText(limit)}`
        : null,
    tables: tables.map((view) => tableModel(view, plan, ctx)),
    people: peopleModel(ctx, true),
  };
}
