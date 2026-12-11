/**
 * Whether this build offers accounts at all: it was built with a Clerk publishable key (`VITE_CLERK_PUBLISHABLE_KEY`).
 * Tiny and import-free, so a screen can ask without loading anything of accounts (issue #1159).
 */
export const accountsOffered = (): boolean => Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim());
