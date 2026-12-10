import type { LobbyResumeModel } from "../room-lobby.types.js";

export type {
  LobbyResumeModel,
  LobbyResumeOwnModel,
  LobbyResumePromptModel,
  LobbyResumeRowModel,
  LobbyResumeTone,
} from "../room-lobby.types.js";

/** The Resume section's properties. */
export interface McLobbyResumeProps {
  model: LobbyResumeModel | null;
}
