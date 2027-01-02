/**
 * The rows of the new tables' log (#659): the log's lines grouped under "Round 3: your turn", an enemy's whole attack
 * told as one row with its sum under it, and each amount beside its row. Reads what `log-facts.ts` kept with each line
 * and nothing of the game, so the rows of a finished round never change. Worded as it is read, like the log's own lines
 * (`log-words.ts`).
 */
import type { CardBack } from "../art/art-source.js";
import type { LogAmountKind, LogFacts, LogPicture, LogRole, LogTerm } from "./log-facts.js";
import type { LogKind } from "./log-kinds.js";
import type { LogCardMention } from "./log-card-mentions.js";
import type { LogEntry, LogState, LogTag, LogVoice } from "./log-lines.js";
import { msg, renderWords, shownLine, wordingKey, wordingNow } from "./log-words.js";

export interface LogRowSum {
  readonly rows: readonly { readonly label: string; readonly value: string; readonly card?: LogPicture }[];
  readonly total: { readonly label: string; readonly value: string };
}

export interface LogRow {
  readonly id: string;
  readonly text: string;
  /** How many characters of `text` are its bold start. */
  readonly lead: number;
  readonly cards: readonly LogCardMention[];
  readonly tags: readonly LogTag[];
  readonly voice: LogVoice;
  /** The card it is about, or the back of one that came facedown. */
  readonly picture: LogPicture | { readonly back: CardBack } | null;
  readonly amount: { readonly kind: LogAmountKind; readonly text: string; readonly label: string } | null;
  readonly sum: LogRowSum | null;
  readonly kinds: readonly LogKind[];
  /** The point "Go back to here" rewinds to (`undoLinesOf`), or null. */
  readonly undo: number | null;
}

export interface LogRowGroup {
  readonly id: string;
  readonly heading: string;
  readonly rows: readonly LogRow[];
}

type RoleOf<K extends LogRole["is"]> = Extract<LogRole, { is: K }>;

/** A row while its lines are gathered, still in no language. */
interface Draft {
  readonly entry: LogEntry;
  readonly heading: string;
  /** The headings' own lines ("Round 3 begins") just above it, which have no row. */
  readonly above: readonly LogEntry[];
  /** Every line the row tells, its own first or not: an undo point on any of them is the row's. */
  entries: LogEntry[];
  lead?: string;
  rest?: string;
  amount: LogFacts["amount"] | null;
  sum: { rows: LogTerm[]; total: string; n: number } | null;
}

/** The lines of one attack or scheme (`LogFacts.of`): the rows its result takes in, and what followed it. */
interface Activation {
  /** The rows of its start, boost cards and defense, until its result comes. */
  readonly before: Draft[];
  readonly boosts: LogTerm[];
  defense?: string;
  result?: Draft;
  readonly prevented: LogTerm[];
  hurt: number | null;
}

const sumOf = (terms: readonly LogTerm[]): number => terms.reduce((sum, term) => sum + term.n, 0);
const other = (n: number): readonly LogTerm[] => (n === 0 ? [] : [{ words: msg("logLine.row.sum.other"), n }]);
const lost = (key: "logLine.row.sum.elsewhere" | "logLine.row.sum.prevented", n: number): readonly LogTerm[] =>
  n <= 0 ? [] : [{ words: msg(key), n: -n }];

/** The boost cards' terms, and what else changed the icons counted (a cancelled icon, a doubled card). */
function boostTerms(boosts: readonly LogTerm[], icons: number): readonly LogTerm[] {
  const rest = icons - sumOf(boosts);
  return rest === 0 ? boosts : [...boosts, { words: msg("logLine.row.sum.otherBoost"), n: rest }];
}

/** One number adds nothing to itself. */
const summed = (rows: LogTerm[], total: string, n: number): Draft["sum"] =>
  rows.length > 1 ? { rows, total, n } : null;

/** An attack's row as far as its damage is known: what came of it, or before that what it set out to deal. */
function settleAttack(draft: Draft, role: RoleOf<"attack">, of: Activation): void {
  const hits = [...role.atk, ...boostTerms(of.boosts, role.boost)];
  const left = Math.max(0, sumOf(hits) + (role.defense?.n ?? 0));
  const planned = Math.max(0, role.damage + sumOf(of.prevented));
  const taken = role.came?.landed ?? of.hurt ?? planned;
  // An indirect or divided attack: what of the missing damage went to others.
  const missing = Math.max(0, left + sumOf(of.prevented)) - taken;
  const elsewhere = Math.min(role.came?.elsewhere ?? 0, Math.max(0, missing));
  draft.sum = summed(
    [
      ...hits,
      ...(role.defense ? [role.defense] : []),
      ...of.prevented,
      ...lost("logLine.row.sum.elsewhere", elsewhere),
      ...other(elsewhere - missing),
    ],
    role.total,
    taken,
  );
  draft.amount = taken > 0 ? { kind: "damage", n: taken } : null;
  if (taken === 0) draft.lead = role.missed;
  else if (draft.entry.facts?.lead !== undefined) draft.lead = draft.entry.facts.lead;
}

/** A scheme's row as far as its threat is known. */
function settleScheme(draft: Draft, role: RoleOf<"scheme">, of: Activation): void {
  const terms = [...role.sch, ...boostTerms(of.boosts, role.boost)];
  const placed = role.came?.landed ?? role.placed;
  const more = role.placed - sumOf(terms);
  const prevented = Math.min(role.came?.prevented ?? 0, Math.max(0, role.placed - placed));
  draft.sum = summed(
    [
      ...terms,
      ...other(more),
      ...lost("logLine.row.sum.prevented", prevented),
      ...other(placed - role.placed + prevented),
    ],
    role.total,
    placed,
  );
  draft.amount = placed > 0 ? { kind: "threatUp", n: placed } : null;
}

/** The log's lines as rows, still in no language. */
export function draftsOf(lines: readonly LogEntry[]): readonly Draft[] {
  const drafts: Draft[] = [];
  const told = new Set<Draft>();
  const activations = new Map<string, Activation>();
  let above: LogEntry[] = [];
  // The seed line comes before anything happened.
  let heading = msg("logLine.row.setup");

  const push = (entry: LogEntry): Draft => {
    const facts = entry.facts;
    const draft: Draft = {
      entry,
      heading,
      above,
      entries: [entry],
      ...(facts?.lead !== undefined ? { lead: facts.lead } : {}),
      // A defense's short words are for the attack's row; alone, the line speaks for itself.
      ...(facts?.rest !== undefined && facts.role?.is !== "defense" ? { rest: facts.rest } : {}),
      amount: facts?.amount ?? null,
      sum: null,
    };
    above = [];
    drafts.push(draft);
    return draft;
  };

  for (const entry of lines) {
    const facts = entry.facts;
    if (facts) heading = facts.heading;
    const role = facts?.role;
    if (role?.is === "heading") {
      above = [...above, entry];
      continue;
    }
    if (!role || facts?.of === undefined) {
      push(entry);
      continue;
    }
    const of: Activation = activations.get(facts.of) ?? { before: [], boosts: [], prevented: [], hurt: null };
    activations.set(facts.of, of);
    const result = of.result;
    const resultRole = result?.entry.facts?.role;
    switch (role.is) {
      case "activation":
        of.before.push(push(entry));
        break;
      case "boost":
        of.before.push(push(entry));
        of.boosts.push(role.term);
        break;
      case "defense":
        of.before.push(push(entry));
        of.defense = facts.rest ?? facts.named?.words ?? entry.words;
        break;
      case "attack":
      case "scheme": {
        const draft = push(entry);
        draft.entries = [...of.before.flatMap((each) => each.entries), entry];
        for (const each of of.before) told.add(each);
        const first = of.before[0];
        const row = first ? { ...draft, above: first.above } : draft;
        drafts[drafts.length - 1] = row;
        of.result = row;
        if (role.is === "scheme") settleScheme(row, role, of);
        else {
          if (of.defense !== undefined) row.rest = of.defense;
          settleAttack(row, role, of);
        }
        break;
      }
      case "hurt":
        if (result && resultRole?.is === "attack") {
          of.hurt = (of.hurt ?? 0) + role.n;
          result.entries.push(entry);
          settleAttack(result, resultRole, of);
        } else push(entry);
        break;
      case "prevented":
        push(entry);
        if (result && resultRole?.is === "attack") {
          of.prevented.push(role.term);
          settleAttack(result, resultRole, of);
        }
        break;
      case "defeated":
        if (result && resultRole?.is === "attack") {
          result.lead = resultRole.defeats;
          result.entries.push(entry);
        } else push(entry);
        break;
      case "threat":
        // "Rhino schemed. The Break-In! grew to 5 of 7": the scheme's own threat, said once.
        if (result && resultRole?.is === "scheme") {
          if (facts.lead !== undefined) result.rest = facts.lead;
          result.entries.push(entry);
        } else push(entry);
        break;
    }
  }
  // Headings with nothing under them yet have no row: their undo point is the next row's, once there is one.
  return drafts.filter((draft) => !told.has(draft));
}

const signed = (n: number): string => (n < 0 ? `-${-n}` : `+${n}`);

function amountOf(amount: NonNullable<LogFacts["amount"]>): NonNullable<LogRow["amount"]> {
  const down = amount.kind === "damage" || amount.kind === "threatDown";
  return {
    kind: amount.kind,
    text: `${down ? "-" : "+"}${amount.n}`,
    label: plain(msg(`logLine.row.amount.${amount.kind}`, { n: amount.n })),
  };
}

const plain = (words: string): string => renderWords(words, wordingNow()).text;

function sumShown(sum: NonNullable<Draft["sum"]>): LogRowSum {
  return {
    rows: sum.rows.map((term, at) => ({
      label: plain(term.words),
      value: at === 0 ? String(term.n) : signed(term.n),
      ...(term.card ? { card: term.card } : {}),
    })),
    total: { label: plain(sum.total), value: String(sum.n) },
  };
}

/** The card names in `text`, for those the row's lines link: a card a line may not name stays plain here too. */
function mentionsIn(worded: ReturnType<typeof renderWords>, entries: readonly LogEntry[]): readonly LogCardMention[] {
  const faces = new Map<string, LogPicture["face"]>();
  for (const { facts, links } of entries) {
    if (facts?.picture) faces.set(facts.picture.cardId, facts.picture.face);
    for (const link of links) faces.set(link.cardId, link.face);
  }
  return worded.cards.flatMap(({ start, end, cardId }) => {
    if (!faces.has(cardId)) return [];
    const face = faces.get(cardId);
    return [{ start, end, cardId, ...(face ? { face } : {}) }];
  });
}

/** A row ends without a full stop, unless it is part of a name (S.H.I.E.L.D.). */
const withoutStop = (text: string, cards: readonly { readonly end: number }[]): string =>
  cards.some((card) => card.end === text.length) ? text : text.replace(/(?<!\.)\.$/, "");
const withStop = (text: string): string => (/[.!?]$/.test(text) ? text : `${text}.`);

function shown(draft: Draft, undo: number | null): LogRow {
  const { entry, entries } = draft;
  const facts = entry.facts;
  const line = shownLine(facts?.named ? { ...entry, ...facts.named } : entry);
  // The card the line is about, if it names it, else the first it names.
  const link = line.cards?.find((card) => card.cardId === facts?.subject) ?? line.cards?.[0];
  const picture =
    facts?.picture ??
    (link
      ? { cardId: link.cardId, ...(link.face ? { face: link.face } : {}) }
      : facts?.back
        ? { back: facts.back }
        : (facts?.seat ?? null));
  const base = {
    id: entry.id,
    tags: entries.flatMap((each) => each.tags),
    voice: entry.voice,
    picture,
    amount: draft.amount ? amountOf(draft.amount) : null,
    sum: draft.sum ? sumShown(draft.sum) : null,
    // A boost card told in an attack's row is found under Cards too.
    kinds: [...new Set(entries.flatMap((each) => each.facts?.kinds ?? []))],
    undo,
  };
  if (draft.lead === undefined) {
    const cards = line.cards ?? [];
    return { ...base, text: withoutStop(line.text, cards), lead: 0, cards };
  }
  const wording = wordingNow();
  const lead = renderWords(draft.lead, wording);
  if (draft.rest === undefined) return { ...base, text: lead.text, lead: 0, cards: mentionsIn(lead, entries) };
  // "Rhino hit you." in bold, then what goes with it.
  const start = withStop(lead.text);
  const rest = renderWords(draft.rest, wording);
  const at = start.length + 1;
  return {
    ...base,
    text: `${start} ${withoutStop(rest.text, rest.cards)}`,
    lead: start.length,
    cards: [
      ...mentionsIn(lead, entries),
      ...mentionsIn(rest, entries).map((card) => ({ ...card, start: card.start + at, end: card.end + at })),
    ],
  };
}

const NO_UNDO: ReadonlyMap<string, number> = new Map();
const answers = new WeakMap<readonly LogEntry[], { readonly key: string; readonly groups: readonly LogRowGroup[] }>();

/**
 * The log's rows under their headings, the newest of both on top, as drawn. `undoLines` says where a move began
 * (`undoLinesOf`): the row that tells that line gets the "Go back to here" button. The last answer for a list of lines
 * is kept, as the table asks on every draw.
 */
export function tableLogOf(
  log: Pick<LogState, "lines">,
  undoLines: ReadonlyMap<string, number> = NO_UNDO,
): readonly LogRowGroup[] {
  const key = JSON.stringify([wordingKey(wordingNow()), ...undoLines]);
  const last = answers.get(log.lines);
  if (last?.key === key) return last.groups;
  const groups: { id: string; heading: string; rows: LogRow[] }[] = [];
  for (const draft of draftsOf(log.lines)) {
    // Two moves told by one row: back to before the first. A heading's own point (an End turn) is for a row that has none.
    const pointsOf = (entries: readonly LogEntry[]) => entries.flatMap((entry) => undoLines.get(entry.id) ?? []);
    const own = pointsOf(draft.entries);
    const points = own.length > 0 ? own : pointsOf(draft.above);
    const row = shown(draft, points.length > 0 ? Math.min(...points) : null);
    const open = groups.at(-1);
    if (open && open.heading === draft.heading) open.rows.push(row);
    else groups.push({ id: `group-${draft.entry.id}`, heading: draft.heading, rows: [row] });
  }
  const answer = groups.reverse().map((group) => ({
    ...group,
    rows: group.rows.reverse(),
    heading: plain(group.heading),
  }));
  answers.set(log.lines, { key, groups: answer });
  return answer;
}

/**
 * Where each move Undo can still take back began, by the id of its first line: for each point Undo could go back to
 * (`BoardController.undoTargets`), the line after the last one the log had there. A point whose log is not on record
 * or with no line after it is left out.
 */
export function undoLinesOf(
  lines: readonly LogEntry[],
  points: readonly { readonly target: number; readonly lastLine: string | null }[],
): ReadonlyMap<string, number> {
  const found = new Map<string, number>();
  const places = new Map(lines.map((line, at) => [line.id, at]));
  for (const { target, lastLine } of points) {
    if (lastLine === null) continue;
    const at = places.get(lastLine);
    // A line that tells nothing that happened is passed over: the move is the line after it.
    let next = at === undefined ? lines.length : at + 1;
    while (lines[next]?.aside) next++;
    const first = lines[next];
    if (!first) continue;
    // Moves that wrote no line share the next one: the latest of them is the move the line tells.
    found.set(first.id, Math.max(target, found.get(first.id) ?? target));
  }
  return found;
}
