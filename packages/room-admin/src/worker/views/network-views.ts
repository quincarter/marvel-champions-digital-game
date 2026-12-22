/** The network page, as the page draws it. Pure. */
import type { AdminAddressCheck, AdminAddressTest, AdminSettings } from "../../api/admin-api.types.js";
import type {
  AddressCheckView,
  AddressTestView,
  CopyBlockView,
  NetworkView,
  OutsideWay,
  OutsideWayView,
  SwitchView,
} from "../../protocol/admin-protocol.js";
import type { Format } from "../format.js";

/** What the worker knows of the address test. No state at all: none was asked for, or the address changed since. */
export type AddressTestState =
  | { readonly status: "running" }
  | { readonly status: "done"; readonly result: AdminAddressTest }
  | { readonly status: "refused"; readonly error: string };

/** What a host name is, when nobody has saved one. */
export const EXAMPLE_HOST = "rooms.example.com";
/** The service's name in the player's own Docker Compose file. */
const SERVICE = "room-server";

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

/** The name in an address, or the example while there is none (or only a number, which Caddy can't get a certificate for). */
export function hostOf(address: string): string {
  try {
    const { hostname } = new URL(address.includes("://") ? address : `https://${address}`);
    return hostname === "" || IPV4.test(hostname) || hostname.includes(":") ? EXAMPLE_HOST : hostname;
  } catch {
    return EXAMPLE_HOST;
  }
}

/** Where the proxy or tunnel sends players: the compose service inside a container, this machine otherwise. */
export const targetOf = ({ inContainer, port }: AdminSettings): string =>
  `${inContainer ? SERVICE : "localhost"}:${port}`;

function checkView(check: AdminAddressCheck, format: Format): AddressCheckView {
  const { checks: t, test } = format.text.network;
  const { key, result } = check;
  const line = ((): { title: string; detail: string } => {
    switch (check.key) {
      case "name": {
        const to = format.list(check.to);
        return check.result === "failed" || check.result === "skipped"
          ? t.name[check.result]
          : t.name[check.result](to);
      }
      case "https": {
        const until = check.until === undefined ? "" : format.day(check.until);
        if (check.result === "failed" || check.result === "skipped") return t.https[check.result];
        return check.result === "check" && until !== "" ? t.https.check(until) : t.https.ok(until);
      }
      case "server":
        return check.other ? t.server.other : t.server[check.result];
      case "live":
        return t.live[check.result];
      case "proxy":
        return check.turn && check.result !== "ok" && check.result !== "skipped"
          ? t.proxy[check.turn]
          : t.proxy[check.result];
      case "port":
        return t.port(check.port);
    }
  })();
  return { key, result, mark: test.marks[result], ...line };
}

/** A failure from inside proves little: for an address over the internet because some routers won't loop back, for a home one because Docker can't see the network. */
function failedNote({ reach, inContainer }: AdminSettings, test: Format["text"]["network"]["test"]): string {
  if (reach !== "home") return test.failedNote;
  return inContainer ? test.failedNoteDocker : "";
}

function testView(
  settings: AdminSettings,
  state: AddressTestState | null,
  format: Format,
  now: number,
): AddressTestView {
  const { test } = format.text.network;
  const canTest = settings.address !== "";
  const running = state?.status === "running";
  const result = state?.status === "done" ? state.result : null;
  const checks = result?.checks.map((check) => checkView(check, format)) ?? [];
  return {
    running,
    canTest,
    button: running ? test.running : result ? test.again : test.button,
    reason: canTest ? "" : test.noAddress,
    status: running ? test.runningNote : "",
    error: state?.status === "refused" ? state.error : "",
    checks,
    tested: result ? test.tested(result.address, format.moment(result.at, now)) : "",
    note: checks.some(({ result: outcome }) => outcome === "failed") ? failedNote(settings, test) : "",
  };
}

const block = (label: string, code: string, help = ""): CopyBlockView => ({ label, code, help });

function waysOf(settings: AdminSettings, format: Format): readonly OutsideWayView[] {
  const { access: t } = format.text.network;
  const { port, address, reach, homeAddresses, inContainer } = settings;
  // A name on the home network gets no public certificate, so it is not the one to put in a Caddyfile.
  const host = reach === "home" ? EXAMPLE_HOST : hostOf(address);
  const target = targetOf(settings);
  // `homeAddresses` already hold whole addresses, with their port.
  const home = reach === "home" && address !== "" ? address : (homeAddresses[0] ?? "");
  const proxyNext = settings.proxy ? "" : t.proxyNext;
  return [
    {
      key: "caddy",
      ...t.options.caddy,
      intro: t.caddy.intro(host),
      blocks: [
        block(t.caddy.file, `${host} {\n  reverse_proxy ${target}\n}`, inContainer ? t.caddy.fileHelp(port) : ""),
      ],
      outro: proxyNext,
    },
    {
      key: "tunnel",
      ...t.options.tunnel,
      // A compose service reaches this server by its name; on the host itself, cloudflared is run as a command.
      intro: inContainer ? t.tunnel.intro(`http://${target}`) : t.tunnel.introHost(`http://${target}`),
      blocks: [
        inContainer
          ? block(
              t.tunnel.file,
              [
                "cloudflared:",
                "  image: cloudflare/cloudflared",
                "  command: tunnel --no-autoupdate run",
                "  environment:",
                "    TUNNEL_TOKEN: paste-your-token-here",
              ].join("\n"),
              t.tunnel.token,
            )
          : block(t.tunnel.command, "cloudflared tunnel run --token paste-your-token-here", t.tunnel.token),
      ],
      outro: proxyNext,
    },
    {
      key: "home",
      ...t.options.home,
      intro: t.home.intro,
      blocks: [
        ...(inContainer ? [block(t.home.port, `ports:\n  - "${port}:${port}"`, t.home.portHelp)] : []),
        ...(home === "" ? [] : [block(t.home.address, home, t.home.addressHelp)]),
      ],
      outro: "",
    },
  ];
}

function switchView(
  key: SwitchView["key"],
  label: string,
  on: boolean,
  detail: string,
  note: string,
  locked: string,
): SwitchView {
  return { key, label, on, detail, note, locked };
}

/** Why a server can't be found at home, or "" when it is up to its owner. */
function notFindable({ canBeFound, inContainer, reach }: AdminSettings, format: Format): string {
  const { home } = format.text.network.find;
  if (!canBeFound) return inContainer ? home.docker : home.oneAddress;
  return reach === "home" ? "" : home.reach;
}

export function networkView(
  settings: AdminSettings,
  state: AddressTestState | null,
  format: Format,
  now: number,
): NetworkView {
  const { network: t } = format.text;
  const firstWay: OutsideWay = settings.reach === "home" ? "home" : "caddy";
  return {
    page: "network",
    title: t.title,
    subtitle: t.subtitle,
    settings,
    test: testView(settings, state, format, now),
    firstWay,
    ways: waysOf(settings, format),
    liveList: switchView(
      "liveList",
      t.find.label,
      settings.liveList,
      settings.liveList ? t.find.on : t.find.off,
      t.find.official,
      "",
    ),
    findable: switchView(
      "findable",
      t.find.home.label,
      settings.canBeFound && settings.findable,
      settings.canBeFound && settings.findable ? t.find.home.on : t.find.home.off,
      settings.findPortTaken ? t.find.home.portTaken : "",
      notFindable(settings, format),
    ),
    proxy: switchView(
      "proxy",
      t.connections.proxy,
      settings.proxy,
      t.connections.proxyHelp,
      "",
      settings.locked.proxy === undefined ? "" : format.text.settings.locked(settings.locked.proxy),
    ),
    facts: [
      {
        label: t.connections.origins,
        value: settings.origins === null ? t.connections.originsDefault : t.connections.originsSet(settings.origins),
      },
      { label: t.connections.panel, value: t.connections.panelHelp },
    ],
  };
}
