import type { TitleStore } from "../shared/stores/title.store.js";

/** Dev-only visual-QA hook (`window.__mcTitleDemo`, never read by product code): puts saves, an update, a status or a replay problem on the Title. */
export function installTitleDemo(
  feeds: TitleStore,
  setStatus: (text: string) => void,
  showProblem: (text: string) => void,
  rebuild: () => void,
): void {
  (window as unknown as { __mcTitleDemo?: unknown }).__mcTitleDemo = (
    patch: Partial<TitleStore> & { status?: string; problem?: string },
  ): void => {
    const { status, problem, ...rest } = patch;
    Object.assign(feeds, rest);
    if (status !== undefined) setStatus(status);
    if (problem !== undefined) showProblem(problem);
    rebuild();
  };
}
