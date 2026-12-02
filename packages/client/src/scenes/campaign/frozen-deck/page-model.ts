/**
 * The Frozen deck page model: everything `views/frozen-deck/mc-frozen-deck-page` shows, from the scene's state and the frozen-deck view
 * model (`view/campaign-frozen-deck-model.ts`, which owns every verdict: what is locked, what is open, whether the Market is). The
 * page and its elements render this and decide nothing.
 */
import type { HintGlyph } from "@mc/ui";
import type { FrozenDeckPageModel } from "../../../components/frozen-deck/frozen-deck.types.js";
import type { PictureLeases } from "../../../dom/picture-leases.js";
import { t } from "../../../i18n/translate.js";
import type { CampaignFrame } from "../../../view/campaign-frame.js";
import { frozenDeckMarketCta, type FrozenDeckModel } from "../../../view/campaign-frozen-deck-model.js";
import { pageArtOf } from "../shared/page-art.js";
import type { StatusState } from "../status/status-state.js";

/** Below this the two columns do not have room and the page stacks: `scenes/deck-builder.ts`'s own wide minimum. */
const WIDE_MIN_WIDTH = 1000;

export interface FrozenDeckPageInput {
  /** The page's size, as the campaign screens lay themselves out. */
  readonly frame: CampaignFrame;
  readonly leases: PictureLeases;
  readonly campaignId: string;
  /** The hero's name, from the route; null before the route is read. */
  readonly heroName: string | null;
  /** A wait or a failure; null once there is a model. */
  readonly status: StatusState | null;
  readonly model: FrozenDeckModel | null;
  readonly glyphs: { readonly back: HintGlyph | null; readonly done: HintGlyph | null };
}

export function frozenDeckPageModelOf(input: FrozenDeckPageInput): FrozenDeckPageModel {
  const { frame, status, model } = input;
  const back = t("campaignStatus.back");
  const bar: FrozenDeckPageModel["bar"] = {
    backLabel: frame.phone ? "◂" : back,
    backName: back.replace(/^◂\s*/, ""),
    title: input.heroName ? t("frozen.title", { name: input.heroName }) : t("frozen.titleFallback"),
    right: t("frozen.right").toLocaleUpperCase(),
    backGlyph: input.glyphs.back,
  };
  const base = {
    phone: frame.phone,
    wide: frame.width >= WIDE_MIN_WIDTH && !frame.phone,
    bar,
    art: pageArtOf(input.leases, input.campaignId),
  };
  if (status || !model) {
    const state = status ?? { kind: "loading" as const };
    return {
      ...base,
      status: {
        message: state.kind === "loading" ? t("campaignStatus.loading") : state.message,
        busy: state.kind === "loading",
        retryLabel: state.kind === "error" && state.retry ? t("campaignStatus.retry") : null,
      },
      banner: null,
      breakdown: null,
      open: null,
      market: null,
      done: null,
    };
  }
  const market = frozenDeckMarketCta(model.market);
  const hint = model.marketHint;
  return {
    ...base,
    status: null,
    banner: { title: t("frozen.bannerTitle", { number: model.frozenSinceIssueNumber }), reason: model.bannerReason },
    breakdown: {
      header: t("frozen.header", {
        total: model.totalCards,
        counted: model.countedCards,
        campaign: model.campaignCardCount,
      }).toLocaleUpperCase(),
      rows: model.rows.map((row) => ({
        key: row.id,
        count: row.count,
        label: row.label,
        sublabel: row.sublabel,
        badge: (row.locked ? t("frozen.badge.locked") : t("frozen.badge.open")).toLocaleUpperCase(),
        locked: row.locked,
      })),
    },
    open: {
      heading: t("frozen.stillYours"),
      cards: model.campaignCards.map((card, index) => ({
        key: `${card.cardId as string}:${index}`,
        name: card.name,
        note: card.note,
        citation: card.citation,
      })),
      market: model.hasMarket
        ? {
            open: market.enabled,
            title: market.enabled ? t("frozen.market.open") : (market.reason ?? t("frozen.market.name")),
            hint: hint
              ? hint.affordableCardName
                ? t("frozen.canAfford", { balance: hint.balanceLabel, card: hint.affordableCardName })
                : t("frozen.balanceOnly", { balance: hint.balanceLabel })
              : null,
          }
        : null,
      caption: model.caption,
    },
    market: model.hasMarket ? { label: t("frozen.market.name"), enabled: market.enabled, reason: market.reason } : null,
    done: { label: t("frozen.done"), glyph: input.glyphs.done },
  };
}
