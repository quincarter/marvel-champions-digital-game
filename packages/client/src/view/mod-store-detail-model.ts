/**
 * The pieces of a pack's page that are words, as plain data (`components/mod-store/mc-pack-detail`): the status line, the
 * title block, the text and the gallery's count line. The pictures, the cards and what the buttons do are the scene's and
 * the store's; this only says what the page reads, so all of it is tested without a screen.
 */
import { packLinkHost, type PackLink } from "@mc/content";
import { stepPrefixOf, type InstallStep } from "./mod-store-box-set.js";
import { t } from "../i18n/translate.js";
import { progressOf, type ModStoreTile, type PackPage } from "./mod-store-model.js";
import { galleryCountText, loadStatusText, type LoadStatusLine } from "./pack-gallery-model.js";
import { stateChipOf } from "./mod-store-page-model.js";
import type { PackLinksModel } from "../components/mod-store/mc-pack-links/mc-pack-links.types.js";
import type { PackThumb } from "../components/mod-store/mc-pack-tile/mc-pack-tile.types.js";
import type { PackWebLinksModel } from "../components/mod-store/mc-pack-web-links/mc-pack-web-links.types.js";
import type { PackStatusModel } from "../components/mod-store/mc-pack-status/mc-pack-status.types.js";
import type { PackTitleModel } from "../components/mod-store/mc-pack-title/mc-pack-title.types.js";
import type { InstallProgress } from "../packs/install-pack.js";

/**
 * The line over the buttons: the last failure (an install's, else a removal's) in words, else the requirement the pack waits
 * on, else the progress of the install going, else nothing. A running install with no report yet says it is starting.
 */
export function packStatusOf(input: {
  readonly running: {
    readonly error: string | null;
    readonly progress: InstallProgress | null;
    readonly step?: InstallStep;
  } | null;
  readonly removeError: string | null;
  readonly requirement: string | undefined;
}): PackStatusModel {
  const failure = input.running?.error ?? input.removeError;
  if (failure) return { kind: "failure", text: failure };
  if (!input.running) return input.requirement ? { kind: "requirement", text: input.requirement } : { kind: "none" };
  const { fraction, text } = input.running.progress
    ? progressOf(input.running.progress)
    : { fraction: 0, text: t("modStore.starting") };
  return { kind: "progress", text: `${stepPrefixOf(input.running.step)}${text}`, fraction };
}

export function packTitleOf(tile: ModStoreTile, page: PackPage, failed: boolean): PackTitleModel {
  const chip = stateChipOf(tile, failed);
  return { name: page.title, byline: page.byline, meta: page.meta, chip: chip.text, solid: chip.solid };
}

/** The scrolling text: the load status leads (an installed pack says whether it is working, or why it is not). */
export function packBodyOf(loadStatus: LoadStatusLine | null, body: string): string {
  return loadStatus ? `${loadStatusText(loadStatus)}\n\n${body}` : body;
}

/** The count line over the gallery: "CARDS  ·  9 cards", or the preview's own heading before an install. */
export function galleryHeadingOf(installedOrLoaded: boolean, cardCount: number): string {
  return `${t(installedOrLoaded ? "modStore.cards" : "modStore.cardsPreview")}  ·  ${galleryCountText(cardCount)}`;
}

/**
 * The creator's own links (`pack.json` `links`) as buttons: the label, with the page's language marked ("ES") when it names
 * one, and the address. Null when the pack lists none. Only https addresses pass `parsePackLinks`, which the caller used.
 */
export function packWebLinksOf(links: readonly PackLink[], refused: string | null = null): PackWebLinksModel | null {
  const shown = links.flatMap((link) => {
    const host = packLinkHost(link.url);
    return host === undefined ? [] : [{ link, host }];
  });
  if (shown.length === 0) return null;
  return {
    heading: t("modStore.links.web"),
    links: shown.map(({ link, host }) => ({
      // The address, which no two of a pack's links share (`parsePackLinks`): a link keeps its button wherever it stands.
      key: `weblink:${link.url}`,
      label: link.lang ? `${link.label} (${link.lang.toUpperCase()})` : link.label,
      host,
      url: link.url,
    })),
    ...(refused ? { refused: t("modStore.links.refused", { url: refused }) } : {}),
  };
}

/**
 * The packs a pack's page links to: those it requires, then those it includes, each a small tile (cover and name) that opens
 * its page when the store offers it. One it does not is words: its name while the catalog still lists it (a pack withdrawn
 * from the store), else its id. A pack listed in both groups shows in both, one listed twice in a group once; a group with
 * no pack is left out, and null says the pack links to none.
 */
export function packLinksOf(input: {
  readonly requires: readonly string[];
  readonly includes: readonly string[];
  readonly tileOf: (id: string) => ModStoreTile | undefined;
  /** The name the catalog has for a pack, one it no longer offers included. */
  readonly nameOf: (id: string) => string | undefined;
  readonly thumbOf: (tile: ModStoreTile) => PackThumb;
}): PackLinksModel | null {
  const one = (id: string, group: "requires" | "includes") => {
    const tile = input.tileOf(id);
    if (!tile) {
      const name = input.nameOf(id) ?? id;
      return {
        id,
        group,
        name,
        src: null,
        fit: "contain" as const,
        letter: name.charAt(0).toUpperCase(),
        openable: false,
      };
    }
    const thumb = input.thumbOf(tile);
    return {
      id,
      group,
      name: tile.name,
      src: thumb.src,
      fit: thumb.fit,
      ...(thumb.retry ? { retry: thumb.retry } : {}),
      letter: tile.name.charAt(0).toUpperCase(),
      openable: true,
    };
  };
  const group = (id: "requires" | "includes", label: string) => ({
    id,
    label,
    links: [...new Set(input[id])].map((pack) => one(pack, id)),
  });
  const groups = [
    group("requires", t("modStore.links.requires")),
    group("includes", t("modStore.links.includes")),
  ].filter(({ links }) => links.length > 0);
  return groups.length > 0 ? { groups } : null;
}
