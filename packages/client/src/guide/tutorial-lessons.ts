/**
 * The tutorial's eleven scripted lessons over three guided rounds (`docs/guided-mode.md` §5.1, #1753), as
 * `view/lesson-model.ts` data. Written against
 * `guide/tutorial-config.ts`'s `TUTORIAL_CONFIG`/`TUTORIAL_SCRIPT` — the stacked opening hand and encounter deck
 * that guarantee each lesson's precondition, proved by `tutorial-config.test.ts`. Nothing here hardcodes an
 * instance id: every predicate reads the live perspective player, the live main scheme, or the most recent events,
 * so the same data would still make sense against a differently-stacked replay of the same matchup.
 *
 * The text here is the English source. `tutorial-text.ts` words each lesson in the player's language (its Spanish is
 * `content/tutorial-lessons-es.ts`) and numbers its steps.
 *
 * Most awaited steps also complete once their moment has passed (the character is exhausted, the turn is over), so a
 * player who goes their own way is not held on them. Round 1's plays, the flip and Spider-Man's attack do not: the game
 * waits for them there, and Skip this step is the way past.
 *
 * Copy is short and original, in the guide's own voice (`docs/guided-mode.md` §1). Mid-sentence terms use
 * `[[id|label]]` so a lowercase mention doesn't draw the glossary's capitalized display name
 * (`view/term-text-model.ts`'s header). Glossary ids are `@mc/content`'s concept entries (G3a): `mainScheme`,
 * `threat`, `heroAlterEgoForm`, `flip`, `cost`, `resource`, `mentalResource`, `aspect`, `villainPhase`, `defend`,
 * `exhaustCost`, `thwart`, `attack`, `consequentialDamage`.
 *
 * `McGuideCalloutContent`'s own fields (`ui/guide-callout.ts`: `continueHint`, `primaryLabel`, `skipLabel`, …) are
 * G5c's concern, not this module's — a `LessonStep`'s `copy` only carries `title`/`body`/`tip`/`stepLabel`/`rows`
 * (`view/lesson-model.ts`); the controller decides how an `"await"` step's missing primary button is worded.
 */
import { abilityId, cardId } from "@mc/content";
import {
  allOf,
  anyOf,
  canFlip,
  cardExhausted,
  cardInHand,
  cardInPlay,
  cardPlayed,
  choiceOffers,
  choicePending,
  declareDefenderResolved,
  formIs,
  handCanPay,
  identityDamageAtMost,
  mainThreatAtMost,
  not,
  playerTurnFromRound,
  roundFrom,
  stepIs,
  threatRemovedFromMainScheme,
  villainActivationPast,
  villainDamagedBy,
  type Lesson,
  type LessonStep,
} from "../view/lesson-model.js";

const BLACK_CAT = cardId("01002");
const AUNT_MAY = cardId("01006");
const ENERGY = cardId("01088");
const FOR_JUSTICE = cardId("01060");
const INTERROGATION_ROOM = cardId("01063");
const BACKFLIP = cardId("01003");
const WEB_KICK = cardId("01005");
const WEB_SHOOTER = cardId("01008");
const JESSICA_JONES = cardId("01059");
const POWER_OF_JUSTICE = cardId("01062");
const SURVEILLANCE_TEAM = cardId("01064");
const FIRST_AID = cardId("01086");
const GENIUS = cardId("01089");
const HYDRA_BOMBER = cardId("01110");
const SPIDER_SENSE = abilityId("01001a.spider-sense");
const BACKFLIP_INTERRUPT = abilityId("01003.backflip-interrupt");
const INTERROGATION_RESPONSE = abilityId("01063.interrogation-room-response");
const SCIENTIST = abilityId("01001b.scientist");
/** Spider-Man's identity card — one physical card, so its instance's `cardId` is this on both faces
 * (`tutorial-config.ts`'s own header: `i3` is Spider-Man's identity, whatever form he's currently in). */
const SPIDER_MAN = cardId("01001a");

/** The player's own turn is over, so a step about something to do in it has nothing left to wait for. */
const turnOver = not(stepIs("player", "turn"));

const asHero = formIs("hero");

/**
 * Whether Peter can sit out a villain phase without losing at 7: the plan's own 1, Rhino's scheme of 1 and a boost
 * icon, and 1 more for a Hydra Bomber still standing.
 */
const PLAN_HAS_ROOM = anyOf(mainThreatAtMost(2), allOf(mainThreatAtMost(3), not(cardInPlay(HYDRA_BOMBER))));

/** For a player who is still Peter when a lesson needs Spider-Man. */
const FLIP_FIRST: LessonStep = {
  id: "flip-first",
  detour: true,
  applies: allOf(formIs("alterEgo"), canFlip()),
  anchor: { kind: "action", id: "flip" },
  copy: {
    title: "You're still Peter",
    body:
      "Peter can't attack or thwart, and Rhino's plan grows faster while you're him. [[flip|Flip]] to Spider-Man first. " +
      "You can do it once every round.",
    doThis: "Flip to Spider-Man",
  },
  mode: "await",
  completes: anyOf(asHero, turnOver),
};

/** For a player with nothing left of what the lesson planned to meet Rhino's attack with. */
const DEFEND_YOURSELF: LessonStep = {
  id: "defend-yourself",
  detour: true,
  overWalkthrough: true,
  anchor: { kind: "choice", id: "defend" },
  copy: {
    title: "Who takes the hit?",
    body:
      "[[defend|Defend]] with Spider-Man and he takes 3 less, but he stays [[exhaustCost|exhausted]] through your next " +
      "turn. With no defense he takes it all and stays ready. An ally, if you have one, can take all of it for you.",
    short: "An ally can take it all. Or Spider-Man takes 3 less but stays exhausted, or takes it all and stays ready.",
    doThis: "Pick who takes the hit",
  },
  mode: "await",
  completes: declareDefenderResolved(),
};

/**
 * Lesson 1: "How to win" (§5.1). Shown as its own screen before the game starts (G6b's "How to win" screen), not a
 * board step — a single acknowledge-mode step with no `anchor`, so it exists in `lessonList` alongside the
 * others but never becomes the board's current step. G6b calls `acknowledge` when the player leaves that screen.
 */
const HOW_TO_WIN: Lesson = {
  id: "how-to-win",
  title: "How to win",
  steps: [
    {
      id: "how-to-win-intro",
      copy: {
        title: "One way to win, two ways to lose",
        body:
          "Defeat Rhino through both his stages and you win. Let [[mainScheme|The Break-In!]] reach its target " +
          "[[threat|threat]], or let Spider-Man fall, and you lose. Every round: you act and draw back up, then " +
          "Rhino acts.",
      },
      mode: "acknowledge",
    },
  ],
};

/**
 * "The table": what is what before the first play. Nothing to do in it but look, one thing at a time.
 */
const THE_TABLE: Lesson = {
  id: "the-table",
  title: "The table",
  steps: [
    {
      id: "table-villain",
      anchor: { kind: "zone", id: "villain" },
      copy: {
        title: "This is Rhino",
        body:
          "The game plays him, not a person. The big number is his health: you win by taking it to 0 twice, because he " +
          "comes back once as a tougher stage II. ATK is how hard he hits. SCH is how fast his plan grows.",
      },
      mode: "acknowledge",
    },
    {
      id: "table-scheme",
      anchor: { kind: "zone", id: "mainScheme" },
      copy: {
        title: "His plan",
        body:
          "The Break-In! is the [[mainScheme|main scheme]]. [[threat|Threat]] piles up on it every round, and at 7 you " +
          "lose. So you always have two jobs: hurt Rhino, and keep this number down.",
      },
      mode: "acknowledge",
    },
    {
      id: "table-identity",
      anchor: { kind: "zone", id: "identity" },
      copy: {
        title: "This is you",
        body:
          "You have one card with two sides: Peter Parker and Spider-Man. You start as Peter, with 10 health. Run out " +
          "and you lose. Cards you play go on the table beside you and most of them stay there.",
      },
      mode: "acknowledge",
    },
    {
      id: "table-hand",
      anchor: { kind: "zone", id: "hand" },
      copy: {
        title: "Your hand",
        body:
          "You drew these from your own deck. The number in a card's top corner is what it costs to play. In other " +
          "games you get one [[mulligan|mulligan]] first: swap any cards you don't like. This hand is a good one, so " +
          "we kept it.",
      },
      mode: "acknowledge",
    },
    {
      id: "table-encounter",
      anchor: { kind: "zone", id: "encounter" },
      copy: {
        title: "Rhino's deck",
        body:
          "The [[encounterCard|encounter deck]] is his side's: minions, traps and dirty tricks. You turn one up every " +
          "round, after he has acted. That's the whole table. Now for your first turn.",
      },
      mode: "acknowledge",
    },
  ],
};

/**
 * "Paying for cards" (§5.1, owner's reorder 2026-09-29 — see this file's own header). Round 1, before
 * the flip: three plays that spend the opening hand (#555), each showing another way to pay. No `when` — it becomes
 * current once "The table" is done, since Scientist has to be used before the flip the next lesson teaches.
 */
const PAYING_FOR_CARDS: Lesson = {
  id: "paying-for-cards",
  title: "Paying for cards",
  steps: [
    {
      id: "play-aunt-may",
      extra: "resources",
      anchor: { kind: "card", code: AUNT_MAY },
      copy: {
        title: "Play Aunt May, as Peter Parker",
        body:
          "A card's [[cost|cost]] is just a number. Pay it with [[resource|resources]] from any source: discard a " +
          "hand card for its printed icon, or use an ability like Peter's own Scientist on his identity card. " +
          "Scientist doesn't exhaust Peter, so he can still act. Aunt May heals you later, and she stays in play.",
        // Plain text, not `[[id]]` markup — `McGuidePanel`'s own tip box renders it as a plain `Text`, not
        // through `McTermText` (found in browser verification, G5c: a bracketed term showed up literally on
        // screen instead of resolving). See `LessonStepCopy`'s own doc comment for the corrected contract.
        tip: "Any resource type pays any cost.",
        // Overridden while the payment bar is open (`scenes/board/guide-mount.ts#syncPayingOverride`) — this is
        // only what shows before Aunt May's been tapped at all.
        doThis: "Tap Aunt May to play her",
        // Small screens open Inspect on a hand tap before the card is on the table (guided mode G7b,
        // `docs/guided-mode.md` §4 "Left for G7") — `scenes/board/guide-mount.ts` swaps this in on a small screen,
        // both on the board's own callout and Inspect's compact guide strip.
        doThisSmallScreen: "Tap Aunt May, then Play",
        // Once the card is the open payment's subject, `TRY THIS` walks each payer in order, then Pay (guided mode
        // G10d fix, extended for this reorder). Each play here pays its cost exactly.
        payWith: [{ kind: "identityAbility", abilityId: SCIENTIST, doThis: "Tap Scientist to generate a resource" }],
      },
      mode: "await",
      completes: cardPlayed(AUNT_MAY),
    },
    {
      id: "play-black-cat",
      extra: "resources",
      anchor: { kind: "card", code: BLACK_CAT },
      copy: {
        title: "Play Black Cat",
        body:
          "Scientist only works once a round, so this one comes from your hand. Energy prints two " +
          "[[resource|resources]], which pays Black Cat's cost of 2 on its own. A type only matters when a card " +
          "says so, like Black Cat caring about [[mentalResource|mental]] ones.",
        tip: "Spending a card from your hand discards it.",
        doThis: "Tap Black Cat to play her",
        doThisSmallScreen: "Tap Black Cat, then Play",
        payWith: [{ kind: "handCard", code: ENERGY, doThis: "Tap Energy, then Pay" }],
      },
      mode: "await",
      completes: cardPlayed(BLACK_CAT),
    },
    {
      id: "play-interrogation-room",
      extra: "resources",
      anchor: { kind: "card", code: INTERROGATION_ROOM },
      copy: {
        title: "Play Interrogation Room",
        body:
          "Most cards can pay, not only resource cards. For Justice! prints one [[resource|resource]], so discarding " +
          "it pays for the room, but you give up what For Justice! does. Choosing what to spend is the real " +
          "decision in this game.",
        tip: "Use your hand each turn: you draw back up at the end of it.",
        doThis: "Tap Interrogation Room to play it",
        doThisSmallScreen: "Tap Interrogation Room, then Play",
        payWith: [{ kind: "handCard", code: FOR_JUSTICE, doThis: "Tap For Justice!, then Pay" }],
      },
      mode: "await",
      completes: cardPlayed(INTERROGATION_ROOM),
    },
  ],
};

/**
 * "Hero & alter-ego" (§5.1). Round 1, right after Black Cat is played — the flip, then the owner's
 * "Attack Rhino" addition (2026-09-29: "somewhere here before the villain phase, we should tell them to attack
 * the villain and explain that they can attack with both Spidey and with Black Cat"; Black Cat first, then
 * Spider-Man, with the picker's choice explained as the player's). No `when`: lessons run in
 * strict order, so this only becomes current once the plays are done, the same way every gate-less lesson here does.
 */
const HERO_AND_ALTER_EGO: Lesson = {
  id: "hero-and-alter-ego",
  title: "Hero & alter-ego",
  steps: [
    {
      id: "flip",
      anchor: { kind: "action", id: "flip" },
      copy: {
        title: "You're Peter Parker",
        body:
          "Scientist is an [[heroAlterEgoForm|alter-ego]] ability, so it only works while you're Peter. While " +
          "you're Peter, Rhino schemes instead of attacking you, but you can't attack or thwart either. Once on each of " +
          "your turns you may [[flip|flip]]. Become Spider-Man to fight.",
        doThis: "Flip to Spider-Man",
      },
      mode: "await",
      completes: formIs("hero"),
    },
    // The owner's order (2026-09-29): the ally first, then the hero. With both ready, Attack opens the "Attack
    // with" picker, and `pickSource` rings Black Cat's button there — a suggestion, since the order is the
    // player's call. Picking Spider-Man first still works: this step waits for Black Cat, and the next one then
    // completes at once from the lesson's own events.
    {
      id: "attack-with-black-cat",
      anchor: { kind: "action", id: "attack" },
      copy: {
        title: "Attack Rhino",
        body:
          "As Spider-Man you can [[attack|attack]], and so can Black Cat. Each attack deals damage equal to that " +
          "character's ATK and [[exhaustCost|exhausts]] them. With two ready, Attack asks who goes first, and " +
          "the order is yours: it matters when one hits much harder than the other, or has a keyword like " +
          "Piercing that gets past a villain's Tough. Start with Black Cat: her attack has no " +
          "[[consequentialDamage|consequential damage]].",
        tip: "Who attacks first is always your choice.",
        doThis: "Press Attack, then pick Black Cat",
        pickSource: { code: BLACK_CAT, doThis: "Pick Black Cat to attack first" },
      },
      mode: "await",
      // Skipping the plays leaves her in hand: there's no Black Cat to wait for (#554).
      applies: asHero,
      completes: (observation) => villainDamagedBy(BLACK_CAT)(observation) || !cardInPlay(BLACK_CAT)(observation),
    },
    {
      id: "attack-with-spidey",
      anchor: { kind: "action", id: "attack" },
      copy: {
        title: "Now Spider-Man",
        body:
          "Your hero attacks too. With only one character ready, Attack goes straight to them. Everything readies at the " +
          "end of your turn, so attacking now doesn't stop anyone defending on his.",
        doThis: "Attack with Spider-Man",
        pickSource: { code: SPIDER_MAN, doThis: "Pick Spider-Man" },
      },
      mode: "await",
      applies: asHero,
      completes: villainDamagedBy(SPIDER_MAN),
    },
  ],
};

/** "Ending your turn": why now, what the end of a turn does, and the discard question a new player stops at. */
const END_YOUR_TURN: Lesson = {
  id: "end-your-turn",
  title: "Ending your turn",
  steps: [
    {
      id: "end-turn",
      anchor: { kind: "action", id: "endTurn" },
      copy: {
        title: "Nothing left to do",
        body:
          "Once your characters are [[exhaustCost|exhausted]] and there's nothing you want to play, the turn is done. " +
          "You decide when it ends: it never ends by itself. Ending it gets you a full hand again and readies all your " +
          "cards.",
        doThis: "Press End turn",
      },
      mode: "await",
      completes: turnOver,
    },
    {
      id: "keep-your-cards",
      copy: {
        title: "Keep your cards",
        body:
          "Before you draw, you may discard cards you don't want. Yours will all be useful soon, so discard nothing. " +
          "Then you draw up to your [[handSize|hand size]]: 5 as Spider-Man, 6 as Peter.",
        short: "Discard nothing: your cards are all useful. Then you draw back up.",
        doThis: "Discard nothing and carry on",
      },
      mode: "await",
      // With nothing to ask Peter, his whole turn goes by in one command.
      completes: anyOf(not(stepIs("player")), roundFrom(2)),
    },
  ],
};

/** "The villain phase" (§5.1). Round 1's villain phase — Rhino attacks once every hero is a hero. */
const VILLAIN_PHASE: Lesson = {
  id: "villain-phase",
  title: "The villain phase",
  when: anyOf(stepIs("villain"), roundFrom(2)),
  waitingCopy: "It starts when you end your turn.",
  steps: [
    {
      id: "villain-phase-order",
      overWalkthrough: true,
      anchor: { kind: "zone", id: "villain" },
      copy: {
        title: "Now it's his turn",
        body:
          "The [[villainPhase|villain phase]] always runs in the same order. Threat goes on his plan, then Rhino and any " +
          "minions act, then you turn up an encounter card. He attacks a hero. Against an alter-ego, like Peter, he " +
          "adds threat instead.",
        short: "Threat, his attack, then an encounter card.",
      },
      // Also auto-advances: the player doesn't have to press "Got it" before Rhino's attack resolves. Without this, a
      // player who plays on stranded the guide here for a whole round, and `declare-defender` never got to show its
      // `GUIDE PICK` (G11).
      mode: "acknowledge",
      completes: villainActivationPast(),
    },
    {
      id: "spider-sense",
      overWalkthrough: true,
      anchor: { kind: "choice", id: "spider-sense", pick: { kind: "ability", abilityId: SPIDER_SENSE } },
      copy: {
        title: "Spider-Sense is tingling",
        body:
          "Some cards work on his turn. An interrupt lets you step in just before something happens. Spider-Sense " +
          "draws you a card when Rhino attacks you, and it's free.",
        short: "Spider-Sense is free: use it to draw a card.",
        doThis: "Use Spider-Sense",
      },
      mode: "await",
      completes: not(choiceOffers(SPIDER_SENSE)),
    },
    {
      id: "declare-defender",
      overWalkthrough: true,
      anchor: { kind: "choice", id: "defend", pick: { kind: "defender", code: BLACK_CAT } },
      copy: {
        title: "Who takes the hit?",
        body:
          "[[defend|Defend]] with Black Cat and she takes all the damage instead of you. It will knock her out, but " +
          "you lose no health. Spider-Man could defend too and take 3 less, but he'd stay " +
          "[[exhaustCost|exhausted]] through your next turn.",
        short: "Pick Black Cat: she takes the whole hit, and you stay ready for your turn.",
        doThis: "Pick who takes the hit",
      },
      mode: "await",
      applies: cardInPlay(BLACK_CAT),
      // State-based fallback alongside the event (G11): also passes once the villain phase itself has ended, so this
      // step doesn't sit current forever teaching a moment that's already over.
      completes: declareDefenderResolved(),
    },
    { ...DEFEND_YOURSELF, applies: not(cardInPlay(BLACK_CAT)) },
  ],
};

/** "Threat & thwarting" (§5.1). Round 2, start of the turn — round 1's villain phase left 3 threat behind. */
const THREAT_AND_THWARTING: Lesson = {
  id: "threat-and-thwarting",
  title: "Threat & thwarting",
  when: playerTurnFromRound(2),
  waitingCopy: "It starts at the top of round 2, after the villain phase.",
  steps: [
    {
      id: "spotlight-scheme",
      anchor: { kind: "zone", id: "mainScheme" },
      copy: {
        title: "The main scheme has {threat} threat",
        body:
          "Where did it come from? The plan adds 1 [[threat|threat]] by itself every round, and Rhino adds more when he " +
          "schemes. The encounter card, Advance, made him do that. At 7 you lose, and some rounds jump.",
        secondaryLabel: "How do I stop it?",
      },
      mode: "acknowledge",
    },
    FLIP_FIRST,
    {
      id: "thwart",
      extra: "threatPreview",
      anchor: { kind: "action", id: "thwart" },
      copy: {
        title: "Thwart it",
        body:
          "[[thwart|Thwart]] removes threat equal to your THW, the way attacking uses your ATK. It " +
          "[[exhaustCost|exhausts]] Spider-Man, so each turn he does one or the other. The plan is getting on, so this " +
          "round look after it.",
        doThis: "Press Thwart",
      },
      mode: "await",
      applies: asHero,
      completes: anyOf(threatRemovedFromMainScheme(), cardExhausted(SPIDER_MAN), turnOver),
    },
  ],
};

/** "Events": Swinging Web Kick, then ending the turn with cards kept. Both payers together pay its cost of 3 exactly. */
const EVENTS: Lesson = {
  id: "events",
  title: "Events",
  steps: [
    {
      id: "play-web-kick",
      extra: "resources",
      anchor: { kind: "card", code: WEB_KICK },
      copy: {
        title: "One more thing to play",
        body:
          "An exhausted hero can't use his own attack, but he can still play cards, even one that attacks. Swinging Web " +
          "Kick is an event: it does its thing once, then goes to your discard pile. 8 damage for 3 " +
          "[[resource|resources]] is the best deal in your hand.",
        tip: "Events don't exhaust your hero. Your own attack, thwart and defense do.",
        doThis: "Tap Swinging Web Kick to play it",
        doThisSmallScreen: "Tap Swinging Web Kick, then Play",
        confirmTarget: "Confirm Rhino as the target",
        payWith: [
          { kind: "handCard", code: GENIUS, doThis: "Tap Genius: it gives 2" },
          { kind: "handCard", code: SURVEILLANCE_TEAM, doThis: "Tap Surveillance Team for the last 1" },
        ],
      },
      mode: "await",
      applies: allOf(asHero, anyOf(handCanPay(WEB_KICK, 3, [GENIUS, ENERGY]), choicePending())),
      // Its target is a question of its own, still open once the card has left the hand.
      completes: anyOf(not(anyOf(cardInHand(WEB_KICK), choicePending())), turnOver),
    },
    {
      id: "why-keep-cards",
      anchor: { kind: "zone", id: "hand" },
      copy: {
        title: "Why not pay with Backflip?",
        body:
          "You could have: most cards can pay. But Backflip stops all the damage from one attack, and Rhino is about to " +
          "attack. The Power of Justice pays double for yellow Justice cards, so it's worth more next turn. Before you " +
          "pay, ask which cards you'll miss.",
      },
      mode: "acknowledge",
      // It is about the payment just made, and names both cards as still held.
      applies: allOf(asHero, cardPlayed(WEB_KICK), cardInHand(BACKFLIP), cardInHand(POWER_OF_JUSTICE)),
    },
    {
      id: "end-turn-again",
      anchor: { kind: "action", id: "endTurn" },
      copy: {
        title: "Keep a card for his turn",
        body:
          "Nothing else is worth playing, so end the turn and keep your cards. Some cards are for his turn, not yours: " +
          "Backflip can stop a whole attack.",
        short: "Discard nothing: you'll want these.",
        doThis: "End turn and keep your cards",
      },
      mode: "await",
      completes: anyOf(not(stepIs("player")), roundFrom(3)),
    },
  ],
};

/** "Acting on his turn": round 2's villain phase, with a real hit coming and Backflip kept for it. */
const ACTING_ON_HIS_TURN: Lesson = {
  id: "acting-on-his-turn",
  title: "Acting on his turn",
  when: anyOf(allOf(stepIs("villain"), roundFrom(2)), roundFrom(3)),
  waitingCopy: "It starts when you end your turn.",
  steps: [
    {
      id: "boost-cards",
      overWalkthrough: true,
      anchor: { kind: "choice", id: "spider-sense", pick: { kind: "ability", abilityId: SPIDER_SENSE } },
      copy: {
        title: "Boost cards",
        body:
          "Each time Rhino attacks or schemes he gets a facedown [[boost|boost card]]. When he attacks, you choose who " +
          "defends before it turns over. Each boost icon on it adds 1. So his ATK of 2 is a guess, not a promise.",
        short: "His facedown boost card adds 1 to the hit for each icon on it. First, Spider-Sense again.",
        doThis: "Use Spider-Sense again",
      },
      // Up until he has asked who defends, so the next step never shows over Spider-Sense's own question.
      mode: "await",
      completes: villainActivationPast(),
    },
    {
      id: "take-the-hit",
      overWalkthrough: true,
      anchor: { kind: "choice", id: "defend", pick: { kind: "noDefender" } },
      copy: {
        title: "Let it come",
        body:
          "Defending would take 3 off the hit, but Spider-Man would be [[exhaustCost|exhausted]] for all of your next " +
          "turn. Backflip can stop the whole hit and leave him ready, so nobody has to exhaust.",
        short: "Pick No defense: Backflip will stop the hit, and you stay ready.",
        doThis: "Pick No defense",
      },
      mode: "await",
      applies: cardInHand(BACKFLIP),
      completes: declareDefenderResolved(),
    },
    { ...DEFEND_YOURSELF, applies: not(cardInHand(BACKFLIP)) },
    {
      id: "play-backflip",
      overWalkthrough: true,
      anchor: { kind: "choice", id: "backflip", pick: { kind: "ability", abilityId: BACKFLIP_INTERRUPT } },
      copy: {
        title: "Now, Backflip!",
        body:
          "Backflip costs 0 and prevents the whole hit, boost card and all. Cards marked Interrupt or " +
          "Response wait in your hand for their moment, and the game asks you when it comes.",
        short: "Use Backflip: it costs 0 and prevents the whole hit, boost card and all.",
        doThis: "Use Backflip",
      },
      mode: "await",
      applies: cardInHand(BACKFLIP),
      // Backflip is only offered once the defend question is answered, so "not offered" alone could mean "not yet".
      completes: allOf(declareDefenderResolved(), not(choiceOffers(BACKFLIP_INTERRUPT))),
    },
    {
      id: "encounter-choice",
      overWalkthrough: true,
      anchor: { kind: "choice", id: "encounter", pick: { kind: "option", optionId: "0" } },
      copy: {
        title: "Pick your poison",
        body:
          "Flip this round's encounter card. This one makes you choose as it arrives: 2 damage to you, or 1 more " +
          "threat. You have plenty of health and a way to heal, so take the damage. With less health, or more " +
          "room on the plan, pick the other.",
        short: "You have plenty of health and can heal. Take the 2 damage.",
        doThis: "Flip the card, then take 2 damage",
      },
      mode: "await",
      applies: identityDamageAtMost(4),
      completes: not(choicePending()),
    },
    {
      id: "encounter-choice-hurt",
      detour: true,
      overWalkthrough: true,
      anchor: { kind: "choice", id: "encounter" },
      copy: {
        title: "Pick your poison",
        body:
          "Flip this round's encounter card. This one makes you choose as it arrives: 2 damage to you, or 1 more " +
          "threat. You're hurt, so look at both numbers. Take the one that leaves you further from losing.",
        short: "You're hurt. Take the one that leaves you further from losing.",
        doThis: "Flip the card, then choose",
      },
      mode: "await",
      applies: not(identityDamageAtMost(4)),
      completes: not(choicePending()),
    },
  ],
};

/** "Minions & allies": round 3. Spider-Man is ready because he didn't defend, and every attack has a job. */
const MINIONS_AND_ALLIES: Lesson = {
  id: "minions-and-allies",
  title: "Minions & allies",
  when: playerTurnFromRound(3),
  waitingCopy: "It starts at the top of round 3.",
  steps: [
    {
      id: "spotlight-minion",
      anchor: { kind: "zone", id: "minions" },
      copy: {
        title: "You've got company",
        body:
          "Hydra Bomber is engaged with you. He acts after Rhino every villain phase until he's defeated, so he costs " +
          "you something every round. He has only 2 health, and Spider-Man's attack does 2.",
      },
      mode: "acknowledge",
      completes: not(cardInPlay(HYDRA_BOMBER)),
    },
    {
      id: "play-jessica",
      extra: "resources",
      anchor: { kind: "card", code: JESSICA_JONES },
      copy: {
        title: "Call in Jessica Jones",
        body:
          "Play her first. An [[ally|ally]] can act on the turn she arrives, so she's an extra attack right now. The " +
          "Power of Justice pays 2 for her, because she's a Justice card too.",
        tip: "Play your allies before you attack.",
        doThis: "Tap Jessica Jones to play her",
        doThisSmallScreen: "Tap Jessica Jones, then Play",
        payWith: [
          { kind: "handCard", code: POWER_OF_JUSTICE, doThis: "Tap The Power of Justice: it gives 2" },
          { kind: "handCard", code: FIRST_AID, doThis: "Tap First Aid for the last 1" },
        ],
      },
      mode: "await",
      applies: handCanPay(JESSICA_JONES, 3, [GENIUS, ENERGY, POWER_OF_JUSTICE]),
      completes: anyOf(not(cardInHand(JESSICA_JONES)), turnOver),
    },
    FLIP_FIRST,
    {
      id: "attack-bomber",
      anchor: { kind: "action", id: "attack" },
      copy: {
        title: "Take out the Bomber",
        body:
          "Now there are two enemies, so Attack asks who you're hitting. Use Spider-Man for the Bomber: his 2 damage is " +
          "exactly enough, and Interrogation Room only works when you defeat a minion, not when an ally does.",
        doThis: "Press Attack, then pick Spider-Man",
        pickSource: { code: SPIDER_MAN, doThis: "Pick Spider-Man" },
        pickTarget: { code: HYDRA_BOMBER, doThis: "Pick Hydra Bomber" },
      },
      mode: "await",
      applies: asHero,
      completes: anyOf(not(cardInPlay(HYDRA_BOMBER)), cardExhausted(SPIDER_MAN), turnOver),
    },
    {
      id: "interrogation-room",
      anchor: {
        kind: "choice",
        id: "interrogation-room",
        pick: { kind: "ability", abilityId: INTERROGATION_RESPONSE },
      },
      copy: {
        title: "The room pays off",
        body:
          "Remember Interrogation Room from your first turn? You defeated a minion, so it can take 1 " +
          "[[threat|threat]] off the plan. A response is the same idea as an interrupt, only just after something " +
          "happens.",
        short: "Use Interrogation Room: it takes 1 threat off the plan, for free.",
        doThis: "Use Interrogation Room",
        confirmTarget: "Confirm his plan as the target",
      },
      mode: "await",
      completes: not(choicePending()),
    },
    {
      id: "attack-with-jessica",
      anchor: { kind: "action", id: "attack" },
      copy: {
        title: "Now Jessica",
        body:
          "Jessica has an attack of her own. Minions first, and with none left, hit Rhino. She takes 1 " +
          "[[consequentialDamage|consequential damage]] each time she attacks or thwarts: that's the little mark under " +
          "her ATK. Allies wear out, so use them while you have them.",
        doThis: "Attack with Jessica Jones",
        pickSource: { code: JESSICA_JONES, doThis: "Pick Jessica Jones" },
        pickTarget: { code: HYDRA_BOMBER, doThis: "Pick Hydra Bomber" },
      },
      mode: "await",
      completes: anyOf(not(cardInPlay(JESSICA_JONES)), cardExhausted(JESSICA_JONES), turnOver),
    },
  ],
};

/** "Back to Peter": when and why to flip back, healing, and a last play; then the whole turn in short. */
const BACK_TO_PETER: Lesson = {
  id: "back-to-peter",
  title: "Back to Peter",
  steps: [
    {
      id: "flip-back",
      anchor: { kind: "action", id: "flip" },
      // Spider-Man can still be ready here, when Jessica took out the Bomber.
      gate: ["attack", "thwart"],
      copy: {
        title: "Time to be Peter again",
        body:
          "Once Spider-Man has acted, [[flip|flip]] back. As Peter you can heal, you draw up to 6, and Rhino schemes " +
          "instead of hitting you. The price is more threat, so do it while the plan has room.",
        doThis: "Flip to Peter Parker",
      },
      mode: "await",
      applies: allOf(canFlip(), PLAN_HAS_ROOM),
      completes: anyOf(formIs("alterEgo"), turnOver),
    },
    {
      id: "stay-spider-man",
      detour: true,
      applies: allOf(asHero, canFlip(), not(PLAN_HAS_ROOM)),
      anchor: { kind: "zone", id: "mainScheme" },
      copy: {
        title: "Stay Spider-Man for now",
        body:
          "Peter can heal and draws up to 6, so it pays to [[flip|flip]] back now and then. But Rhino schemes when he " +
          "can't find a hero, and his plan is too close to done for that. Thwart first, and flip once it has room.",
      },
      mode: "acknowledge",
      completes: turnOver,
    },
    {
      id: "aunt-may-heals",
      anchor: { kind: "card", code: AUNT_MAY },
      copy: {
        title: "Let Aunt May help",
        body:
          "Aunt May has waited since your first turn. She [[exhaustCost|exhausts]] to heal Peter for up to 4. Her card " +
          "says Alter-Ego Action, so she only helps while you're Peter.",
        tip: "Peter can also Recover to heal 3, but that exhausts him. Aunt May doesn't.",
        doThis: "Tap Aunt May, then her red button",
      },
      mode: "await",
      applies: formIs("alterEgo"),
      completes: anyOf(cardExhausted(AUNT_MAY), not(cardInPlay(AUNT_MAY)), identityDamageAtMost(0), turnOver),
    },
    {
      id: "play-web-shooter",
      extra: "resources",
      anchor: { kind: "card", code: WEB_SHOOTER },
      copy: {
        title: "Build for next turn",
        body:
          "Scientist is ready again: it works once every round. Use it to play Web-Shooter, an upgrade that helps " +
          "Spider-Man pay for cards three times. Playing things that stay early in the game makes every later turn " +
          "better.",
        doThis: "Tap Web-Shooter to play it",
        doThisSmallScreen: "Tap Web-Shooter, then Play",
        payWith: [{ kind: "identityAbility", abilityId: SCIENTIST, doThis: "Tap Scientist to pay for it" }],
      },
      mode: "await",
      applies: formIs("alterEgo"),
      // Played, or gone: he can hold both copies, and Scientist pays for one.
      completes: anyOf(cardPlayed(WEB_SHOOTER), not(cardInHand(WEB_SHOOTER)), turnOver),
    },
    {
      id: "turn-in-short",
      copy: {
        title: "Your turn, in short",
        body:
          "1. Look at the threat. If a bad round could finish his plan, thwart first.\n" +
          "2. Play what stays: allies, upgrades, supports.\n" +
          "3. Clear minions, then hit Rhino.\n" +
          "4. Hurt? Flip and heal while the plan has room.\n" +
          "5. Keep a card for his turn.",
        tip: "You can do these in any order, and play as many cards as you can pay for.",
      },
      mode: "acknowledge",
    },
  ],
};

/**
 * The tutorial's lessons, in §5.1's order. Paying for cards comes before the flip (the owner, 2026-09-29): Peter
 * Parker's own Scientist can only be used while he is Peter. `guide/guide-store.ts`'s prefs track completion by
 * `Lesson.id`, so an id never changes once released.
 */
export const TUTORIAL_LESSONS: readonly Lesson[] = [
  HOW_TO_WIN,
  THE_TABLE,
  PAYING_FOR_CARDS,
  HERO_AND_ALTER_EGO,
  END_YOUR_TURN,
  VILLAIN_PHASE,
  THREAT_AND_THWARTING,
  EVENTS,
  ACTING_ON_HIS_TURN,
  MINIONS_AND_ALLIES,
  BACK_TO_PETER,
];
