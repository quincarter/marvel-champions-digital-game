// Every drawing: size, page, and (live ones) the arguments table.js mounts it with.
// L: A = Playmat, B = Face-off. ph: phone and upright tablet drawing. W, H: the table; w, h: the whole board.
const BOARDS = {
 "Controls-list": {
  "title": "Every control, on every new view",
  "page": "keys",
  "w": 1440,
  "h": 1096
 },
 "Faceoff-act-desktop": {
  "title": "Face-off, press to play: desktop",
  "page": "actions",
  "w": 1440,
  "h": 976,
  "play": 1
 },
 "Faceoff-act-phone": {
  "title": "Face-off, press to play: phone",
  "page": "actions",
  "w": 412,
  "h": 1048,
  "play": 1
 },
 "Faceoff-act-se": {
  "title": "Face-off, press to play: iPhone SE",
  "page": "actions",
  "w": 375,
  "h": 791,
  "play": 1
 },
 "Faceoff-ask-bomber-desktop": {
  "title": "An encounter card makes you choose Face-off, desktop",
  "page": "choosers",
  "w": 1440,
  "h": 900
 },
 "Faceoff-ask-bomber-se": {
  "title": "An encounter card makes you choose Face-off, iPhone SE",
  "page": "choosers",
  "w": 375,
  "h": 667
 },
 "Faceoff-ask-def-desktop": {
  "title": "Who defends? Face-off, desktop",
  "page": "choosers",
  "w": 1440,
  "h": 900
 },
 "Faceoff-ask-def-se": {
  "title": "Who defends? Face-off, iPhone SE",
  "page": "choosers",
  "w": 375,
  "h": 667
 },
 "Faceoff-ask-fury-desktop": {
  "title": "A card with three options Face-off, desktop",
  "page": "choosers",
  "w": 1440,
  "h": 900
 },
 "Faceoff-ask-fury-se": {
  "title": "A card with three options Face-off, iPhone SE",
  "page": "choosers",
  "w": 375,
  "h": 667
 },
 "Faceoff-ask-log-desktop": {
  "title": "The game log Face-off, desktop",
  "page": "villain",
  "w": 1440,
  "h": 900
 },
 "Faceoff-ask-log-se": {
  "title": "The game log Face-off, iPhone SE",
  "page": "villain",
  "w": 375,
  "h": 667
 },
 "Faceoff-ask-react-desktop": {
  "title": "A response picks its target Face-off, desktop",
  "page": "choosers",
  "w": 1440,
  "h": 900
 },
 "Faceoff-ask-react-se": {
  "title": "A response picks its target Face-off, iPhone SE",
  "page": "choosers",
  "w": 375,
  "h": 667
 },
 "Faceoff-ask-recap-desktop": {
  "title": "What just happened Face-off, desktop",
  "page": "villain",
  "w": 1440,
  "h": 900
 },
 "Faceoff-ask-recap-se": {
  "title": "What just happened Face-off, iPhone SE",
  "page": "villain",
  "w": 375,
  "h": 667
 },
 "Faceoff-ask-scheme-desktop": {
  "title": "An event picks its scheme Face-off, desktop",
  "page": "choosers",
  "w": 1440,
  "h": 900
 },
 "Faceoff-ask-scheme-se": {
  "title": "An event picks its scheme Face-off, iPhone SE",
  "page": "choosers",
  "w": 375,
  "h": 667
 },
 "Faceoff-ask-who-desktop": {
  "title": "Who attacks? Face-off, desktop",
  "page": "choosers",
  "w": 1440,
  "h": 900
 },
 "Faceoff-ask-who-se": {
  "title": "Who attacks? Face-off, iPhone SE",
  "page": "choosers",
  "w": 375,
  "h": 667
 },
 "Faceoff-boxa-desktop": {
  "title": "Face-off: campaigns, Red Skull to NeXt Evolution, desktop",
  "page": "boxa",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "B",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "boxa"
 },
 "Faceoff-boxa-phone": {
  "title": "Face-off: campaigns, Red Skull to NeXt Evolution, phone",
  "page": "boxa",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "boxa"
 },
 "Faceoff-boxa-se": {
  "title": "Face-off: campaigns, Red Skull to NeXt Evolution, iPhone SE",
  "page": "boxa",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "boxa"
 },
 "Faceoff-boxb-desktop": {
  "title": "Face-off: campaigns, Age of Apocalypse onward, desktop",
  "page": "boxb",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "B",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "boxb"
 },
 "Faceoff-boxb-phone": {
  "title": "Face-off: campaigns, Age of Apocalypse onward, phone",
  "page": "boxb",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "boxb"
 },
 "Faceoff-boxb-se": {
  "title": "Face-off: campaigns, Age of Apocalypse onward, iPhone SE",
  "page": "boxb",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "boxb"
 },
 "Faceoff-campaign-desktop": {
  "title": "Face-off: a campaign issue, desktop",
  "page": "campaign",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "B",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "run"
 },
 "Faceoff-campaign-phone": {
  "title": "Face-off: a campaign issue, phone",
  "page": "campaign",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "run"
 },
 "Faceoff-campaign-se": {
  "title": "Face-off: a campaign issue, iPhone SE",
  "page": "campaign",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "run"
 },
 "Faceoff-decks-desktop": {
  "title": "Face-off: heroes with extra decks, desktop",
  "page": "decks",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "B",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "decks"
 },
 "Faceoff-decks-phone": {
  "title": "Face-off: heroes with extra decks, phone",
  "page": "decks",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "decks"
 },
 "Faceoff-decks-se": {
  "title": "Face-off: heroes with extra decks, iPhone SE",
  "page": "decks",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "decks"
 },
 "Faceoff-desktop-team": {
  "title": "Face-off: Desktop, four heroes",
  "page": "faceoff",
  "w": 1440,
  "h": 900
 },
 "Faceoff-desktop": {
  "title": "Face-off: Desktop",
  "page": "faceoff",
  "w": 1440,
  "h": 900
 },
 "Faceoff-extra-desktop": {
  "title": "Face-off: campaign cards and team-ups, desktop",
  "page": "extra",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "B",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "extra"
 },
 "Faceoff-extra-phone": {
  "title": "Face-off: campaign cards and team-ups, phone",
  "page": "extra",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "extra"
 },
 "Faceoff-extra-se": {
  "title": "Face-off: campaign cards and team-ups, iPhone SE",
  "page": "extra",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "extra"
 },
 "Faceoff-foes-desktop": {
  "title": "Face-off: many villains, desktop",
  "page": "foes",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "B",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "foes"
 },
 "Faceoff-foes-phone": {
  "title": "Face-off: many villains, phone",
  "page": "foes",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "foes"
 },
 "Faceoff-foes-se": {
  "title": "Face-off: many villains, iPhone SE",
  "page": "foes",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "foes"
 },
 "Faceoff-form-desktop": {
  "title": "Face-off: changing form, desktop",
  "page": "form",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "B",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "form"
 },
 "Faceoff-form-phone": {
  "title": "Face-off: changing form, phone",
  "page": "form",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "form"
 },
 "Faceoff-form-se": {
  "title": "Face-off: changing form, iPhone SE",
  "page": "form",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "form"
 },
 "Faceoff-galaxy-desktop": {
  "title": "Face-off: Galaxy's Most Wanted, desktop",
  "page": "galaxy",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "B",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "galaxy"
 },
 "Faceoff-galaxy-phone": {
  "title": "Face-off: Galaxy's Most Wanted, phone",
  "page": "galaxy",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "galaxy"
 },
 "Faceoff-galaxy-se": {
  "title": "Face-off: Galaxy's Most Wanted, iPhone SE",
  "page": "galaxy",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "galaxy"
 },
 "Faceoff-inspect-desktop": {
  "title": "Face-off: Inspect, desktop",
  "page": "inspect",
  "w": 1440,
  "h": 900,
  "live": 1,
  "L": "B",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "insp"
 },
 "Faceoff-inspect-phone": {
  "title": "Face-off: Inspect, phone",
  "page": "inspect",
  "w": 412,
  "h": 924,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "insp"
 },
 "Faceoff-inspect-se": {
  "title": "Face-off: Inspect, iPhone SE",
  "page": "inspect",
  "w": 375,
  "h": 667,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "insp"
 },
 "Faceoff-keys-desktop": {
  "title": "Face-off: a turn by keyboard or controller, desktop",
  "page": "keys",
  "w": 1440,
  "h": 1170,
  "live": 1,
  "L": "B",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "keys"
 },
 "Faceoff-keys-phone": {
  "title": "Face-off: a turn by keyboard or controller, phone",
  "page": "keys",
  "w": 412,
  "h": 1226,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "keys"
 },
 "Faceoff-keys-se": {
  "title": "Face-off: a turn by keyboard or controller, iPhone SE",
  "page": "keys",
  "w": 375,
  "h": 969,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "keys"
 },
 "Faceoff-more-desktop": {
  "title": "Face-off: more on the table, desktop",
  "page": "more",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "B",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "more"
 },
 "Faceoff-more-phone": {
  "title": "Face-off: more on the table, phone",
  "page": "more",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "more"
 },
 "Faceoff-more-se": {
  "title": "Face-off: more on the table, iPhone SE",
  "page": "more",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "more"
 },
 "Faceoff-notes-desktop": {
  "title": "Face-off: notes on hand cards, desktop",
  "page": "notes",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "B",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "notes"
 },
 "Faceoff-notes-phone": {
  "title": "Face-off: notes on hand cards, phone",
  "page": "notes",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "notes"
 },
 "Faceoff-notes-se": {
  "title": "Face-off: notes on hand cards, iPhone SE",
  "page": "notes",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "notes"
 },
 "Faceoff-online-desktop": {
  "title": "Face-off: playing online and replays, desktop",
  "page": "online",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "B",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "online"
 },
 "Faceoff-online-phone": {
  "title": "Face-off: playing online and replays, phone",
  "page": "online",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "online"
 },
 "Faceoff-online-se": {
  "title": "Face-off: playing online and replays, iPhone SE",
  "page": "online",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "online"
 },
 "Faceoff-pixel": {
  "title": "Face-off: Pixel 11 Pro XL",
  "page": "faceoff",
  "w": 448,
  "h": 997
 },
 "Faceoff-play-alter-desktop": {
  "title": "Alter-ego side: desktop",
  "page": "faceoffplay",
  "w": 1440,
  "h": 900
 },
 "Faceoff-play-alter-se": {
  "title": "Alter-ego side: iPhone SE",
  "page": "faceoffplay",
  "w": 375,
  "h": 667
 },
 "Faceoff-play-boost-desktop": {
  "title": "The villain's attack: desktop",
  "page": "faceoffplay",
  "w": 1440,
  "h": 900
 },
 "Faceoff-play-boost-se": {
  "title": "The villain's attack: iPhone SE",
  "page": "faceoffplay",
  "w": 375,
  "h": 667
 },
 "Faceoff-play-crowd-desktop": {
  "title": "A crowded board: desktop",
  "page": "faceoffplay",
  "w": 1440,
  "h": 900
 },
 "Faceoff-play-crowd-pixel": {
  "title": "A crowded board: Pixel 11 Pro XL",
  "page": "faceoffplay",
  "w": 448,
  "h": 997
 },
 "Faceoff-play-crowd-se": {
  "title": "A crowded board: iPhone SE",
  "page": "faceoffplay",
  "w": 375,
  "h": 667
 },
 "Faceoff-play-pay-desktop": {
  "title": "Paying for a card: desktop",
  "page": "faceoffplay",
  "w": 1440,
  "h": 900
 },
 "Faceoff-play-pay-se": {
  "title": "Paying for a card: iPhone SE",
  "page": "faceoffplay",
  "w": 375,
  "h": 667
 },
 "Faceoff-play-read-desktop": {
  "title": "Reading a card: desktop",
  "page": "faceoffplay",
  "w": 1440,
  "h": 900
 },
 "Faceoff-play-read-se": {
  "title": "Reading a card: iPhone SE",
  "page": "faceoffplay",
  "w": 375,
  "h": 667
 },
 "Faceoff-play-target-desktop": {
  "title": "Choosing who to attack: desktop",
  "page": "faceoffplay",
  "w": 1440,
  "h": 900
 },
 "Faceoff-play-target-se": {
  "title": "Choosing who to attack: iPhone SE",
  "page": "faceoffplay",
  "w": 375,
  "h": 667
 },
 "Faceoff-play-team-desktop": {
  "title": "Looking at a teammate's table: desktop",
  "page": "faceoffplay",
  "w": 1440,
  "h": 900
 },
 "Faceoff-play-team-se": {
  "title": "Looking at a teammate's table: iPhone SE",
  "page": "faceoffplay",
  "w": 375,
  "h": 667
 },
 "Faceoff-pool-desktop": {
  "title": "Face-off: Deadpool's games, desktop",
  "page": "pool",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "B",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "pool"
 },
 "Faceoff-pool-phone": {
  "title": "Face-off: Deadpool's games, phone",
  "page": "pool",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "pool"
 },
 "Faceoff-pool-se": {
  "title": "Face-off: Deadpool's games, iPhone SE",
  "page": "pool",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "pool"
 },
 "Faceoff-promax-side": {
  "title": "Face-off: iPhone Pro Max, sideways",
  "page": "faceoff",
  "w": 956,
  "h": 440
 },
 "Faceoff-promax": {
  "title": "Face-off: iPhone Pro Max, four heroes",
  "page": "faceoff",
  "w": 440,
  "h": 956
 },
 "Faceoff-se-defend": {
  "title": "Face-off: iPhone SE, choosing a defender",
  "page": "faceoff",
  "w": 375,
  "h": 667
 },
 "Faceoff-se-side": {
  "title": "Face-off: iPhone SE, sideways",
  "page": "faceoff",
  "w": 667,
  "h": 375
 },
 "Faceoff-se": {
  "title": "Face-off: iPhone SE",
  "page": "faceoff",
  "w": 375,
  "h": 667
 },
 "Faceoff-setup-desktop": {
  "title": "Face-off: setting the table, desktop",
  "page": "setup",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "B",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "setup"
 },
 "Faceoff-setup-phone": {
  "title": "Face-off: setting the table, phone",
  "page": "setup",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "setup"
 },
 "Faceoff-setup-se": {
  "title": "Face-off: setting the table, iPhone SE",
  "page": "setup",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "setup"
 },
 "Faceoff-story-desktop": {
  "title": "Face-off: banter in a campaign battle, desktop",
  "page": "talk",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "B",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "camp"
 },
 "Faceoff-story-phone": {
  "title": "Face-off: banter in a campaign battle, phone",
  "page": "talk",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "camp"
 },
 "Faceoff-story-se": {
  "title": "Face-off: banter in a campaign battle, iPhone SE",
  "page": "talk",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "camp"
 },
 "Faceoff-stress-desktop": {
  "title": "Face-off: a very full play area, desktop",
  "page": "stress",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "B",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "stress"
 },
 "Faceoff-stress-phone": {
  "title": "Face-off: a very full play area, phone",
  "page": "stress",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "stress"
 },
 "Faceoff-stress-se": {
  "title": "Face-off: a very full play area, iPhone SE",
  "page": "stress",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "stress"
 },
 "Faceoff-stress-tablet-tall": {
  "title": "Face-off: a very full play area, tablet, portrait",
  "page": "stress",
  "w": 820,
  "h": 1244,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 820,
  "H": 1180,
  "kind": "stress"
 },
 "Faceoff-stress-tablet": {
  "title": "Face-off: a very full play area, tablet, landscape",
  "page": "stress",
  "w": 1180,
  "h": 790,
  "live": 1,
  "L": "B",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "stress"
 },
 "Faceoff-tablet-tall": {
  "title": "Face-off: Tablet, portrait",
  "page": "faceoff",
  "w": 820,
  "h": 1180
 },
 "Faceoff-tablet": {
  "title": "Face-off: Tablet, landscape",
  "page": "faceoff",
  "w": 1180,
  "h": 820
 },
 "Faceoff-talk-desktop": {
  "title": "Face-off: banter in a single game, desktop",
  "page": "talk",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "B",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "one"
 },
 "Faceoff-talk-phone": {
  "title": "Face-off: banter in a single game, phone",
  "page": "talk",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "one"
 },
 "Faceoff-talk-se": {
  "title": "Face-off: banter in a single game, iPhone SE",
  "page": "talk",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "one"
 },
 "Faceoff-vp-desktop": {
  "title": "Face-off, villain phase you drive: desktop",
  "page": "villain",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "B",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": ""
 },
 "Faceoff-vp-phone": {
  "title": "Face-off, villain phase you drive: phone",
  "page": "villain",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": ""
 },
 "Faceoff-vp-se": {
  "title": "Face-off, villain phase you drive: iPhone SE",
  "page": "villain",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": ""
 },
 "Faceoff-vp-tablet-tall": {
  "title": "Face-off, villain phase you drive: tablet, portrait",
  "page": "villain",
  "w": 820,
  "h": 1244,
  "live": 1,
  "L": "B",
  "ph": true,
  "W": 820,
  "H": 1180,
  "kind": ""
 },
 "Faceoff-vp-tablet": {
  "title": "Face-off, villain phase you drive: tablet, landscape",
  "page": "villain",
  "w": 1180,
  "h": 790,
  "live": 1,
  "L": "B",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": ""
 },
 "Faceoff-zones-desktop": {
  "title": "Face-off: where the focus goes, desktop",
  "page": "keys",
  "w": 1440,
  "h": 964
 },
 "Faceoff-zones-phone": {
  "title": "Face-off: where the focus goes, phone",
  "page": "keys",
  "w": 412,
  "h": 988
 },
 "Main": {
  "title": "Roll out the playmats: desktop",
  "page": "start",
  "w": 1440,
  "h": 976,
  "play": 1
 },
 "Mix-flow-1": {
  "title": "Threats stay out, gear stacks 1: At rest: threats out, gear stacked",
  "page": "crowd",
  "w": 412,
  "h": 924
 },
 "Mix-flow-2": {
  "title": "Threats stay out, gear stacks 2: Tap a stack and it fans out",
  "page": "crowd",
  "w": 412,
  "h": 924
 },
 "Mix-flow-3": {
  "title": "Threats stay out, gear stacks 3: Attack: every minion glows",
  "page": "crowd",
  "w": 412,
  "h": 924
 },
 "Mix-flow-4": {
  "title": "Threats stay out, gear stacks 4: Pay: Web-Shooters fan out by themselves",
  "page": "crowd",
  "w": 412,
  "h": 924
 },
 "Mix-flow-5": {
  "title": "Threats stay out, gear stacks 5: Seven minions: the row scrolls",
  "page": "crowd",
  "w": 412,
  "h": 924
 },
 "Mix-flow-6": {
  "title": "Threats stay out, gear stacks 6: Project Wideawake, a few rounds in",
  "page": "crowd",
  "w": 412,
  "h": 924
 },
 "Mix-flow-7": {
  "title": "Threats stay out, gear stacks 7: Abduction Protocols is in the way",
  "page": "crowd",
  "w": 412,
  "h": 924
 },
 "Mix-pile-pixel": {
  "title": "Threats stay out, gear stacks: Pixel, try it",
  "page": "crowd",
  "w": 412,
  "h": 980,
  "play": 1
 },
 "Mix-pile-se": {
  "title": "Threats stay out, gear stacks: iPhone SE, try it",
  "page": "crowd",
  "w": 375,
  "h": 723,
  "play": 1
 },
 "Picker": {
  "title": "Settings: table layout and playmat",
  "page": "start",
  "w": 1440,
  "h": 880
 },
 "Playmat-act-desktop": {
  "title": "Playmat, press to play: desktop",
  "page": "actions",
  "w": 1440,
  "h": 976,
  "play": 1
 },
 "Playmat-act-phone": {
  "title": "Playmat, press to play: phone",
  "page": "actions",
  "w": 412,
  "h": 1048,
  "play": 1
 },
 "Playmat-act-se": {
  "title": "Playmat, press to play: iPhone SE",
  "page": "actions",
  "w": 375,
  "h": 791,
  "play": 1
 },
 "Playmat-ask-bomber-desktop": {
  "title": "An encounter card makes you choose Playmat, desktop",
  "page": "choosers",
  "w": 1440,
  "h": 900
 },
 "Playmat-ask-bomber-se": {
  "title": "An encounter card makes you choose Playmat, iPhone SE",
  "page": "choosers",
  "w": 375,
  "h": 667
 },
 "Playmat-ask-def-desktop": {
  "title": "Who defends? Playmat, desktop",
  "page": "choosers",
  "w": 1440,
  "h": 900
 },
 "Playmat-ask-def-se": {
  "title": "Who defends? Playmat, iPhone SE",
  "page": "choosers",
  "w": 375,
  "h": 667
 },
 "Playmat-ask-fury-desktop": {
  "title": "A card with three options Playmat, desktop",
  "page": "choosers",
  "w": 1440,
  "h": 900
 },
 "Playmat-ask-fury-se": {
  "title": "A card with three options Playmat, iPhone SE",
  "page": "choosers",
  "w": 375,
  "h": 667
 },
 "Playmat-ask-log-desktop": {
  "title": "The game log Playmat, desktop",
  "page": "villain",
  "w": 1440,
  "h": 900
 },
 "Playmat-ask-log-se": {
  "title": "The game log Playmat, iPhone SE",
  "page": "villain",
  "w": 375,
  "h": 667
 },
 "Playmat-ask-react-desktop": {
  "title": "A response picks its target Playmat, desktop",
  "page": "choosers",
  "w": 1440,
  "h": 900
 },
 "Playmat-ask-react-se": {
  "title": "A response picks its target Playmat, iPhone SE",
  "page": "choosers",
  "w": 375,
  "h": 667
 },
 "Playmat-ask-recap-desktop": {
  "title": "What just happened Playmat, desktop",
  "page": "villain",
  "w": 1440,
  "h": 900
 },
 "Playmat-ask-recap-se": {
  "title": "What just happened Playmat, iPhone SE",
  "page": "villain",
  "w": 375,
  "h": 667
 },
 "Playmat-ask-scheme-desktop": {
  "title": "An event picks its scheme Playmat, desktop",
  "page": "choosers",
  "w": 1440,
  "h": 900
 },
 "Playmat-ask-scheme-se": {
  "title": "An event picks its scheme Playmat, iPhone SE",
  "page": "choosers",
  "w": 375,
  "h": 667
 },
 "Playmat-ask-who-desktop": {
  "title": "Who attacks? Playmat, desktop",
  "page": "choosers",
  "w": 1440,
  "h": 900
 },
 "Playmat-ask-who-se": {
  "title": "Who attacks? Playmat, iPhone SE",
  "page": "choosers",
  "w": 375,
  "h": 667
 },
 "Playmat-boxa-desktop": {
  "title": "Playmat: campaigns, Red Skull to NeXt Evolution, desktop",
  "page": "boxa",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "boxa"
 },
 "Playmat-boxa-phone": {
  "title": "Playmat: campaigns, Red Skull to NeXt Evolution, phone",
  "page": "boxa",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "boxa"
 },
 "Playmat-boxa-se": {
  "title": "Playmat: campaigns, Red Skull to NeXt Evolution, iPhone SE",
  "page": "boxa",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "boxa"
 },
 "Playmat-boxb-desktop": {
  "title": "Playmat: campaigns, Age of Apocalypse onward, desktop",
  "page": "boxb",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "boxb"
 },
 "Playmat-boxb-phone": {
  "title": "Playmat: campaigns, Age of Apocalypse onward, phone",
  "page": "boxb",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "boxb"
 },
 "Playmat-boxb-se": {
  "title": "Playmat: campaigns, Age of Apocalypse onward, iPhone SE",
  "page": "boxb",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "boxb"
 },
 "Playmat-campaign-desktop": {
  "title": "Playmat: a campaign issue, desktop",
  "page": "campaign",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "run"
 },
 "Playmat-campaign-phone": {
  "title": "Playmat: a campaign issue, phone",
  "page": "campaign",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "run"
 },
 "Playmat-campaign-se": {
  "title": "Playmat: a campaign issue, iPhone SE",
  "page": "campaign",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "run"
 },
 "Playmat-decks-desktop": {
  "title": "Playmat: heroes with extra decks, desktop",
  "page": "decks",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "decks"
 },
 "Playmat-decks-phone": {
  "title": "Playmat: heroes with extra decks, phone",
  "page": "decks",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "decks"
 },
 "Playmat-decks-se": {
  "title": "Playmat: heroes with extra decks, iPhone SE",
  "page": "decks",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "decks"
 },
 "Playmat-desktop-team": {
  "title": "Playmat: Desktop, four heroes",
  "page": "playmat",
  "w": 1440,
  "h": 900
 },
 "Playmat-desktop": {
  "title": "Playmat: Desktop",
  "page": "playmat",
  "w": 1440,
  "h": 900
 },
 "Playmat-extra-desktop": {
  "title": "Playmat: campaign cards and team-ups, desktop",
  "page": "extra",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "extra"
 },
 "Playmat-extra-phone": {
  "title": "Playmat: campaign cards and team-ups, phone",
  "page": "extra",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "extra"
 },
 "Playmat-extra-se": {
  "title": "Playmat: campaign cards and team-ups, iPhone SE",
  "page": "extra",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "extra"
 },
 "Playmat-foes-desktop": {
  "title": "Playmat: many villains, desktop",
  "page": "foes",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "foes"
 },
 "Playmat-foes-phone": {
  "title": "Playmat: many villains, phone",
  "page": "foes",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "foes"
 },
 "Playmat-foes-se": {
  "title": "Playmat: many villains, iPhone SE",
  "page": "foes",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "foes"
 },
 "Playmat-form-desktop": {
  "title": "Playmat: changing form, desktop",
  "page": "form",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "form"
 },
 "Playmat-form-phone": {
  "title": "Playmat: changing form, phone",
  "page": "form",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "form"
 },
 "Playmat-form-se": {
  "title": "Playmat: changing form, iPhone SE",
  "page": "form",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "form"
 },
 "Playmat-galaxy-desktop": {
  "title": "Playmat: Galaxy's Most Wanted, desktop",
  "page": "galaxy",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "galaxy"
 },
 "Playmat-galaxy-phone": {
  "title": "Playmat: Galaxy's Most Wanted, phone",
  "page": "galaxy",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "galaxy"
 },
 "Playmat-galaxy-se": {
  "title": "Playmat: Galaxy's Most Wanted, iPhone SE",
  "page": "galaxy",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "galaxy"
 },
 "Playmat-inspect-desktop": {
  "title": "Playmat: Inspect, desktop",
  "page": "inspect",
  "w": 1440,
  "h": 900,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "insp"
 },
 "Playmat-inspect-phone": {
  "title": "Playmat: Inspect, phone",
  "page": "inspect",
  "w": 412,
  "h": 924,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "insp"
 },
 "Playmat-inspect-se": {
  "title": "Playmat: Inspect, iPhone SE",
  "page": "inspect",
  "w": 375,
  "h": 667,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "insp"
 },
 "Playmat-keys-desktop": {
  "title": "Playmat: a turn by keyboard or controller, desktop",
  "page": "keys",
  "w": 1440,
  "h": 1170,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "keys"
 },
 "Playmat-keys-phone": {
  "title": "Playmat: a turn by keyboard or controller, phone",
  "page": "keys",
  "w": 412,
  "h": 1226,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "keys"
 },
 "Playmat-keys-se": {
  "title": "Playmat: a turn by keyboard or controller, iPhone SE",
  "page": "keys",
  "w": 375,
  "h": 969,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "keys"
 },
 "Playmat-more-desktop": {
  "title": "Playmat: more on the table, desktop",
  "page": "more",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "more"
 },
 "Playmat-more-phone": {
  "title": "Playmat: more on the table, phone",
  "page": "more",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "more"
 },
 "Playmat-more-se": {
  "title": "Playmat: more on the table, iPhone SE",
  "page": "more",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "more"
 },
 "Playmat-notes-desktop": {
  "title": "Playmat: notes on hand cards, desktop",
  "page": "notes",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "notes"
 },
 "Playmat-notes-phone": {
  "title": "Playmat: notes on hand cards, phone",
  "page": "notes",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "notes"
 },
 "Playmat-notes-se": {
  "title": "Playmat: notes on hand cards, iPhone SE",
  "page": "notes",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "notes"
 },
 "Playmat-online-desktop": {
  "title": "Playmat: playing online and replays, desktop",
  "page": "online",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "online"
 },
 "Playmat-online-phone": {
  "title": "Playmat: playing online and replays, phone",
  "page": "online",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "online"
 },
 "Playmat-online-se": {
  "title": "Playmat: playing online and replays, iPhone SE",
  "page": "online",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "online"
 },
 "Playmat-pixel": {
  "title": "Playmat: Pixel 11 Pro XL",
  "page": "playmat",
  "w": 448,
  "h": 997
 },
 "Playmat-play-alter-desktop": {
  "title": "Alter-ego side: desktop",
  "page": "playmatplay",
  "w": 1440,
  "h": 900
 },
 "Playmat-play-alter-se": {
  "title": "Alter-ego side: iPhone SE",
  "page": "playmatplay",
  "w": 375,
  "h": 667
 },
 "Playmat-play-boost-desktop": {
  "title": "The villain's attack: desktop",
  "page": "playmatplay",
  "w": 1440,
  "h": 900
 },
 "Playmat-play-boost-se": {
  "title": "The villain's attack: iPhone SE",
  "page": "playmatplay",
  "w": 375,
  "h": 667
 },
 "Playmat-play-crowd-desktop": {
  "title": "A crowded board: desktop",
  "page": "playmatplay",
  "w": 1440,
  "h": 900
 },
 "Playmat-play-crowd-pixel": {
  "title": "A crowded board: Pixel 11 Pro XL",
  "page": "playmatplay",
  "w": 448,
  "h": 997
 },
 "Playmat-play-crowd-se": {
  "title": "A crowded board: iPhone SE",
  "page": "playmatplay",
  "w": 375,
  "h": 667
 },
 "Playmat-play-pay-desktop": {
  "title": "Paying for a card: desktop",
  "page": "playmatplay",
  "w": 1440,
  "h": 900
 },
 "Playmat-play-pay-se": {
  "title": "Paying for a card: iPhone SE",
  "page": "playmatplay",
  "w": 375,
  "h": 667
 },
 "Playmat-play-read-desktop": {
  "title": "Reading a card: desktop",
  "page": "playmatplay",
  "w": 1440,
  "h": 900
 },
 "Playmat-play-read-se": {
  "title": "Reading a card: iPhone SE",
  "page": "playmatplay",
  "w": 375,
  "h": 667
 },
 "Playmat-play-target-desktop": {
  "title": "Choosing who to attack: desktop",
  "page": "playmatplay",
  "w": 1440,
  "h": 900
 },
 "Playmat-play-target-se": {
  "title": "Choosing who to attack: iPhone SE",
  "page": "playmatplay",
  "w": 375,
  "h": 667
 },
 "Playmat-play-team-desktop": {
  "title": "Looking at a teammate's table: desktop",
  "page": "playmatplay",
  "w": 1440,
  "h": 900
 },
 "Playmat-play-team-se": {
  "title": "Looking at a teammate's table: iPhone SE",
  "page": "playmatplay",
  "w": 375,
  "h": 667
 },
 "Playmat-pool-desktop": {
  "title": "Playmat: Deadpool's games, desktop",
  "page": "pool",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "pool"
 },
 "Playmat-pool-phone": {
  "title": "Playmat: Deadpool's games, phone",
  "page": "pool",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "pool"
 },
 "Playmat-pool-se": {
  "title": "Playmat: Deadpool's games, iPhone SE",
  "page": "pool",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "pool"
 },
 "Playmat-promax-side": {
  "title": "Playmat: iPhone Pro Max, sideways",
  "page": "playmat",
  "w": 956,
  "h": 440
 },
 "Playmat-promax": {
  "title": "Playmat: iPhone Pro Max, four heroes",
  "page": "playmat",
  "w": 440,
  "h": 956
 },
 "Playmat-se-defend": {
  "title": "Playmat: iPhone SE, choosing a defender",
  "page": "playmat",
  "w": 375,
  "h": 667
 },
 "Playmat-se-side": {
  "title": "Playmat: iPhone SE, sideways",
  "page": "playmat",
  "w": 667,
  "h": 375
 },
 "Playmat-se": {
  "title": "Playmat: iPhone SE",
  "page": "playmat",
  "w": 375,
  "h": 667
 },
 "Playmat-setup-desktop": {
  "title": "Playmat: setting the table, desktop",
  "page": "setup",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "setup"
 },
 "Playmat-setup-phone": {
  "title": "Playmat: setting the table, phone",
  "page": "setup",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "setup"
 },
 "Playmat-setup-se": {
  "title": "Playmat: setting the table, iPhone SE",
  "page": "setup",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "setup"
 },
 "Playmat-side-desktop": {
  "title": "Playmat: schemes on the left or right, desktop",
  "page": "side",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "side"
 },
 "Playmat-side-phone": {
  "title": "Playmat: schemes on the left or right, phone",
  "page": "side",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "side"
 },
 "Playmat-side-se": {
  "title": "Playmat: schemes on the left or right, iPhone SE",
  "page": "side",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "side"
 },
 "Playmat-side-tablet-tall": {
  "title": "Playmat: schemes on the left or right, tablet, portrait",
  "page": "side",
  "w": 820,
  "h": 1244,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 820,
  "H": 1180,
  "kind": "side"
 },
 "Playmat-side-tablet": {
  "title": "Playmat: schemes on the left or right, tablet, landscape",
  "page": "side",
  "w": 1180,
  "h": 790,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "side"
 },
 "Playmat-sidevp-desktop": {
  "title": "Playmat: the villain phase with schemes on either side, desktop",
  "page": "side",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "sidevp"
 },
 "Playmat-sidevp-phone": {
  "title": "Playmat: the villain phase with schemes on either side, phone",
  "page": "side",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "sidevp"
 },
 "Playmat-sidevp-se": {
  "title": "Playmat: the villain phase with schemes on either side, iPhone SE",
  "page": "side",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "sidevp"
 },
 "Playmat-sidevp-tablet-tall": {
  "title": "Playmat: the villain phase with schemes on either side, tablet, portrait",
  "page": "side",
  "w": 820,
  "h": 1244,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 820,
  "H": 1180,
  "kind": "sidevp"
 },
 "Playmat-sidevp-tablet": {
  "title": "Playmat: the villain phase with schemes on either side, tablet, landscape",
  "page": "side",
  "w": 1180,
  "h": 790,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "sidevp"
 },
 "Playmat-story-desktop": {
  "title": "Playmat: banter in a campaign battle, desktop",
  "page": "talk",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "camp"
 },
 "Playmat-story-phone": {
  "title": "Playmat: banter in a campaign battle, phone",
  "page": "talk",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "camp"
 },
 "Playmat-story-se": {
  "title": "Playmat: banter in a campaign battle, iPhone SE",
  "page": "talk",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "camp"
 },
 "Playmat-stress-desktop": {
  "title": "Playmat: a very full play area, desktop",
  "page": "stress",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "stress"
 },
 "Playmat-stress-phone": {
  "title": "Playmat: a very full play area, phone",
  "page": "stress",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "stress"
 },
 "Playmat-stress-se": {
  "title": "Playmat: a very full play area, iPhone SE",
  "page": "stress",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "stress"
 },
 "Playmat-stress-tablet-tall": {
  "title": "Playmat: a very full play area, tablet, portrait",
  "page": "stress",
  "w": 820,
  "h": 1244,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 820,
  "H": 1180,
  "kind": "stress"
 },
 "Playmat-stress-tablet": {
  "title": "Playmat: a very full play area, tablet, landscape",
  "page": "stress",
  "w": 1180,
  "h": 790,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "stress"
 },
 "Playmat-tablet-tall": {
  "title": "Playmat: Tablet, portrait",
  "page": "playmat",
  "w": 820,
  "h": 1180
 },
 "Playmat-tablet": {
  "title": "Playmat: Tablet, landscape",
  "page": "playmat",
  "w": 1180,
  "h": 820
 },
 "Playmat-talk-desktop": {
  "title": "Playmat: banter in a single game, desktop",
  "page": "talk",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "one"
 },
 "Playmat-talk-phone": {
  "title": "Playmat: banter in a single game, phone",
  "page": "talk",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "one"
 },
 "Playmat-talk-se": {
  "title": "Playmat: banter in a single game, iPhone SE",
  "page": "talk",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "one"
 },
 "Playmat-vp-desktop": {
  "title": "Playmat, villain phase you drive: desktop",
  "page": "villain",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": ""
 },
 "Playmat-vp-phone": {
  "title": "Playmat, villain phase you drive: phone",
  "page": "villain",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": ""
 },
 "Playmat-vp-se": {
  "title": "Playmat, villain phase you drive: iPhone SE",
  "page": "villain",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": ""
 },
 "Playmat-vp-tablet-tall": {
  "title": "Playmat, villain phase you drive: tablet, portrait",
  "page": "villain",
  "w": 820,
  "h": 1244,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 820,
  "H": 1180,
  "kind": ""
 },
 "Playmat-vp-tablet": {
  "title": "Playmat, villain phase you drive: tablet, landscape",
  "page": "villain",
  "w": 1180,
  "h": 790,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": ""
 },
 "Playmat-zones-desktop": {
  "title": "Playmat: where the focus goes, desktop",
  "page": "keys",
  "w": 1440,
  "h": 964
 },
 "Playmat-zones-phone": {
  "title": "Playmat: where the focus goes, phone",
  "page": "keys",
  "w": 412,
  "h": 988
 },
 "Rollout-phone": {
  "title": "Roll out the playmats: phone",
  "page": "start",
  "w": 412,
  "h": 1052,
  "play": 1
 },
 "Rows-flow-1": {
  "title": "Rows you swipe 1: At rest: rows run off the edge",
  "page": "crowd",
  "w": 412,
  "h": 924
 },
 "Rows-flow-2": {
  "title": "Rows you swipe 2: Swiped: the count says what is off screen",
  "page": "crowd",
  "w": 412,
  "h": 924
 },
 "Rows-flow-3": {
  "title": "Rows you swipe 3: Attack: the row grows to full cards",
  "page": "crowd",
  "w": 412,
  "h": 924
 },
 "Rows-flow-4": {
  "title": "Rows you swipe 4: Thwart: schemes grow to full cards",
  "page": "crowd",
  "w": 412,
  "h": 924
 },
 "Rows-flow-5": {
  "title": "Rows you swipe 5: Defend",
  "page": "crowd",
  "w": 412,
  "h": 924
 },
 "Rows-flow-6": {
  "title": "Rows you swipe 6: Project Wideawake, a few rounds in",
  "page": "crowd",
  "w": 412,
  "h": 924
 },
 "Rows-flow-7": {
  "title": "Rows you swipe 7: Its schemes as full cards",
  "page": "crowd",
  "w": 412,
  "h": 924
 },
 "Rows-pile-pixel": {
  "title": "Rows you swipe: Pixel, try it",
  "page": "crowd",
  "w": 412,
  "h": 980,
  "play": 1
 },
 "Rows-pile-se": {
  "title": "Rows you swipe: iPhone SE, try it",
  "page": "crowd",
  "w": 375,
  "h": 723,
  "play": 1
 },
 "Stacks-flow-1": {
  "title": "Everything stacks and fans out 1: At rest: every group is a stack",
  "page": "crowd",
  "w": 412,
  "h": 924
 },
 "Stacks-flow-2": {
  "title": "Everything stacks and fans out 2: Tap a stack and it fans out",
  "page": "crowd",
  "w": 412,
  "h": 924
 },
 "Stacks-flow-3": {
  "title": "Everything stacks and fans out 3: Attack: the minions fan out",
  "page": "crowd",
  "w": 412,
  "h": 924
 },
 "Stacks-flow-4": {
  "title": "Everything stacks and fans out 4: Thwart: the schemes fan out",
  "page": "crowd",
  "w": 412,
  "h": 924
 },
 "Stacks-flow-5": {
  "title": "Everything stacks and fans out 5: Defend: your team fans out",
  "page": "crowd",
  "w": 412,
  "h": 924
 },
 "Stacks-flow-6": {
  "title": "Everything stacks and fans out 6: Project Wideawake, a few rounds in",
  "page": "crowd",
  "w": 412,
  "h": 924
 },
 "Stacks-flow-7": {
  "title": "Everything stacks and fans out 7: Its four schemes, fanned out",
  "page": "crowd",
  "w": 412,
  "h": 924
 },
 "Stacks-pile-pixel": {
  "title": "Everything stacks and fans out: Pixel, try it",
  "page": "crowd",
  "w": 412,
  "h": 980,
  "play": 1
 },
 "Stacks-pile-se": {
  "title": "Everything stacks and fans out: iPhone SE, try it",
  "page": "crowd",
  "w": 375,
  "h": 723,
  "play": 1
 },
 "View-path-desktop": {
  "title": "Getting to the table view settings: desktop",
  "page": "view",
  "w": 1440,
  "h": 964,
  "live": 1,
  "L": "A",
  "ph": false,
  "W": 1440,
  "H": 900,
  "kind": "view"
 },
 "View-path-phone": {
  "title": "Getting to the table view settings: phone",
  "page": "view",
  "w": 412,
  "h": 988,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 412,
  "H": 924,
  "kind": "view"
 },
 "View-path-se": {
  "title": "Getting to the table view settings: iPhone SE",
  "page": "view",
  "w": 375,
  "h": 731,
  "live": 1,
  "L": "A",
  "ph": true,
  "W": 375,
  "H": 667,
  "kind": "view"
 }
};
