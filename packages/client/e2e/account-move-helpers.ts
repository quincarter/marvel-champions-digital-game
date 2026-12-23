import type { BrowserContext } from "@playwright/test";
import { SYNC } from "./sync-ui-helpers.js";

/** Two accounts behind one fake `/auth`, for "Move to another account" (#1159). */
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
};

const account = (accountId: string, spaceId: string, keyByte: number, email: string) => ({
  email,
  accountId,
  spaceId,
  sessionToken: `mca.${accountId}.${"b".repeat(16)}.${"s".repeat(43)}`,
  dataKey: Buffer.alloc(32, keyByte).toString("base64"),
});
export const FIRST = account("a".repeat(32), "c".repeat(32), 7, "ann@example.test");
export const SECOND = account("e".repeat(32), "d".repeat(32), 9, "bo@example.test");

/**
 * Answers `/auth` as whichever account signs in next (`now.account`). Added after `installApp`, so these routes win
 * over its single account.
 */
export async function twoAccounts(context: BrowserContext): Promise<{ account: typeof FIRST }> {
  const now = { account: FIRST };
  const devices = [{ id: "b".repeat(16), name: "App on Android", platform: "android", createdAt: 1, lastSeen: 1 }];
  await context.route(`${SYNC}/auth/**`, async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const path = new URL(request.url()).pathname;
    const { email, ...session } = now.account;
    const listed = { devices, currentDeviceId: devices[0]!.id };
    if (request.method() === "POST" && path === "/auth/session") {
      return route.fulfill({ status: 201, headers: CORS, json: { ...session, ...listed } });
    }
    // The sign-out the move depends on: only a 204 says the session was ended.
    if (request.method() === "DELETE" && path === "/auth/session") {
      return route.fulfill({ status: 204, headers: CORS });
    }
    if (path === "/auth/methods") {
      const methods = [{ id: "idn_own", kind: "email", label: email, removable: false }];
      return route.fulfill({ status: 200, headers: CORS, json: { methods } });
    }
    return route.fulfill({ status: 200, headers: CORS, json: listed });
  });
  return now;
}
