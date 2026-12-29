# Warmaps

An interactive map for tracking tabletop wargame campaigns: the sector and its star systems, the planets in each system, fleets and objectives, every battle fought, and who controls what.

**Live map:** https://mrmarauderw.github.io/warmaps/

Anyone with the link can view. The campaign is run by a GM (game master), who records battles and keeps the map up to date. Players just open the link.

**New player?** Read the short [player quick start](PLAYERS.md) instead of this whole page.

## What's on the map

- **Sector map:** star systems glow in the colour of the faction that holds them. A system belongs to a faction once it holds every planet in it. Gas giants and ocean worlds have no ground to hold, so they can't be claimed and don't count. A ring split into several colours means the system is contested (its planets are held by different factions).
- **System maps:** tap a system, then tap it again (or press **Open system map**) to see its planets on their orbits, each ringed in its owner's colour.
- **Planet maps:** select a planet and press **Open planet map** (or double-click it) to see its surface as an inked hex chart: terrain, rivers, cities, ruins and more, shaped by the planet's type and how close it orbits its star. Every planet's terrain is unique and fixed. Each planet's map size is set once and never changes: random sectors use 8×8 or 16×16 (24×24 for capitals), and planets placed by hand roll 16×16, 32×32 or 64×64. Editors use the **Territory** tool to paint which faction holds which ground.
- **Pins:** fleets, fortresses, objectives, relics, portals and notes, coloured by faction.
- **Capital worlds:** a capital gets a unique map built around its army's seat of power.
  - **Imperial hive capital:** the Hive Command spire in the centre, ringed by hive spires and manufactorums, then landing fields and ash wastes with ash gates.
  - **Necron tomb capital:** the main power core, ringed by stasis crypts and gauss pylons, with tomb citadels guarding the dust plains.
  - **Drukhari kabal stronghold:** a kabal spire over an arena, a flesh market, a torture coven and dock-spurs, with webway gates in the shadowed wastes.
  - **Chaos Knights dread keep:** a horned keep ringed by warp forges and chain yards, then trophy fields, with hellmaw gates and engine graveyards among the lava and ash.

  Each capital also has 2 to 4 numbered secondary objectives, picked at random from its army's pool (for example a defence laser silo, a resurrection node or a webway portal). Each gives whoever defends the world a small advantage while they hold it; these are fan-made house rules to agree on before the game. Randomize sets capitals up automatically; in edit mode, choose *Capital world* on any planet.
- **Hazards:** warp storms, ion storms, asteroid fields and gravity rifts, drawn as animated areas. Place one with the Pin tool, pick the hazard icon and its type, then set its size in the panel.
- **Info tab:** the latest battles (tagged *New* if they were recorded since your last visit) and what changed hands, territory, each faction's record, and **Recent changes**: who changed what, including owner changes made by hand, edited and deleted battles.
- **Battles tab:** every battle with attacker, defender (and a third army, for a 1v1v1), result, points played, players and what changed hands. Battles are labelled by size from their points: Skirmish (500), Battle (1000), Decisive (1500) and Invasion (2000 or more).
- **Factions tab:** each faction's record, plus where their fleets and other pins are. Tap one to jump to it.
- **Timeline:** press *Timeline* in the top bar to step into the campaign's chronicle: a single line through the warp, from the flag where the campaign began, through every battle won and every event the GM marked, to *Now* (or to the ending, once the campaign is over). Each entry has an Imperial date (year fraction, year, millennium, e.g. *523.021.M42*) and a line of flavour text. Long text is cut short; press *More* on the card to read all of it. Scroll sideways with the mouse wheel; click a place to see it on the map. Everyone sees the same timeline.
- **Story:** press *Story* in the top bar to slide a private journal over the map (Esc or × closes it). *Own window* pops it out, handy on a second screen during a game. It holds objectives, rivalries (with your record against each rival worked out from the battle log), plot threads, and a tracker that fits your army: *Tomb worlds* awakening for Necron, *Raid targets* and captives for Drukhari, *Worlds underfoot* (each pledged to a dark power) for Chaos Knights, *Worlds under protection* and *Faith in the Emperor* for Imperium. Faith rises with victories and falls with defeats, weighted by the points played. The Chaos Knights have *Dread* instead: attacks won spread it fast, stands won spread it slowly, and a defeat breaks half of it and adds a *Debt to the dark*. When your faction fights a battle, the journal offers a one-click catch-up under *Since your last entry*, such as *+1 Legions awakened* and waking a tomb world a step after a win there, or captives and a new raid target after a Drukhari raid. The Necrons have *The Great Awakening*, which only ever goes forward, and the Drukhari have *The Thirst*, which only victory feeds. Necron tomb worlds are picked by hand, can lie under any faction's flag, and only go dormant or desecrated when you set it yourself. The journal also changes your own map: what your army is (a crusade fleet, a dynasty of hoarders, a wych cult, Dreadblades…), what defends, claims or lies beneath each world, how far each world's story has gone, and how high your army's bar stands. Battles you lose leave a mark where they were fought. The journal is kept only in your browser, for that campaign, and never shared. Use *Download journal* to back it up.
- **Several campaigns:** switch between them with the picker at the top. Archived campaigns stay viewable but can't be changed.

**Army profiles:** pick *Imperium* (the default), *Necron*, *Drukhari* or *Chaos Knights* from *Army* in the top bar to change how the whole site looks for you: colours, fonts, frames, backdrops and icons. The campaign itself doesn't change, and other people keep their own choice. Each army has its own animations: Necron glyphs and glowing gates, Drukhari runes and wisps, Chaos Knights brands, hunting chains dragged along the lanes toward their prey, and the wrecks of engines lost in battle, and for the Imperium, candles on the chart frame, slow convoys of transports plying the lanes between Imperial worlds in both directions (a route goes quiet as soon as an enemy holds a planet at either end) and target locks on enemy worlds next door. On planet maps, painted ground gets its own touch: Necron glyphs, crawling scarab swarms, a phalanx in lockstep, gauss arcs that flay the enemy ground they border and a glyph ring around a held tomb complex, Drukhari runes with a drifting veil, skimmers, dark lances and blade slashes on enemy ground they border, Chaos Knights footprints marching to the front with thermal lances and chainblade cuts on enemy ground they border, and Imperial supply lines running from a held city or hive to the front, with marching columns, searchlights over held spires, and lasgun volleys and target locks on the enemy. If the enemy paints over a city you held, its supply lines show as severed and nothing reroutes, so losing a city hurts. Turn on reduced motion in your device settings to switch them off. The faction profiles are original fan-made designs, not official artwork.

On a phone, the panel slides up from the bottom. Tap the handle to make it bigger.

## Editing

Editing is for the GM.

1. Press **Log in to edit** and follow the steps in the window. As the repository's owner, use the second link there to make a token that only works on this repository.
2. Use the toolbar on the left:

| Tool | Key | What it does |
|---|---|---|
| Select | V | Select things; drag systems, planets and pins to move them |
| System | S | Click empty space to add a star system |
| Lane | L | Click two systems to connect them |
| Planet | P | Inside a system, click near an orbit to add a planet |
| Pin | I | Choose an icon and a faction, then click to place it |
| Territory | T | On a planet map, paint which faction holds the ground: 1 hex, 7 hexes, or Fill area for a whole region |
| Delete | X | Click anything to remove it |

   Ctrl+Z undoes, Ctrl+Y redoes, Ctrl+S saves and Esc cancels.
3. Select something to change its name, owner, colour or lore in the panel on the right.

### After a game night

1. **Battles → Record battle.** Enter the points played. Pick the location first (it starts on the planet whose map is open, or on the only planet in a system). The defender is filled in with whoever holds it. For a 1v1v1, also pick the *Third army*: one army wins, the other two each take a loss, and a draw is a draw for all three. Choose the result, and the form shows exactly what will change hands, for example *Tarsis Hive: Imperium → Necrons*. Set *Ground* to *Nothing changes hands* for a raid. It starts that way when Drukhari attack, or win as the third army. A battle in space doesn't take planets; record the planet to change who holds it. Tick *Then paint the captured ground* to jump straight to the planet map with the winner's colour ready (**Fill area** paints a whole region in one click).
2. Press **Save**. Viewers see the update within about 5 minutes.

### The timeline

- Battles that were won show on the timeline by themselves. Draws and unfinished battles don't. In edit mode the timeline shows every battle; hidden ones are dimmed. Set each to **Show if won**, **Always show** or **Hide**.
- To put an event on the timeline, select its pin and tick **Show on the timeline**, or use **+ Add a pin to the timeline**.
- Every entry gets a line of flavour text, written for you from what happened. Write your own in **Timeline text** (in the battle form, in the pin's panel once it is on the timeline, or in the Campaign panel for the start and the ending), or in the entry's box on the timeline; clear it to get the written one back.
- Each battle on the timeline has an **On the timeline** link in the Battles tab that opens the timeline at that battle.
- Each new battle gets an **Imperial date** a little after the latest one. Change it on the timeline or in the battle form (**Roll** picks another). **Date the undated battles** fills in older ones.
- The flag at the start takes a date, a title and flavour text too. **End the campaign here** adds an ending at the end of the line; **Reopen the campaign** removes it.

### Campaigns

From **Menu (⋯)** while editing:
- **New campaign:** starts with an empty map, optionally with the same factions.
- **Archive this campaign:** makes it read-only for everyone. It stays in the picker. Use **Unarchive** to reopen it.
- **Download campaign backup** / **Restore from backup** keep a copy on your computer.
- **Randomize campaign:** wipes the current map and builds a random sector with one home system and capital world for each army that has a profile (Imperium, Necrons, Drukhari, Chaos Knights), plus fleets, gates and a few hazards. It asks first and can download a backup. Nothing is published until you press Save. Pick:
  - *Campaign length:* **Short** (5 to 7 systems: suits a game every month or two), **Standard** (8 to 11 systems) or **Long war** (11 to 15 systems). Planet maps: **Mixed** (8×8 or 16×16 at random, more 8×8 in shorter campaigns), **All 8×8** or **All 16×16**. Capitals: **24×24** or the same size as the other planets.
  - *Sector shape:* **Open** (room to expand), **Cluster** (borders touch from the first game) or **Corridor** (a chain of systems with one moving front line).

## Players

Players don't need an account or a login. Share the link. Each player can pick their army in the top bar and keep a private journal in the Story window. Nothing they do there changes the campaign.

If you'd rather let players record their own battles, invite them as editors. [SETUP.md](SETUP.md) steps 4 and 5 cover that.

## Run your own group's campaigns

You don't need to copy anything. Create a public GitHub repository for your group (tick *Add a README file*), then open:

`https://mrmarauderw.github.io/warmaps/?repo=<your-user>/<your-repo>`

Log in, create your first campaign and share that link with your players. Your campaigns live only in your repository, and you always get the latest version of the map.

**Who can see what:** campaign repositories are public, so anyone can read your campaign files. Your login is kept only in your own browser. Everyone uses the map hosted here, so if it ever goes away you can copy this repository and keep using the same campaign repository.

Setting this up for yourself, including locking the site and the optional "Log in with GitHub" button, is covered in [SETUP.md](SETUP.md).

For how the site is put together (files, where data lives, saving, merging and safety), see [HOW-IT-WORKS.md](HOW-IT-WORKS.md).

## License

[MIT](LICENSE). This covers this project's own work only. Warhammer and all related names are trademarks of Games Workshop.

*Built with AI assistance, lovingly verified by a human.*

*Unofficial fan project. Not affiliated with or endorsed by Games Workshop.*
