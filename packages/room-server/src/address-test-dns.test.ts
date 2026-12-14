/** What the address test connects to when a name leads to a link-local address: DNS may point a saved name anywhere (#1454). */
import { createServer, type Server } from "node:http";
import type { LookupAddress } from "node:dns";
import { networkDeps } from "./address-test.js";

const dns = vi.hoisted(() => ({ leadsTo: [] as { address: string; family: number }[] }));
vi.mock("node:dns", async (original) => {
  type Answer = (error: Error | null, address: string | LookupAddress[], family?: number) => void;
  const lookup = (_host: string, options: { all?: boolean }, answer: Answer) =>
    options.all ? answer(null, dns.leadsTo) : answer(null, dns.leadsTo[0]!.address, dns.leadsTo[0]!.family);
  return { ...(await original<typeof import("node:dns")>()), lookup };
});

let server: Server;
let port: number;
beforeEach(async () => {
  server = createServer((_req, res) => void res.end("here"));
  port = await new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve((server.address() as { port: number }).port)),
  );
});
afterEach(async () => void (await new Promise((done) => server.close(done))));

const METADATA = { address: "169.254.169.254", family: 4 };

it("makes no connection to a name that leads only to a link-local address", async () => {
  for (const address of [METADATA, { address: "fe80::1", family: 6 }]) {
    dns.leadsTo = [address];
    await expect(networkDeps.get(new URL(`http://rooms.test:${port}/health`), 1_000, 4_096)).rejects.toThrow(
      "not allowed",
    );
    await expect(networkDeps.certificate("rooms.test", port, 1_000)).rejects.toThrow("not allowed");
    const began = Date.now();
    expect(await networkDeps.socket(new URL(`ws://rooms.test:${port}/`), 5_000, 100)).toEqual({
      opened: false,
      stayed: false,
    });
    expect(Date.now() - began, "refused, rather than tried until the time ran out").toBeLessThan(1_000);
  }
});

it("leaves the link-local ones out of a name that leads to several", async () => {
  dns.leadsTo = [METADATA, { address: "127.0.0.1", family: 4 }];
  const reply = await networkDeps.get(new URL(`http://rooms.test:${port}/health`), 1_000, 4_096);
  expect(reply).toEqual({ status: 200, body: "here" });
});
