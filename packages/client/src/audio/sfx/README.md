# Sound effects

The game's short sounds (#191). They live here, outside the repo's `music/` folder, so the jukebox, the music
player and the shuffle never list them. The music controller plays them over the music
(`audio/music-controller.ts`, `playEffect` / `playEffects`), loading each file the first time it is needed. Sound off
in Settings mutes them with the music.

| File                       | Plays                                                                                                                                                                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `extras-unlocked.mp3`      | Something new opens in Extras (with the "New song earned" notice, `scenes/music-button.ts`); from Epidemic Sound                                                                                                               |
| `achievement-unlocked.mp3` | The "Achievement unlocked" popup (`scenes/achievement-toast.ts`); Universfield's "Level Complete" (Pixabay 143022)                                                                                                             |
| `hand-refill.mp3`          | A hand draws up to its hand size at the end of the player phase; cut from 4.2 s to 1.15 s with a fade (#1655); from Epidemic Sound. The table animations' card sounds are cut from fixed times in it (`scripts/sfx/parts.mjs`) |
| `basic-attack.mp3`         | A basic attack: the Attack button (hero or ally), or a card that has a character make one                                                                                                                                      |
| `basic-thwart.mp3`         | A basic thwart, the same two ways                                                                                                                                                                                              |
| `card-played.mp3`          | A card played (events too), or a card entering play on either side                                                                                                                                                             |
| `spell-cast.mp3`           | A played card with the Spell trait, in place of `card-played`                                                                                                                                                                  |
| `cloak-of-levitation.mp3`  | Doctor Strange uses Cloak of Levitation's ability                                                                                                                                                                              |
| `shield-toss.mp3`          | Captain America plays Shield Toss, in place of `card-played`                                                                                                                                                                   |
| `versus-whoosh.mp3`        | A replay's versus screen comes up (`scenes/replay-versus.ts`), or Rock, Paper, Scissors' scene (`scenes/turn-boost-spotlight.ts`); Dragon Studio's "Dramatic Whoosh Swing" (Pixabay 487667), trimmed to 1.6 s                  |
| `room-enter.mp3`           | Someone else joins a room I am in, in its lobby or while its game runs (`view/room-notices.ts`)                                                                                                                                |
| `chat-message.mp3`         | A room chat line from someone else arrives while this window is not focused, at most once every 3 s                                                                                                                            |

When one command makes several, they play in order, each starting as the one before ends (at most 600 ms in): the
card's sound, then its attack or thwart, then the refill (`tableSoundsOf` in `view/sound-effects.ts`).

## Adding one

1. **The file.** Put the MP3 here, named for what it is (`kebab-case.mp3`). Keep it short: if the source runs on
   past the sound, trim it with `node scripts/trim-mp3.mjs <in.mp3> <out.mp3> <seconds> [startSeconds]`, which cuts
   by whole MP3 frames with no re-encoding. Pick a cut where the sound has died away. **Trim silence off the front
   too** (`startSeconds`, about 40 ms before the sound starts): a sound that waits before it starts lands late on the
   action (the owner, 2026-10-17, on the punch). Every file here starts within about 60 ms.
2. **Its name.** Add it to `SoundEffect` and `SOUND_EFFECT_VOLUME` in `view/sound-effects.ts` (volumes sit around
   0.6–0.7, under the music).
3. **Its file.** Import it with `?url` in `audio/music-controller.ts` and add it to `SOUND_EFFECT_URLS`.
4. **When it plays.**
   - **A card's own sound** (played, or one of its abilities used): add the card's printed name to `CARD_SOUNDS` in
     `view/sound-effects.ts`. That is all; the board already asks for it.
   - **Something on the table** (a kind of command or event): extend `tableSoundsOf`, which the board
     (`scenes/board.ts#onState`) calls with each new command and its events. Read the command trail, never
     `lastEvents` alone: the store appends the trail just after a command's state lands, and reading it is what keeps
     a back out or a resumed game's past silent.
   - **Anywhere else:** `appSession().music?.playEffect("<name>")`.
5. **A test** in `view/sound-effects.test.ts` for when it plays, and a changie fragment (`Added`).

## The table animations' sounds

The sounds in `animations/` (#659) belong to the table's animations. `scripts/make-sfx.mjs` makes them from the recipes in
`scripts/sfx/` (`table-animations.mjs`, and `special-cards.mjs` for extra decks, team-ups and the campaigns). A card's
movement is always a `fwup`, one card cut from `hand-refill.mp3`'s shuffle and slowed or quickened (a phone stack is a
`riffle`, a run of it), so cards sound soft and alike and share that file's source. Everything else is noise
and tones put together in code, with nothing sampled. Their names are in `view/animation-sounds.ts`.

- **Playing one:** `appSession().music?.playAnimationSound("event-strike")`, from the step it belongs to: a movement as
  it starts, a landing as it lands. It returns a function that cuts the sound short; call it when the animation is
  skipped. A table that animates calls `prepareAnimationSounds()` as it opens, because a sound still loading stays
  silent rather than land late.
- **What it does itself:** it follows Sound and the Effects volume, stays silent under reduced motion, takes turns
  through a repeating sound's takes, and drops a repeat within 30 ms.
- **Lining one up:** `animationSoundCueMs(name)` is how far into a sound its moment comes, such as the hit after `lunge`.
  Start the sound that long before the moment.
- **Never both, never neither:** `tableSoundsOf` still plays the sounds above as a command lands. Take the old sound out
  only when the animation really plays, or both are heard. Under reduced motion it doesn't, and the old sound stays:

  | The moment                    | Already plays                                 | The animation plays                               |
  | ----------------------------- | --------------------------------------------- | ------------------------------------------------- |
  | A basic attack or thwart hits | `basic-attack`, `basic-thwart`                | The same one, with `playEffect`, as the hit lands |
  | An event is played            | `card-played`, `spell-cast` or the card's own | `event-rise`, then `event-strike`                 |
  | A card enters play            | `card-played` or the card's own               | `card-lands`                                      |
  | The hand refills              | `hand-refill`                                 | `card-dealt` for each card                        |

  A card with its own sound (`CARD_SOUNDS`) keeps it, in place of the animation's landing. A hit is not cut short by a
  skip: the attack still landed.

- **Who decides:** `shareSounds` in `view/motion-sounds.ts`, asked by the board once the command's motion is planned. A
  replay and a watched game keep no command trail, so they have the motion's sounds alone.
- **Adding or changing one:** edit its recipe, run `node scripts/make-sfx.mjs <name>` (it needs ffmpeg) and commit the
  MP3 with it. Its takes and cue in `view/animation-sounds.ts` are written by hand, so bring them in line with the recipe.

Never put a sound effect under `music/`: everything there is a song the jukebox lists and the shuffle can pick.
