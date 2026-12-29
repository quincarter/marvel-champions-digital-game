import { afterEach, describe, expect, it } from "vitest";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { t } from "../i18n/translate.js";
import { badgeObstacles, cardThumbLayout } from "./attachment-thumbs.js";
import { dealtPileParts } from "./dealt-pile.js";
import { changedHandSizeText } from "./board-model.js";
import { cardStatColumn, type Rect } from "./layout.js";
import { firstPlateOn, identityCardIn, identityPlates, looseIdentityLayout } from "./loose-identity.js";

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const words = () =>
  identityPlates({
    defeat: null,
    effects: ["next card costs 1 less", "next card costs 2 less"],
    teamUp: "Team-Up: needs hero form",
    droppedTag: "Retaliate 1",
    inactive: "guard off",
    form: "ALTER-EGO · PROTECTION",
    exhausted: t("board.chip.exhausted"),
  });

describe.each(["en", "es"] as const)("looseIdentityLayout (%s)", (language) => {
  afterEach(useEnglish);

  it.each([
    [130, 182],
    [160, 224],
  ])("keeps plates clear on a %sx%s card and loses no plate", (width, height) => {
    if (language === "es") useSpanish();
    const card: Rect = { x: 20, y: 400, width, height };
    const size = Math.round(Math.min(52, Math.max(30, width * 0.34)));
    const token: Rect = { x: card.x - size * 0.08, y: card.y - size * 0.08, width: size, height: size };
    for (const dealt of [false, true]) {
      const pile = dealt ? dealtPileParts(card, "card")!.rect : null;
      const hpTop = card.y + height * 0.62;
      const picture: Rect = { x: card.x + width - 44, y: hpTop - 34, width: 40, height: 32 };
      const badge: Rect = { x: card.x + 4, y: card.y + 50, width: 30, height: 30 };
      const obstacles = [picture, badge];
      const layout = looseIdentityLayout({
        card,
        plates: words(),
        token,
        pile,
        obstacles,
        hpTop,
        marksBottom: card.y + 32,
        rings: { keys: ["pair"], diameter: 48 },
      });
      const where = `pile=${dealt}`;
      const drawn = [...layout.plates.map((one) => one.rect), ...(layout.more ? [layout.more.rect] : [])];
      const blocked = [token, ...(pile ? [pile] : []), ...obstacles];
      blocked.push({ ...card, y: hpTop, height: card.y + height - hpTop });
      drawn.forEach((rect, index) => {
        expect(rect.x, where).toBeGreaterThanOrEqual(card.x);
        expect(rect.x + rect.width, where).toBeLessThanOrEqual(card.x + width);
        expect(rect.y + rect.height, where).toBeLessThanOrEqual(card.y + height);
        for (const other of [...blocked, ...drawn.slice(index + 1)])
          expect(overlaps(rect, other), `${where} ${JSON.stringify({ rect, other, layout })}`).toBe(false);
      });
      const kept = [...layout.plates.map((one) => one.plate), ...(layout.more?.folded ?? [])];
      expect(kept, where).toHaveLength(words().length);
      for (const ring of layout.rings) expect(ring.cy + ring.radius, where).toBeLessThanOrEqual(card.y + height);
    }
  });
});

/** What the plates are for: the portrait's face stays in sight, however much there is to say. */
describe.each([
  [101, 142],
  [178, 249],
  [268, 376],
])("the face on a %sx%s card", (width, height) => {
  const card: Rect = { x: 20, y: 400, width, height };
  const layoutFor = (plates: ReturnType<typeof words>) =>
    looseIdentityLayout({
      card,
      plates,
      token: { x: card.x, y: card.y, width: 30, height: 30 },
      pile: null,
      obstacles: [],
      hpTop: card.y + height * 0.8,
      marksBottom: card.y + 30,
      rings: { keys: [], diameter: 48 },
    });

  it("is under no plate, nor under the count of those with no room", () => {
    const layout = layoutFor(words());
    const drawn = [...layout.plates.map((one) => one.rect), ...(layout.more ? [layout.more.rect] : [])];
    expect(drawn.length).toBeGreaterThan(0);
    for (const rect of drawn) expect(rect.y).toBeGreaterThanOrEqual(card.y + height * 0.4);
  });

  it("has the form and aspect at the foot of the picture, where the card prints the form", () => {
    const [form] = layoutFor([{ words: "HERO · AGGRESSION", tone: "note" }]).plates;
    const foot = form!.rect.y + form!.rect.height;
    expect(foot).toBeGreaterThan(card.y + height * 0.58);
    expect(foot).toBeLessThan(card.y + height * 0.64);
  });
});

it.each([
  [260, 224],
  [130, 400],
])("a changed hand size lies under the card, both inside the %sx%s place", (width, height) => {
  const room: Rect = { x: 20, y: 400, width, height };
  const plain = identityCardIn(room, null);
  expect(plain.handSize).toBeNull();
  const { card, handSize } = identityCardIn(room, changedHandSizeText({ value: 3, printed: 5 }));
  expect(handSize!.y).toBeGreaterThanOrEqual(card.y + card.height);
  expect(handSize!.y + handSize!.height).toBeLessThanOrEqual(room.y + room.height);
  // Where the place is taller than the card, the card gives nothing up.
  if (plain.card.height + handSize!.height + 2 <= height) expect(card).toEqual(plain.card);
});

it.each([
  [160, 124],
  [150, 106],
])(
  "a %sx%s place too low for a strip leaves the card whole, which says the changed hand size itself",
  (width, height) => {
    const room: Rect = { x: 20, y: 400, width, height };
    const words = changedHandSizeText({ value: 3, printed: 5 })!;
    expect(identityCardIn(room, words)).toEqual(identityCardIn(room, null));
  },
);

it("gives lasting effects their room before the words the card itself prints", () => {
  const order = identityPlates({
    defeat: null,
    effects: ["next card costs 1 less"],
    teamUp: null,
    droppedTag: null,
    inactive: null,
    form: "HERO · JUSTICE",
    exhausted: null,
  }).map((plate) => plate.words);
  expect(order).toEqual(["next card costs 1 less", "HERO · JUSTICE"]);
});

/**
 * What the scene sends for a hero's card: the badges with their ribbons, two attachment pictures, the HP plate over an
 * ability strip. An exhausted card only leans, and says so on one plate more.
 */
describe.each([
  [101, 142],
  [130, 182],
  [198, 278],
  [215, 301],
  [268, 376],
])("a %sx%s hero with two attachment pictures and one effect", (width, height) => {
  it.each([false, true])("covers no badge, picture, HP plate or ability strip (exhausted %s)", (exhausted) => {
    const card: Rect = { x: 20, y: 400, width, height };
    const inner: Rect = { x: card.x + 3, y: card.y + 3, width: width - 6, height: height - 6 };
    const strip: Rect = { x: inner.x, y: inner.y + inner.height - 18, width: inner.width, height: 18 };
    const column = cardStatColumn({ ...inner, height: inner.height - strip.height }, 3, true);
    const badges = badgeObstacles(
      column.badges,
      ["THW", "ATK", "DEF"].map((stat) => ({ stat: stat as "DEF", bonus: 0, star: false, consequential: false })),
    );
    const thumbs = cardThumbLayout({
      face: inner,
      top: inner.y + inner.height * 0.2,
      bottom: column.hp!.y - 3,
      obstacles: badges,
      count: 2,
    });
    const upright = [...badges, ...(thumbs ? [...thumbs.thumbs, ...(thumbs.more ? [thumbs.more] : [])] : [])];
    const size = Math.round(Math.min(52, Math.max(30, width * 0.34)));
    const token: Rect = { x: card.x - size * 0.08, y: card.y - size * 0.08, width: size, height: size };
    const plates = identityPlates({
      defeat: null,
      effects: ["next card costs 1 less"],
      teamUp: null,
      droppedTag: null,
      inactive: null,
      form: "HERO · PROTECTION",
      exhausted: exhausted ? "EXHAUSTED" : null,
    });
    const layout = looseIdentityLayout({
      card,
      plates,
      token,
      pile: null,
      obstacles: upright,
      hpTop: column.hp!.y,
      marksBottom: card.y + 6 + Math.max(16, Math.min(26, Math.round(width * 0.2))) + 4,
      rings: { keys: [], diameter: 48 },
    });
    const blocked = [token, ...upright, column.hp!, strip];
    for (const rect of [...layout.plates.map((one) => one.rect), ...(layout.more ? [layout.more.rect] : [])])
      for (const other of blocked)
        expect(overlaps(rect, other), JSON.stringify({ rect, other, layout, blocked })).toBe(false);
    expect(layout.plates.length + (layout.more?.folded.length ?? 0)).toBe(plates.length);
  });
});

it.each([
  [198, 278],
  [268, 376],
])("starts no plate over the printed name of a %sx%s card", (width, height) => {
  const card: Rect = { x: 20, y: 400, width, height };
  const layout = looseIdentityLayout({
    card,
    plates: words(),
    // No token and no marks on it: the name alone keeps the plates down.
    token: { x: card.x, y: card.y, width: 0, height: 0 },
    pile: null,
    obstacles: [],
    hpTop: card.y + height * 0.8,
    marksBottom: card.y,
    rings: { keys: [], diameter: 48 },
  });
  expect(layout.plates.length).toBeGreaterThan(2);
  for (const { rect } of layout.plates) expect(rect.y).toBeGreaterThanOrEqual(card.y + height * 0.15);
});

/** A laptop's and a landscape tablet's hero with one attached picture: the picture gives the form its line. */
it.each([
  [160, 224, false],
  [178, 249, false],
  [178, 249, true],
  [190, 266, true],
])("writes the aspect over an attached picture on a %sx%s card (an effect too: %s)", (width, height, effect) => {
  const card: Rect = { x: 20, y: 400, width, height };
  const inner: Rect = { x: card.x + 3, y: card.y + 3, width: width - 6, height: height - 6 };
  const column = cardStatColumn(inner, 3, true);
  const badges = badgeObstacles(
    column.badges,
    ["THW", "ATK", "DEF"].map((stat) => ({ stat, bonus: 0, star: false, consequential: false })),
  );
  const form = "HERO · AGGRESSION";
  const thumbs = cardThumbLayout({
    face: inner,
    top: inner.y + inner.height * 0.14,
    bottom: column.hp!.y - 3,
    obstacles: badges,
    count: 1,
    spare: firstPlateOn(card, form),
  })!;
  const layout = looseIdentityLayout({
    card,
    plates: identityPlates({
      defeat: null,
      effects: effect ? ["next card costs 1 less"] : [],
      teamUp: null,
      droppedTag: null,
      inactive: null,
      form,
      exhausted: null,
    }),
    token: { x: card.x, y: card.y, width: 30, height: 30 },
    pile: null,
    obstacles: [...badges, ...thumbs.thumbs],
    hpTop: column.hp!.y,
    marksBottom: card.y + 32,
    rings: { keys: [], diameter: 48 },
  });
  expect(thumbs.thumbs).toHaveLength(1);
  expect(layout.more).toBeNull();
  expect(layout.plates.at(-1)!.plate.words).toContain("AGGRESSION");
});
