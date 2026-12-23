/** The words of "Your data" (issue #1159): the section, the file's preview and the games checklist. Pure. */
import type {
  AccountDataModel,
  AccountGamePickModel,
  AccountImportModel,
  AccountReplaceModel,
} from "../../components/account/shared/account-models.types.js";
import { artLanguageNow } from "../../art/art-source.js";
import { listAnd, t, tPlural } from "../../i18n/translate.js";
import type { AddOutcome } from "../../save-data/add-save-data.js";
import type {
  AccountDataState,
  AccountFileGame,
  AccountImportState,
  AccountSaveCounts,
} from "../../shared/stores/account-data.state.js";

/** A file's moment for the card language, or "" for one no date can hold (`Intl` would throw). */
const whenOf = (at: number): string =>
  at && !Number.isNaN(new Date(at).getTime())
    ? new Intl.DateTimeFormat(artLanguageNow(), { dateStyle: "medium", timeStyle: "short" }).format(at)
    : "";

const countsLine = (counts: AccountSaveCounts): string =>
  listAnd([
    tPlural("sync.joinExisting.games", counts.games),
    tPlural("sync.joinExisting.campaigns", counts.campaigns),
    tPlural("sync.joinExisting.decks", counts.decks),
  ]);

/** What an import did: how many went in, and how many were here already. */
export function addedLine(outcome: AddOutcome): string {
  const { games, campaigns, decks } = outcome.added;
  const said = [
    games + campaigns + decks > 0
      ? t("account.data.added", { what: countsLine(outcome.added) })
      : t(outcome.progress ? "account.data.addedProgress" : "account.data.nothingNew"),
  ];
  if (outcome.present > 0) said.push(tPlural("account.data.present", outcome.present));
  if (outcome.copiesSkipped > 0) said.push(tPlural("account.data.copiesSkipped", outcome.copiesSkipped));
  return said.join(" ");
}

/** What a replace did: what the account holds now. */
export function replacedLine(
  outcome: AccountSaveCounts & { readonly copiesSkipped: number; readonly uploaded: boolean },
): string {
  const key = outcome.uploaded ? "account.data.replace.done" : "account.data.replace.donePending";
  const said = [t(key, { what: countsLine(outcome) })];
  if (outcome.copiesSkipped > 0) said.push(tPlural("account.data.copiesSkipped", outcome.copiesSkipped));
  return said.join(" ");
}

function statusOf(data: AccountDataState): AccountDataModel["status"] {
  const said = data.status;
  if (!said || said.tone === "none") return null;
  return said.tone === "error"
    ? { tone: "error", text: t("saveData.problem", { text: said.text }) }
    : { tone: said.tone, text: said.text };
}

function preview(importing: AccountImportState, data: AccountDataState): AccountImportModel {
  const saved = whenOf(importing.file.exportedAt);
  const addable = importing.games.some((game) => !game.here);
  return {
    heading: t("account.data.import.heading"),
    busy: data.busy !== null,
    file: {
      heading: t("account.data.import.file"),
      lines: [countsLine(importing.inFile), ...(saved ? [t("account.data.import.savedOn", { when: saved })] : [])],
    },
    here: { heading: t("account.data.import.here"), lines: [countsLine(importing.here)] },
    // Data, so a choice can be added without the element changing.
    choices: [
      { key: "all", label: t("account.data.all"), detail: t("account.data.allDetail"), primary: true },
      {
        key: "games",
        label: t("account.data.games"),
        detail: t(addable ? "account.data.gamesDetail" : "account.data.gamesNone"),
        disabled: !addable,
      },
      // Never for an empty file: it would only delete.
      ...(importing.inFile.games + importing.inFile.campaigns + importing.inFile.decks > 0
        ? [{ key: "replace" as const, label: t("account.data.replace"), detail: t("account.data.replaceDetail") }]
        : []),
      { key: "cancel", label: t("account.cancel"), detail: t("account.data.cancelDetail") },
    ],
    status: statusOf(data),
  };
}

function gameRow(game: AccountFileGame, picked: ReadonlySet<string>): AccountGamePickModel["rows"][number] {
  const result = game.result ? t(`pastGames.result.${game.result}`) : t("account.data.game.inProgress");
  return {
    id: game.id,
    name: game.name ?? t("account.data.game.unnamed"),
    meta: [...(game.here ? [t("account.data.game.here")] : []), result, whenOf(game.updatedAt)]
      .filter(Boolean)
      .join(" · "),
    checked: !game.here && picked.has(game.id),
    here: game.here,
  };
}

function gamePick(importing: AccountImportState, data: AccountDataState): AccountGamePickModel {
  const count = importing.picked.size;
  return {
    heading: t("account.data.pick.heading"),
    note: t("account.data.pick.note"),
    busy: data.busy !== null,
    rows: importing.games.map((game) => gameRow(game, importing.picked)),
    all: t("account.data.pick.all"),
    none: t("account.data.pick.none"),
    add: { label: tPlural("account.data.pick.add", count), disabled: count === 0 },
    cancel: t("account.cancel"),
    status: statusOf(data),
  };
}

function replaceQuestion(importing: AccountImportState, data: AccountDataState): AccountReplaceModel {
  return {
    heading: t("account.data.replace.heading"),
    lines: [
      t("account.data.replace.deletes", { what: countsLine(importing.asked?.deletes ?? importing.here) }),
      t("account.data.replace.with", { what: countsLine(importing.inFile) }),
      t("account.data.replace.everywhere"),
      t("account.data.replace.kept"),
    ],
    busy: data.busy !== null,
    replacing: data.busy === "replace" && data.writing,
    backup: t("account.data.replace.backup"),
    confirm: t("account.data.replace.confirm"),
    cancel: t("account.cancel"),
    status: statusOf(data),
  };
}

/** The signed-in page's data parts: one of the section, the preview, the checklist or the replace question. */
export function accountDataParts(
  data: AccountDataState,
  busy: boolean,
): {
  readonly data: AccountDataModel | null;
  readonly importing: AccountImportModel | null;
  readonly picking: AccountGamePickModel | null;
  readonly replacing: AccountReplaceModel | null;
} {
  const importing = data.importing;
  const none = { data: null, importing: null, picking: null, replacing: null };
  if (importing?.step === "pick") return { ...none, picking: gamePick(importing, data) };
  if (importing?.step === "replace") return { ...none, replacing: replaceQuestion(importing, data) };
  if (importing) return { ...none, importing: preview(importing, data) };
  return {
    data: {
      heading: t("account.data.heading"),
      busy: busy || data.busy !== null,
      exportLabel: t("account.data.export"),
      importLabel: t("account.data.import"),
      status: statusOf(data),
      mods:
        data.missingMods.length > 0
          ? {
              text: t("account.data.mods", { names: listAnd(data.missingMods.map((pack) => pack.name)) }),
              button: t("account.data.modsButton"),
            }
          : null,
    },
    importing: null,
    picking: null,
    replacing: null,
  };
}
