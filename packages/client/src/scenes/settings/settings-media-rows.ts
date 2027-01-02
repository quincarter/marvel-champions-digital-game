/**
 * The installed app's Downloaded media row (#1486): the parts it can have (the card language's cards, the English cards
 * beside another language, the art, the music), each with Download and Remove, and a running download with Cancel. Words and numbers
 * only here; the store does the work (`shared/stores/media-download.store.ts`), and the page redraws as its signals change
 * (`settings-watch.ts`).
 */
import { artLanguageNow, cardArtStyleNow } from "../../art/art-source.js";
import type { CardLanguage } from "../../art/card-language.js";
import type {
  SettingsMediaAction,
  SettingsMediaInput,
  SettingsMediaLineInput,
  SettingsMediaPartInput,
} from "../../components/settings/settings.types.js";
import {
  anyMediaDownloadable,
  artBundled,
  mediaBundled,
  musicBundled,
  partBundled,
} from "../../platform/media-bundled.js";
import { t, type MessageKey } from "../../i18n/translate.js";
import type { MediaMoveProgress } from "../../platform/native-media.js";
import { openExternal } from "../../platform/platform.js";
import type { MediaFolderOutcome, MediaFolderStore } from "../../shared/stores/media-folder.store.js";
import type {
  MediaDownloadStore,
  MediaFileResult,
  MediaRepairResult,
} from "../../shared/stores/media-download.store.js";
import { mediaStoreNow } from "../../shared/stores/media-store-loader.js";
import { startPartsDownload } from "../../view/media-offer.js";
import {
  bytesLabel,
  endMediaRestart,
  forgetMediaChoices,
  markPartChoice,
  minutesLeft,
  missingCardPacks,
  percentLabel,
  restartMediaSetup,
  speedLabel,
} from "../../view/media-setup-model.js";
import {
  ALL_MEDIA_PAGE,
  mediaSettingsParts,
  partialBytes,
  roomShort,
  type MediaSettingsPart,
} from "../../view/media-settings-model.js";
import { CANCELLED, METERED, type MediaPart } from "../../view/media-download-model.js";
import { PART_DOWNLOAD_KEYS, partDownloadOffer, pressPartDownload } from "../../view/part-download-offer.js";
import type { SettingsItemId } from "../../view/settings-sections.js";
import type { SettingsHost, SettingsItem } from "./settings-items.js";

const NAME: Record<MediaSettingsPart["part"], (lang: string) => MessageKey> = {
  otherCards: (lang) => `media.parts.cards.${lang}.name` as MessageKey,
  otherV2Art: (lang) => `media.parts.v2Art.${lang}.name` as MessageKey,
  cards: (lang) => `media.parts.cards.${lang}.name` as MessageKey,
  keepEnglish: () => "media.parts.cards.en.name",
  v2Art: () => "media.parts.v2Art.name",
  art: () => "media.parts.art.name",
  music: () => "media.parts.music.name",
};
const SUB: Record<MediaSettingsPart["part"], (lang: string) => MessageKey> = {
  otherCards: () => "media.settings.otherSub",
  otherV2Art: () => "media.settings.otherSub",
  cards: (lang) => `media.parts.cards.${lang}.sub` as MessageKey,
  keepEnglish: () => "media.parts.keepEnglish.sub",
  v2Art: () => "media.parts.v2Art.sub",
  art: () => "media.parts.art.sub",
  music: () => "media.parts.music.sub",
};

const REPAIR_NOTICE: Record<MediaRepairResult, MessageKey> = {
  ok: "media.settings.repair.ok",
  repairing: "media.settings.repair.found",
  done: "media.settings.repair.done",
  noRoom: "media.settings.repair.noRoom",
  failed: "media.settings.repair.failed",
};

const FILE_NOTICE: Record<MediaFileResult, MessageKey> = {
  adding: "media.settings.file.adding",
  done: "media.settings.file.done",
  nothing: "media.settings.file.nothing",
  busy: "media.settings.file.busy",
  wrongFile: "media.settings.file.wrong",
  noRoom: "media.settings.file.noRoom",
  failed: "media.settings.file.failed",
};

const FOLDER_PROBLEM: Record<Extract<MediaFolderOutcome, { kind: "refused" }>["problem"], MessageKey> = {
  same: "media.settings.folder.same",
  inside: "media.settings.folder.inside",
  game: "media.settings.folder.game",
  other: "media.settings.folder.otherGame",
  taken: "media.settings.folder.taken",
  readOnly: "media.settings.folder.readOnly",
  noRoom: "media.settings.folder.noRoom",
};

/** The visits to Settings where "Remove all" was pressed and its question waits for an answer, and when it was asked. */
const clearAsked = new WeakMap<object, number>();
/** A question's answer takes the place of the button that asked it, so a double press must not answer: nobody reads faster. */
const CLEAR_READ_MS = 700;

/** Adds the media row to `items` where the app can download media; nothing on the web (no store is loaded there). */
export function mediaRow(
  host: SettingsHost,
  items: Map<SettingsItemId, SettingsItem>,
  store: MediaDownloadStore | null = mediaStoreNow(),
): void {
  if (!store?.available || !anyMediaDownloadable()) return;
  const lang = artLanguageNow();
  const state = store.mediaState.get();
  const free = state?.freeBytes ?? 0;
  const running = store.running.get();
  // A removal holds the shell like a download does: no Download or Remove meanwhile. So does a download the shell runs that
  // this store did not start (Android's service carrying on after the page reloaded).
  const shellBusy = state?.running === true;
  const checking = store.checking.get();
  const busy = running || store.removing.get() || checking || shellBusy;
  // The files go to another folder, or a move the last run did not finish is being cleaned up.
  const moved = store.folder?.progress.get() ?? null;
  const moving = moved !== null || state?.moving === true;
  // The folder the player chose is not there: what is in it is unknown, and only the folder can be seen to.
  const missing = state?.missing === true;
  const summary = store.summary.get();
  const planned = running ? new Set(store.plan.get().map((p) => p.name)) : new Set<string>();
  // What the build carries is not listed: its cards (and every other language's, which it does not offer), art and music.
  const parts = (
    missing ? [] : mediaSettingsParts(store.packs, lang, store.installedNames.get(), planned, store.presentNames.get())
  )
    .filter((part) => (part.part === "music" ? !musicBundled() : part.part === "art" ? !artBundled() : !mediaBundled()))
    // The version 2 style pictures are offered with their style; with the official style only what is here is listed.
    .filter(
      (part) => part.part !== "v2Art" || part.state !== "missing" || part.downloading || cardArtStyleNow() === "v2",
    );

  // On mobile data (Android) a download asks first, as the parts screen does: Download now, or wait for Wi-Fi.
  const metered = state?.metered === true;
  const press: Record<string, () => void> = {};
  const inputs: SettingsMediaPartInput[] = parts.map((part) => {
    // The installer already carries its own languages' cards, the art and the music: only the other languages are offered.
    const bundled = partBundled(part.part, part.part === "keepEnglish" ? "en" : (part.language ?? lang));
    const download = bundled
      ? null
      : downloadAction(
          part,
          Number.isFinite(state?.freeBytes) ? free : null,
          partialBytes(
            store.packs.filter((p) => part.packs.includes(p.name)),
            state,
          ),
          busy,
        );
    const remove = removeAction(part, busy);
    const id = part.language ? `${part.part === "otherV2Art" ? "other-v2" : "other"}-${part.language}` : part.part;
    // Another language's pictures can only be removed.
    const wanted = part.part === "otherCards" || part.part === "otherV2Art" ? null : part.part;
    if (download && wanted) {
      // Download on mobile data is the player's choice to use it; on Wi-Fi it stays Wi-Fi only, so a resume on mobile data waits.
      press[`media:${id}:download`] = () => {
        startPartsDownload(store, lang, new Set([wanted]), false);
      };
      if (metered) {
        press[`media:${id}:wifi`] = () => {
          startPartsDownload(store, lang, new Set([wanted]), true);
        };
      }
    }
    if (remove) {
      press[`media:${id}:remove`] = () => {
        const missingBefore = new Set(
          missingCardPacks(store.packs, lang, store.installedNames.get()).map((p) => p.name),
        );
        void store
          .remove(part.installedPacks)
          .then((removed) => {
            // Only a removal that went through is the player's record: a failed one leaves the part kept current.
            if (removed && wanted) markPartChoice(wanted, false);
            return refetchCardsAfterRemoval(store, lang, missingBefore);
          })
          .catch(() => {})
          .then(() => host.redraw());
      };
    }
    return {
      id,
      name: t(NAME[part.part](part.language ?? lang)),
      sub: t(SUB[part.part](part.language ?? lang)),
      status: statusOf(part, lang),
      state: part.state,
      downloading: part.downloading,
      download,
      waitWifi: download && metered && wanted ? { ...download, label: t("media.parts.waitWifi") } : null,
      remove,
    };
  });
  press["media:cancel"] = () => void (moved && store.folder ? store.folder.cancel() : store.cancel());
  // One file with every part, for a device that is offline or on a slow line (#1621).
  press["media:file"] = () => {
    void store
      .addFromFile(
        lang,
        { title: t("media.settings.file"), filterName: t("media.settings.file.type") },
        // What the build carries has no row here to remove it with, and needs no second copy.
        (pack) =>
          !(pack.dir.startsWith("music/")
            ? musicBundled()
            : pack.dir.startsWith("art/")
              ? artBundled()
              : mediaBundled()),
        // Only once it is in: a cancelled or failed file must not have the next launch download the parts instead.
        (added) => added.forEach((part) => markPartChoice(part, true)),
      )
      .then(() => host.redraw());
  };
  press["media:file:link"] = () => openExternal(ALL_MEDIA_PAGE);
  // Repair reads what is installed and downloads again what is damaged (#1621): offered once anything is installed.
  const repairOpen = parts.some((part) => part.installedPacks.length > 0);
  // The damaged packs wait for Wi-Fi: the same button now offers mobile data, the only way to them for a language not in use.
  const repairWaits = metered && !busy && store.repaired.get() === "repairing";
  if (repairOpen) press["media:repair"] = () => void (repairWaits ? store.repairNow() : store.repair(lang));
  // The first-launch flow again, from Title's Settings only; it waits for a running download or removal (the flow's own
  // download would queue behind it).
  const restartOpen = !missing && host.doors.canOpenMediaSetup();
  if (restartOpen) {
    press["media:restart"] = () => {
      if (store.running.get() || store.removing.get() || store.checking.get()) return;
      void host.doors.openMediaSetup(restartMediaSetup, endMediaRestart);
    };
  }

  // Everything at once, for a player about to delete a game that has no uninstaller to do it (#1621): asked first.
  // Also with the folder in use away, for what is still in one used before (#1827).
  const here = !missing && (store.presentNames.get().size > 0 || state?.files === true);
  const elsewhere = state?.elsewhere === true;
  const clearOpen = store.canRemoveAll && (here || elsewhere);
  const asking = clearOpen && !busy && clearAsked.has(host.doors);
  if (clearOpen) {
    press["media:clear"] = () => {
      const asked = clearAsked.get(host.doors);
      if (asked === undefined) clearAsked.set(host.doors, performance.now());
      else if (performance.now() - asked < CLEAR_READ_MS) return;
      else {
        clearAsked.delete(host.doors);
        // Recorded first: a game closed as it deletes must not download it all again at the next launch.
        const putBack = forgetMediaChoices();
        const away = store.mediaState.get()?.missing === true;
        void store.removeAll().then((result) => {
          // Not after "partly": nothing is installed any more then, and the old choices would have the next launch
          // download it all again. With the folder in use away only older ones were cleared: what is in it stays.
          if (result === "refused" || (away && result === "partly")) putBack();
          host.redraw();
        });
      }
      host.redraw();
    };
    press["media:clear:link"] = () => {
      clearAsked.delete(host.doors);
      host.redraw();
    };
  }

  const speed = store.speed.get();
  const secs = store.secondsLeft.get();
  const minutes = secs === null ? null : minutesLeft(secs);
  const failed = !running && summary.failed.length > 0;
  // A wait for Wi-Fi can be called off too: it would download by itself later.
  const waiting = store.waitingForWifi.get();
  const { doneBytes, fraction } = store.arrived.get();
  const cardsMissing = parts.some((p) => p.part === "cards" && p.state !== "installed" && !partBundled("cards", lang));
  const canDownload = !busy && inputs.some((p) => p.download && !p.download.disabled);
  const repaired = store.repaired.get();
  const stopped = failed ? noticeAfterStop(summary.failed.map((f) => f.error)) : "";
  // Said beside the Repair button, which on a phone is far below the notice. A repair whose download stopped says why.
  const repairStatus = !repaired ? "" : (repaired === "repairing" && stopped) || t(REPAIR_NOTICE[repaired]);
  const fileAdded = store.fileAdded.get();
  const notRemoved = store.removeFailed.get();
  const notice = notRemoved?.length
    ? t("media.settings.removeLeft", { paths: notRemoved.join(", ") })
    : missing
      ? t("media.settings.folder.missing")
      : notRemoved
        ? t("media.settings.removeFailed")
        : // A file that could not be read says so beside its own button: nothing is wrong with the connection.
          failed && !(store.runFromFile && fileAdded === "failed")
          ? // A wait says so under its bar, beside its Cancel: on a phone this notice is far above them.
            waiting
            ? ""
            : stopped
          : metered && canDownload
            ? t("media.parts.metered")
            : cardsMissing && !running
              ? t("media.settings.cardsMissing")
              : "";
  const busyReason = t(
    moving
      ? "media.settings.folder.wait"
      : checking
        ? "media.settings.repair.wait"
        : store.removing.get()
          ? "media.settings.restartRemoving"
          : "media.settings.restartBusy",
  );
  const media: SettingsMediaInput = {
    // The section's own heading already says it (the search still finds the row by `title`).
    title: "",
    detail: t("media.settings.detail"),
    parts: inputs,
    progress: moved
      ? moveProgress(moved, lang)
      : running || waiting
        ? {
            fraction,
            percent: percentLabel(fraction, lang),
            line: [
              `${bytesLabel(doneBytes, lang)} / ${bytesLabel(summary.totalBytes, lang)}`,
              speed === null ? "" : speedLabel(speed, lang),
              secs === null ? "" : minutes === null ? t("media.splash.leftSoon") : t("media.splash.left", { minutes }),
            ]
              .filter(Boolean)
              .join(" · "),
            note: waiting
              ? stopped
              : store.outlivesGame
                ? t("media.settings.stays")
                : state?.resumes && !store.runFromFile
                  ? t("media.settings.resumes")
                  : "",
            label: t("media.strip.label"),
            cancelLabel: t("media.settings.cancel"),
          }
        : null,
    free: free > 0 ? t("media.settings.free", { size: bytesLabel(free, lang) }) : "",
    notice,
    folder: store.folder ? folderLine(host, store, store.folder, press, busy, lang) : null,
    file: missing
      ? null
      : {
          label: t("media.settings.file"),
          detail: t("media.settings.file.detail"),
          disabled: busy,
          reason: "",
          status: fileAdded ? t(FILE_NOTICE[fileAdded]) : "",
          link: t("media.settings.file.get"),
        },
    repair: repairOpen
      ? {
          label: t(
            checking
              ? "media.settings.repair.checking"
              : repairWaits
                ? "media.splash.mobileNow"
                : "media.settings.repair",
          ),
          detail: t("media.settings.repair.detail"),
          disabled: busy,
          reason: busy && !checking && !repairStatus ? busyReason : "",
          status: repairStatus,
        }
      : null,
    restart: restartOpen
      ? {
          label: t("media.settings.restart"),
          detail: t("media.settings.restartDetail"),
          disabled: busy,
          reason: busy ? busyReason : "",
        }
      : null,
    clear: clearOpen
      ? {
          label: t(asking ? "media.settings.clear.yes" : "media.settings.clear"),
          detail: t(
            !asking
              ? "media.settings.clear.detail"
              : missing
                ? "media.settings.clear.askAway"
                : elsewhere
                  ? "media.settings.clear.askElsewhere"
                  : "media.settings.clear.ask",
          ),
          disabled: busy,
          reason: busy ? busyReason : "",
          ...(asking ? { link: t("media.settings.clear.no") } : {}),
        }
      : null,
  };
  items.set("media", {
    title: t("media.settings.title"),
    detail: media.detail,
    row: { kind: "media", media },
    press,
  });
}

/**
 * How much of a move is done. Cancelling it changes nothing: the old folder is in use until the end. There is no Cancel
 * before the shell's first report, when it would not hear one, nor once only the old copy is left to delete.
 */
function moveProgress(
  { done, total, cleaning = false }: MediaMoveProgress,
  lang: CardLanguage,
): SettingsMediaInput["progress"] {
  const fraction = cleaning ? 1 : total > 0 ? done / total : 0;
  return {
    fraction,
    percent: percentLabel(fraction, lang),
    line: total > 0 ? `${bytesLabel(done, lang)} / ${bytesLabel(total, lang)}` : "",
    note: t(cleaning ? "media.settings.folder.cleaningNote" : "media.settings.folder.movingNote"),
    label: t("media.settings.folder.moving"),
    cancelLabel: cleaning || total === 0 ? "" : t("media.settings.cancel"),
  };
}

/**
 * The folder the media is kept in (#1827), with Change folder and the way back to the default one. Once one is picked it
 * turns into the question whether to move what is downloaded, and while the folder is missing into the ways out of that.
 */
function folderLine(
  host: SettingsHost,
  store: MediaDownloadStore,
  folder: MediaFolderStore,
  press: Record<string, () => void>,
  busy: boolean,
  lang: CardLanguage,
): SettingsMediaLineInput {
  const state = store.mediaState.get();
  const redraw = (): void => host.redraw();
  const pick = (): void => void folder.pick(t("media.settings.folder.dialog")).then(redraw);
  const toDefault = (): void => void folder.useDefault().then(redraw);
  const asking = folder.asking.get();
  if (asking) {
    const answer = (act: () => void) => (): void => {
      if (performance.now() - asking.at < CLEAR_READ_MS) return;
      act();
      redraw();
    };
    press["media:folder"] = answer(() => void folder.answer(true).then(redraw));
    press["media:folder:leave"] = answer(() => void folder.answer(false).then(redraw));
    press["media:folder:keep"] = answer(() => folder.dismiss());
    return {
      label: t("media.settings.folder.move"),
      detail: t("media.settings.folder.ask"),
      path: asking.path,
      disabled: busy,
      reason: "",
      blocked: asking.fits ? "" : t("media.settings.folder.noMove", { size: bytesLabel(asking.needed, lang) }),
      more: [
        { id: "leave", label: t("media.settings.folder.leave") },
        { id: "keep", label: t("media.settings.cancel") },
      ],
    };
  }
  const missing = state?.missing === true;
  press["media:folder"] = missing ? () => void store.refresh().then(redraw) : pick;
  press["media:folder:pick"] = pick;
  press["media:folder:default"] = toDefault;
  const more = [
    ...(missing ? [{ id: "pick", label: t("media.settings.folder.other") }] : []),
    ...(state?.chosen ? [{ id: "default", label: t("media.settings.folder.default") }] : []),
  ];
  return {
    label: t(missing ? "media.settings.folder.look" : "media.settings.folder"),
    detail: t(missing ? "media.settings.folder.notFound" : "media.settings.folder.detail"),
    path: state?.root ?? "",
    disabled: busy || state === null,
    reason: "",
    status: folderStatus(folder.outcome.get(), lang),
    more,
  };
}

/** How the last change of folder went. */
function folderStatus(outcome: MediaFolderOutcome | null, lang: CardLanguage): string {
  switch (outcome?.kind) {
    case undefined:
      return "";
    case "refused":
      return t(FOLDER_PROBLEM[outcome.problem], { size: bytesLabel(outcome.needed, lang) });
    case "moved":
      return outcome.left === null
        ? t("media.settings.folder.moved")
        : t("media.settings.folder.movedLeft", { path: outcome.left });
    case "changed":
      return outcome.left === null
        ? t("media.settings.folder.changed")
        : t("media.settings.folder.changedLeft", { path: outcome.left });
    case "away":
      return t("media.settings.folder.changedAway", { path: outcome.left });
    case "stopped":
      return t("media.settings.folder.stopped");
    case "busy":
      return t("media.settings.folder.busy");
    case "failed":
      return t("media.settings.folder.failed");
  }
}

/**
 * Adds the version 2 style pictures' download under the Card art style row, for a player in the installed app who turned
 * that style on and does not have them yet (the user, 2026-12-29). Call it only while the style is on.
 */
export function offerV2Art(
  items: Map<SettingsItemId, SettingsItem>,
  store: MediaDownloadStore | null = mediaStoreNow(),
): void {
  const item = items.get("core-art");
  const lang = artLanguageNow();
  const offer = partDownloadOffer(store, lang, "v2Art");
  if (item?.row.kind !== "choice" || offer === null) return;
  const press = (key: string): [string, () => void] => [
    `core-art:${key}`,
    () => void pressPartDownload(store, lang, "v2Art", key),
  ];
  items.set("core-art", {
    ...item,
    row: { ...item.row, offer },
    press: { ...item.press, ...Object.fromEntries([press(PART_DOWNLOAD_KEYS.now), press(PART_DOWNLOAD_KEYS.wifi)]) },
  });
}

/** What a stopped download says: a cancel is "stopped", a metered stop "waiting for Wi-Fi", the rest a failure. */
function noticeAfterStop(errors: readonly string[]): string {
  const real = errors.filter((error) => error !== CANCELLED);
  if (real.length === 0) return t("media.settings.cancelled");
  return real.every((error) => error === METERED) ? t("media.splash.waitingWifi") : t("media.splash.failed");
}

function statusOf(part: MediaSettingsPart, lang: Parameters<typeof bytesLabel>[1]): string {
  if (part.downloading) return t("media.settings.downloading");
  if (part.state === "installed") return t("media.settings.installed", { size: bytesLabel(part.bytes, lang) });
  if (part.state === "partial") return t("media.settings.partial", { size: bytesLabel(part.missingBytes, lang) });
  return t("media.settings.missing", { size: bytesLabel(part.bytes, lang) });
}

/** Download, for a part with something missing; off while another download runs or the room is short. */
function downloadAction(
  part: MediaSettingsPart,
  free: number | null,
  have: number,
  running: boolean,
): SettingsMediaAction | null {
  if (part.state === "installed") return null;
  const noRoom = free !== null && roomShort(part.missingBytes, free, have);
  return {
    label: t("media.parts.download", { size: bytesLabel(part.missingBytes, artLanguageNow()) }),
    disabled: running || part.downloading || noRoom,
    reason: noRoom ? t("media.settings.noRoom") : "",
  };
}

/** Remove, for a part with something installed; never the card language's own cards while it is selected. */
function removeAction(part: MediaSettingsPart, running: boolean): SettingsMediaAction | null {
  if (part.installedPacks.length === 0) return null;
  return {
    label: t("media.settings.remove"),
    disabled: running || part.inUse,
    reason: part.inUse ? t("media.settings.inUse") : "",
  };
}

/**
 * After a removal, fetches the cards in use that went missing with it, over Wi-Fi only: removing the English set under
 * Spanish takes the files the English fill-in would have given, and nothing else fetches it before the next launch.
 * Only what the removal took: card packs already missing before it (a player who chose Not now) stay missing.
 */
export async function refetchCardsAfterRemoval(
  store: Pick<MediaDownloadStore, "packs" | "installedNames" | "start" | "plan">,
  lang: CardLanguage,
  missingBefore: ReadonlySet<string>,
): Promise<void> {
  const missing = missingCardPacks(store.packs, lang, store.installedNames.get());
  if (!missing.some((p) => !missingBefore.has(p.name))) return;
  // Packs already in a plan (cards waiting for Wi-Fi) are not skipped: this start joins that plan, and must keep them.
  const planned = new Set(store.plan.get().map((p) => p.name));
  const skip = new Set([...missingBefore].filter((name) => !planned.has(name)));
  await store.start(lang, new Set<MediaPart>(["cards"]), { wifiOnly: true, skip });
}
