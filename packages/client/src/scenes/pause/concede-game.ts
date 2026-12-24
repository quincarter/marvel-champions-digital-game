/** Conceding the game from Pause, and the words for a Concede that did not go through. */
import type { SessionStore } from "../../store/session-store.js";
import { t } from "../../i18n/translate.js";

/** Concedes for the player at this device; null once it is done, else why not, for the confirm to say. */
export async function concedeGame(store: Pick<SessionStore, "state" | "dispatch">): Promise<string | null> {
  const playerId = store.state.perspectiveId;
  if (playerId && (await store.dispatch({ type: "concede", playerId }))) return null;
  // The store gives no reason while another answer is in flight.
  return t("setupScreen.notAccepted", { reason: store.state.error ?? t("setupScreen.notAcceptedFallback") });
}
