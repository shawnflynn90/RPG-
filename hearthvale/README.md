# Hearthvale

A light, first-person sandbox life game for the browser. Wander a big medieval valley and live however you like:
fell trees, mine stone, build a house anywhere, farm, fish, hunt, cook, trade, take jobs, buy a house in town, or open
your own shop or restaurant. There is no main quest.

Built with **three.js** and **Vite**. Everything (land, models, sounds) is generated in code, in a simple low-poly
style so it runs on modest laptops and tablets. No game engine, no downloads, no server.

## Running it

```bash
cd hearthvale
npm install
npm run dev            # http://localhost:5181
npm run build          # production build in dist/
npm run build:single   # also writes dist/hearthvale.html, the whole game in one file
```

## Controls

| Key | Action |
|---|---|
| W A S D, Shift, Space, C | Move, run, jump, crouch |
| Mouse | Look (click the screen to capture the mouse) |
| Left click | Use your tool: chop, mine, dig, hunt, cast a line, place a building piece |
| E | Use: open, talk, sit, sleep, pick up, put down, put into |
| F | Grab and carry anything, even furniture and workstations |
| G | Throw what you are carrying |
| Q | Put what you are carrying into your backpack |
| R | Rotate what you are carrying or building |
| Right click | Eat or plant what you hold; take down one of your building pieces |
| 1–7, mouse wheel | Switch tools |
| Tab | Backpack and hand crafting |
| B | Building pieces (needs a hammer) · X takes a piece down |
| M | Map. Click a town you have visited to travel there |
| H | Show or hide the Ideas list |
| Esc | Pause, settings, save |

On a phone or tablet, drag the left side of the screen to move and the right side to look, and use the on-screen buttons.

## What you can do

- **Touch everything.** Every loose object is a real object: logs, planks, food, tools, chairs, tables, beds, barrels,
  stoves, shop counters. Pick it up, carry it, set it down exactly where you look, stack it, throw it, or pack it away.
  Big things don't fit in the backpack, so you carry them in your arms.
- **Wood and stone.** Fell a tree with the axe and it topples, dropping logs where it lands. Split a log into firewood
  with the axe, or saw it into planks at a workbench. Mine rocks and boulders with a pickaxe; iron ore hides in the hills.
- **Crafting.** Make a workbench from three logs, then planks, tools, furniture, chests, shop counters and signs.
  Stoves, ovens, a millstone and a furnace are made of stone.
- **Building.** With a hammer, place foundations (they level uneven ground), walls, window walls, doors that swing,
  floors for upper storeys, stairs, roof slopes, gables, stone walls and fences, snapping to a 3 m grid. Doors on high
  foundations get steps automatically. Build anywhere. Everything you build is yours to remodel.
- **Farming.** Till ground with a hoe, plant wheat, carrots or potatoes, and harvest in two or three days. Plant
  saplings and pine cones to grow new trees.
- **Food.** Pick berries, apples and mushrooms, fish with a rod, hunt deer and rabbits, collect eggs from village hens.
  Cook on a campfire, stove or oven fuelled with firewood: grilled fish, roast meat, stews, soups, bread and pies. Grind
  wheat into flour at a millstone. Smelt iron ore into bars in a furnace. Food keeps your hunger meter up.
- **Money.** Sell to merchants (each buys what suits their trade; the general store buys anything), deliver goods for the
  jobs posted each morning on every town's notice board, or buy an empty house from the reeve.
- **Your own business.** Craft a shop counter, put it anywhere (in your house, a bought house, or a field by the road),
  stock it with goods and open up. Customers walk in, buy, sit down to eat if there are seats, and leave. More come with
  fair prices, cooked dishes, seats, a shop sign, some decoration and a busy spot. Sales go on while you are away; collect
  the takings from the till.
- **Towns and people.** 13 towns, villages and hamlets of timber-framed houses, shops, taverns and market squares, home
  to almost 300 people with homes, jobs and daily routines: work, lunch, evenings in the tavern, bed. Every building can
  be entered and everything inside can be moved (people notice if you walk off with their things). Talk to anyone: when
  the game runs as a Claude artifact, replies are written live by Claude from who they are and what they remember of you;
  elsewhere a scripted conversation answers.
- **The world.** An 8 × 8 km valley ringed by sea, with rolling meadows, forests, mountain ranges, lakes and roads
  between the towns, a day-night cycle, and synthesised ambient sound and music.

The game saves automatically to your browser's local storage, when you pause, and when you sleep.

## Performance

Settings → Graphics: **Low** (tablets and older laptops; the default on touch devices), **Medium** (the default),
**High** (adds shadows and a longer view). Only the towns near you are simulated, and objects far away are hidden.

## Project layout

```
hearthvale/
  index.html               HUD, panels, title and pause screens
  src/
    main.js                The game: loading, the loop, hands and tools, interaction, all panels, saving
    core/                  Seeded noise and random numbers, low-poly modelling kit (Geo.js), input
    world/
      World.js             The land as a function of position: hills, mountains, sea, towns, roads
      Terrain.js           Low-poly terrain: one coarse mesh for the whole valley plus detailed chunks nearby
      Nature.js            Trees, bushes, rocks, ore, mushrooms: scattered per chunk, felled/mined/picked state saved
      Sky.js, Collision.js Day-night sky and lights; collision boxes you can also stand on
    items/
      Items.js             Every item: name, weight, value, food, tool, model; all recipes
      Props.js             Loose objects in the world and their simple physics
      Inventory.js         The backpack
    build/
      Building.js          Building pieces, snapping, merged rendering, doors
      Towns.js             Town layouts built from the same pieces, furniture, who lives and works where
    systems/
      Farming.js           Tilled soil and crops
      Stations.js          Fires, cooking timers, crafting, lights
      Economy.js           Merchants, notice-board jobs, your shops and their customers
    npc/
      People.js            Townsfolk routines, walking routes, customers
      Animals.js           Deer, rabbits and hens
      Talk.js              Conversations (Claude or scripted)
    player/Player.js       Movement, hunger, sitting, the hands and tools you see
    audio/Audio.js         Synthesised sound and music
    ui/UI.js               HUD, panels and the map
```
