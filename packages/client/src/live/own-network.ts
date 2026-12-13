/**
 * Whether an address is on the player's own network (or this computer), so it can be reached with no internet (#956). Only
 * plain addresses and the names a home router gives out: a public name may lead home too, but nothing here can tell.
 */
export function onOwnNetwork(url: string | null): boolean {
  if (url === null) return false;
  let host: string;
  try {
    host = new URL(url).hostname.replace(/^\[|\]$|\.$/g, "");
  } catch {
    return false;
  }
  const v4 = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(host);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    return (
      a === 10 || a === 127 || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168) || (a === 169 && b === 254)
    );
  }
  if (host.includes(":")) return host === "::1" || /^(f[cd]|fe[89ab])/.test(host);
  return host === "localhost" || /\.(localhost|local|lan|home|internal|home\.arpa)$/.test(host);
}

/** Whether the device says it has no connection that could reach `url`: an address on its own network needs no internet. */
export const cutOffFrom = (url: string | null): boolean =>
  typeof navigator !== "undefined" && navigator.onLine === false && !onOwnNetwork(url);
