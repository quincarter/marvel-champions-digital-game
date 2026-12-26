import { GMW_STORY_PAGES } from "./gmw.js";
import { TRORS_STORY_PAGES } from "./trors.js";
import { SM_STORY_PAGES } from "./sm.js";
import { MTS_STORY_PAGES } from "./mts.js";
import { MUT_GEN_STORY_PAGES } from "./mut_gen.js";
import { NEXT_EVOL_STORY_PAGES } from "./next_evol.js";
import { AOA_STORY_PAGES } from "./aoa.js";
import { AOS_STORY_PAGES } from "./aos.js";
import { MOJO_STORY_PAGES } from "./mojo.js";
import { FNE_STORY_PAGES } from "./fne.js";
import { SHADOWLAND_STORY_PAGES } from "./shadowland.js";
import type { StoryPage } from "./types.js";

export type * from "./types.js";

/** Every box's pages by `Campaign.id`. */
export const STORY_PAGES: Readonly<Record<string, readonly StoryPage[]>> = {
  gmw: GMW_STORY_PAGES,
  trors: TRORS_STORY_PAGES,
  sm: SM_STORY_PAGES,
  mts: MTS_STORY_PAGES,
  mut_gen: MUT_GEN_STORY_PAGES,
  next_evol: NEXT_EVOL_STORY_PAGES,
  aoa: AOA_STORY_PAGES,
  aos: AOS_STORY_PAGES,
  mojo: MOJO_STORY_PAGES,
  fne: FNE_STORY_PAGES,
  shadowland: SHADOWLAND_STORY_PAGES,
};

export const storyPagesOf = (campaignId: string): readonly StoryPage[] => STORY_PAGES[campaignId] ?? [];
