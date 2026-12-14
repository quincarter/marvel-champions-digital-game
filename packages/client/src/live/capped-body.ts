/**
 * A body read in chunks as it arrives, so a server that sends more than was agreed is stopped at the limit rather than read
 * whole. Shared by the room branding read (`room-branding.ts`) and the page's side of `page-fetch.ts`.
 */

/** The body of `response`, or null when it is larger than `limit` bytes (or has none). The rest is never read. */
export async function readCapped(response: Response, limit: number): Promise<Uint8Array<ArrayBuffer> | null> {
  const said = Number(response.headers.get("content-length"));
  if (Number.isFinite(said) && said > limit) {
    await response.body?.cancel().catch(() => undefined);
    return null;
  }
  const reader = response.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(new ArrayBuffer(size));
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.byteLength;
  }
  return bytes;
}
