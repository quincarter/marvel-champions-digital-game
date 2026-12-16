/**
 * Game Over's "Back to villains" (issue #1521): one menu back from a finished game, to the villain list (Scenario select),
 * rather than all the way to the title. A plain model, so the scene stays thin.
 *
 * It is only for a game the player set up there themselves. A campaign scenario goes on through "Continue the campaign"
 * (the campaign's own list is the Saga, which the Finale leads back to), a lesson belongs to How to play, and a room's
 * game is the room's: its guests go back to the lobby, and its host leaves the room at the title.
 */

export interface BackToVillainsInput {
  /** A game is on the session (Game Over with nothing to show has only Back to title). */
  readonly hasGame: boolean;
  /** The game is a campaign scenario (`SessionConfig.campaign`). */
  readonly campaign: boolean;
  /** The game is a guided run: the tutorial or an aspect lesson (`appSession().guidedRun`). */
  readonly guided: boolean;
  /** This device is in an online or LAN room (`RoomState.roomId`), as host, guest or watcher. */
  readonly inRoom: boolean;
  /** This device played the game from a guest's seat (`activeSeat()`). */
  readonly seatUp: boolean;
}

/** Whether Game Over offers "Back to villains", and B / Escape takes it. */
export function backToVillainsOffered(input: BackToVillainsInput): boolean {
  return input.hasGame && !input.campaign && !input.guided && !input.inRoom && !input.seatUp;
}
