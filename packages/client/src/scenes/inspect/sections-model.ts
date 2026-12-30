/**
 * The sections Rules & state and the phone sheet list under a card's own words, from the view model. Every sentence about
 * the rules (the engine's verdict, the glossary's definitions, the notes) is the view model's; this only orders them,
 * puts them under their translated labels and says which are shown in which shape. It decides no rules.
 */
import { t } from "../../i18n/translate.js";
import type {
  InspectChipInput,
  InspectChipRowInput,
  InspectIconInput,
  InspectNoteInput,
  InspectNoticeInput,
  InspectSectionsInput,
} from "../../components/inspect/shared/inspect.types.js";
import type { InstanceId } from "@mc/engine";
import { traitWords } from "../../view/inspect-facts.js";
import type { InspectModel } from "../../view/inspect-model.js";
import type { InspectContext, LinkedChips } from "./context.js";

/** "Right now" for a sheet with no game facts: the engine's own sentence, never this scene's invention. */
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
    ...(model.unhurtableNote ? [note("inspect.note.hitPoints", [model.unhurtableNote])] : []),
    ...(model.hitPointFloorNote ? [note("inspect.note.hitPoints", [model.hitPointFloorNote])] : []),
    ...(model.resourceIconNote ? [note("inspect.note.icons", [model.resourceIconNote])] : []),
    ...(model.attackBarNote ? [note("inspect.note.attacks", [model.attackBarNote])] : []),
    ...(model.reverseNote ? [note("inspect.note.otherSide", [model.reverseNote])] : []),
    ...(model.forcedNote ? [note("inspect.note.forced", [model.forcedNote])] : []),
    ...(model.areaNotes.length > 0 ? [note("inspect.note.area", model.areaNotes)] : []),
    ...(model.seatNotes?.length ? [note("inspect.note.seat", model.seatNotes)] : []),
  ];
}

/** A chip for a card in play, with its art and hover when the table can give them. */
function cardChipOf(ctx: InspectContext, instanceId: string, name: string): InspectChipInput {
  const shown = ctx.cardChips?.(instanceId as InstanceId);
  return { ...shown, text: name, action: { type: "card", id: instanceId } };
}

/** "Attached to" / "Attached": the cards hanging on this one, each a chip that opens it, and the host a chip back. */
function linkRowsOf(ctx: InspectContext): readonly InspectChipRowInput[] {
  const links = ctx.model.attached;
  if (!links) return [];
  const chip = (link: { readonly name: string; readonly instanceId: string }) =>
    cardChipOf(ctx, link.instanceId, link.name);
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

/** "Words to know": the engine-side words for a card in play, else the card's own keywords. */
function wordsRowOf(ctx: InspectContext): InspectChipRowInput | null {
  const words = ctx.facts?.words ?? ctx.model.keywordChips.map((chip) => ({ id: chip.glossaryId, label: chip.text }));
  if (words.length === 0) return null;
  return {
    heading: t("inspect.words"),
    chips: words.map((word) => ({
      // The game's data spells some keywords in small letters; a chip stands on its own, so it starts with a capital.
      text: word.label.charAt(0).toUpperCase() + word.label.slice(1),
      action: word.id ? { type: "keyword" as const, id: word.id } : null,
    })),
  };
}

/** "Cards that matter here": the cards in play the facts name, those a row below does not already open. */
function cardsRowOf(ctx: InspectContext): InspectChipRowInput | null {
  const links = ctx.model.attached;
  const listed = new Set<string>(
    [...(links?.attachments ?? []), ...(links?.host ? [links.host] : [])].map((link) => link.instanceId),
  );
  const chips = (ctx.facts?.cards ?? [])
    .filter((id) => !listed.has(id))
    .flatMap((id) => {
      const shown = ctx.cardChips?.(id);
      return shown ? [{ ...shown, action: { type: "card" as const, id } }] : [];
    });
  return chips.length > 0 ? { heading: t("inspect.cardsHere"), chips } : null;
}

/** The lines under "Right now": the facts', else the card's traits alone. */
function linesOf(ctx: InspectContext): NonNullable<InspectSectionsInput["lines"]> {
  if (ctx.facts) return ctx.facts.lines;
  return ctx.model.traits.length > 0 ? [{ lead: t("inspect.facts.traits"), text: traitWords(ctx.model.traits) }] : [];
}

/** "Right now", skipped while this card is the answer to an open decision. */
function rightNowOf(ctx: InspectContext): InspectSectionsInput["rightNow"] {
  if (ctx.choice) return null;
  const heading = t("inspect.rightNow");
  if (ctx.facts) return ctx.facts.now ? { heading, ...ctx.facts.now } : null;
  const { model } = ctx;
  if (!model.status.message && !model.priceNote && !model.resourceNote) return null;
  return { heading, text: rightNowSentence(model), tone: "plain" };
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

/** The panel's sections, in the order the design reads them, then everything else the sheet knows. */
export function panelSections(ctx: InspectContext): InspectSectionsInput {
  const { model } = ctx;
  return {
    ...baseSections("ink"),
    notices: noticesOf(model),
    rightNow: rightNowOf(ctx),
    lines: linesOf(ctx),
    words: wordsRowOf(ctx),
    cardsHere: cardsRowOf(ctx),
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
    chipRows: [...linkRowsOf(ctx), ...linkedRowsOf(ctx), ...namedRowsOf(ctx)],
    yourPlay: yourPlayOf(ctx),
    about: aboutOf(ctx),
    history: historyOf(model, t("inspect.history")),
  };
}

/** How many sections the panel has: nothing, with no history either, and no side toggle, makes it say so (or go compact). */
export function panelSectionCount(sections: InspectSectionsInput, ctx: InspectContext): number {
  return (
    (ctx.sideToggle ? 1 : 0) +
    sections.notices.length +
    (sections.rightNow ? 1 : 0) +
    (sections.lines?.length ?? 0) +
    (sections.words ? 1 : 0) +
    (sections.cardsHere ? 1 : 0) +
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

/** The phone sheet's body after the card's words: the panel's sections, and each keyword defined. */
export function sheetSections(ctx: InspectContext): InspectSectionsInput {
  const { model } = ctx;
  const panel = panelSections(ctx);
  return {
    ...panel,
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
    history: historyOf(model, t("inspect.historyShort")),
  };
}
