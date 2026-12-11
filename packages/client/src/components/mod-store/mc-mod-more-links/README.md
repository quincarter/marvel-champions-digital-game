# mc-mod-more-links

The quiet footer row of the browse view: a caption ("More fan packs:") and a button for each place fan packs are posted (the fan-content Discord, a shared Drive folder), each only once it has an address. Stops: `more:discord`, `more:drive`. Events: `mc-mod-store` `{ type: "link", id }`; the scene opens the address outside the game (`openExternal`).

Properties are declared in `mc-mod-more-links.types.ts`; the element holds no game state and computes nothing. Registered by its parent (`mc-mod-store-page`), once. Tests: `__tests__/`.
