# Eldmoor

A first-person, medieval open-world adventure that runs in the browser. Built with **three.js** and **Vite**,
with no art or sound files: the terrain, textures, buildings, trees, sky and audio are all generated in code.

A large, hand-shaped kingdom you can walk, climb, swim and explore freely, with about 600 townsfolk living their
daily lives, conversations written live by Claude, enterable buildings, and bandits and cave creatures to fight.

## Running it

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
cd eldmoor
npm install
npm run dev      # http://localhost:5180
```

| Command | What it does |
|---|---|
| `npm run dev` | Development server with hot reload (also reachable on your LAN) |
| `npm run build` | Production build into `eldmoor/dist/` |
| `npm run preview` | Serve the production build on port 4180 |
| `npm run build:single` | Production build plus `dist/eldmoor.html`, the whole game in one self-contained HTML file |

Building the world takes a few seconds on first load (the whole 6 × 6 km kingdom is generated on your machine).
A desktop GPU is recommended. Lower **Graphics quality** in Settings if it runs slowly.

## Controls

| Key | Action |
|---|---|
| W A S D | Move |
| Mouse | Look (click the screen to capture the mouse) |
| Shift | Sprint (uses stamina) |
| Space | Jump / swim up |
| C or Ctrl | Crouch |
| Caps Lock or Alt | Toggle walking |
| E | Interact: talk to people, enter buildings and caves, read signposts, pray at shrines, rest by campfires |
| Right click or Q | Block (uses stamina; a raised guard soaks most of a blow) |
| T | Raise or lower your torch |
| Left click | Swing your sword (sprint into a swing for a heavy blow) |
| M | World map. Click any place you have discovered to fast travel |
| Esc | Pause menu: settings, controls, save, wait an hour |

On a phone or tablet: drag the left side of the screen to move, drag the right side to look, and use the on-screen buttons.

The game saves automatically every 30 seconds, when you pause, and when you discover a place (in your browser's local storage).

## The world

The kingdom of Eldmoor is about **6 × 6 km** (≈ 38 km², roughly the size of Skyrim's map), bounded by
mountains to the north and west and the sea to the south and east.

- **Mountains:** the snow-capped Frostfangs and Westwall close off the north and west, and three ranges run through
  the middle of the realm: the Greyspine across the north, the Dragonback down the east and the Brackenfells in the
  southwest. Each has low passes the roads climb over, and the Aldwater cuts a gorge through the Greyspine.
- **Trails:** footpaths branch off the roads and climb to every summit, cave, bandit outpost, ruin and stone circle.
  They switch back up the slopes and cut into steep ground so they can always be walked. They show as dotted lines on the map.
- **Water:** the Aldwater river runs from the Frostfangs past Aldenford to the Southern Sea. Mirrormere is a large lake in the west. You can wade and swim.
- **Towns:** every town and village is laid out like a medieval borough. A ring of stone walls with towers is entered
  through gatehouses where the roads arrive. Cobbled streets run from the gates to a market plaza with a fountain and stalls,
  ring streets and lanes link the quarters, and houses and shops line every street behind grass verges.
  The lord's seat stands at the rear of the town.
  - **Aldenford** (the capital, about 280 buildings) with **Ravenhold Castle** at its back
  - **Gullhaven**, a port with a castle keep, a sea gate and docks
  - **Brackenridge**, **Thornwick** and **Frostholm**, walled villages each with a longhall
  - **Millbrook**, **Ashby**, **Oakhollow**, **Highcairn** and **Saltcliff**, open hamlets with windmills, farms and fields
  - Landmarks in town: chapel, tavern, smithy with a working forge, shops with awnings and signs, stables, lamp-lit streets
- **Roads:** a road network routed across the terrain, with stone arch bridges where it crosses the river and signposts outside every gate.
- **Wilderness sites** (placed automatically on suitable ground, many of them up in the mountains): 10 climbable wooden
  watchtowers, 10 bandit outposts, 12 caves you can enter, 8 ruins, 4 stone circles, 6 roadside shrines, 8 farmsteads and 7 named peaks.
- **Caves:** walk up to a cave mouth and press E. Each cave is a separate generated cavern with tunnels and chambers, glowing fungi, crystals, torches, stalagmites and something waiting in the deepest chamber.
- **Look and feel:** trees made of hundreds of leaf and needle cards that sway in the wind, wind-blown grass and ripening
  crops, normal-mapped terrain, stone, timber and roofs, sky-lit ambient light, a full day-night cycle (48 real minutes by
  default) with stars, moon and drifting clouds, lit windows and lanterns at night, and fully synthesised sound and music.

## People

- **About 600 people** live in the realm: 150 in each town (Aldenford, Gullhaven), 75 in each walled village and a
  dozen or so in each hamlet. Each has a name, family and home, age, personality traits, job and appearance.
- **Jobs:** guards (day and night shifts) patrol between the gates, the plaza and the castle; shopkeepers stand at their
  doors; market vendors work the stalls; the smith hammers at the forge; farmers walk out through the gates to the
  fields; fishers work the docks; the innkeeper and servers run the tavern; the priest keeps the chapel; the lord sits
  on the throne in the castle or longhall with a steward beside them; children play in the square.
- **Daily routines** follow the clock: up at dawn, work, lunch in the square, evenings at the tavern or home, asleep
  in bed at night. Nearby people walk the streets along a navigation graph; distant ones simply are wherever their
  routine puts them. Passers-by greet you.
- **Conversations:** walk up to anyone and press E. When the game runs as a Claude artifact, every reply is written
  live by Claude playing that person, from their name, job, family, personality, what they are doing right now, the
  places and rumours they know, and what they remember of you. Type anything you like, or pick a suggested line.
  Each person keeps notes of what passed between you and how they feel about you, saved with your game. Outside
  Claude, or if you decline the permission prompt, a scripted conversation system answers instead.

## Buildings

Every house, shop, tavern, smithy, chapel, castle keep and longhall can be entered (press E at the door). Rooms are
furnished for their purpose: beds, tables and a hearth at home; counters and shelves in shops; a bar, kegs and tables
in the tavern; pews and an altar in the chapel; a throne hall in the castle. Whoever is home is inside: families at
the table in the evening, asleep in their beds at night, the innkeeper behind the bar. Homes are locked at night and
shops after closing time.

## Combat

- **Bandit outposts** hold 5–8 bandits, one of them a tougher chief. They sit around the fire until they spot you.
- **Caves** hold 15–20 ghouls each, led by one far stronger creature in the deepest chamber.
- Swing with left click, block with right click or Q. Enemies wind up before they strike, so you can block or step away.
  Their health shows at the top of the screen when you look at them.
- Defeated enemies drop gold. Clearing a whole camp or cave is announced. The fallen stay dead in your save.
- **Crime:** strike a townsperson and they run home and bar the door (you'll find them cowering inside), while every
  guard in that town turns out and hunts you down the streets. While you have a bounty, any guard who spots you
  attacks. Walk up to a guard and press E to yield: pay the bounty, or spend a night in the cells if you can't. Dying
  also ends the pursuit (and costs some gold).

## Graphics and credits

Terrain, stone, cobbles, roofs, plaster, timber and bark use photographic CC0 textures from
[Poly Haven](https://polyhaven.com) (downscaled to 512 px and bundled in `src/assets/tex/`); everything else is
generated in code. Settings → Graphics quality: **Low** renders plainly, **Medium** adds bloom, colour grading and a
vignette, **High** also adds ambient occlusion, sharper shadows and denser grass and forests.

## Project layout

```
eldmoor/
  index.html            HUD, menus, title screen
  src/
    main.js             Game: loading, the main loop, menus, saving, fast travel, caves, interaction
    style.css           UI styling
    core/
      math.js           Seeded random numbers, simplex noise, spline helpers
      geo.js            Geometry helpers (merge, jitter, colour)
      Input.js          Keyboard, mouse (pointer lock or drag), touch
    world/
      worldData.js      ★ The authored layout: settlements, roads, river, lake, mountain ranges, names
      WorldGen.js       Heightmap generation, river and lake carving, road routing (A*), site placement, trails
      TownPlan.js       Town layouts: gates, plaza, streets, building plots, the lord's seat
      Terrain.js        Chunked level-of-detail terrain and its splat-mapped shader
      Textures.js       Procedurally painted textures
      Sky.js            Sky dome, sun, moon, stars, clouds, fog, day-night lighting
      Water.js          Sea, lake and river surfaces
      Vegetation.js     Tree, bush, fern and rock placement and instanced rendering
      Grass.js          GPU grass that follows the camera
      Collision.js      Spatial hash of circles and boxes (also used as walkable surfaces)
      Lights.js         Pool of point lights for lanterns and fires, and glow sprites
    structures/
      Builder.js        Construction kit: boxes, roofs, towers, merged per material
      Structures.js     Houses, chapels, walls, castle, towers, camps, ruins, farms, bridges, docks...
      Cave.js           Cave interior generator
    npc/
      Humanoid.js       Instanced, GPU-animated people (walk, run, attack, sit, sleep, work, talk...)
      Population.js     Townsfolk: families, jobs, daily routines, street navigation
      Dialogue.js       Conversations: live Claude dialogue with persona and memory, scripted fallback
      Combat.js         Bandits, ghouls, cave bosses, hostile guards, melee combat
    structures/Interiors.js  Furnished building interiors and their occupants
    player/Player.js    First-person controller, blocking and the sword/torch view model
    audio/Audio.js      Synthesised ambience, footsteps and music
    ui/UI.js            HUD: compass, bars, prompts, banners, messages
    ui/MapScreen.js     Parchment world map and fast travel
```

### Changing the world

Most of the big picture lives in `src/world/worldData.js`:

- Move or add a settlement in `SETTLEMENTS` (give it an `id`, `type`, position and radius; `walls: true` for a walled
  town and `lord` for a castle or hall), then connect it in `ROAD_LINKS`. The road router finds a path across the
  terrain, and the town planner lays out its gates, streets and buildings.
- Reshape the mountains in `RANGES` (each `chain` is a ridge line; give a point a low `h` to make a pass), the river in `RIVER.ctrl`, or the lake in `LAKE`.
- Change how many watchtowers, caves, camps, ruins and so on are scattered in `AUTO_COUNTS`, and their names in `NAME_POOLS`.
- Change `SEED` for a different arrangement of the details.

## Roadmap

For the long-term plan (moving to a full game engine, the freedom systems, the story and the timeline), see
[ROADMAP.md](ROADMAP.md). Within this browser build, the architecture is set up for these next steps:

1. **Trade and inventory:** buying and selling with shopkeepers and vendors, loot from chests and enemies, equipment.
2. **Quests from conversations:** people asking for help (the bandits troubling the roads, a lost heirloom in a cave),
   with Claude-written dialogue tracking what you agreed to.
3. **Townsfolk who react to the world:** gossip spreading what you have done, prices and moods changing.
4. **An optional main quest**, with nothing forcing you to follow it.
5. **Horses, weather (rain, snow, fog), wildlife and more enemy types.**
