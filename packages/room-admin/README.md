# @mc/room-admin

The self-hosted room server's admin panel
([#1454](https://github.com/quincarter/marvel-champions-digital-game/issues/1454)): a small Lit app that
[`@mc/room-server`](../room-server) bakes into its one file and serves from its admin port.

## Who does what

Everything but drawing runs in one Web Worker. The page sends what someone did and draws the finished views it gets
back, every word already in their language.

| Folder            | What it holds                                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------------ |
| `src/api/`        | The shapes the admin port answers with. `@mc/room-server` imports them too, so the two can't disagree. |
| `src/protocol/`   | What the page and the worker say to each other.                                                        |
| `src/worker/`     | `AdminHost`: signing in, requests, polling, search, checks and every page's words.                     |
| `src/store/`      | The page's signals, one per part of the worker's snapshot, and the address bar.                        |
| `src/components/` | What pages are put together from. Anything the game could use too belongs in [`@mc/ui`](../ui).        |
| `src/views/`      | One element per page. A page puts sections together and holds no logic.                                |
| `src/i18n/`       | English and Spanish. `es.ts` must have every key `en.ts` has, or it doesn't compile.                   |

The worker asks the server every 5 seconds, less often while it isn't answering, and never while the page is hidden.
Its last answers stay in IndexedDB (through `idb`), without IP addresses, so the next visit opens on them once the server
confirms who is signed in; signing out, or a session that has ended, deletes them. Without a worker there is no fallback: the page says it can't run.

## Work on it

Start a server with an admin port, then the panel's dev server, which forwards `/api` to it (`MC_ROOM_ADMIN_URL`, or
`http://localhost:8788`):

```sh
ADMIN_PORT=8788 pnpm --filter @mc/room-server start
pnpm --filter @mc/room-admin dev
```

`pnpm --filter @mc/room-admin test` runs the tests. `@mc/room-server`'s `src/admin/panel.test.ts` also runs `AdminHost`
against a real admin port.

## Add a page

1. Its address in `src/shared/route.ts`, and its name in the navigation in both languages.
2. Its view type in `src/protocol/admin-protocol.ts`, and the function that makes one in `src/worker/views/`.
3. Its element in `src/views/`, registered in `src/elements.ts` and shown by `mc-admin-app`.
