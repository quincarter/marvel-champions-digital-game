/**
 * The sections Rules & state and the phone sheet list under a card's own words, from the view model. Every sentence about
 * the rules (the engine's verdict, the glossary's definitions, the notes) is the view model's; this only orders them,
 * puts them under their translated labels and says which are shown in which shape. It decides no rules.
 */
import { t } from "../../i18n/translate.js";
import type {
  InspectChipRowInput,
  InspectIconInput,
  InspectNoteInput,
  InspectNoticeInput,
  InspectSectionsInput,
} from "../../components/inspect/shared/inspect.types.js";
import type { InspectModel } from "../../view/inspect-model.js";
import type { InspectContext, LinkedChips } from "./context.js";

/** "Playable. Cost 3 — you have 2 resources committed, 1 short. Legal targets: …": the engine's own sentence, never this scene's invention. */
export function rightNowSentence(model: InspectModel): string {
  const sentence = [
    model.status.message,
    model.priceNote,
    model.resourceNote,
    model.status.targets.length > 0 ? t("inspect.legalTargets", { targets: model.status.targets.join(", ") }) : null,
  ]
    .filter((part): part is string => Boolean(part))
    // Each part ends its own sentence: the engine's reasons are clauses with no full stop of their own.
    .map((part) => (/[.!?]$/.test(part) ? part : `${part}.`))
    .join(" ");
  // The engine's reasons are written as clauses ("this event can only…"); on the sheet they stand as a sentence.
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

/** The notes beside damage and threat that wave 8 adds, each with the title its section carries. */
function extraNotesOf(model: InspectModel): readonly InspectNoteInput[] {
  const note = (title: Parameters<typeof t>[0], lines: readonly string[]): InspectNoteInput => ({
    title: t(title),
    text: lines.join("\n"),
  });
  return [
    ...(model.hitPointFloorNote ? [note("inspect.note.hitPoints", [model.hitPointFloorNote])] : []),
    ...(model.resourceIconNote ? [note("inspect.note.icons", [model.resourceIconNote])] : []),
    ...(model.attackBarNote ? [note("inspect.note.attacks", [model.attackBarNote])] : []),
    ...(model.reverseNote ? [note("inspect.note.otherSide", [model.reverseNote])] : []),
    ...(model.forcedNote ? [note("inspect.note.forced", [model.forcedNote])] : []),
    ...(model.areaNotes.length > 0 ? [note("inspect.note.area", model.areaNotes)] : []),
    ...(model.seatNotes?.length ? [note("inspect.note.seat", model.seatNotes)] : []),
  ];
}

/** "Attached to" / "Attached": the cards hanging on this one, each a chip that opens it, and the host a chip back. */
function linkRowsOf(model: InspectModel): readonly InspectChipRowInput[] {
  const links = model.attached;
  if (!links) return [];
  const chip = (link: { readonly name: string; readonly instanceId: string }) => ({
    text: link.name,
    action: { type: "card" as const, id: link.instanceId },
  });
  return [
    ...(links.host ? [{ heading: t("inspect.attachedTo"), chips: [chip(links.host)] }] : []),
    ...(links.attachments.length > 0 ? [{ heading: t("inspect.attached"), chips: links.attachments.map(chip) }] : []),
  ];
}

/** "Brings into play" and "Linked to": each linked card a chip that opens it by card id (#1135). */
export function linkedRowsOf(ctx: InspectContext): readonly InspectChipRowInput[] {
  const linked = ctx.linked;
  if (!linked) return [];
  const row = (heading: string, cards: LinkedChips["brings"]): readonly InspectChipRowInput[] =>
    cards.length === 0
      ? []
      : [{ heading, chips: cards.map((c) => ({ text: c.name, action: { type: "cardId" as const, id: c.cardId } })) }];
  return [...row(t("inspect.aboutBrings"), linked.brings), ...row(t("inspect.aboutBroughtBy"), linked.broughtBy)];
}

/** "Cards named here": what the printed text names (#1679), less the cards a linked or attached row already opens. */
export function namedRowsOf(ctx: InspectContext): readonly InspectChipRowInput[] {
  const links = ctx.model.attached;
  // By id: an attached card's name is the live one, in the engine's words, and a chip's is the card language's.
  const listed = new Set(
    [
      ...(ctx.linked?.brings ?? []),
      ...(ctx.linked?.broughtBy ?? []),
      ...(links?.attachments ?? []),
      ...(links?.host ? [links.host] : []),
    ].map((card) => card.cardId),
  );
  const chips = (ctx.named ?? [])
    // A chip for another side is not the link: that opens the front, or a villain as it stands on the table.
    .filter(
      (card) =>
        !listed.has(card.cardId) ||
        card.face !== undefined ||
        (card.side !== undefined && card.side !== (card.stands ?? 0)),
    )
    .map((card) => ({
      text: card.name,
      action: {
        type: "cardId" as const,
        id: card.cardId,
        ...(card.face ? { face: card.face } : {}),
        ...(card.side === undefined ? {} : { side: card.side }),
        ...(card.shows ? { shows: card.shows } : {}),
      },
    }));
  return chips.length === 0 ? [] : [{ heading: t("inspect.namedCards"), chips }];
}

function keywordChips(model: InspectModel, heading: string): InspectChipRowInput | null {
  if (model.keywordChips.length === 0) return null;
  return {
    heading,
    chips: model.keywordChips.map((chip) => ({
      text: chip.text,
      action: chip.glossaryId ? { type: "keyword" as const, id: chip.glossaryId } : null,
    })),
  };
}

/** The Team-Up callout leads everything, then "Spent for good": the one thing on a card a player cannot take back. */
function noticesOf(model: InspectModel): readonly InspectNoticeInput[] {
  const out: InspectNoticeInput[] = [];
  const team = model.teamUpNotice;
  if (team) {
    const loud = team.kind === "active" || team.kind === "completes";
    out.push({
      tone: loud ? "team" : "team-quiet",
      heading: loud ? `★ ${team.heading}` : team.heading,
      text: team.text,
      lines: team.lines,
      link: null,
    });
  }
  const campaign = model.campaignNotice;
  if (campaign)
    out.push({
      tone: "caution",
      heading: campaign.heading,
      text: campaign.text,
      lines: [],
      link: { label: campaign.linkLabel, query: campaign.rulesQuery },
    });
  return out;
}

const COUNT_NOTES = [
  ["damageNote", "inspect.damage"],
  ["threatNote", "inspect.threat"],
  ["counterNote", "inspect.counters"],
] as const;

function countNotes(model: InspectModel, titled: boolean): readonly InspectNoteInput[] {
  return COUNT_NOTES.flatMap(([field, title]) => {
    const text = model[field];
    return text ? [{ title: titled ? t(title) : "", text }] : [];
  });
}

/** "Icons on this card": each icon the card shows, with its rule and whether it counts right now (issue #1518). */
function iconsOf(model: InspectModel, heading: string): NonNullable<InspectSectionsInput["icons"]> | null {
  if (model.icons.length === 0) return null;
  return {
    heading,
    entries: model.icons.map((icon): InspectIconInput => ({
      glyph: icon.glyph,
      label: icon.label,
      glossaryId: icon.glossaryId,
      definition: icon.cite ? `${icon.definition} (${icon.cite})` : icon.definition,
      note: icon.note,
      applies: icon.appliesNow,
    })),
  };
}

const baseSections = (ground: "ink" | "paper"): InspectSectionsInput => ({
  ground,
  notices: [],
  rightNow: null,
  perPlayer: null,
  howItWorks: null,
  timing: null,
  notes: [],
  chipRows: [],
  keywords: null,
  icons: null,
  yourPlay: null,
  history: null,
  empty: null,
});

const perPlayerOf = (model: InspectModel): InspectSectionsInput["perPlayer"] => {
  const cost = model.perPlayerCost;
  if (!cost) return null;
  return {
    heading: t("inspect.cost"),
    badge: String(model.cost ?? cost.rate),
    rate: cost.rateLabel,
    count: cost.countLabel ?? null,
  };
};

const yourPlayOf = (ctx: InspectContext): InspectSectionsInput["yourPlay"] =>
  ctx.yourPlay ? { heading: ctx.yourPlay.title, lines: ctx.yourPlay.lines } : null;

const aboutOf = (ctx: InspectContext): NonNullable<InspectSectionsInput["about"]> | null =>
  ctx.about ? { heading: ctx.about.title, lines: ctx.about.lines } : null;

const historyOf = (model: InspectModel, heading: string): InspectSectionsInput["history"] =>
  model.history.length > 0
    ? { heading, rows: model.history.map((line) => ({ tag: line.roundTag, text: line.text })) }
    : null;

/** Whether the panel shows "Right now": skipped while this card is the answer to an open decision. */
const panelRightNow = (ctx: InspectContext): boolean =>
  Boolean(ctx.model.status.message || ctx.model.priceNote || ctx.model.resourceNote) && !ctx.choice;

/** The panel's sections, in D08's own order. */
export function panelSections(ctx: InspectContext): InspectSectionsInput {
  const { model } = ctx;
  const traits: InspectChipRowInput | null =
    model.traits.length > 0
      ? { heading: t("inspect.traits"), chips: model.traits.map((text) => ({ text, action: null })) }
      : null;
  const keywords = keywordChips(model, t("inspect.keywordsOnCard"));
  const filled: InspectSectionsInput = {
    ...baseSections("ink"),
    notices: noticesOf(model),
    rightNow: panelRightNow(ctx) ? { heading: t("inspect.rightNow"), text: rightNowSentence(model) } : null,
    perPlayer: perPlayerOf(model),
    howItWorks:
      ctx.howItWorksOn && model.howItWorks ? { heading: t("inspect.howItWorks"), text: model.howItWorks } : null,
    timing:
      model.timing.length > 0
        ? {
            heading: t("inspect.timing"),
            entries: model.timing.map((entry) => ({
              title: entry.label,
              text: `${entry.definition} (${entry.citeLabel})`,
            })),
          }
        : null,
    notes: [...countNotes(model, true), ...extraNotesOf(model)],
    icons: iconsOf(model, t("cardIcons.heading")),
    chipRows: [
      ...linkRowsOf(model),
      ...linkedRowsOf(ctx),
      ...namedRowsOf(ctx),
      ...(keywords ? [keywords] : []),
      ...(traits ? [traits] : []),
    ],
    yourPlay: yourPlayOf(ctx),
    about: aboutOf(ctx),
    history: historyOf(model, t("inspect.history")),
  };
  return filled;
}

/** How many sections the panel has: nothing, with no history either, and no side toggle, makes it say so (or go compact). */
export function panelSectionCount(sections: InspectSectionsInput, ctx: InspectContext): number {
  return (
    (ctx.sideToggle ? 1 : 0) +
    sections.notices.length +
    (sections.rightNow ? 1 : 0) +
    (sections.perPlayer ? 1 : 0) +
    (sections.howItWorks ? 1 : 0) +
    (sections.timing ? 1 : 0) +
    (sections.icons ? 1 : 0) +
    sections.notes.length +
    sections.chipRows.length +
    (sections.yourPlay ? 1 : 0) +
    (sections.about ? 1 : 0)
  );
}

/** The sheet's header column, under the type line: the live notes and the chips that open Rules or another card. */
export function sheetHeader(ctx: InspectContext): InspectSectionsInput {
  const { model } = ctx;
  const keywords = keywordChips(model, "");
  return {
    ...baseSections("paper"),
    perPlayer: perPlayerOf(model),
    notes: [...countNotes(model, false), ...extraNotesOf(model).map((note) => ({ title: "", text: note.text }))],
    chipRows: [...linkRowsOf(model), ...linkedRowsOf(ctx), ...namedRowsOf(ctx), ...(keywords ? [keywords] : [])],
  };
}

/**
 * The sheet's body after the card's words: the callouts, "Right now" for a card that cannot be played (a playable card's
 * footer already says so), each keyword defined, "Your play" and the history.
 */
export function sheetSections(ctx: InspectContext): InspectSectionsInput {
  const { model } = ctx;
  const sentence = rightNowSentence(model);
  return {
    ...baseSections("paper"),
    notices: noticesOf(model),
    rightNow:
      (model.status.playable === false || model.resourceNote) && sentence
        ? { heading: t("inspect.rightNow"), text: sentence }
        : null,
    keywords:
      model.keywordDefinitions.length > 0
        ? {
            heading: t("inspect.keywords"),
            entries: model.keywordDefinitions.map((entry) => ({
              id: entry.label,
              term: entry.label,
              definition: entry.definition,
            })),
          }
        : null,
    icons: iconsOf(model, t("cardIcons.headingShort")),
    yourPlay: yourPlayOf(ctx),
    about: aboutOf(ctx),
    history: historyOf(model, t("inspect.historyShort")),
  };
}
