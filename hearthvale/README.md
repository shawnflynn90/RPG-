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
| W A S D, Shift, Space | Move, run (a long, fast run, about 10 m/s), jump |
| C | Sneak (press again to stand). Ctrl does nothing, so Ctrl+W can't close the game by accident |
| Mouse | Look. Closing a menu or a conversation hands the mouse straight back, and the click that captures it never swings your tool |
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
| M | Map: drag, scroll or +/− to zoom, click a visited town to travel, right click to drop a pin |
| P | Character: your look, armour and the gear you wear |
| H | Show or hide the Ideas list |
| J | Journal: every quest with its steps and how to do them, plus Skills, Character and Books tabs. Follow up to three quests on screen at once |
| K | Skills |
| Right click with a sword or shield | Block; raise it just as a blow lands to **parry** |
| Click, click, click | A three-blow combo; the third staggers |
| Hold the mouse after a swing | Wind up a **power attack** |
| Double-tap A, D or S | Dodge |
| F while sneaking behind someone | Pickpocket |
| E at a cave mouth, shrine or standing stone | Go in, pray, touch |
| Esc | Pause, settings (tutorial tips, full screen), save |

On a phone or tablet, drag the left side of the screen to move and the right side to look, and use the on-screen buttons.

## What you can do

- **Washed ashore.** A new life starts face down on a beach below Hearthvale, in rags, with no coin and no memory of
  how you got there. Smoke rises over rooftops inland. On the way up, Old Maud in the cottage by the water will call
  you over, ask who you are, and send you on with her late husband's clothes, boots, a little food and a few coins.
  Nobody in the valley knows your face: expect "You're not from around here, are you?" until they get to know you.
- **Weather.** Clear days, cloud, morning mists, showers and thunderstorms, changing through the day: grey skies,
  rain, fog closing in, lightning and thunder, the hiss of rain. Rain waters every crop overnight, fish bite faster in
  it, rain and mist hide you from watchful eyes, townsfolk hurry along the streets to get out of it, and out in it
  without a hat or cloak you tire faster (something hot to eat or drink warms you through). Shown by the clock.
- **Life in the air.** Birds wheel over the valley by day, butterflies over sunny meadows, fireflies at dusk by the
  woods and water; chimneys smoke at mealtimes and on cold wet days; and of an evening there's a tune from the tavern.
- **Town criers and markets.** Each town has its shortage and its glut every day (dear and cheap goods, with prices to
  match), and a crier rings the bell in the square mid-morning and after noon with the weather, the market, trouble on
  the roads and the town's gossip.
- **Fishing.** Grey fish most days, but speckled trout in lakes and streams by day, eels after dark, a rare pike for a
  skilled hand, and the golden carp that only rises in the rain.
- **Bee farms.** Beekeepers along the roads sell honey, honeycomb and mead from beside their straw skeps.
- **Fights you feel.** Sparks and blood where a blow lands, the damage floating up off the target, and now and then a
  critical blow for half again (more often with a power attack or against a foe off balance).
- **Stats.** The journal keeps a record of your life: days, distance walked, deeds, fights, and every fish by kind.
- **Shop signs.** Every shop hangs a painted sign on an iron bracket by its door, readable from down the street: the
  trade's emblem (a mug, an anvil, a loaf, a flask, a sack, a saw, the Hearth's flame on the town hall) over its name,
  each town's tavern with a name of its own. The inns, breweries, farms, spas, hunters' lodges and fishing huts out on
  the roads have them too, and the mills, lumber camps, peddlers' wagons and stables put theirs on a post.
- **Bandits carry real gear.** Each one has their own loadout (a rusty dagger, a hunting knife, an old hatchet, an
  axe or a sword; the chief a sword or a mace; a hood, cap or helm; sometimes leather armour, boots or a shield), you
  can see it on them, it sets how hard they hit and how well they block, and when they fall some of it drops: the
  weapon more often than not, the chief's always.
- **Set up for every job.** Nobody sends a castaway off empty-handed. Take on a favour and whoever asked makes sure you
  can do it: the tools you lack (a rusty dagger before a fight, an old hatchet for firewood, a worn pickaxe and just
  enough ore, firewood and a handle stick for the smith's test, a spare rod for the fisher), just enough material for
  anything you're asked to make, and some coin up front for the dangerous ones. Hand-me-down tools come once: sell or
  lose them and that's your lookout. Some keep their spare gear out in the woods (a father's old dagger in a chest
  under a lightning-split oak, a hunter's spare blade at an old hunting blind) and you go and fetch it: it's marked ✕
  on your map. The hand-me-downs work like the real thing, only worse: the worn pickaxe needs five blows to break a
  rock where a good one needs three.
- **Carrying.** 120 kg in your pockets and arms (200 kg with a leather pack), so a proper load of timber fits.
- **The journal (J).** Every quest you have, the story, and the jobs you've heard about, with each step spelled out and
  how to do it: where the thing you need grows or drops, who sells it, what makes it. Have as many quests on the go as
  you like and follow up to three on screen.

- **Touch everything.** Every loose object is a real object: logs, planks, food, tools, chairs, tables, beds, barrels,
  stoves, shop counters, and the jars, books, candles and mugs on everyone's shelves. Pick it up, carry it, set it down exactly where you look, stack it, throw it, or pack it away.
  Big things don't fit in the backpack, so you carry them in your arms.
- **Wood and stone.** Fell a tree with the axe and it topples, dropping logs where it lands. Split a log into firewood
  with the axe, or saw it into planks at a workbench. Mine rocks and boulders with a pickaxe; iron ore hides in the hills.
- **Crafting.** Make a workbench from three logs, then planks, tools, furniture, chests, shop counters and signs.
  Stoves, ovens, a millstone and a furnace are made of stone.
- **Building.** With a hammer, place foundations (they level uneven ground), walls, window walls, doors that swing,
  floors for upper storeys (plank, or cool flagstones), stairs, roof slopes, gables, stone walls, open archways,
  waist-high half walls for railings and garden walls, and fences, snapping to a 3 m grid. Doors on high
  foundations get steps automatically. Build anywhere. Everything you build is yours to remodel.
- **Farming.** Till ground with a hoe, plant wheat, carrots, potatoes, cabbages or onions, and harvest in two or three days (sooner after rain). Plant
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
- **Skills that grow.** Every skill levels up by doing it: woodcutting, mining, farming, fishing, hunting, cooking,
  crafting, smithing, building, trading, combat, alchemy, stealth (sneaking near people, unseen thefts, pickpocketing,
  sneak attacks), athletics (running and jumping), riding and speech (talking people down, gifts). Your character level
  rises with all of them, and at level 10 each skill gives a mastery (an extra log from every tree, silver in iron
  rocks, a bigger harvest, more pike and golden carp, a pelt from every beast, dishes that fill you more, double crafts,
  saved iron bars, cheaper building pieces, better prices, extra potions, ghost-quiet sneaking, tireless sprinting, a
  faster horse, richer favours, more critical blows). Higher levels chop and mine faster, harvest and hunt more, cook
  quicker, get better prices and unlock recipes (stews at cooking 3, pies at 4, a sword at smithing 5...).
- **Conversations as scenes.** When someone asks you a favour, the HUD steps aside, black bars close in, and the
  camera cuts to them as they explain it in their own words, a line at a time. When they mention where to go, they
  turn and point, and the camera looks off that way past their shoulder. At the end you answer: take it on, or not
  now. If they're kitting you out, you see them hold it out to you. The same scenes play when you hand a job in (with
  thanks, your reward, and what's next in the line), deliver a letter, and at every step of the story. The questline
  and part are shown along the top.
  - Click, Space or E moves on a line; 1 or 2 answers; Esc skips to the question.
  - Settings, Conversation scenes, switches back to the plain side panel.
  - On claude.ai people can also say their lines aloud, in one of four voices, where the browser allows (Settings,
    Spoken dialogue).
 People with a "!" over their heads need a hand, but not everyone at once.
  - **They turn up a few at a time.**
    - Your first day in Hearthvale brings the reeve's offer to help you settle, the smith's apprenticeship and an
      old neighbour's firewood.
    - The guard captain has a bandit camp for you the next day, then the baker, the herbalist, a lost locket,
      letters to carry...
    - Each town you visit opens up the same way: its own questline straight away, then odd jobs over the following
      days.
    - Roadside folk ask once you've found their place.
  - **Most are questlines: a trade you work your way up.** The smith starts you smelting and forging a tool. Then:
    1. hoes and a hammer for the farmers, from ore you dig yourself;
    2. a dozen ore from the hills and Smithing 3;
    3. helms for the watch;
    4. a sword and shield for the captain;
    5. a silver blade for the barrows;
    6. a masterwork of chainmail and a silver amulet.

    The other questlines work the same way:
    - the reeve (a home, then furniture you make, a shop, a name in the market);
    - the baker (flour, bread, honey, the harvest festival);
    - the herbalist (glowcaps, remedies, tea, mending draughts, the haunted crypt);
    - the guard captain (bandits, wolves, the barrow dead, Redcap Hold);
    - a farmer in the farming village;
    - the joiner;
    - a fisher at the port;
    - the miners;
    - the market town's innkeeper;
    - the pilgrim town;
    - each fortress's garrison;
    - and the hunters, peddlers and shore fishers on the roads.
  - **The next job comes the day after the last,** and the harder ones wait until your skill is up to them: "I'll have
    more for you when you've got your smithing up to 5". The journal's Coming up list shows what's next and when.
    Each quest shows which part of its line it is.
  - **A few odd jobs are one-offs,** and new letters to carry turn up every couple of days.
  - **Rewards** are gold, experience and goodwill.
  - **Older saves:** they keep every quest you'd taken on or finished, and their questlines carry on from there.
    The favours you'd never taken up come round again, a few at a time.
- **Alchemy.** Ingredients grow in their own places: chamomile in sunny meadows, bloodroot at forest edges, glowcaps
  deep in dark woods (they glow at night), hearthmoss on the forest floor, river mint on shores, mountain sage on rocky
  slopes, snowbells up by the snow line; wolves give fangs, hens feathers, high rocks quartz. Each ingredient hides two
  properties. Taste one to learn the first; brew two or three at an alchemy table and whatever they share becomes a
  potion (healing, stamina, swiftness, strength, nightsight, fortune, packmule, growth tonic for crops). Your notebook
  fills in as you learn. Towns have an apothecary who buys, sells and has errands for you.
- **The Cold Hearth (the story).** The Hearth in Hearthvale's hall has gone cold: the Ember that Aldra the Kindler lit it
  with three hundred years ago has been stolen. The reeve sends you to Old Brannoc the hermit, Brannoc to the Red Hand,
  their chief's letter to the Deepholt Mine, and the mine to the Barrow of Kings, where a traitor means to wake Morvane
  the Hollow King. Then, once the Hearth burns again, the reeve has more to ask: carry a brand lit from the Hearth to
  relight the cold hall fires of three other towns, bring down the Red Hand captain who paid the traitor in old coin, and
  tell Old Brannoc it's over, for one last story and one last gift. Ten chapters, each marked with a gold star on the
  map, the compass and over the head of whoever you need. Entirely optional.
- **Caves, mines and barrows.** Twelve of them in the hills, each with a name and a legend: Red Hand bandits in the old
  mines, the restless dead in the barrows, giant spiders in the caves, a wolf den, a troll. Torch-lit rooms and passages
  with ore veins (iron, silver, gems), chests, stone coffins, rare herbs, lore books and a boss at the bottom. Silver
  and fire hurt the dead.
- **Along the roads.** The country between the towns is lived in: 14 farms with crop fields, cows, sheep, pigs and hens
  (and a farmer and their partner at work), three breweries, six roadside inns, three hot-spring bathhouses where a soak
  heals you and leaves you fresh for half a day, four windmills with their sails turning, three lumber camps, hunters'
  lodges, fishers' huts, a hermit's shack and peddlers' wagons, all trading and with favours to ask. Ruined watchtowers
  and abandoned farms hold things left behind; nine wayside shrines bless you for a day; seven ancient standing stones
  each give you something for good. Treasure maps lead to buried chests. And 26 Red Hand camps in the wilds.
- **Travellers.** Merchants pushing handcarts, farmers off to market, pilgrims, couriers, a minstrel, and guards on
  patrol in pairs walk the roads between the towns, keeping to the right. They nod as you pass, trade, talk, and see
  what you do.
- **Crimes nobody saw.** No witness, no punishment, at first. But a body in the road gets found, somebody comes home
  to a missing heirloom, a farmer counts the sheep, and people think back to who was about at the time. If someone saw
  you nearby, word goes round and the next guard of that town who spots you wants a word: talk your way out (speech
  helps), let them search you (stolen goods are evidence), slip them some coin, or run. Stolen goods stay hot for a few
  days and a merchant in the same town may recognise them; peddlers and travelling merchants ask no questions. A
  finishing blow on someone lying senseless is murder, and the dead stay dead.
- **Lore.** The valley's history is written down in nineteen books you can find, buy and read (the first read teaches
  you something). People in conversation know the old stories and what's happening now.
- **Fighting crowds.** Enemies have bodies: they don't stand inside each other or you. A group spreads round you
  instead of queuing, three at most close in to strike at a time, and the rest circle at a distance waiting for an
  opening.
- **Fighting.** Each weapon moves its own way (slashes, backhands, thrusts and overheads with a sword; chops with an
  axe; taps with a hammer; digs with a hoe). Chain three blows into a combo, wind up power attacks that smash through
  shields, parry with a well-timed block and counter while the foe reels, and dodge out of the way.
- **Townsfolk talk to each other** about the weather, their work, the neighbours, the Red Hand, the caves, the Hearth
  and you, in speech bubbles over their heads. Conversations with you open in a small panel at the side.
- **More to brew and make.** Nightshade, sunpetal, lavender, frost lichen, honeycomb (mind the bees), salt, cave pearls,
  spider silk, bone dust and troll tusk; Mending, Ironskin, Shadowmilk, Calming and Bane potions; silver bars, a silver
  sword, a mace, amulets, a white wolf cloak; honey cakes, hunter's stew, smoked fish and mead. Tutorial tips pop up
  the first time things come up.
- **Townsfolk with feelings.** Everyone carries anger, fear and trust that rise with what you do or what they see, and
  fade with time. Their mood shapes how they greet you (no more cheerful hellos from someone you just punched), what
  they mutter as you pass, whether they'll trade, and whether they keep their distance or come at you later. News
  travels: a town hears about a fight, or about a good deed, within the hour. Give gifts to win people over. If someone
  squares up to you, press E to talk them down: apologise, pay them off, threaten them or goad them, and how it goes
  depends on who they are. Frightened people can be reassured, paid, or robbed. Beaten fighters yield; guards call for
  backup.
- **Horses.** Buy one from the stablemaster at the paddock outside each town and village, or win over a wild horse out on
  the open meadows by holding out an apple or a carrot and feeding it three times. Ride with E, gallop with Shift, jump
  with Space, and whistle (V) to call your horse to you. Every horse has a nature by its coat (swift, sure-footed on
  steep ground, or gentle and quick to trust), and a bond with you that grows when you feed it and brush it down each
  day: the closer you are, the faster it gallops for you and the further off it hears your whistle. F tends to your
  horse: brush it, rename it, and use its saddlebags for 60 kg more. Your horses, their bags and their bond are saved.
- **Staff for your shops.** Ask a townsperson "Would you work for me?" and hire them as a shopkeeper (opens up, keeps
  the counter stocked from your chests nearby and brings in more customers), a cook (cooks at your stove, oven or
  campfire with ingredients and firewood from your chests and puts the dishes on the counter) or a farmhand (harvests
  and replants your crops near the shop). They turn up from eight till seven and go home at night. Wages are paid each
  morning from the shop's till, then your purse; a worker you can't pay quits.
- **Townsfolk with sense.** They own their houses, fenced front yards and fields. Dig up or build on someone's yard and
  they warn you, then come at you. Walk off with their things, hit someone or barge into a home at night and witnesses
  shout for the guard; brave folk fight back, others run. Guards track down anyone with an unpaid fine: pay, spend a
  night in the cells, or fight. People turn to look at you, comment on what you're carrying, the hour and your
  reputation, and every town remembers how you behaved (prices and service follow).
- **Sneaking.** Crouch to sneak. People see in a cone in front of them and hear you close by; darkness, a cloak and
  moving slowly help, a lit torch and clanking iron armour give you away. The eye at the top of the screen shows if you
  are hidden, noticed or seen. Take something nobody saw you take and it is not a crime; strike someone unaware for
  extra damage; lift a purse from a pocket. Stealth levels up the more you get away with it.
- **Bandit camps.** Fourteen camps of tents, a fire and a loot chest hide in the woods and hills, each with a chief and
  their crew. They attack on sight, chase you a long way and drop coin, weapons and armour. Guards will pay you to clear
  the nearest one. Cleared camps fill up again after a week.
- **Gear and your character.** Make your character at the start (body, skin, hair, beard, clothes) and change it any
  time. Wear helmets, leather or chainmail, boots, a fur cloak and a wooden or iron shield: armour soaks up damage, but
  heavy iron is noisy when you sneak. Buy gear from smiths and stores, craft it, or take it from bandits.
- **Wild animals.** Deer, rabbits and foxes bolt, goats climb the mountains, boars charge when hurt, wolves hunt in
  packs in the forests at night, and bears guard their patch of deep forest (bear claws go into potions).
  Fight with a sword or axe and hold right click to block. Hides from the hunt go on a tanning rack to make leather
  (for a bigger pack). Carry a torch at night.
- **More to make.** An anvil forges tools; a brewing keg turns wheat, apples and berries into ale, cider and wine;
  herbs make a healing tea; omelettes, soups, stews, pies and fish pie.
- **Homes worth looking in.** Houses and shops are full of things: plates, bowls, mugs, pots, candles, books, food on
  the table, and wares that suit the trade on every shelf. Chests and barrels hold their own mix. Every item sits on
  the shelf by itself, so you can take one without disturbing the rest.
- **No two towns alike.** Every town has its own character, its own look, its own trade and its own landmark:
  - **Hearthvale, the old capital.** Red tile roofs, the Hearth-hall, and a statue of Aldra the Kindler.
  - **Two walled frontier fortresses** (the big towns furthest out). Grey stone and slate behind a curtain wall with
    corner towers and a gatehouse on every road, and a gate warden outside each gate. The portcullis stays down for
    strangers. To get in you can:
    - name your business (a quest or a letter for someone inside, or fire from the Hearth for the reeve);
    - pay the 15 gold toll for a day;
    - try to talk your way in, once a day, which goes better with trading skill and a good name in the town;
    - slip the warden 25 gold. A proud or stern warden fines you for trying.
    - Or wait until the gate goes up for a farmer or a traveller and slip in behind them. Do it at night, crouched
      and out of the warden's sight, or be fined.

    A writ of passage from any other reeve (60 gold) opens both fortresses for good. So does being well liked there,
    owning a house inside, or being the Kindler who relit its hearth. A fine owing keeps the gate shut until it's paid.
    Townsfolk come and go through the gates to their fields, and fast travel to a fortress that won't have you leaves
    you outside the gate.
  - **The College of the Trades** (the big town nearest the capital). Whitewashed, with masters of smithing,
    joinery, cookery, alchemy, masonry and trade at their own forge, bench, stove, alchemy table and counter. Each
    teaches one lesson a day for a fee that rises with your level: more than half a level of skill per lesson, up to
    level 12.
  - **A cathedral or pilgrim town** with a stone chapel and shrine. Its priest blesses you for 5 gold in the alms box,
    which heals you and warms you through.
  - **Fishing ports, mining towns, timber towns, a market town and farming villages,** chosen by the land around each
    one:
    - ports have blue-and-white cottages, boats on trestles and nets drying;
    - mining towns have dark stone, ore carts and ore heaps;
    - timber towns have plank houses and log stacks;
    - the market town has ochre plaster and extra stalls;
    - farming villages have thatch, haystacks and a scarecrow.
  - **What each town lives by is always cheap there,** and what it lacks is always dear: fish at the ports, iron at
    the mines, timber in the woods. The market town gives better prices all round.
  - **Townsfolk know it all.** They know what their town is known for, criers call its news, and the map labels each
    town you've visited with what it is.
- **Towns and people.** 13 towns, villages and hamlets of timber-framed houses along main streets and back lanes, with
  shops, taverns, apothecaries, stables and market squares, home to over 600 people (families with children included) with homes, jobs and daily routines, each on their own hours: farmers hoe their fields and eat lunch out there, woodcutters chop in the woods, others do housework, tend the garden, shop, haggle at the market, sit on the porch or chat in the square, then supper at home or a seat at the tavern, and bed. People are solid: they step aside for each other and for you, and nobody passes through a wall, however hard they're hit (knockback, crowds and horses all move in small swept steps). They go in and out by the doors, use the stairs to reach the upper floor, and anyone chasing you indoors comes in through the door after you. Every building can
  be entered and everything inside can be moved (people notice if you walk off with their things). Talk to anyone: everyone has a life of their own (an age, where they were born, the real family under
  their roof, how they came to their trade, a worry, a hope, favourite food and haunts, opinions of named neighbours, a
  secret for friends, the town's old stories). When the game runs as a Claude artifact, Claude writes their replies from
  that life and what they remember of you; elsewhere a scripted conversation answers from the same life, so asking a
  farmer about her children or the smith what he makes of the baker gets a real answer. Any question gets an answer
  in their own voice ("can you swim?", "do you like cats?", "are you afraid of the dark?", "is the reeve a good
  man?"), from their own tastes, trade and beliefs. And they remember you: tell someone your name, where you're from,
  what you do or what you like, and next time they greet you by name, ask how the fishing's going, pick up what you
  talked about, and won't tell you their life story twice. It's all kept in your save, and passed to Claude too.
- **The world.** A valley ringed by sea (about 5.8 km across for new games; saves from before the compact valley keep their 8 km one, and can move their character over from the title screen), with rolling meadows, forests, mountain ranges, lakes and roads
  between the towns, a day-night cycle, and synthesised ambient sound and music.

The game saves automatically to your browser's local storage:
- every 45 seconds;
- when you pause, sleep, switch tabs or close the page;
- and whenever you press Save now in the pause menu.

A note in the corner confirms each save ("Autosaved ✓", "Game saved ✓"), or says plainly if the browser is
blocking storage. The pause menu shows when the game last saved.

When you play on claude.ai, the game also keeps a gzipped backup with your Claude account. This copy is private to
you, not even the artifact's owner can read it, and it's updated every few minutes and whenever you pause. Browsers
often clear or block storage for pages embedded in another site; if this browser has lost its save, or the backup
is newer, the title screen's Continue picks it up ("from your Claude account, saved 2 minutes ago"). Whatever you're carrying stays in your arms when it saves. If one part of the game ever hits an error, it's logged and the rest keeps running.

## Performance

Settings → Graphics: **Low** (tablets and older laptops; the default on touch devices), **Medium** (the default),
**High** (adds shadows and a longer view). Only the towns near you are simulated, and objects far away are hidden.

## Project layout

```
hearthvale/
  index.html               HUD, panels, title and pause screens
  src/
    main.js                The game: loading, the loop, hands and tools, interaction, all panels, saving
    core/                  Seeded noise and random numbers, low-poly modelling kit (Geo.js), input, the Claude-account save backup (Cloud.js)
    world/
      World.js             The land as a function of position: hills, mountains, sea, towns, roads
      Terrain.js           Low-poly terrain: one coarse mesh for the whole valley plus detailed chunks nearby
      Nature.js            Trees, bushes, rocks, ore, mushrooms: scattered per chunk, felled/mined/picked state saved
      Sky.js, Collision.js Day-night sky and lights; collision boxes you can also stand on
      Detail.js            Grass tufts and wildflowers near you
      Lore.js              The valley's history, its books, shrines, standing stones and dungeons
      Dungeons.js          Cave mouths in the hills and the rooms below, built when you go in
      Places.js            Farms, breweries, inns, bathhouses, mills, camps, shacks, ruins, shrines, stones, treasure
    items/
      Items.js             Every item: name, weight, value, food, tool, model; all recipes
      Props.js             Loose objects in the world and their simple physics
      Inventory.js         The backpack
    build/
      Building.js          Building pieces, snapping, merged rendering, doors
      Towns.js             Town layouts built from the same pieces, furniture, who lives and works where
      Identity.js          What each town is (capital, fortress, College town, port...), its look and its trade
      Signs.js             The painted trade signs by the shop doors
    systems/
      Farming.js           Tilled soil and crops
      Stations.js          Fires, cooking timers, crafting, lights
      Economy.js           Merchants, notice-board jobs, your shops and their customers
      Skills.js            Experience, levels and what they do
      Law.js               Property, crime, witnesses, guards, fines, reputation
      Quests.js            Favours from townsfolk
      Alchemy.js           Ingredient properties, brewing and potion effects
      Stealth.js           Who can see or hear you, sneaking, pickpocketing, sneak attacks
      Combat.js            Combos, power attacks, parries, dodges, staggering
      Crime.js             Unseen crimes found out, suspicion, questioning, stolen goods
      Story.js             The Cold Hearth, the main story
      Scenes.js            Conversation scenes: camera shots, letterbox, subtitles, answers, spoken lines
      Civic.js             Fortress walls, gates and wardens; the College of the Trades; the chapel; trade yards
    npc/
      People.js            Townsfolk routines, walking routes, customers
      Animals.js           Deer, rabbits, foxes, goats, hens, boars, wolves and bears
      Bandits.js           Bandit camps, their crews and loot
      Foes.js              What lives in the caves and barrows, and their bosses
      Chatter.js           Townsfolk talking amongst themselves
      Travellers.js        People on the roads between the towns
      Horses.js            Horses: buying, taming, riding, calling
      Minds.js             Moods, greetings, gossip, gifts and confrontations
      Talk.js              Conversations (Claude or scripted)
    player/Player.js       Movement, hunger, sitting, the hands and tools you see
    audio/Audio.js         Synthesised sound and music
  tools/sheet.html         Developer page that renders every item model (npm run dev, open /tools/sheet.html)
    ui/UI.js               HUD, compass, panels and the map
    ui/Character.js        Character creator and the gear screen
    ui/Hints.js            Tutorial tips the first time something comes up
```
