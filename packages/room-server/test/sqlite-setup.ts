// Backs every `MemoryStorage` the Worker's room tests make with SQLite (see src/sqlite-test-storage.ts).
import { TEST_STORAGE_HOOK } from "@mc/sync-worker/test-support";
import { SqliteTestStorage } from "../src/sqlite-test-storage.js";

(globalThis as Record<string, unknown>)[TEST_STORAGE_HOOK] = () => new SqliteTestStorage();
