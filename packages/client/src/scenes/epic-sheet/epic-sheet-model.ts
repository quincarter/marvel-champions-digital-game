/**
 * Epic Multiplayer's sheet model (`EpicSheetModel`) from the room and the game: the tables list (what my table may attack or
 * thwart in other tables, then every table in words), the host picker, or the rename field. Nothing here decides a rule: the
 * engine lists who may use a power on which card (`view/epic-reach.ts`), and the room or engine refuses what it will not allow.
 * Every button's key names the command and the thing it acts on (`epicRowKey`), never the row's place.
 */
import { cardOf } from "@mc/engine";
import type { PictureSource } from "@mc/ui";
import { gameCardsById } from "../../content/game-deps.js";
import { artFor } from "../../art/art-source.js";
import type { PackLeases } from "../../art/pack-art.js";
import type {
  EpicButtonModel,
  EpicReachModel,
  EpicSheetModel,
  EpicTableModel,
} from "../../components/epic/epic.types.js";
import { t } from "../../i18n/translate.js";
import type { RemoteTarget, RoomState } from "../../platform/room.js";
import { activeReplay } from "../../replay/replay-mode.js";
import { appSession } from "../../session.js";
import { difficultyOf, statusKey } from "../../view/epic-lobby-model.js";
import { reachRows, type ReachRow } from "../../view/epic-reach.js";
import { epicRowKey } from "../../view/epic-row-key.js";

export type EpicSheetData =
  | { readonly kind: "tables"; readonly preview?: RoomState }
  | { readonly kind: "rename"; readonly table: string; readonly preview?: RoomState }
  | { readonly kind: "host"; readonly table: string; readonly preview?: RoomState };

export interface EpicSheetInput {
  readonly data: EpicSheetData;
  readonly state: RoomState;
  readonly leases: PackLeases;
  /** Why the last press was refused, or null. */
  readonly note: string | null;
  /** The rename field's accepted text. */
  readonly value: string;
}

/** A reach row and the target it is aimed at, for the scene to send when a character's button is pressed. */
export interface ReachEntry {
  readonly row: ReachRow;
  readonly target: RemoteTarget | undefined;
}

export interface EpicSheetBuild {
  readonly model: EpicSheetModel;
  /** The reach rows the model's buttons name, by key. */
  readonly reach: ReadonlyMap<string, ReachEntry>;
}

const secondary = (
  stop: string,
  label: string,
  action: EpicButtonModel["action"],
  disabled = false,
): EpicButtonModel => ({
  stop,
  label,
  action,
  look: "secondary",
  ...(disabled ? { disabled } : {}),
});

function reachOf(input: EpicSheetInput, into: Map<string, ReachEntry>): EpicSheetModel["reach"] {
  const epic = input.state.epic;
  if (!epic || epic.myTable === null) return null;
  const preview = input.data.preview !== undefined;
  const store = appSession().store.state;
  const game = store.game;
  const nameOfInstance = (id: string): string => (game ? (cardOf(game, id as never)?.name ?? id) : id);
  const rows = reachRows(
    epic.remoteTargets,
    preview ? null : store.legal,
    (id) => gameCardsById().get(id)?.name ?? id,
    nameOfInstance,
  );
  const models = rows.map((r): EpicReachModel => {
    into.set(r.key, { row: r, target: epic.remoteTargets.find((x) => `${x.table}:${x.card.instanceId}` === r.key) });
    const card = gameCardsById().get(r.cardId);
    const held = input.leases.image(card ? artFor(card, { kind: "front" }) : null);
    const picture: PictureSource = {
      src: held.src,
      missing: r.name,
      ...(held.retry !== undefined ? { retry: held.retry } : {}),
    };
    return {
      key: r.key,
      cardId: r.cardId,
      name: `${r.name} (${r.left})`,
      tableName: r.tableName,
      picture,
      noHero: r.characters.length === 0 ? t("epic.sheet.noHero") : null,
      actions: r.characters.map((character): EpicButtonModel => ({
        stop: epicRowKey("remote", r.key, character.instanceId),
        label: t(r.power === "attack" ? "epic.sheet.attack" : "epic.sheet.thwart", { hero: character.name }),
        look: "primary",
        action: { type: "remote", rowKey: r.key, characterId: character.instanceId },
      })),
    };
  });
  return {
    heading: t("epic.sheet.reach").toUpperCase(),
    rows: models,
    none: models.length === 0 ? t("epic.sheet.reachNone") : null,
  };
}

function tablesOf(state: RoomState): EpicTableModel[] {
  const epic = state.epic;
  if (!epic) return [];
  return epic.tables.map((table) => {
    const buttons: EpicButtonModel[] = [];
    if (activeReplay() && epic.myTable === null) {
      // The one on screen: a device can receive others too.
      const watching = state.tableId === table.id;
      buttons.push(
        secondary(
          epicRowKey("watch", table.id),
          watching ? t("epic.sheet.watching") : t("epic.sheet.watch"),
          { type: "watch", table: table.id },
          watching,
        ),
      );
    }
    if (epic.organizer && table.status === "waiting") {
      buttons.push(secondary(epicRowKey("drop", table.id), t("epic.sheet.drop"), { type: "drop", table: table.id }));
    }
    return {
      id: table.id,
      status: `${table.name} · ${t(statusKey(table.status))}${table.round > 0 ? ` · ${t("epic.sheet.round", { round: table.round })}` : ""}`,
      info:
        `${epic.pods.find((p) => p.id === table.pod)?.name ?? table.pod} · ${t(`epic.difficulty.${difficultyOf(table.difficulty)}`)}` +
        (table.watching > 0 ? ` · ${t("epic.sheet.watchers", { count: table.watching })}` : ""),
      buttons,
    };
  });
}

/** Who may host `table`: the people at its seats, and the organizer when no other table has them. */
function peopleOf(state: RoomState, tableId: string): { people: EpicButtonModel[]; nobody: string | null } {
  const epic = state.epic;
  const table = epic?.tables.find((x) => x.id === tableId);
  const names = new Map<string, string>();
  for (const id of table?.seats ?? []) {
    const seat = state.seats.find((s) => s.id === id);
    if (seat?.holder) names.set(seat.holder, seat.holderName ?? seat.holder);
  }
  const organizer = state.participants.find((p) => p.role === "host");
  if (epic && organizer && !epic.tables.some((x) => x.id !== tableId && x.host === organizer.id)) {
    names.set(organizer.id, organizer.name);
  }
  const people: EpicButtonModel[] = [...names].map(([id, name]) => ({
    stop: epicRowKey("host", tableId, id),
    label: name,
    look: table?.host === id ? "primary" : "secondary",
    action: { type: "host", table: tableId, participant: id },
  }));
  if (table?.host) {
    people.push({
      stop: epicRowKey("host", tableId, "none"),
      label: t("epic.table.hostTake"),
      look: "secondary",
      action: { type: "host", table: tableId, participant: null },
    });
  }
  return { people, nobody: names.size === 0 ? t("epic.table.hostNobody") : null };
}

export function epicSheetModelOf(input: EpicSheetInput): EpicSheetBuild {
  const { data, state } = input;
  const reach = new Map<string, ReachEntry>();
  const epic = state.epic;
  const base = {
    reach: null,
    tables: [] as EpicTableModel[],
    people: [] as EpicButtonModel[],
    hostNobody: null,
    rename: null,
  };
  if (data.kind === "rename") {
    return {
      reach,
      model: {
        ...base,
        kind: "rename",
        title: t("epic.table.newName"),
        doneLabel: "OK",
        note: null,
        rename: { value: input.value, label: t("epic.table.newName") },
      },
    };
  }
  if (data.kind === "host") {
    const { people, nobody } = peopleOf(state, data.table);
    return {
      reach,
      model: {
        ...base,
        kind: "host",
        title: t("epic.table.hostPickTitle", {
          table: epic?.tables.find((x) => x.id === data.table)?.name ?? data.table,
        }),
        doneLabel: t("epic.sheet.close"),
        note: null,
        people,
        hostNobody: nobody,
      },
    };
  }
  return {
    reach,
    model: {
      ...base,
      kind: "tables",
      title: t("epic.sheet.title"),
      doneLabel: t("epic.sheet.close"),
      reach: epic ? reachOf(input, reach) : null,
      tables: tablesOf(state),
      note: input.note,
    },
  };
}
