import { expect, it, vi } from "vitest";
import { inTurn } from "./big-pictures.js";

it("decodes big pictures one at a time, the next one though the last failed, and small ones at once", async () => {
  const big = { width: 2048, height: 2048 };
  let fail = (): void => undefined;
  const first = inTurn(big, () => new Promise<void>((_, reject) => (fail = () => reject(new Error("no")))));
  const second = vi.fn(async () => "second");
  const after = inTurn(big, second);
  await expect(inTurn({ width: 360, height: 510 }, async () => "small")).resolves.toBe("small");
  expect(second).not.toHaveBeenCalled();
  fail();
  await expect(first).rejects.toThrow("no");
  await expect(after).resolves.toBe("second");
});
