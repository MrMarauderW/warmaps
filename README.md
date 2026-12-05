# Warmaps

An interactive map for tracking tabletop wargame campaigns: the sector and its star systems, the planets in each system, fleets and objectives, every battle fought, and who controls what.

**Live map:** https://mrmarauderw.github.io/warmaps/

Anyone with the link can view. Only invited players can edit.

## What's on the map

- **Sector map:** star systems glow in the colour of the faction that holds them. A system belongs to a faction once it holds every planet in it. Gas giants and ocean worlds have no ground to hold, so they can't be claimed and don't count. A ring split into several colours means the system is contested (its planets are held by different factions).
- **System maps:** tap a system, then tap it again (or press **Open system map**) to see its planets on their orbits, each ringed in its owner's colour.
- **Planet maps:** select a planet and press **Open planet map** (or double-click it) to see its surface as an inked hex chart: terrain, rivers, cities, ruins and more, shaped by the planet's type and how close it orbits its star. Every planet's terrain is unique and fixed. Each planet's map size (small 16×16, medium 32×32 or large 64×64) is rolled once and never changes. Editors use the **Territory** tool to paint which faction holds which ground.
- **Pins:** fleets, fortresses, objectives, relics, portals and notes, coloured by faction.
- **Hazards:** warp storms, ion storms, asteroid fields and gravity rifts, drawn as animated areas. Place one with the Pin tool, pick the hazard icon and its type, then set its size in the panel.
- **Info tab:** the latest battles and what changed hands, territory, each faction's record, and **Recent changes**: who changed what, including owner changes made by hand, edited and deleted battles.
- **Battles tab:** every battle with attacker, defender, result, players and what changed hands.
- **Factions tab:** each faction's record, plus where their fleets and other pins are. Tap one to jump to it.
- **Story:** press *Story* in the top bar to open a private journal in its own window, handy on a second screen during a game. It holds objectives, rivalries (with your record against each rival worked out from the battle log), plot threads, and a tracker that fits your army: *Tomb worlds* awakening for Necron, *Raid targets* and captives for Drukhari, *Worlds under protection* and *Faith in the Emperor* for Imperium. Faith rises with victories and falls with defeats, weighted by the points played. The journal is kept only in your browser, for that campaign, and never shared. Use *Download journal* to back it up.
- **Several campaigns:** switch between them with the picker at the top. Archived campaigns stay viewable but can't be changed.

**Army profiles:** pick *Imperium* (the default), *Necron* or *Drukhari* from *Army* in the top bar to change how the whole site looks for you: colours, fonts, frames, backdrops and icons. The campaign itself doesn't change, and other people keep their own choice. The faction profiles are original fan-made designs, not official artwork.

On a phone, the panel slides up from the bottom. Tap the handle to make it bigger.

## Editing

1. Press **Log in to edit** and follow the steps in the window.
2. Use the toolbar on the left:

| Tool | Key | What it does |
|---|---|---|
| Select | V | Select things; drag systems, planets and pins to move them |
| System | S | Click empty space to add a star system |
| Lane | L | Click two systems to connect them |
| Planet | P | Inside a system, click near an orbit to add a planet |
| Pin | I | Choose an icon and a faction, then click to place it |
| Delete | X | Click anything to remove it |

   Ctrl+Z undoes, Ctrl+Y redoes, Ctrl+S saves and Esc cancels.
3. Select something to change its name, owner, colour or lore in the panel on the right.

### After a game night

1. **Battles → Record battle.** Pick the location first. The defender is filled in with whoever holds it. Choose the result, and the form shows exactly what will change hands, for example *Tarsis Hive: Imperium → Necrons*. Untick *Winner takes control* if it shouldn't. A battle in space doesn't take planets; record the planet to change who holds it. Tick *Then paint the captured ground* to jump straight to the planet map with the winner's colour ready (**Fill area** paints a whole region in one click).
2. Press **Save**. Viewers see the update within about 5 minutes.

Changed your mind? **Cancel changes** throws away everything since the last save. Hover over any button or map item to see what it does.

If someone else saved while you were editing, both sets of changes are combined automatically.

### Campaigns

From **Menu (⋯)** while editing:
- **New campaign:** starts with an empty map, optionally with the same factions.
- **Archive this campaign:** makes it read-only for everyone. It stays in the picker. Use **Unarchive** to reopen it.
- **Download campaign backup** / **Restore from backup** keep a copy on your computer.

## Inviting players

The campaign owner adds players under the repository's **Settings → Collaborators**. They accept the invite, open the map and log in.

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
