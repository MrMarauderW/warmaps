# How Warmaps works

A plain map of the project for whoever looks after it next. You don't need any of this to play.

## The short version

Warmaps is a static website. GitHub Pages serves the files on the `main` branch exactly as they are: there is no server, no database and no build step. Everything happens in the visitor's browser.

Campaigns are JSON files on a separate branch called `data`. Viewers read them straight from GitHub. Editors log in with a GitHub token and the site commits their changes to that branch.

## Files

| File | What it holds |
|---|---|
| `index.html` | The page itself: top bar, map area, side panel, the security policy |
| `css/style.css` | All styling, including each army's look |
| `js/app.js` | Start-up and wiring: buttons, tabs, keyboard shortcuts, address bar, army theme |
| `js/util.js` | Small helpers: page lookups, escaping text, numbers, ids, browser storage |
| `js/era.js` | Imperial dates (523.021.M42): reading, sorting and rolling new ones |
| `js/rules.js` | Fixed rules: planet types, orbits, map sizes, who can own what, battle sizes |
| `js/state.js` | The open campaign, the login, quick lookups by id, undo history |
| `js/data.js` | Cleaning and repairing loaded campaigns, who holds what, totals |
| `js/ui.js` | Shared interface bits: dialogs, toasts, faction chips, form fields |
| `js/journal.js` | The private story journal and the separate story window |
| `js/view.js` | Zoom, pan, fit to screen, the phone bottom sheet |
| `js/render.js` | Redraws the whole screen, using the `render-*.js` files below |
| `js/render-map.js` | The sector, system and planet maps, with frames, pins and lanes |
| `js/render-flair.js` | Where each army's animations go on the map |
| `js/render-bars.js` | Top bar, edit toolbar, palette and hint line |
| `js/render-panel.js` | The side panel: overview, details, battles, factions |
| `js/render-story.js` | The Story tab |
| `js/render-timeline.js` | The Timeline view: battles and marked pins in Imperial-date order |
| `js/flavour.js` | Flavour lines for timeline entries |
| `js/warp.js` | The timeline's animated warp background |
| `js/nav.js` | Moving between sector, system and planet maps; selecting things |
| `js/edit.js` | Edit tools, undo and redo, painting ground, battles and factions |
| `js/campaign.js` | Loading, saving (with merging), backups and archiving |
| `js/dialogs.js` | Log in, menu, new campaign, randomize, change log; entering edit mode |
| `js/input-map.js` | Mouse, touch and wheel input on the map |
| `js/input-panel.js` | Input in the side panel and story drawer |
| `js/config.js` | Which repository and branch to use, and the optional login helper settings |
| `js/github.js` | Talking to GitHub: public reads, login checks and saving |
| `js/merge.js` | Combining two people's edits when they save close together |
| `js/planetgen.js` | Planet surface maps: hex grid, terrain, rivers, features |
| `js/randomize.js` | The random sector generator behind Randomize campaign |
| `js/hazards.js` | Warp storms, ion storms, asteroid fields and gravity rifts |
| `js/themes.js` | The army profiles: colours, frames, backdrops, icon swaps |
| `js/flair.js` | Each army's ambient animations (glyphs, wisps, ships, target locks) |
| `js/omens.js` | What the Story journal and lost battles add to each army's map, and troops on the ground |
| `js/knights.js` | The Chaos Knights' map effects |
| `js/story.js` | The journal layout for each army |
| `js/races.js` | The list of races offered when adding a faction, with their emblems |
| `js/icons.js` | Pin and toolbar icons |
| `login-helper/worker.js` | Optional Cloudflare Worker for the "Log in with GitHub" button |
| `data/campaign.json` | The old single-campaign file, kept as sample data and for first-time migration |

Each script loads only the files listed before it in that dependency chain (util → rules → state → data → … → app), never back up it, so the files can't trip over each other. A new script must also be added to the `modulepreload` list in `index.html`.

## Where campaign data lives

On the `data` branch:

- `campaigns.json` lists every campaign (name, short id, active or archived).
- `campaigns/<id>.json` holds one campaign: factions, systems and their planets, lanes, pins, battles and the change log.

Viewers fetch these from `raw.githubusercontent.com`. GitHub caches that address for up to about 5 minutes, which is why a save takes a few minutes to reach other people.

Another group can keep their campaigns in their own repository and open the map with `?repo=owner/name`. Their files have the same layout.

## Logging in and saving

A GitHub token is stored in the browser's local storage for that one repository. It's sent only to `api.github.com`. Log out from the menu to remove it.

While editing, changes stay in the browser. Undo, redo and Cancel changes all work on that local copy. Pressing Save writes every changed file in a single commit on the `data` branch. If someone else saved first, the app fetches their version and merges the two: lists of things with ids (systems, battles, pins) merge item by item, and if you both changed the same value, yours wins and a dialog says what clashed.

## Rules the app enforces

- A system belongs to a faction only when that faction holds every claimable planet in it. The app recalculates this after every change.
- Gas giants and ocean worlds can't be claimed.
- Battles can hand a planet or system to the winner. The change log records who changed what.
- Each army's journal has one battle-driven bar from 0 to 10, set in `BARS` in `js/render-story.js` and weighted by points (1000 counts once). Faith (Imperium) starts at 5 and follows wins and losses. The Great Awakening (Necrons) starts at 0 and never falls. The Thirst (Drukhari) starts at 4, rises with every battle not won, and is best kept low. Dread (Chaos Knights) starts at 0, rises fastest from attacks won, and halves on a defeat. `armyStory` in `js/render-flair.js` passes the bar, the household and each world's entry to the map effects.

## Planet maps

Planet maps are never saved. Each one is generated from the planet's id, type and orbit, so the same planet always produces the same map on every computer. Only the painted territory is stored, as a list of hex coordinates and the faction holding each.

A planet with a `seat` (`imperium`, `necrons`, `drukhari` or `chaosknights`) is a capital. `applySeat` in `js/planetgen.js` replaces its normal layout with rings around the seat of power and places 2 to 4 secondary objectives drawn from `OBJECTIVES`. The seat is saved; the layout and objectives are regenerated from the planet's id like any other map, so changing the seat or the map size rerolls them.

## The timeline

The Timeline button opens a full view over the map: one line, left to right, with an animated warp behind it, different for each army profile (Imperium: the Astronomican's golden beacon; Necron: a green dimensional corridor; Drukhari: the Webway; Chaos Knights: a furnace strung with chains) (`js/warp.js`, a canvas that runs only while the view is open, and draws a still frame for reduced motion). It is campaign data, saved to GitHub, and the same for everyone.

- What shows: the start flag, battles that were won (a battle's `timeline` can be `show` or `hide` to override), pins with `timeline: true`, and the ending `meta.ended` if set.
- Dates are Imperial, stored as text like `523.021.M42` in `era`. Entries sort by date; an undated battle sits right after the battle played before it in real life. The start's date is `meta.start.era`, or a little before the first dated entry.
- Flavour text: `lore` on a battle, pin or `meta.start` (`notes` on the ending). When empty, `js/flavour.js` picks a line from the result, size and place, seeded by the entry's id so it never changes.

## Army profiles and the Story window

The Army picker only changes what you see. Your choice is kept in your browser.

The Story journal is also kept only in your browser, per campaign and per army. It opens as a drawer over the map, and *Own window* pops it out into a separate window. The two windows keep in step through the browser itself: the journal and army choice through local storage, and the live campaign (including unsaved battles) through a broadcast channel. Nothing from the journal is ever sent to GitHub. Use Download journal to back it up.

## Safety

Campaign files can come from anyone's repository, so the app treats them as untrusted:

1. When a campaign, backup or journal loads, every value is forced into a safe shape. Ids may only contain letters, digits, `-`, `_` and `.`. Colours must be hex codes. Planet types, pin icons, hazard kinds and battle results must be ones the app knows. Numbers must be numbers.
2. All text is escaped before it goes into the page.
3. A Content Security Policy in `index.html` lets the browser run only this site's own scripts and talk only to GitHub, Google Fonts and a Cloudflare Worker. Even if something slipped past the first two steps, the browser would refuse to run it.

If you change hosts (for example a login helper on your own domain instead of `workers.dev`), add that address to `connect-src` in the policy, or the login button will be blocked.

## Common changes

- **Add a race:** copy a line in `js/races.js`, give it a new id, name, colour and emblem.
- **Change an army's colours:** edit its block in `js/themes.js` and its `body[data-theme=...]` block in `css/style.css`.
- **Add an army profile:** give it a block in `js/themes.js` and `css/style.css`, a journal in `js/story.js`, animations in `js/flair.js` (and its `PROFILE_RACE` line) and `js/omens.js`, timeline lines in `js/flavour.js`, a frame and backdrop in `js/render-map.js`, a warp style in `js/warp.js`, and a capital with objectives in `js/planetgen.js`. The race needs an entry in `js/races.js`.
- **Point the site at a different repository:** edit `owner` and `repo` in `js/config.js`. On `*.github.io` they're detected from the address anyway.
