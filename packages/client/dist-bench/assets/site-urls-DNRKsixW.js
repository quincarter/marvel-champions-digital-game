// src/site/site-urls.ts
/**
* Where things live once the site moves to Cloudflare (docs/custom-content-packs.md §4.1): the landing page at the
* domain's top level, the game on its own subdomain. Both pages under `site/` read every address from here, so a
* different subdomain is a one-line change.
*/
var SITE_DOMAIN = "champions-digital-game.com";
/**
* The game's new home. `marvel.` names the game, so another game or content line can take its own subdomain later
* (the owner, 2026-11-14).
*/
var GAME_URL = `https://marvel.${SITE_DOMAIN}/`;
/** The landing page. */
var LANDING_URL = `https://${SITE_DOMAIN}/`;
/** The old address, where the "we have moved" page stays so it can still read the saves this origin holds. */
var OLD_SITE_URL = "https://marvel-champions-digital-game.netlify.app/";
export { LANDING_URL as n, OLD_SITE_URL as r, GAME_URL as t };
