import { t } from "../../i18n/translate.js";
import type { CampaignRequestOutcome } from "../../live/campaign-requests.js";

/**
 * A refusal, a lost request or a timeout, in the app's own translated words; null when it was accepted. The host's free-text
 * `reason` is English and is never shown to a guest.
 */
export function outcomeWords(outcome: CampaignRequestOutcome): string | null {
  return outcome.ok ? null : t(`between.refused.${outcome.refused}`);
}
