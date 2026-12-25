/**
 * The marks of one tab: which of its rows the last won issue changed, in a word and a tone, while the tab has not been
 * seen since (`LoadedDossier.unseen`). Every lookup answers null once it has.
 */
import type {
  CampaignMarkModel,
  CampaignMarkTone,
} from "../../../components/campaign/mc-campaign-mark/mc-campaign-mark.types.js";
import { t, type MessageKey } from "../../../i18n/translate.js";
import { freshCardTone, freshFieldKey } from "../../../view/campaign-dossier-fresh.js";
import { walletFieldsOf, type DossierHeroCampaignCard } from "../../../view/campaign-dossier-model.js";
import type { DossierTab } from "../routes.js";
import type { LoadedDossier } from "./state.js";

const WORD = {
  help: "campaign.mark.newHelps",
  harm: "campaign.mark.newHarms",
  plain: "campaign.mark.new",
} as const satisfies Record<CampaignMarkTone, MessageKey>;

export interface DossierMarks {
  /** A line of the log, by its key. */
  readonly entry: (key: string) => CampaignMarkModel | null;
  /** A field's row, by the field and, for a seat's own field, the seat. */
  readonly field: (fieldId: string, seatNumber?: number) => CampaignMarkModel | null;
  /** A seat's wallet: its units or its bought cards changed. */
  readonly wallet: (seatNumber: number) => CampaignMarkModel | null;
  /** Just "New", for a panel over any of these shared fields, or a row that says which side it is on by itself. */
  readonly isNew: (fieldIds: readonly string[], tone?: CampaignMarkTone) => CampaignMarkModel | null;
  /** One of a hero's campaign cards. */
  readonly card: (seatNumber: number, card: DossierHeroCampaignCard) => CampaignMarkModel | null;
  readonly issue: (nodeId: string) => CampaignMarkModel | null;
}

export function dossierMarksOf(
  loaded: Pick<LoadedDossier, "fresh" | "unseen" | "definition">,
  tab: DossierTab,
): DossierMarks {
  const fresh = loaded.unseen.has(tab) ? loaded.fresh : null;
  const said = (tone: CampaignMarkTone | undefined): CampaignMarkModel | null =>
    tone === undefined ? null : { label: t(WORD[tone]), tone };
  const field = (fieldId: string, seatNumber?: number) => said(fresh?.fields.get(freshFieldKey(fieldId, seatNumber)));
  return {
    entry: (key) => said(fresh?.entries.get(key)),
    field,
    wallet: (seatNumber) => {
      const fields = walletFieldsOf(loaded.definition);
      return fields && (field(fields.currencyField, seatNumber) ?? field(fields.cardListField, seatNumber));
    },
    isNew: (fieldIds, tone = "plain") =>
      fieldIds.some((id) => fresh?.fields.has(freshFieldKey(id))) ? { label: t(WORD.plain), tone } : null,
    card: (seatNumber, card) => said(fresh ? freshCardTone(fresh, seatNumber, card) : undefined),
    issue: (nodeId) => (fresh?.nodeId === nodeId ? said("plain") : null),
  };
}
