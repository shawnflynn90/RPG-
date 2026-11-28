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

- **Mountains:** The Frostfangs (snow-capped northern wall), the Westwall, Greyspire Massif, Wolfback Ridge, Eastfell, and the rolling Bracken Downs and Cairn Hills. Named summits can be climbed and discovered.
- **Water:** the Aldwater river runs from the Frostfangs through Aldenford to the Southern Sea. Mirrormere is a large lake in the west. You can wade and swim.
- **Settlements:** Aldenford (walled river town with a market, chapel, tavern and smithy), Ravenhold Castle (the Jarl's seat on a hill), Gullhaven (fishing port with docks and boats), the villages Brackenridge, Thornwick and Frostholm, and the hamlets Millbrook, Ashby, Oakhollow, Highcairn and Saltcliff. Villages have palisades; hamlets have windmills, farms and fields.
- **Roads:** a road network routed across the terrain (it winds around hills and climbs passes), with stone bridges where it crosses the river and signposts outside every settlement.
- **Wilderness sites** (placed automatically on suitable ground): 9 climbable wooden watchtowers, 7 bandit outposts with palisades, tents and campfires, 8 caves you can enter, 6 ruins, 4 stone circles, 5 roadside shrines, 8 farmsteads, and the mountain peaks.
- **Caves:** walk up to a cave mouth and press E. Each cave is a separate generated cavern with tunnels and chambers, glowing fungi, crystals, torches, stalagmites and something waiting in the deepest chamber.
- **Living world:** a full day-night cycle (48 real minutes by default) with sunrise, sunset, stars, moon and drifting clouds; wind in the trees and grass; lit windows and lanterns at night; birdsong by day, crickets at night, wind on the peaks, rushing water by the river, dripping caves, and a quiet generative lute score.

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
      WorldGen.js       Heightmap generation, river and lake carving, road routing (A*), site placement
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

- Move or add a settlement in `SETTLEMENTS` (give it an `id`, `type`, position, radius and house count), then
  connect it in `ROAD_LINKS`. The road router finds a path across the terrain by itself.
- Reshape the mountains in `RANGES`, the river in `RIVER.ctrl`, or the lake in `LAKE`.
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
