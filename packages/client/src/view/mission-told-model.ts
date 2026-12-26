/**
 * "Told in this battle" (#1681): the rule notes of the lines a running battle has told, newest first, for the Mission
 * guide opened over it (the bubble, and its note, are gone once a line leaves). Notes only: a past line's speaker is
 * worked out from today's table and can be wrong. Pure.
 */
import type { GameState } from "@mc/engine";
import { artLanguageNow } from "../art/art-source.js";
import { citationIn } from "../campaign/briefing-text.js";
import { comicTextIn } from "../campaign/comic-text-es.js";
import { t } from "../i18n/translate.js";
import {
  beatsTold,
  printedName,
  storyLogOf,
  type StoryConfig,
  type StoryLogSource,
  type ToldBeat,
} from "./battle-story-model.js";

export interface ToldNote {
  readonly text: string;
  readonly citation: string | null;
}

/** What the store holds of a running battle. */
export interface ToldSource extends StoryLogSource {
  readonly game: GameState | null;
  readonly config: StoryConfig | null;
}

export interface ToldBattle {
  readonly game: GameState;
  /** In the order they were told. */
  readonly beats: readonly ToldBeat[];
}

/**
 * What has been told so far; null before the battle says anything (setup), with no game, with nothing told, or where the
 * log holds only part of the past (a watched game or a replay), since a partial list would read as the whole.
 */
export function toldBattleOf(source: ToldSource): ToldBattle | null {
  const { game, config } = source;
  if (!game || game.step.phase === "setup") return null;
  const log = storyLogOf(source);
  if (!log.whole) return null;
  const beats = beatsTold(log, game, config);
  return beats.length > 0 ? { game, beats } : null;
}

/**
 * `{holder}` keeps the beat's own name: it comes from the move that set the beat off, or from the campaign log, so it
 * stays true. `{first}`, `{you}` and `{friend}` follow today's table (the first player passes each round, a hero can be
 * eliminated), so a past note says who in general terms instead.
 */
function noteOf({ beat, cast }: ToldBeat, game: GameState): string {
  const names: Readonly<Record<string, string>> = {
    "{holder}": printedName(game, cast.holder),
    "{first}": t("told.firstPlayer"),
    "{you}": t("told.aHero"),
    "{friend}": t("told.anotherHero"),
  };
  const text = comicTextIn(beat.note!).replace(
    /\{(?:holder|first|you|friend)\}/g,
    (token, at: number, whole: string) => {
      const name = names[token]!;
      const opens = at === 0 || /[.!?]\s+$/.test(whole.slice(0, at));
      return opens ? name.charAt(0).toLocaleUpperCase() + name.slice(1) : name;
    },
  );
  // Spanish runs "de el" and "a el" together.
  return text.replace(/\b(de|a) el (?=jugador inicial)/g, (_, word: string) => (word === "de" ? "del " : "al "));
}

const shown = (told: ToldBeat, game: GameState): ToldNote => ({
  text: noteOf(told, game),
  citation: told.beat.citation ? citationIn(told.beat.citation, artLanguageNow()) : null,
});

/** The note of one line told, by the line's id; null where it is not among them. */
export function toldNoteOf({ game, beats }: ToldBattle, id: string): ToldNote | null {
  const told = beats.find((each) => each.id === id && each.beat.note);
  return told ? shown(told, game) : null;
}

/** The notes of what was told, in the current language, newest first, each sentence once. */
export function toldNotesOf({ game, beats }: ToldBattle): readonly ToldNote[] {
  const notes = new Map<string, ToldNote>();
  for (const told of [...beats].reverse()) {
    if (!told.beat.note) continue;
    const note = shown(told, game);
    if (!notes.has(note.text)) notes.set(note.text, note);
  }
  return [...notes.values()];
}
