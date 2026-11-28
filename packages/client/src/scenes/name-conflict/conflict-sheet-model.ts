/**
 * The "Cards that can't be played" sheet's model (`NameConflictSheetModel`) from the answers so far: the clashes as rows, or the
 * picker's legal replacements best first, the footer's two buttons with their pad glyphs. Words arrive in the card language.
 */
import type { CoreAspect } from "@mc/content";
import { artFor, artLanguageNow } from "../../art/art-source.js";
import type { PackLeases } from "../../art/pack-art.js";
import type { ControlGlyphs, ControlSpecs } from "../../dom/control-glyphs.js";
import { hintGlyphOf } from "../../dom/hint-glyph.js";
import type {
  ConflictRowModel,
  NameConflictSheetModel,
  ReplacementModel,
} from "../../components/name-conflict/name-conflict.types.js";
import { t } from "../../i18n/translate.js";
import { aspectStampOf } from "../../view/aspect-stamp.js";
import { cardTypeWordOf } from "../../view/card-type-word.js";
import { glyphsForShortcut } from "../../view/input-glyph-model.js";
import { ownCardMark, sheetSubtitle } from "../../view/name-conflicts.js";
import type { ConflictAnswers, Entry, Picker } from "./conflict-answers.js";

const ASPECTS: readonly string[] = ["aggression", "justice", "protection", "leadership", "pool", "basic"];

/** Start (the pause shortcut) presses the forward button on a pad, and only there. */
const startOnPad: ControlSpecs = (set, snapshot) =>
  set === "pad" ? glyphsForShortcut("pause", snapshot.state, snapshot.settings, null) : null;

function rowOf(answers: ConflictAnswers, entry: Entry, index: number): ConflictRowModel {
  const status = answers.statusOf(entry);
  const canReplace = answers.canReplace(entry);
  const statusText =
    status === "pending" && entry.conflict.identitySpecific
      ? ownCardMark(entry.conflict.heroName, canReplace)
      : status === "replaced"
        ? t("nameConflict.replacedWith", { card: answers.replacementNameOf(entry) })
        : status === "kept"
          ? t("nameConflict.kept")
          : t("nameConflict.pending");
  return {
    index,
    line: entry.conflict.line,
    status,
    statusText,
    canReplace,
    replaceLabel:
      status === "replaced"
        ? t("nameConflict.change")
        : entry.conflict.identitySpecific
          ? t("nameConflict.replaceTeamUp")
          : t("nameConflict.replace"),
    keepLabel: t("nameConflict.keep"),
  };
}

function candidatesOf(picker: Picker, leases: PackLeases, glyphs: ControlGlyphs): ReplacementModel[] {
  return picker.candidates.map((candidate, index) => {
    const { card } = candidate;
    const selected = picker.selected === (card.id as string);
    const held = leases.image(artFor(card, { kind: "front" }));
    const aspect = "aspect" in card ? String((card as { aspect: string }).aspect) : "";
    const stamp = ASPECTS.includes(aspect) ? aspectStampOf(aspect as CoreAspect, artLanguageNow()) : null;
    const cost = "cost" in card ? String((card as unknown as { cost: number }).cost) : "—";
    return {
      cardId: card.id as string,
      name: `${selected ? "✓ " : ""}${card.name}`,
      selected,
      meta: [
        cardTypeWordOf(card.type),
        candidate.teamUp ? t("nameConflict.teamUp") : "",
        index === 0 ? t("nameConflict.recommended") : "",
      ]
        .filter(Boolean)
        .join(" · "),
      cost: t("nameConflict.cost", { cost }),
      badge: (stamp?.label ?? t("aspect.hero")).toUpperCase(),
      src: held.src,
      ...(held.retry !== undefined ? { retry: held.retry } : {}),
      start: selected
        ? {
            label: t("nameConflict.replace"),
            glyph: glyphs.glyph("start-replace", [], "ink", 22, "inside", startOnPad),
          }
        : null,
    };
  });
}

export function conflictSheetModelOf(
  answers: ConflictAnswers,
  leases: PackLeases,
  glyphs: ControlGlyphs,
): NameConflictSheetModel {
  const picker = answers.picker;
  const back = { label: t("common.back"), glyph: hintGlyphOf(glyphs.glyph("back", ["cancel"], "paper", 52)) };
  const base = { back, rows: [] as ConflictRowModel[], candidates: [] as ReplacementModel[], noLegal: null };
  if (picker) {
    const pick = picker.selected !== null;
    return {
      ...base,
      mode: "picker",
      title: t("nameConflict.replaceTitle", { card: picker.entry.conflict.cardName }),
      subtitle: t("nameConflict.inDeck", { hero: picker.entry.conflict.heroName }),
      candidates: candidatesOf(picker, leases, glyphs),
      noLegal: picker.candidates.length === 0 ? t("nameConflict.noLegal") : null,
      forward: {
        label: t("nameConflict.replace"),
        glyph: pick ? hintGlyphOf(glyphs.glyph("confirm", [], "ink", 52, "inside", startOnPad)) : null,
        enabled: pick,
        reason: pick ? "" : t("nameConflict.chooseFirst"),
      },
    };
  }
  const entries = answers.entries;
  const ready = answers.allAnswered();
  return {
    ...base,
    mode: "list",
    title: t("nameConflict.title"),
    subtitle: sheetSubtitle(
      entries.map((entry) => entry.conflict.identitySpecific),
      entries.map((entry) => entry.conflict.identitySpecific && answers.canReplace(entry)),
    ),
    rows: entries.map((entry, index) => rowOf(answers, entry, index)),
    forward: {
      label: answers.continueLabel,
      glyph: ready ? hintGlyphOf(glyphs.glyph("continue", [], "ink", 52, "inside", startOnPad)) : null,
      enabled: ready,
      reason: ready ? "" : t("nameConflict.answerAll"),
    },
  };
}
