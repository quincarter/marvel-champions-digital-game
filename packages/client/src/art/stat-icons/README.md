# Stat and resource icons

Drawn by [bluefireF5ran](https://github.com/bluefireF5ran) for the new table layouts (#659), from measurements of the printed cards.

- `svg/`: the pictures. `inlay` covers only the inside of a printed burst, `inlay-bright` is the same in the colours of the rebuilt Spanish and community cards, `burst` is a whole burst for places with no card behind it, `number` and `number-star` go on top of either, `consequential` is what using a stat costs an ally, `resource` is a card's resource and `double` what a resource can become.
- `sheet.webp` and `frames.ts`: all of them in one texture. After changing an SVG, run `node scripts/stat-icons-sheet.mjs` from the repo's root.
