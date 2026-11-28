# Eldmoor

A first-person, medieval open-world adventure that runs in the browser. Built with **three.js** and **Vite**,
with no art or sound files: the terrain, textures, buildings, trees, sky and audio are all generated in code.

This is the foundation of the game: a large, hand-shaped kingdom you can walk, climb, swim and explore freely.
NPCs, combat, quests and inventory are planned next (see [Roadmap](#roadmap)).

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
| E | Interact: read signposts, enter/leave caves, pray at shrines, rest by campfires, open chests |
| T | Raise or lower your torch |
| Left click | Swing your sword |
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
    player/Player.js    First-person controller and the sword/torch view model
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

The current build focuses on the world and moving through it. The architecture is set up for these next steps:

1. **NPCs with daily routines.** Villagers, guards, farmers and merchants who live in specific houses, walk the
   roads between home, work, the tavern and the market on a schedule driven by the in-game clock, and sleep at night.
   Settlements already know their houses, plazas, taverns and roads, which is what schedules need.
2. **AI dialogue and memory.** Each NPC gets a persona (name, job, personality, relationships, local knowledge)
   and a memory of past conversations and events they witnessed. Conversations are generated live by a language
   model (for example Claude, through a small server so the API key stays private), so NPCs answer whatever you say
   and react to what you have done. The NPC's memory is summarised and fed back in next time.
3. **Combat:** melee hit detection for the sword, enemies (bandits at the outposts, wolves, cave dwellers), blocking and damage.
4. **Inventory, loot and trade:** chests, gold, merchants, equipment.
5. **Enterable buildings:** interiors for taverns, homes, the keep and shops.
6. **Quests:** an optional main quest and side quests, with nothing forcing you to follow them.
7. **Horses, weather (rain, snow, fog), and more biomes.**
