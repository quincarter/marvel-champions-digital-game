/** The Civil War Competitive seats panel's model (issue #883): the two sides, their seats, Seal and Ready. */
import type {
  LobbyButtonModel,
  LobbyCompetitiveModel,
  LobbyTeamModel,
} from "../../components/room-lobby/room-lobby.types.js";
import { t } from "../../i18n/translate.js";
import {
  otherTeam,
  perTeamOf,
  planOf,
  speakingFor,
  teamViews,
  withTeamSize,
  type TeamView,
} from "../../view/competitive-lobby-model.js";
import { seatRows } from "../../view/room-lobby-model.js";
import { recordCall } from "./lobby-api.js";
import { keyed, type ModelCtx } from "./lobby-buttons.js";
import { peopleModel, seatRowModel, startResultModel } from "./lobby-seats-model.js";

const sideWord = (team: string): string =>
  t(team === "registration" ? "comp.side.registration" : "comp.side.resistance");

function teamModel(view: TeamView, ctx: ModelCtx): LobbyTeamModel {
  const { st, ops, api } = ctx;
  const host = st.isHost();
  const state = st.room;
  const side = t(view.nameKey);
  const rows = new Map(seatRows(state, { installed: ctx.installed }).map((r) => [r.id, r]));
  const seats = view.seats.flatMap((seat) => {
    const row = rows.get(seat.id);
    if (!row) return [];
    const to = otherTeam(view.team);
    const move: LobbyButtonModel | null =
      seat.canSwitch && !state.started
        ? keyed(ctx, "competitive", `team:${seat.id}`, t("comp.team.moveTo", { side: sideWord(to) }), "secondary", () =>
            api.setTeam(seat.id, to),
          )
        : null;
    return [{ row: seatRowModel(row, ctx), move }];
  });
  const forSide = sideWord(otherTeam(view.team));
  return {
    team: view.team,
    mine: view.mine,
    title: view.mine ? t("comp.area.you", { side }) : side,
    status: [
      view.submitted ? t("comp.seal.sealed") : t("comp.seal.none"),
      view.ready ? t("comp.ready.state") : t("comp.ready.notYet"),
    ].join(" · "),
    seats,
    speak:
      host && state.mySeats.length === 0 && !state.started
        ? keyed(
            ctx,
            "competitive",
            `speak:${view.team}`,
            t("comp.side.speak", { side }),
            "secondary",
            () => ops.pickHostSide(view.team),
            { selected: view.mine },
          )
        : null,
    seal: keyed(
      ctx,
      "competitive",
      `seal:${view.team}`,
      t(view.submitted ? "comp.seal.rebuild" : "comp.seal.build", { side: forSide }),
      view.mine ? "primary" : "secondary",
      () => ops.openSeal(view.team),
      { enabled: view.buildBlock === null, ...(view.buildBlock ? { reason: t(view.buildBlock) } : {}) },
    ),
    ready: keyed(
      ctx,
      "competitive",
      `ready:${view.team}`,
      t(view.ready ? "comp.ready.undo" : "comp.ready"),
      "secondary",
      () =>
        st.preview ? recordCall(`setTeamReady(${view.team},${!view.ready})`) : api.setTeamReady(!view.ready, view.team),
      {
        enabled: view.readyBlock === null,
        ...(view.readyBlock ? { reason: t(view.readyBlock) } : {}),
        selected: view.ready,
      },
    ),
  };
}

export function competitiveModel(ctx: ModelCtx, titled: boolean): LobbyCompetitiveModel {
  const { st, ops } = ctx;
  const state = st.room;
  const plan = planOf(state);
  const speaking = speakingFor(state, st.hostPick ?? "registration");
  const size = perTeamOf(plan);
  const holderOf = (id: string): string | null => state.seats.find((seat) => seat.id === id)?.holder ?? null;
  const sizeButton = (n: 1 | 2): LobbyButtonModel =>
    keyed(
      ctx,
      "competitive",
      `comp:size${n}`,
      `${size === n ? "✓ " : ""}${t(n === 1 ? "comp.size.1v1" : "comp.size.2v2")}`,
      "secondary",
      () => ops.sendCompetitive(withTeamSize(plan, n, holderOf)),
      { enabled: size !== n },
    );
  return {
    kind: "competitive",
    title: titled ? t("comp.heading") : null,
    detail: t("comp.mode.detail"),
    result: st.startResult ? startResultModel(st.startResult) : null,
    sizes: st.isHost() && !state.started ? [sizeButton(1), sizeButton(2)] : null,
    teams: teamViews(state, speaking).map((view) => teamModel(view, ctx)),
    people: peopleModel(ctx, true),
  };
}
