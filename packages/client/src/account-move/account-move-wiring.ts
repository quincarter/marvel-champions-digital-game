/** The one real `AccountMoveController`, built on first use (the Account page imports this lazily). */
import { syncLocalSaveData, syncParcelStore, syncService, rereadSavedData } from "../sync/sync-wiring.js";
import { AccountMoveService } from "./account-move.js";
import type { AccountMoveController } from "./account-move.types.js";

let service: AccountMoveController | null = null;

export function accountMoveService(): AccountMoveController {
  service ??= new AccountMoveService({
    sync: syncService(),
    local: syncLocalSaveData(),
    parcels: syncParcelStore(),
    storage: localStorage,
    changed: rereadSavedData,
  });
  return service;
}
