/** What the pool's filter, sort and view events do to the state: each one narrows the pool and sends it back to its top. */
import type { Trait } from "@mc/content";
import {
  singleChoiceOf,
  stepChoice,
  withCycles,
  type FilterChoice,
  type PoolFilter,
  type PoolSort,
} from "../../view/deck-builder-model.js";
import { choicesWithPicks as withPicks } from "../../view/pool-pick-rows.js";
import { inputDevice } from "../../platform/input-device.js";
import { t } from "../../i18n/translate.js";
import type { DeckBuilderEventDetail } from "../../components/deck-builder/shared/deck-builder-events.types.js";
import type { PoolPickSheetData } from "../pool-pick-sheet.js";
import type { SearchHelpSheetData } from "../search-help-sheet.js";
import { SCENES } from "../keys.js";
import type { BuilderHost } from "./builder-host.js";
import { QUICK_FILTERS, SORT_CYCLE, TYPE_FILTERS, thenChoicesFor } from "./filters-data.js";
import { packInfos, withLockedPacks } from "./pool-data.js";
import { myPacksPref, setMyPacksPref } from "../../progression/my-packs.js";

/** A new filter, kept for the next visit: the pool starts again from its top. */
function apply(host: BuilderHost, filter: PoolFilter): void {
  host.state.filter = withLockedPacks(filter);
  host.rememberView();
  host.resetPool();
  host.compose();
}

function resort(host: BuilderHost, sort: PoolSort): void {
  host.state.sort = sort;
  host.rememberView();
  host.resetPool();
  host.compose();
}

/** The search box's text changed: the pool is ranked for it and redrawn from its top. */
export function applyFilterText(host: BuilderHost, value: string): void {
  host.state.filterText = value;
  host.resetPool();
  host.state.poolSearch?.request(value);
}

/** The pack or wave picker (issue #977): every press applies at once, so the pool behind it updates. */
function openPoolPick(
  host: BuilderHost,
  title: string,
  choices: readonly FilterChoice[],
  chosen: readonly string[] | null | undefined,
  onChange: (chosen: readonly string[]) => void,
): void {
  const { screen } = host;
  if (screen.isActive(SCENES.poolPick)) return;
  screen.launch(SCENES.poolPick, {
    from: screen.key,
    title,
    choices,
    chosen: chosen ?? [],
    onChange: (next) => {
      if (screen.alive()) onChange(next);
    },
    onClose: () => {
      if (screen.alive()) host.compose();
    },
  } satisfies PoolPickSheetData);
}

/** The search cheat sheet (issue #531): Use puts an example in the search and closes it. */
function openSearchHelp(host: BuilderHost): void {
  const { screen } = host;
  if (screen.isActive(SCENES.searchHelp)) return;
  screen.launch(SCENES.searchHelp, {
    from: screen.key,
    onUse: (query) => {
      applyFilterText(host, query);
      host.compose();
    },
    onClose: () => {
      if (screen.alive()) host.compose();
    },
  } satisfies SearchHelpSheetData);
}

/** True for an event this handles; false leaves it to the caller. */
export function handleFilterEvent(host: BuilderHost, detail: DeckBuilderEventDetail): boolean {
  const { state } = host;
  const deck = state.deck;
  switch (detail.type) {
    case "show":
      // Locked packs is the one "My packs" switch every screen shares (issue #1302): the builder shows what the switch
      // now holds, so it never disagrees with the other screens.
      if (detail.key === "hideLocked") {
        setMyPacksPref(!state.filter.hideLocked);
        apply(host, { ...state.filter, hideLocked: myPacksPref() });
        return true;
      }
      apply(host, { ...state.filter, [detail.key]: !state.filter[detail.key] });
      return true;
    case "type-filter":
      apply(host, { ...state.filter, type: TYPE_FILTERS.find((f) => f.id === detail.id)?.type ?? null });
      return true;
    case "quick": {
      const chip = QUICK_FILTERS.find((f) => f.id === detail.id);
      if (chip) apply(host, chip.apply(state.filter, !chip.isOn(state.filter)));
      return true;
    }
    // The steppers and pickers walk what the pool holds under the other filters, which the pool worker works out.
    case "trait": {
      if (!deck || !state.identity) return true;
      state.withChoices(deck, ({ traits }) =>
        apply(host, { ...state.filter, trait: stepChoice(traits, state.filter.trait, detail.dir) as Trait | null }),
      );
      return true;
    }
    case "pack-step": {
      if (!deck || !state.identity) return true;
      state.withChoices(deck, ({ packs }) => {
        // With several packs picked, an arrow steps from "All packs": it goes back to one pack at a time.
        const next = stepChoice(packs, singleChoiceOf(state.filter.packCodes), detail.dir);
        apply(host, { ...state.filter, packCodes: next ? [next] : null });
      });
      return true;
    }
    case "pack-pick": {
      if (!deck || !state.identity) return true;
      state.withChoices(deck, ({ packs }) => {
        // Every pack, for picks the other filters have emptied: they stay in the picker, ticked (PR #980 review).
        const all = packInfos().map((p) => ({ id: p.code, name: p.name, group: p.cycleName }));
        openPoolPick(
          host,
          t("deckBuilder.pickPacksTitle"),
          withPicks(packs, state.filter.packCodes, all),
          state.filter.packCodes,
          (chosen) => apply(host, { ...state.filter, packCodes: chosen.length ? chosen : null }),
        );
      });
      return true;
    }
    case "cycle-pick": {
      if (!deck || !state.identity) return true;
      state.withChoices(deck, ({ cycles }) => {
        // Every wave, for picks the other filters have emptied: they stay in the picker, ticked (PR #980 review).
        const all = [...new Map(packInfos().map((p) => [p.cycleId, { id: p.cycleId, name: p.cycleName }])).values()];
        openPoolPick(
          host,
          t("deckBuilder.pickWavesTitle"),
          withPicks(cycles, state.filter.cycleIds, all),
          state.filter.cycleIds,
          (chosen) => apply(host, withCycles(state.filter, chosen)),
        );
      });
      return true;
    }
    case "sort": {
      const { primary, secondary } = state.sort;
      const at = Math.max(0, SORT_CYCLE.indexOf(primary));
      const next = SORT_CYCLE[(at + 1) % SORT_CYCLE.length]!;
      // Name and Match hide Then (`thenChoicesFor`), so a second key chosen before is dropped with it.
      resort(host, {
        primary: next,
        secondary: secondary === next || thenChoicesFor(next).length === 1 ? null : secondary,
      });
      return true;
    }
    case "then": {
      const { primary, secondary } = state.sort;
      const choices = thenChoicesFor(primary);
      const at = Math.max(0, choices.indexOf(secondary));
      resort(host, { primary, secondary: choices[(at + 1) % choices.length] ?? null });
      return true;
    }
    case "filters-toggle":
      state.filtersOpen = !state.filtersOpen;
      host.compose();
      if (inputDevice().mode === "keyboard" || inputDevice().mode === "pad") host.focusKey("filters-toggle");
      return true;
    case "search":
      if (detail.text !== state.filterText) applyFilterText(host, detail.text);
      return true;
    case "search-help":
      openSearchHelp(host);
      return true;
    case "pool-view":
      state.poolView = state.poolView === "grid" ? "list" : "grid";
      host.rememberView();
      host.resetPool();
      host.compose();
      return true;
    default:
      return false;
  }
}
