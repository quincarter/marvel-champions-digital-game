/**
 * The installed app's Downloaded media row (#1486): the parts it can have (the card language's cards, the English cards
 * beside another language, the music), each with Download and Remove, and a running download with Cancel. Words and numbers
 * only here; the store does the work (`shared/stores/media-download.store.ts`), and the page redraws as its signals change
 * (`settings-watch.ts`).
 */
import { artLanguageNow } from "../../art/art-source.js";
import type {
  SettingsMediaAction,
  SettingsMediaInput,
  SettingsMediaPartInput,
} from "../../components/settings/settings.types.js";
import { t, type MessageKey } from "../../i18n/translate.js";
import { mediaDownload } from "../../shared/stores/media-download.store.js";
import { bytesLabel, minutesLeft, percentLabel, speedLabel } from "../../view/media-setup-model.js";
import { mediaSettingsParts, roomShort, type MediaSettingsPart } from "../../view/media-settings-model.js";
import type { MediaPart } from "../../view/media-download-model.js";
import type { SettingsItemId } from "../../view/settings-sections.js";
import type { SettingsHost, SettingsItem } from "./settings-items.js";

const NAME: Record<MediaPart | "otherCards", (lang: string) => MessageKey> = {
  otherCards: (lang) => `media.parts.cards.${lang}.name` as MessageKey,
  cards: (lang) => `media.parts.cards.${lang}.name` as MessageKey,
  keepEnglish: () => "media.parts.cards.en.name",
  music: () => "media.parts.music.name",
};
const SUB: Record<MediaPart | "otherCards", (lang: string) => MessageKey> = {
  otherCards: () => "media.settings.otherSub",
  cards: (lang) => `media.parts.cards.${lang}.sub` as MessageKey,
  keepEnglish: () => "media.parts.keepEnglish.sub",
  music: () => "media.parts.music.sub",
};

/** Adds the media row to `items` where the app can download media; nothing on the web. */
export function mediaRow(host: SettingsHost, items: Map<SettingsItemId, SettingsItem>): void {
  const store = mediaDownload();
  if (!store.available) return;
  const lang = artLanguageNow();
  const state = store.mediaState.get();
  const free = state?.freeBytes ?? 0;
  const running = store.running.get();
  const summary = store.summary.get();
  const planned = running ? new Set(store.plan.get().map((p) => p.name)) : new Set<string>();
  const parts = mediaSettingsParts(store.packs, lang, store.installedNames.get(), planned);

  const press: Record<string, () => void> = {};
  const inputs: SettingsMediaPartInput[] = parts.map((part) => {
    const download = downloadAction(part, state === null ? null : free, running);
    const remove = removeAction(part, running);
    const id = part.part === "otherCards" ? `other-${part.language}` : part.part;
    if (download && part.part !== "otherCards") {
      const wanted = part.part;
      press[`media:${id}:download`] = () => void store.start(lang, new Set([wanted]));
    }
    if (remove) {
      press[`media:${id}:remove`] = () => {
        void store.remove(part.installedPacks).then(() => host.redraw());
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
      remove,
    };
  });
  press["media:cancel"] = () => void store.cancel();

  const speed = store.speed.get();
  const secs = store.secondsLeft.get();
  const minutes = secs === null ? null : minutesLeft(secs);
  const failed = !running && summary.failed.length > 0;
  const cardsMissing = parts.some((p) => p.part === "cards" && p.state !== "installed");
  const notice = failed
    ? summary.failed.every((f) => f.error === "metered")
      ? t("media.splash.waitingWifi")
      : t("media.splash.failed")
    : cardsMissing && !running
      ? t("media.settings.cardsMissing")
      : "";
  const media: SettingsMediaInput = {
    // The section's own heading already says it (the search still finds the row by `title`).
    title: "",
    detail: t("media.settings.detail"),
    parts: inputs,
    progress: running
      ? {
          fraction: summary.fraction,
          percent: percentLabel(summary.fraction, lang),
          line: [
            `${bytesLabel(summary.doneBytes, lang)} / ${bytesLabel(summary.totalBytes, lang)}`,
            speed === null ? "" : speedLabel(speed, lang),
            secs === null ? "" : minutes === null ? t("media.splash.leftSoon") : t("media.splash.left", { minutes }),
          ]
            .filter(Boolean)
            .join(" · "),
          label: t("media.strip.label"),
          cancelLabel: t("media.settings.cancel"),
        }
      : null,
    free: free > 0 ? t("media.settings.free", { size: bytesLabel(free, lang) }) : "",
    notice,
  };
  items.set("media", {
    title: t("media.settings.title"),
    detail: media.detail,
    row: { kind: "media", media },
    press,
  });
}

function statusOf(part: MediaSettingsPart, lang: Parameters<typeof bytesLabel>[1]): string {
  if (part.downloading) return t("media.settings.downloading");
  if (part.state === "installed") return t("media.settings.installed", { size: bytesLabel(part.bytes, lang) });
  if (part.state === "partial") return t("media.settings.partial", { size: bytesLabel(part.missingBytes, lang) });
  return t("media.settings.missing", { size: bytesLabel(part.bytes, lang) });
}

/** Download, for a part with something missing; off while another download runs or the room is short. */
function downloadAction(part: MediaSettingsPart, free: number | null, running: boolean): SettingsMediaAction | null {
  if (part.state === "installed") return null;
  const noRoom = free !== null && roomShort(part.missingBytes, free);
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
