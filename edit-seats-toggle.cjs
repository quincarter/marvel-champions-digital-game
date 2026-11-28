const fs = require("fs");
let s = fs.readFileSync("McSeatsFilters.ts", "utf8");
s = s.replace(/\/\*\* The magnifier on the search toggle[\s\S]*?<\/svg>`;\n\n/, "");
s = s.replace("import { html, nothing, svg, type", "import { html, nothing, type");
s = s.replace(
  /            \? html`<mc-seats-part slot="start"[\s\S]*?<\/mc-seats-part\s*>`/,
  `            ? html\`<mc-search-toggle
                slot="start"
                data-stop="hero-search-toggle"
                .label=\${searchToggle.label}
                ?selected=\${searchToggle.open}
                @mc-press=\${(event: Event) => {
                  event.stopPropagation();
                  this.emit({ type: "toggle", what: "search" });
                }}
              ></mc-search-toggle>\``,
);
fs.writeFileSync("McSeatsFilters.ts", s);
let c = fs.readFileSync("mc-seats-filters.styles.ts", "utf8");
c = c.replace(/  \.loupe \{[\s\S]*?\n  \}\n  \.loupe\[aria-pressed="true"\] \{[\s\S]*?\n  \}\n/, "");
fs.writeFileSync("mc-seats-filters.styles.ts", c);
