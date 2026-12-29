import type { PowerKind } from "../../view/attacker-choice.js";
import type { AbilityId } from "@mc/content";
import type { InstanceId } from "@mc/engine";
import type { ControlGlyph } from "@mc/ui";
import type { CardPlaySection } from "../../progression/card-play.js";
import type { WordedSideToggle } from "../../view/card-side-toggle.js";
import type { InspectModel } from "../../view/inspect-model.js";
import type { InspectFacts } from "../../view/inspect-facts.js";
import type { InspectChipInput } from "../../components/inspect/shared/inspect.types.js";

/** The cards a card is linked to, by id and shown name. */
export interface LinkedChips {
  readonly brings: readonly { readonly cardId: string; readonly name: string }[];
  readonly broughtBy: readonly { readonly cardId: string; readonly name: string }[];
}

/** A card the shown text names (issue #1679), by id and shown name. */
export interface NamedChip {
  readonly cardId: string;
  readonly name: string;
  readonly face?: "flipSide";
  /** A villain's side by its place in `sides`, when the name is that side's (Green Goblin). */
  readonly side?: number;
  /** A villain in play: the side and stage pressing the chip opens, which its hover shows too. */
  readonly shows?: { readonly sideIndex: number; readonly stageIndex: number };
  /** A villain in play: the side it shows on the table, which a link to it opens. */
  readonly stands?: number;
}

/** A card in play as a chip: its name, art and hover. */
export type CardChip = Pick<InspectChipInput, "text" | "picture" | "hover">;

/** What the choice buttons say, when the sheet was opened from an open decision. */
export interface InspectChoice {
  readonly optionId: string;
  /** "Select" or "Deselect". */
  readonly label: string;
}

/** Everything the page model words besides the `InspectModel` itself: the scene's state and what the table says. */
export interface InspectContext {
  readonly model: InspectModel;
  /** The design's "Right now", its lines, words and cards (`view/inspect-facts.ts`); absent with no game behind it. */
  readonly facts?: InspectFacts | null;
  /** The art of a card in play, for "Cards that matter here" and the attached chips. */
  readonly cardChips?: (instanceId: InstanceId) => CardChip | null;
  /** The pack's name and the hero's, for the card's set line. */
  readonly setName?: { readonly pack: string; readonly hero: string | null };
  readonly instanceId: InstanceId | null;
  readonly choice: InspectChoice | undefined;
  /** The card Back returns to (#1679), by shown name (null: it has none now); absent or null with no way back. */
  readonly back?: { readonly name: string | null } | null;
  /** Why the card can be read but not chosen. */
  readonly note: string | undefined;
  readonly sideToggle: WordedSideToggle | null;
  readonly isHandCard: boolean;
  /** A card tucked under a host that lets it be spent from there, and the open payment can spend it (#922). */
  readonly spendableTucked: boolean;
  /** The engine lists "play" for this hand card as well as its abilities (Slingshot, #634). */
  readonly playListed: boolean;
  /** The basic power one of the player's characters can use on this card now, where the sheet offers it (a phone). */
  readonly strike: PowerKind | null;
  readonly yourPlay: CardPlaySection | null;
  /** "About this card": search tags, what it is often played with, copies in the deck being built (#1135). */
  readonly about?: CardPlaySection | null;
  /** Linked cards of this card (#1135): what it brings into play and, for a linked card, who brings it. */
  readonly linked?: LinkedChips | null;
  /** The cards the text a player can read on this sheet names (#1679). */
  readonly named?: readonly NamedChip[];
  /** Guided mode's "How this works" note shows at Full and Hints, never at Off. */
  readonly howItWorksOn: boolean;
  readonly largeCardText: boolean;
  /** Cards stepped through with the arrows. */
  readonly siblingCount: number;
  /** Where the card shown stands among them, from 0 (-1: not one of them). */
  readonly siblingIndex: number;
  /** The last step (#1498): which way it went (0 for the card the sheet opened on) and how many steps there have been. */
  readonly stepped: { readonly direction: -1 | 0 | 1; readonly turn: number };
  /** Counts the cards shown, by a step, a chip or Back: each is read from its top (#1679). */
  readonly shown: number;
  /** The last input was a touch: the hints name the swipe, not the arrow keys. */
  readonly touchWording: boolean;
  readonly reducedMotion: boolean;
  /** A controller is the input in use: Close says Close and wears the B glyph, not Esc. */
  readonly padWording: boolean;
  readonly glyphs: InspectGlyphs;
}

/** The glyphs hung on Inspect's controls, each null while none shows (a mouse, a touch screen, a layout they do not fit). */
export interface InspectGlyphs {
  readonly close: ControlGlyph | null;
  readonly back?: ControlGlyph | null;
  readonly side: ControlGlyph | null;
  readonly hint: ControlGlyph | null;
}

/** What the buttons do, for the scene to give the model without the model reaching for the scene. */
export interface InspectOps {
  close(): void;
  play(instanceId: InstanceId): void;
  payWith(instanceId: InstanceId): void;
  strike(instanceId: InstanceId): void;
  choose(optionId: string): void;
  useAbility(source: InstanceId, abilityId: AbilityId): void;
}
