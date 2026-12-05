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
| `js/app.js` | The app: loading and saving, the maps, panels, tools, battles, the Story window |
| `js/config.js` | Which repository and branch to use, and the optional login helper settings |
| `js/github.js` | Talking to GitHub: public reads, login checks and saving |
| `js/merge.js` | Combining two people's edits when they save close together |
| `js/planetgen.js` | Planet surface maps: hex grid, terrain, rivers, features |
| `js/randomize.js` | The random sector generator behind Randomize campaign |
| `js/hazards.js` | Warp storms, ion storms, asteroid fields and gravity rifts |
| `js/themes.js` | The army profiles: colours, frames, backdrops, icon swaps |
| `js/flair.js` | Each army's ambient animations (glyphs, wisps, ships, target locks) |
| `js/story.js` | The journal layout for each army |
| `js/races.js` | The list of races offered when adding a faction, with their emblems |
| `js/icons.js` | Pin and toolbar icons |
| `login-helper/worker.js` | Optional Cloudflare Worker for the "Log in with GitHub" button |
| `data/campaign.json` | The old single-campaign file, kept as sample data and for first-time migration |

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
- Faith in the Emperor starts at 5, rises with wins and falls with losses. Each result moves it by a share of the room left, weighted by points played (1000 points counts once).

## Planet maps

Planet maps are never saved. Each one is generated from the planet's id, type and orbit, so the same planet always produces the same map on every computer. Only the painted territory is stored, as a list of hex coordinates and the faction holding each.

A planet with a `seat` (`imperium`, `necrons` or `drukhari`) is a capital. `applySeat` in `js/planetgen.js` replaces its normal layout with rings around the seat of power and places 2 to 4 secondary objectives drawn from `OBJECTIVES`. The seat is saved; the layout and objectives are regenerated from the planet's id like any other map, so changing the seat or the map size rerolls them.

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
- **Point the site at a different repository:** edit `owner` and `repo` in `js/config.js`. On `*.github.io` they're detected from the address anyway.
