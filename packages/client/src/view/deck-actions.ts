/**
 * What a tap on a deck in Decks & Collection offers on a phone or tablet (GitHub #958): the deck's options sheet.
 *
 * Those layouts show one pane at a time behind a Decks / Cards / Stats tab strip, and a deck's actions sit on the
 * Stats tab, so a tap that only selected the deck looked like it did nothing. The sheet lists the same actions the
 * desktop's stats rail and community rail already offer, worded the same, with the two panes the tab strip hides.
 * Desktop keeps a click as a plain select: every pane, and so every action, is already on screen there.
 *
 * Plain data, so the order and the wording are tested without Phaser (`scenes/deck-actions-sheet.ts` draws it).
 */
import { t } from "../i18n/translate.js";
import type { DeckOption } from "./deck-list-model.js";
import { reasonLabelOf } from "./deck-status.js";

export type DeckActionId = "play" | "add" | "edit" | "cards" | "stats" | "check" | "duplicate" | "delete";

export interface DeckAction {
  readonly id: DeckActionId;
  readonly label: string;
  /** The one red button: Play, or Add for a community deck. */
  readonly primary: boolean;
  readonly enabled: boolean;
  /** Why it is off, in the player's words, when `enabled` is false. */
  readonly reason?: string;
}

export interface DeckActionsInput {
  readonly option: DeckOption;
  /** Set for a community deck from MarvelCDB: what still locks it (or null), and whether the player already added it. */
  readonly community?: { readonly lock: string | null; readonly added: boolean };
  /** Delete was pressed once: the button now asks for the second press. */
  readonly deleteArmed?: boolean;
}

export function deckActionsOf(input: DeckActionsInput): readonly DeckAction[] {
  const { option, community } = input;
  const notLegal = t("decks.stats.notLegal");
  const whyNot = (reason: string | null | undefined): string => (reason ? reasonLabelOf(reason) : notLegal);
  const views: readonly DeckAction[] = [
    { id: "cards", label: t("decks.options.viewCards"), primary: false, enabled: true },
    ...(community ? [] : [{ id: "stats", label: t("decks.tab.stats"), primary: false, enabled: true } as const]),
    { id: "check", label: t("decks.stats.check"), primary: false, enabled: true },
  ];

  if (community) {
    const canAdd = community.lock === null && option.legal;
    return [
      {
        id: "add",
        label: community.added ? t("decks.community.addAnother") : t("decks.community.add"),
        primary: true,
        enabled: canAdd,
        ...(canAdd ? {} : { reason: community.lock ?? whyNot(option.blockedReason) }),
      },
      ...views,
    ];
  }

  // A precon is never changed in place: Edit starts a deck of the player's own from it, and it cannot be deleted.
  const own = option.deck.source.kind !== "precon";
  return [
    {
      id: "play",
      label: t("decks.stats.play"),
      primary: true,
      enabled: option.seatable,
      ...(option.seatable ? {} : { reason: whyNot(option.blockedReason) }),
    },
    { id: "edit", label: own ? t("decks.stats.edit") : t("decks.stats.editCopy"), primary: false, enabled: true },
    ...views,
    { id: "duplicate", label: t("decks.stats.duplicate"), primary: false, enabled: true },
    ...(own
      ? [
          {
            id: "delete",
            label: input.deleteArmed ? t("decks.stats.confirmDelete") : t("decks.stats.delete"),
            primary: false,
            enabled: true,
          } as const,
        ]
      : []),
  ];
}
