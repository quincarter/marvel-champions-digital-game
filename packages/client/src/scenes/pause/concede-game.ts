/** Conceding the game from Pause, and the words for a Concede that did not go through. */
import type { SessionStore } from "../../store/session-store.js";
import { t } from "../../i18n/translate.js";

/** Concedes for the player at this device; null once it is done, else why not, for the confirm to say. */
export async function concedeGame(store: Pick<SessionStore, "state" | "dispatch">): Promise<string | null> {
  const { perspectiveId: playerId, inFlight } = store.state;
  if (playerId && (await store.dispatch({ type: "concede", playerId }))) return null;
  // Not sent while another answer is in flight: the store's error is then an earlier answer's.
  const reason = playerId && !inFlight ? store.state.error : null;
  return t("setupScreen.notAccepted", { reason: reason ?? t("setupScreen.notAcceptedFallback") });
}
