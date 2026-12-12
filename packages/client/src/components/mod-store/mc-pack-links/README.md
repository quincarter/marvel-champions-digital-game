# mc-pack-links

The packs a pack's page requires (`requires.packs`) and includes (`includes.packs`), in labelled groups. Each pack the store offers is an `mc-pack-link` tile (cover and name) that opens that pack's page; any other is words, not pressable: its name while the catalog still lists it (a withdrawn pack), else its id. Groups and tiles are keyed by their ids. The section is absent for a pack that links to none. Events: from its tiles, `mc-mod-store` `{ type: "open-pack", id }`.

Properties are declared in `mc-pack-links.types.ts`; the element holds no game state and computes nothing. Registered by its parent (`mc-pack-detail`), once. Tests: `__tests__/`.
