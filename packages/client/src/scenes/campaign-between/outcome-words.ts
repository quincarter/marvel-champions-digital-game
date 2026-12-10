import { t } from "../../i18n/translate.js";
import type { CampaignRequestOutcome } from "../../live/campaign-requests.js";

/** The host's refusal, a lost request or a timeout, in words (the host's own reason line follows); null when it was accepted. */
export function outcomeWords(outcome: CampaignRequestOutcome): string | null {
  if (outcome.ok) return null;
  const why = t(`between.refused.${outcome.refused}`);
  return outcome.reason ? `${why} ${outcome.reason}` : why;
}
