// Quests from townsfolk. People with a favour to ask have a "!" over their heads; talk to them to hear it.
// Each quest has steps (bring something, hunt something, build or make something, carry a letter) and
// pays in gold, experience and goodwill. New favours turn up as you finish old ones.
import * as THREE from 'three';
import { ITEMS, toolKind } from '../items/Items.js';
import { SKILLS } from './Skills.js';
import { WEAPONS } from './Combat.js';
import { identityOf } from '../build/Identity.js';

const T = {
  firewood: { title: 'Firewood for the Winter', jobs: ['townsfolk', 'labourer', 'farmer'], old: true,
    text: (n) => `My old bones can't swing an axe like they used to, and the nights are getting cold. Could you bring me 8 pieces of firewood? Split a log with an axe and you'll have plenty.`,
    steps: [{ type: 'deliver', item: 'firewood', n: 8 }], reward: { gold: 45, xp: { woodcutting: 40 }, rep: 4 } },
  flour: { title: 'The Baker\'s Shortage', jobs: ['baker'],
    text: () => 'The mill\'s broken and I\'ve no flour for tomorrow\'s loaves. Bring me 4 sacks of flour? Grind wheat at a millstone, three sheaves a sack.',
    steps: [{ type: 'deliver', item: 'flour', n: 4 }], reward: { gold: 60, xp: { farming: 40 }, items: { bread: 3 }, rep: 4 } },
  wolves: { title: 'Wolves at the Fold', jobs: ['farmer', 'woodcutter'],
    text: () => 'Wolves have been taking lambs from the edge of the woods. They come out at night, deep in the forest. Kill three of them and you\'ll have my thanks, and coin.',
    steps: [{ type: 'kill', kind: 'wolf', n: 3 }], reward: { gold: 90, xp: { combat: 60, hunting: 40 }, rep: 6 } },
  home: { title: 'A Home of Your Own', jobs: ['reeve'],
    text: () => 'Every newcomer should have a roof over their head. Build yourself a house (walls, a door and a roof), or buy one of the empty ones in town. Come back when you have a home.',
    steps: [{ type: 'home' }], reward: { gold: 120, xp: { building: 60 }, rep: 6 } },
  business: { title: 'Open for Business', jobs: ['innkeeper', 'shopkeeper'],
    text: () => 'The valley could use another good shop. Set up a counter of your own, stock it, and make ten sales. I\'d like to see a newcomer make a go of it.',
    steps: [{ type: 'sales', n: 10 }], reward: { gold: 100, xp: { trading: 60 }, rep: 5 } },
  apprentice: { title: 'The Smith\'s Apprentice', jobs: ['smith'],
    text: () => 'Want to learn the trade? Smelt three iron bars in a furnace (two ore a bar), then forge any tool at an anvil. Show me you can do it and I\'ll pay you for your trouble.',
    steps: [{ type: 'make', item: 'iron_ingot', n: 3 }, { type: 'craftAt', station: 'anvil', n: 1 }], reward: { gold: 80, xp: { smithing: 80 }, items: { knife: 1 }, rep: 4 } },
  locket: { title: 'The Lost Locket', jobs: ['townsfolk', 'vendor', 'server'], female: true,
    text: (n, q) => `I lost my mother's silver locket picking mushrooms in the woods ${q.where}. It's all I have of her. Would you look for it? I've marked roughly where on your map.`,
    steps: [{ type: 'find', item: 'locket' }], reward: { gold: 70, xp: { hunting: 20 }, rep: 8 } },
  feast: { title: 'A Feast for the Tavern', jobs: ['innkeeper'],
    text: () => 'There\'s a wedding party booked and my cook\'s run off. I need three hearty stews and two pies, any kind. Can you cook?',
    steps: [{ type: 'deliver', item: 'stew', n: 3 }, { type: 'deliver', item: ['berry_pie', 'apple_pie', 'fish_pie'], n: 2 }], reward: { gold: 150, xp: { cooking: 90 }, rep: 6 } },
  fish: { title: 'Fresh Catch', jobs: ['vendor', 'fisher'],
    text: () => 'My nets came up empty all week. Bring me five fresh fish and I\'ll pay fair.',
    steps: [{ type: 'deliver', item: 'raw_fish', n: 5 }], reward: { gold: 45, xp: { fishing: 45 }, rep: 3 } },
  timber: { title: 'Timber for the Carpenter', jobs: ['carpenter'],
    text: () => 'I\'ve a roof to frame and no timber. Six good logs, if you can carry them.',
    steps: [{ type: 'deliver', item: 'log', n: 6 }], reward: { gold: 50, xp: { woodcutting: 40 }, rep: 3 } },
  boars: { title: 'Boar Trouble', jobs: ['guard'],
    text: () => 'Wild boars have been tearing up the fields outside town. Take a sword or an axe to two of them. Careful: they charge when hurt.',
    steps: [{ type: 'kill', kind: 'boar', n: 2 }], reward: { gold: 70, xp: { combat: 50 }, rep: 5 } },
  ale: { title: 'Ale for the Tavern', jobs: ['server'],
    text: () => 'We\'re down to the last barrel. Brew us some ale: four sheaves of wheat in a brewing keg makes three tankards. Bring six.',
    steps: [{ type: 'deliver', item: 'ale', n: 6 }], reward: { gold: 70, xp: { cooking: 50 }, rep: 4 } },
  glowcaps: { title: 'Glowcaps for the Apothecary', jobs: ['herbalist'],
    text: () => 'I\'m out of glowcaps. They grow in the deepest, darkest parts of the forest and you can spot them at night by their light. Bring me four?',
    steps: [{ type: 'deliver', item: 'glowcap', n: 4 }], reward: { gold: 60, xp: { alchemy: 50 }, items: { potion_nightsight: 1 }, rep: 4 } },
  remedy: { title: 'A Remedy for the Sick', jobs: ['herbalist'],
    text: () => 'Half the village has a fever and I can\'t brew fast enough. Make two healing draughts at an alchemy table and bring them here. Herbs and hearthmoss both have healing in them.',
    steps: [{ type: 'deliver', item: 'potion_heal', n: 2 }], reward: { gold: 90, xp: { alchemy: 70 }, rep: 6 } },
  bandits: { title: 'Bandits on the Roads', jobs: ['guard'],
    text: (n, q) => `There's a bandit camp ${q.where}, ${q.campName}. They've been robbing travellers. Clear it out and the town will pay you well. Mind yourself: there are a fair few of them, and their chief is a brute.`,
    steps: [{ type: 'clear' }], reward: { gold: 160, xp: { combat: 90, stealth: 30 }, rep: 8 } },
  // ----- out on the roads and down in the dark -----
  pelts: { title: 'Pelts for the Winter', jobs: ['hunter'], wild: true,
    text: () => 'Winter\'s coming and I\'ve orders for cloaks I can\'t fill. Bring me three wolf pelts. Wolves hunt the deep woods after dark; mind they don\'t hunt you.',
    steps: [{ type: 'deliver', item: 'wolf_pelt', n: 3 }], reward: { gold: 90, xp: { hunting: 70, combat: 30 }, items: { leather_boots: 1 }, rep: 3 } },
  whitewolf: { title: 'The White Wolf', jobs: ['hunter'], wild: true, dungeon: 'wolfcave',
    text: (n, q) => `There\'s a white wolf in the high woods, bigger than any I\'ve seen. It\'s taken sheep from three villages and a boy from Wolfden last spring. Its den is ${q.where}. Bring me its pelt and I\'ll make you a cloak fit for a king.`,
    steps: [{ type: 'boss', dungeon: 'wolfcave' }, { type: 'deliver', item: 'white_pelt', n: 1 }], reward: { gold: 220, xp: { hunting: 150, combat: 120 }, items: { white_cloak: 1 }, rep: 8 } },
  smoked: { title: 'Smoke and Salt', jobs: ['fisher'], wild: true,
    text: () => 'The peddlers pay well for smoked fish but my old back won\'t take the smoking. Bring me four. Two fish and a pinch of salt over a campfire makes two.',
    steps: [{ type: 'deliver', item: 'smoked_fish', n: 4 }], reward: { gold: 60, xp: { cooking: 50, fishing: 30 }, items: { fishing_rod: 1 }, rep: 3 } },
  mending: { title: 'The Hermit\'s Remedy', jobs: ['hermit'], wild: true,
    text: () => 'My joints ache in the cold and I\'ve no hands for the brewing any more. Two mending draughts: honeycomb and sunpetal both have the mending in them. Brew them at my table if you like.',
    steps: [{ type: 'deliver', item: 'potion_regen', n: 2 }], reward: { gold: 80, xp: { alchemy: 90 }, items: { book_almanac: 1 }, rep: 4 } },
  webs: { title: 'The Hollow of Webs', jobs: ['innkeeper'], wild: true, dungeon: 'webs',
    text: (n, q) => `Travellers have gone missing on the hill road. The goatherds say something lives in the Hollow of Webs, ${q.where}. Something big, with too many legs. Will you look?`,
    steps: [{ type: 'boss', dungeon: 'webs' }], reward: { gold: 180, xp: { combat: 120 }, items: { potion_heal: 2 }, rep: 6 } },
  silver: { title: 'Silver for the Peddler', jobs: ['peddler'], wild: true,
    text: () => 'Silver fetches a fine price in the south. There\'s still silver in the old Silverdeep, they say, deep down. Bring me three silver bars: two ore to a bar in a furnace.',
    steps: [{ type: 'deliver', item: 'silver_ingot', n: 3 }], reward: { gold: 200, xp: { mining: 80, smithing: 60 }, items: { treasure_map: 1 }, rep: 3 } },
  treasure: { title: 'X Marks the Spot', jobs: ['peddler'], wild: true,
    text: () => 'I sell maps, but between you and me, I\'ve never dug one up. Buy one, read it, find the X and dig. Come back and tell me it\'s true.',
    steps: [{ type: 'dig', n: 1 }], reward: { gold: 60, xp: { stealth: 40 }, items: { treasure_map: 1 }, rep: 3 } },
  silverblade: { title: 'A Blade for the Dead', jobs: ['smith'], lvl: { smithing: 6 },
    text: () => 'Folk say the dead are stirring in the barrows, and iron barely scratches them. Silver bites. Forge a silver sword: three silver bars, an iron bar and leather, at an anvil. You\'ll need a steady hand.',
    steps: [{ type: 'make', item: 'silver_sword', n: 1 }], reward: { gold: 150, xp: { smithing: 150 }, rep: 5 } },
  greyfell: { title: 'The Restless Dead of Greyfell', jobs: ['guard'], dungeon: 'greyfell',
    text: (n, q) => `Shepherds swear they\'ve seen lights at Greyfell Cairn, ${q.where}, and something walking that should be lying down. Go and put it back in the ground. Take silver if you have it.`,
    steps: [{ type: 'boss', dungeon: 'greyfell' }], reward: { gold: 200, xp: { combat: 140 }, items: { silver_amulet: 1 }, rep: 8 } },
  grumm: { title: 'Old Grumm', jobs: ['farmer', 'reeve'], dungeon: 'trollden',
    text: (n, q) => `Something\'s been taking sheep, and once a whole cart, horse and all. The shepherds call it Old Grumm. It lives in a hole ${q.where}. A troll, if you believe them. Heavy hitter, slow on its feet. Wait for it to swing, then get out of the way.`,
    steps: [{ type: 'boss', dungeon: 'trollden' }], reward: { gold: 260, xp: { combat: 180 }, items: { mace: 1 }, rep: 10 } },
  smugglers: { title: 'The Smugglers\' Grotto', jobs: ['vendor', 'fisher', 'shopkeeper'], dungeon: 'smugglers',
    text: (n, q) => `Someone\'s been stealing salt and selling it back to us. The old smugglers\' grotto by the sea, ${q.where}, is lit again at night. Salty Wenna, they say. Put a stop to it.`,
    steps: [{ type: 'boss', dungeon: 'smugglers' }], reward: { gold: 170, xp: { combat: 100, stealth: 40 }, rep: 7 } },
  abbot: { title: 'The Monks\' Library', jobs: ['herbalist', 'reeve'], dungeon: 'monkscrypt',
    text: (n, q) => `The monks of the old chapel, ${q.where}, were buried with their books, and the best herbal ever written among them. But the Abbot doesn\'t rest easy. Lay him to rest and bring me what you find.`,
    steps: [{ type: 'boss', dungeon: 'monkscrypt' }], reward: { gold: 160, xp: { alchemy: 80, combat: 80 }, items: { potion_bane: 2 }, rep: 6 } },
  echoes: { title: 'The Cave of Echoes', jobs: ['townsfolk', 'labourer'], dungeon: 'echoes',
    text: (n, q) => `My brother went into the Cave of Echoes, ${q.where}, on a dare, and came out white as milk and won\'t say why. Spiders, I reckon. Clear them out so the children stop daring each other?`,
    steps: [{ type: 'cleared', dungeon: 'echoes' }], reward: { gold: 120, xp: { combat: 90 }, rep: 5 } },
  silverdeep: { title: 'Silverdeep', jobs: ['smith', 'labourer'], dungeon: 'silverdeep',
    text: (n, q) => `The old silver mine at Silverdeep, ${q.where}, still has silver in it, but nobody who goes down comes back up talking sense. Clear it out and the miners will go back.`,
    steps: [{ type: 'cleared', dungeon: 'silverdeep' }], reward: { gold: 160, xp: { combat: 90, mining: 60 }, items: { silver_ore: 4 }, rep: 6 } },
  pilgrim: { title: 'The Pilgrim\'s Way', jobs: ['townsfolk', 'carpenter', 'baker'], old: true,
    text: () => 'When I was young we walked the shrines every spring. My legs won\'t do it now. Would you pray at three of the wayside shrines for me? They\'re along the roads between the towns.',
    steps: [{ type: 'pray', n: 3 }], reward: { gold: 70, xp: { speech: 50, athletics: 40 }, items: { honey_cake: 2 }, rep: 5 } },
  stones: { title: 'The Old Stones', jobs: ['herbalist', 'townsfolk', 'reeve'],
    text: () => 'There are seven standing stones in the valley, older than anything. A scholar came through asking after them once. Find three, lay a hand on each, and tell me what they did to you.',
    steps: [{ type: 'stones', n: 3 }], reward: { gold: 90, xp: { athletics: 60 }, items: { book_stones: 1 }, rep: 4 } },
  honey: { title: 'Honey for the Cakes', jobs: ['baker', 'innkeeper'],
    text: () => 'Festival\'s coming and there\'s no honey to be had. Wild hives grow on the old stumps at the forest edge. Bring me five honeycombs. Take a lit torch, the bees hate smoke.',
    steps: [{ type: 'deliver', item: 'honeycomb', n: 5 }], reward: { gold: 70, xp: { farming: 30, cooking: 30 }, items: { honey_cake: 3, mead: 1 }, rep: 4 } },
  // ----- a second helping of favours
  cabbages: { title: 'Cabbages for the Pot', jobs: ['vendor', 'farmer', 'innkeeper'],
    text: () => 'Nobody\'s grown cabbages in this town for years and I\'ve a mind to make soup for the whole street. Grow me six good cabbages? Seeds go in tilled ground; three days, sooner if it rains.',
    steps: [{ type: 'deliver', item: 'cabbage', n: 6 }], reward: { gold: 55, xp: { farming: 50 }, items: { cabbage_soup: 2 }, rep: 4 } },
  roofs: { title: 'After the Storm', jobs: ['carpenter', 'reeve'],
    text: () => 'Every storm takes a few roofs with it, and I\'ve more holes than timber. Ten planks would see the worst of them mended: saw a log at a workbench and it gives four.',
    steps: [{ type: 'deliver', item: 'plank', n: 10 }], reward: { gold: 70, xp: { woodcutting: 40, crafting: 30 }, rep: 5 } },
  sicktea: { title: 'Tea for a Cough', jobs: ['herbalist', 'townsfolk'], old: true,
    text: () => 'There\'s a cough going round the old folk and they won\'t take my draughts, too bitter. Herbal tea they\'ll drink. Brew me three cups: herbs and chamomile over a fire.',
    steps: [{ type: 'deliver', item: 'herbal_tea', n: 3 }], reward: { gold: 45, xp: { cooking: 30, alchemy: 20 }, rep: 5 } },
  goldcarp: { title: 'The Golden Carp', jobs: ['shopkeeper', 'innkeeper', 'reeve'],
    text: () => 'There\'s a lord in the south who\'ll pay anything for a golden carp for his pond. They say they only rise in the rain, and only for a patient hand. Land me one and I\'ll split his price with you.',
    steps: [{ type: 'deliver', item: 'golden_carp', n: 1 }], reward: { gold: 260, xp: { fishing: 150 }, rep: 6 } },
  drowned: { title: 'The Bell Under the Water', jobs: ['fisher', 'townsfolk', 'vendor'], dungeon: 'drowned',
    text: (n, q) => `The bell's been ringing under the water again, ${q.where}, at the Drowned Chapel. Two boats went onto the rocks last month. Old Father Cuthwin never stopped his watch, they say. Somebody has to give him his rest.`,
    steps: [{ type: 'boss', dungeon: 'drowned' }], reward: { gold: 190, xp: { combat: 110 }, items: { potion_heal: 2 }, rep: 7 } },
  redcap: { title: 'Redcap Hold', jobs: ['guard', 'reeve'], dungeon: 'redcap',
    text: (n, q) => `The Red Hand's captain runs the whole rotten business from an old quarry ${q.where}. Redcap Hold. One way in, and every one of them armed. Bring down Captain Redcap and the camps lose their head.`,
    steps: [{ type: 'boss', dungeon: 'redcap' }], reward: { gold: 280, xp: { combat: 160, stealth: 40 }, rep: 10 } },
  eels: { title: 'Eels by Lantern Light', jobs: ['fisher'], wild: true,
    text: () => 'The inn on the south road wants jellied eels and I\'ve no nights left in me. Three eels: they only bite after dark. Bring a light.',
    steps: [{ type: 'deliver', item: 'eel', n: 3 }], reward: { gold: 60, xp: { fishing: 50 }, items: { eel_stew: 1 }, rep: 3 } },
  bear: { title: 'The Bear of the Deep Wood', jobs: ['hunter'], wild: true,
    text: () => 'A bear\'s been at my traps and my smokehouse, a big old male. Bears are no game for a fool: keep your guard up and hit it when it rears. Kill it and its claws are yours.',
    steps: [{ type: 'kill', kind: 'bear', n: 1 }], reward: { gold: 120, xp: { hunting: 90, combat: 90 }, items: { hunter_cloak: 1 }, rep: 4 } },
  // ----- questlines: the next job in each trade -----
  smith_tools: { title: 'Tools for the Fields', jobs: ['smith'],
    text: () => 'Planting time, and every farmer in the valley wants a new hoe at once. Forge me two hoes and a hammer: an iron bar and a stick or two each. The ore\'s in the hills; dig it yourself this time.',
    steps: [{ type: 'deliver', item: 'hoe', n: 2 }, { type: 'deliver', item: 'hammer', n: 1 }], reward: { gold: 75, xp: { smithing: 100, mining: 30 }, rep: 4 } },
  smith_ore: { title: 'Ore from the Hills', jobs: ['smith'],
    text: () => 'The carters won\'t go up to the diggings since the wolves got bold, and my bins are empty. Dig me a dozen lumps of iron ore and smelt them: six bars. And keep at the anvil; I want to see you reach Smithing 3 before I give you real work.',
    steps: [{ type: 'deliver', item: 'iron_ingot', n: 6 }, { type: 'level', skill: 'smithing', n: 3 }], reward: { gold: 110, xp: { mining: 80, smithing: 60 }, items: { leather: 2 }, rep: 4 } },
  smith_helms: { title: 'Helms for the Watch', jobs: ['smith'], lvl: { smithing: 3 },
    text: () => 'The guard captain came to me for helms, and I\'ve a mind to let you make them. Two iron helms: three bars and a bit of leather each. Tan your own hides or buy the leather.',
    steps: [{ type: 'deliver', item: 'iron_helm', n: 2 }], reward: { gold: 160, xp: { smithing: 160 }, rep: 5 } },
  smith_blade: { title: 'Steel for the Captain', jobs: ['smith'], lvl: { smithing: 5 },
    text: () => 'Word\'s got round that the newcomer can work iron. The captain wants a proper sword and a shield to go with it, and he asked for you by name. Don\'t make me look a fool.',
    steps: [{ type: 'deliver', item: 'sword', n: 1 }, { type: 'deliver', item: 'iron_shield', n: 1 }], reward: { gold: 240, xp: { smithing: 220, combat: 40 }, items: { iron_boots: 1 }, rep: 6 } },
  smith_master: { title: 'The Masterwork', jobs: ['smith'], lvl: { smithing: 7 },
    text: () => 'There\'s nothing more I can teach you at the anvil. One thing left: a masterwork, to show the valley. A coat of chainmail and a silver amulet, your best work. Do that and you\'re a master smith, and you\'ll hear no argument from me.',
    steps: [{ type: 'deliver', item: 'chainmail', n: 1 }, { type: 'deliver', item: 'silver_amulet', n: 1 }], reward: { gold: 350, xp: { smithing: 400 }, items: { book_smithsecret: 1 }, rep: 10 } },
  bake_bread: { title: 'Daily Bread', jobs: ['baker'],
    text: () => 'You brought the flour; now let\'s see if you can bake. Eight loaves, from my own oven if you like: two sacks of flour make two loaves. Get your hand in at the stove first if the oven beats you.',
    steps: [{ type: 'level', skill: 'cooking', n: 2 }, { type: 'deliver', item: 'bread', n: 8 }], reward: { gold: 80, xp: { cooking: 90 }, rep: 4 } },
  festival: { title: 'The Harvest Festival', jobs: ['baker'], lvl: { cooking: 4 },
    text: () => 'The festival\'s upon us and the whole town will want feeding. Two apple pies, four honey cakes, and six tankards of ale or cider for the toasts. My oven\'s yours.',
    steps: [{ type: 'deliver', item: 'apple_pie', n: 2 }, { type: 'deliver', item: 'honey_cake', n: 4 }, { type: 'deliver', item: ['ale', 'cider'], n: 6 }], reward: { gold: 220, xp: { cooking: 220 }, items: { berry_wine: 2 }, rep: 8 } },
  herb_mend: { title: 'Mending Draughts', jobs: ['herbalist'],
    text: () => 'A healing draught closes a wound; a mending draught keeps on closing it. The guard go through them like water. Brew me three: honeycomb and sunpetal both have the mending in them.',
    steps: [{ type: 'deliver', item: 'potion_regen', n: 3 }], reward: { gold: 140, xp: { alchemy: 150 }, items: { potion_swift: 1 }, rep: 5 } },
  furnish: { title: 'Make It a Home', jobs: ['reeve'],
    text: () => 'A house isn\'t a home with nothing in it. Make yourself a table, two chairs and a rug at a workbench. Your own hands, mind: the town notices who builds and who buys.',
    steps: [{ type: 'level', skill: 'crafting', n: 2 }, { type: 'make', item: 'table', n: 1 }, { type: 'make', item: 'chair', n: 2 }, { type: 'make', item: 'rug', n: 1 }], reward: { gold: 90, xp: { crafting: 100 }, items: { candle: 4 }, rep: 5 } },
  trade_wares: { title: 'A Name in the Market', jobs: ['reeve', 'shopkeeper'],
    text: () => 'Your shop\'s doing well, they tell me. Do better: thirty sales, and get yourself well thought of in town. Then I\'ll put your name in the town book as a merchant of standing.',
    steps: [{ type: 'sales', n: 30 }, { type: 'rep', n: 10 }], reward: { gold: 250, xp: { trading: 200 }, rep: 8 } },
  harvest: { title: 'Hands for the Harvest', jobs: ['farmer'],
    text: () => 'My lad\'s broken his arm and the wheat won\'t wait. Sow and bring in twelve sheaves for me? Till the ground with a hoe, sow the seed, and it\'s ready in a few days, sooner with rain.',
    steps: [{ type: 'deliver', item: 'wheat', n: 12 }], reward: { gold: 70, xp: { farming: 90 }, items: { carrot_seeds: 3 }, rep: 4 } },
  joinery: { title: 'Benches for the Hall', jobs: ['carpenter'], lvl: { crafting: 2 },
    text: () => 'The reeve wants benches for the hall and I\'ve three orders ahead of it. Make two benches and a table and I\'ll pay my own rate. Four planks a bench, five the table.',
    steps: [{ type: 'deliver', item: 'bench', n: 2 }, { type: 'deliver', item: 'table', n: 1 }], reward: { gold: 120, xp: { crafting: 140 }, rep: 5 } },
  barrels: { title: 'Barrels for the Brewers', jobs: ['carpenter'], lvl: { crafting: 3 },
    text: () => 'The breweries along the roads want barrels faster than I can make them. Three barrels and an iron-bound chest: planks, rope, and an iron bar for the chest.',
    steps: [{ type: 'deliver', item: 'barrel', n: 3 }, { type: 'deliver', item: 'chest', n: 1 }], reward: { gold: 170, xp: { crafting: 180, woodcutting: 40 }, items: { lantern: 1 }, rep: 6 } },
  ore_carts: { title: 'Ore for the Smelters', jobs: ['smith', 'labourer', 'shopkeeper'],
    text: () => 'The smelters are cold for want of ore. Dig a dozen lumps of iron ore and ten of stone from the hills and haul them down here.',
    steps: [{ type: 'deliver', item: 'iron_ore', n: 12 }, { type: 'deliver', item: 'stone', n: 10 }], reward: { gold: 100, xp: { mining: 120 }, rep: 5 } },
  gems: { title: 'Gems from the Deep', jobs: ['smith', 'labourer', 'shopkeeper'], lvl: { mining: 7 },
    text: () => 'Deep rock throws up a gem now and then, if you know how to strike it: garnets, amethysts. Bring me two and I\'ll set one in silver for you.',
    steps: [{ type: 'deliver', item: ['gem', 'amethyst'], n: 2 }], reward: { gold: 220, xp: { mining: 200 }, items: { garnet_amulet: 1 }, rep: 6 } },
  inn_cellar: { title: 'A Cellar to Be Proud Of', jobs: ['innkeeper'], lvl: { cooking: 4 },
    text: () => 'Folk come from three towns for my ale now, thanks to you. Let\'s give them something better: three ciders and three meads for the cellar. A brewing keg does both.',
    steps: [{ type: 'deliver', item: 'cider', n: 3 }, { type: 'deliver', item: 'mead', n: 3 }], reward: { gold: 180, xp: { cooking: 180 }, items: { mulled_wine: 1 }, rep: 6 } },
  letter: { title: 'A Letter to Deliver', jobs: ['reeve', 'townsfolk', 'shopkeeper', 'farmer'], courier: true,
    text: (n, q) => `Would you carry this letter to ${q.toName} in ${q.toTown}? It's important, and the roads are long. They'll pay you on delivery.`,
    steps: [{ type: 'carry' }], reward: { gold: 30, xp: { trading: 25 }, rep: 3 } },
};

// What each favour needs that a newcomer may not have. When you take it on, whoever asked makes sure you can
// actually do it: the tools you lack (handed down once: lose them and that's your lookout), just enough
// material for whatever you're asked to make, and coin up front for the dangerous ones. A few keep their
// spare gear out in the woods instead, and you go and fetch it.
//   tools: 'weapon' | 'axe' | 'pickaxe' | 'hammer' | 'hoe' | 'fishing_rod' | 'torch'
const KIT = {
  firewood: { tools: ['axe'] },
  flour: { mats: { wheat: 6 }, gold: 15, say: 'Here\'s the last of my grain, six sheaves. Any farmer will sell you the rest, and there\'s coin for it.' },
  wolves: { tools: ['weapon'], cache: { what: 'my father\'s old dagger', place: 'a chest under the lightning-split oak', step: '{who}\'s father\'s old dagger, in a chest under a lightning-split oak' } },
  home: { tools: ['hammer'], mats: { log: 3, plank: 10 }, gold: 30, say: 'Planks and logs to make a start, and a little coin. Or save it towards one of the empty houses.' },
  business: { mats: { counter: 1 }, gold: 20, say: 'Have my old shop counter, it\'s just gathering dust. Set it down anywhere, fill it, and see what sells.' },
  apprentice: { tools: ['pickaxe'], mats: { iron_ore: 6, firewood: 3, stick: 1 }, say: 'Six lumps of ore, firewood for the furnace and a stick for a handle. That\'s just enough, so don\'t waste any. If you want more, the hills are full of ore.' },
  feast: { mats: { carrot: 3, potato: 3, flour: 2, firewood: 3 }, gold: 25, say: 'The cook left vegetables and flour, at least. You\'ll want meat for the stews and berries or apples for the pies: the butcher\'s or a hunt, and the hedgerows.' },
  fish: { tools: ['fishing_rod'] },
  timber: { tools: ['axe'] },
  boars: { tools: ['weapon'], gold: 15 },
  ale: { mats: { wheat: 4 }, gold: 15, say: 'Four sheaves to start a batch, and coin for four more.' },
  glowcaps: { tools: ['torch'] },
  remedy: { mats: { herbs: 2, moss: 2 }, say: 'Herbs and hearthmoss, enough for two draughts. Two ingredients a draught at an alchemy table.' },
  bandits: { tools: ['weapon'], mats: { potion_heal: 1 }, gold: 30 },
  pelts: { tools: ['weapon'], cache: { what: 'my spare blade', place: 'the chest at my old hunting blind', step: '{who}\'s spare blade, in a chest at an old hunting blind' } },
  whitewolf: { tools: ['weapon'], mats: { potion_heal: 1 } },
  smoked: { tools: ['fishing_rod'], mats: { salt: 2, firewood: 5, stone: 5 }, say: 'Salt for the smoking, and stones and firewood: build yourself a campfire, then two more sticks of wood to keep it going. The fish you catch yourself.' },
  mending: { mats: { honeycomb: 2, sunpetal: 2 }, say: 'Honeycomb and sunpetal, two of each. That\'s two draughts, if your hand\'s steady.' },
  webs: { tools: ['weapon', 'torch'], mats: { potion_heal: 1 }, gold: 25 },
  silver: { tools: ['weapon', 'torch'], mats: { firewood: 3 }, cache: { what: 'a pick I took in trade', place: 'a chest I stashed in the woods', step: 'the pick {who} stashed in a chest in the woods', tools: ['pickaxe'] } },
  treasure: { tools: ['hoe'], mats: { treasure_map: 1 }, say: 'Tell you what: have this one for nothing. If it\'s real, you can tell me where the X was.' },
  silverblade: { tools: ['pickaxe'], mats: { iron_ingot: 1, leather: 1, firewood: 3 }, say: 'An iron bar, leather for the grip, and fuel. The silver you\'ll have to dig for yourself, down in the Silverdeep.' },
  greyfell: { tools: ['weapon', 'torch'], mats: { potion_heal: 1 }, gold: 25 },
  grumm: { tools: ['weapon'], mats: { potion_heal: 2 }, gold: 30 },
  smugglers: { tools: ['weapon'], mats: { potion_heal: 1 }, gold: 20 },
  abbot: { tools: ['weapon', 'torch'], mats: { potion_heal: 1 } },
  echoes: { tools: ['weapon', 'torch'] },
  silverdeep: { tools: ['weapon', 'pickaxe', 'torch'], mats: { potion_heal: 1 } },
  pilgrim: { gold: 10, say: 'Here, a few coins for the road, and for the shrine boxes.' },
  honey: { tools: ['torch'] },
  cabbages: { tools: ['hoe'], mats: { cabbage_seeds: 3 }, say: 'Here, three packets of seed. Each one gives two heads and seed back, if you\'re lucky.' },
  roofs: { tools: ['axe'], mats: { log: 1 }, say: 'Have a log to start you off; the rest you\'ll fell yourself.' },
  sicktea: { mats: { herbs: 2, chamomile: 2, firewood: 1 }, say: 'Herbs and chamomile, enough for four cups, and wood for the fire. Two to a brew.' },
  goldcarp: { tools: ['fishing_rod'], gold: 10, say: 'And a coin for bait. Wait for rain.' },
  drowned: { tools: ['weapon', 'torch'], mats: { potion_heal: 1 }, gold: 20 },
  redcap: { tools: ['weapon'], mats: { potion_heal: 2 }, gold: 35 },
  eels: { tools: ['fishing_rod', 'torch'] },
  bear: { tools: ['weapon'], mats: { potion_heal: 2 } },
  smith_tools: { tools: ['pickaxe'], mats: { stick: 5, firewood: 3 }, say: 'Sticks for the handles and wood for the fire. The ore you dig yourself.' },
  smith_ore: { tools: ['pickaxe', 'weapon'], mats: { firewood: 6 }, say: 'Fuel for the furnace. Mind the wolves up at the diggings.' },
  smith_helms: { mats: { leather: 2 }, say: 'Leather for the linings. The iron\'s up to you.' },
  smith_blade: { mats: { leather: 1, plank: 2 }, say: 'Leather for the grip and planks for the shield\'s back. The rest is iron, and your arm.' },
  bake_bread: { mats: { flour: 4, firewood: 4 }, say: 'Four sacks to start, and wood for the oven. Grind the rest yourself.' },
  festival: { mats: { flour: 2, honeycomb: 2 }, gold: 20, say: 'Flour and a couple of combs to start you, and coin for the rest.' },
  herb_mend: { mats: { honeycomb: 1, sunpetal: 1 }, say: 'A comb and a sunpetal to start you. There\'s more at the forest edge and in the sunny meadows.' },
  furnish: { mats: { plank: 11, wheat: 6 }, say: 'Planks and straw to start you: a table\'s five planks, a chair three, a rug six sheaves.' },
  harvest: { tools: ['hoe'], mats: { wheat_seeds: 6 }, say: 'Six packets of seed. Sow them in tilled ground and wait for the rain.' },
  joinery: { tools: ['axe'], mats: { plank: 4 }, say: 'Four planks to start you; saw the rest from logs at a workbench.' },
  barrels: { mats: { rope: 1 }, say: 'A coil of rope. Twist more from straw at the bench.' },
  ore_carts: { tools: ['pickaxe'] },
  gems: { tools: ['pickaxe', 'torch'] },
  inn_cellar: { mats: { apple: 4, honeycomb: 3 }, say: 'Apples for the cider and combs for the mead: one batch each. The rest you find.' },
};

// Questlines. Each is a run of jobs from the same person, one after another (the next the day after you finish
// the last, and the harder ones only once you have the skill). `home` says which town keeps it.
export const CHAINS = {
  settler: { title: 'Settling In', jobs: ['reeve'], home: 'capital', stages: ['home', 'furnish', 'business', 'trade_wares'] },
  smith: { title: 'The Smith\'s Trade', jobs: ['smith'], home: 'capital', stages: ['apprentice', 'smith_tools', 'smith_ore', 'smith_helms', 'smith_blade', 'silverblade', 'smith_master'] },
  guard: { title: 'Keeping the Peace', jobs: ['guard'], home: 'capital', stages: ['bandits', 'wolves', 'greyfell', 'redcap'] },
  baker: { title: 'The Baker\'s Ovens', jobs: ['baker'], home: 'capital', stages: ['flour', 'bake_bread', 'honey', 'festival'] },
  herbalist: { title: 'The Apothecary\'s Shelves', jobs: ['herbalist'], home: 'capital', stages: ['glowcaps', 'remedy', 'sicktea', 'herb_mend', 'abbot'] },
  farmer: { title: 'A Good Harvest', jobs: ['farmer'], home: ['farming', 'capital'], stages: ['harvest', 'cabbages', 'grumm'] },
  joiner: { title: 'The Joiner\'s Bench', jobs: ['carpenter'], home: ['timber', 'college', 'capital'], stages: ['timber', 'roofs', 'joinery', 'barrels'] },
  fisher: { title: 'Nets and Tides', jobs: ['fisher', 'vendor'], home: ['port'], stages: ['fish', 'goldcarp', 'smugglers', 'drowned'] },
  miner: { title: 'Down the Diggings', jobs: ['smith', 'labourer', 'shopkeeper'], home: ['mining'], stages: ['ore_carts', 'silverdeep', 'gems'] },
  inn: { title: 'The Best Table in the Valley', jobs: ['innkeeper'], home: ['market', 'college', 'capital'], stages: ['ale', 'feast', 'inn_cellar'] },
  pilgrim: { title: 'The Old Ways', jobs: ['priest', 'townsfolk', 'herbalist'], home: ['holy'], stages: ['pilgrim', 'stones', 'echoes'] },
  garrison: { title: 'The Garrison', jobs: ['guard'], home: 'fortress', stages: ['boars', 'wolves', 'bandits'] },
  // out on the roads
  hunter: { title: 'The Hunter\'s Lodge', jobs: ['hunter'], wild: 2, stages: ['pelts', 'bear', 'whitewolf'] },
  peddler: { title: 'The Peddler\'s Maps', jobs: ['peddler'], wild: 3, stages: ['treasure', 'silver'] },
  shore: { title: 'Smoke and Salt', jobs: ['fisher'], wild: 3, stages: ['smoked', 'eels'] },
};
// the odd jobs a town might have besides
const ODD_JOBS = ['firewood', 'locket', 'fish', 'timber', 'ale', 'boars', 'cabbages', 'sicktea', 'roofs', 'honey', 'wolves', 'stones'];
// the one-off favours out on the roads, and the day they turn up
const WILD_ODD = { mending: 4, webs: 5 };
// what each kind of tool is when it's handed down, and what's said with it
const HAND_ME_DOWN = {
  weapon: ['rusty_dagger', 'You\'d go at them with your bare hands? Take this old dagger. It\'s rusty, but it\'ll still find a gap.'],
  axe: ['old_axe', 'No axe? Take my old hatchet. The edge is worn, but it\'ll get there if you\'re patient.'],
  pickaxe: ['old_pickaxe', 'Take my old pickaxe. It\'s seen better days, but it still bites rock.'],
  hammer: ['hammer', 'You\'ll want a hammer. Here, I\'ve a spare.'],
  hoe: ['hoe', 'You\'ll need something to dig with. Have my old hoe.'],
  fishing_rod: ['fishing_rod', 'No rod? Have my old one. Mind the line, it tangles.'],
  torch: ['torch', 'And take a torch. You\'ll want the light.'],
};

const pick = (a) => a[Math.floor(Math.random() * a.length)];

// "3 iron bars", "8 firewood", "2 healing draughts", "a wolf pelt"
const MASS = /(wood|flour|wheat|salt|moss|herbs|ale|mead|fish|ore|leather|honey)$/;
export function plural(name, n) {
  name = name.toLowerCase();
  if (n === 1) return `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`;
  if (name === 'wolf') return `${n} wolves`;
  return `${n} ${MASS.test(name) || name.endsWith('s') ? name : name + 's'}`;
}

export class Quests {
  constructor(game) {
    this.game = game;
    this.list = [];       // all quests that have been offered: offered / active / done
    this.marks = new Map();
    this.open = {};       // town id (or 'wild') -> { day it opened, threads already started }
    this.prog = {};       // questline id -> { chain, town, giver, stage, day, cur }
    this.releaseT = 0;
  }

  // (older saves called this to hand everything out at once; now favours turn up a few at a time)
  assign() { this.release(); }
  assignWild() { this.release(); }

  // ---------- what turns up, and when ----------
  // the threads (questlines and odd jobs) a town opens, each with how many days after you first get there
  plan(t) {
    const g = this.game, info = g.towns.byTown.get(t.id);
    if (!info) return [];
    const has = (jobs) => info.people.some((n) => jobs.includes(n.job) && !n.dead);
    const out = [];
    if (t.idx === 0) {
      out.push([0, 'chain:settler'], [0, 'chain:smith'], [0, 'firewood'], [1, 'chain:guard'], [2, 'chain:baker'], [2, 'locket'], [3, 'chain:herbalist'], [4, 'letter']);
      let d = 5;
      for (const k of Object.keys(CHAINS)) if (this.homeOf(k).includes(t) && !out.some((e) => e[1] === 'chain:' + k)) out.push([d++, 'chain:' + k]);
      for (const k of ['pilgrim', 'stones', 'cabbages']) if (has(T[k].jobs)) out.push([d++, k]);
      return out;
    }
    // elsewhere: the town's own questline straight away, an odd job, then more over the next few days
    const mine = Object.keys(CHAINS).filter((k) => this.homeOf(k).includes(t));
    mine.forEach((k, i) => out.push([i === 0 ? 0 : i + 1, 'chain:' + k]));
    const odd = ODD_JOBS.filter((k) => has(T[k].jobs) && !mine.some((c) => CHAINS[c].stages.includes(k)));
    const chosen = [];
    for (let i = 0; i < odd.length && chosen.length < 3; i++) chosen.push(odd[(t.idx * 5 + i * 7) % odd.length]);
    [...new Set(chosen)].forEach((k, i) => out.push([[0, 2, 4][i], k]));
    out.push([1, 'letter']);
    return out.sort((a, b) => a[0] - b[0]);
  }

  // which towns keep a questline
  homeOf(k) {
    const g = this.game, C = CHAINS[k];
    if (!C || C.wild) return [];
    const T0 = g.world.towns[0];
    const who = (t) => g.towns.byTown.get(t.id)?.people.some((n) => C.jobs.includes(n.job) && !n.dead);
    const ids = (id) => g.world.towns.filter((t) => (id === 'capital' ? t === T0 : identityOf(g, t.id)?.id === id) && who(t));
    if (C.home === 'fortress') return ids('fortress');
    for (const id of [].concat(C.home)) { const l = ids(id); if (l.length) return [l[0]]; }
    return [];
  }

  // hand out whatever is due: new threads in the towns you know, the next job in each questline
  release() {
    const g = this.game, day = g.sky.day;
    if (this.open === null) this.migrate();
    let any = false;
    // towns: the capital from the start, the rest once you've been there
    for (const t of g.world.towns) {
      const st = this.open[t.id] || (t.idx === 0 || g.visited?.has(t.id) ? (this.open[t.id] = { day, done: [] }) : null);
      if (!st) continue;
      const info = g.towns.byTown.get(t.id);
      // odd jobs: no more than a few unasked at once in a town (the questlines always come through)
      let waiting = this.list.filter((q) => q.town === t.id && q.state === 'offered' && !q.chain && !q.giver.startsWith('wild_')).length;
      for (const [d, th] of this.plan(t)) {
        if (st.done.includes(th) || day - st.day < d) continue;
        if (!th.startsWith('chain:') && waiting >= 3) continue;
        if (!th.startsWith('chain:')) waiting++;
        st.done.push(th);
        if (this.thread(th, info)) any = true;
      }
      // a letter now and then, once the last one's delivered
      if (st.done.includes('letter') && !this.list.some((q) => q.key === 'letter' && q.town === t.id && (q.state === 'offered' || q.state === 'active' || day - (q.doneDay ?? -9) < 2))) {
        if (this.offer('letter', info)) any = true;
      }
    }
    // roadside folk: once you've found their place, and not in the first days
    for (const n of g.places.residents) {
      if (!g.places.state[n.place]?.seen) continue;
      const t = g.world.towns.find((tt) => tt.id === n.town) || g.world.towns[0];
      for (const [k, C] of Object.entries(CHAINS)) {
        if (!C.wild || !C.jobs.includes(n.job) || day < C.wild) continue;
        const id = `${k}@${n.id}`;
        if (!this.prog[id]) { this.prog[id] = { chain: k, town: t.id, giver: n.id, stage: 0, day, cur: null, wild: true }; any = true; }
      }
      for (const [k, d] of Object.entries(WILD_ODD)) {
        const def = T[k];
        if (day < d || !def.jobs.includes(n.job) || this.list.some((q) => q.key === k && (q.giver === n.id || def.dungeon))) continue;
        if (this.offer(k, { people: [n], town: t })) any = true;
      }
    }
    // questlines: the next job, once its day has come and you're up to it
    for (const P of Object.values(this.prog)) if (this.advance(P)) any = true;
    if (any) this.refresh();
    return any;
  }

  // start a thread in a town: a questline, or a one-off favour
  thread(th, info) {
    if (th.startsWith('chain:')) {
      const k = th.slice(6), C = CHAINS[k], id = `${k}@${info.town.id}`;
      if (this.prog[id]) return false;
      const n = info.people.find((p) => C.jobs.includes(p.job) && !p.dead && !p.post && !this.busy(p)) || info.people.find((p) => C.jobs.includes(p.job) && !p.dead && !p.post);
      if (!n) return false;
      this.prog[id] = { chain: k, town: info.town.id, giver: n.id, stage: 0, day: this.game.sky.day, cur: null };
      return this.advance(this.prog[id]);
    }
    if (T[th].dungeon && this.list.some((q) => q.key === th && q.state !== 'failed')) return false;
    if (this.list.some((q) => q.key === th && q.town === info.town.id)) return false;
    return !!this.offer(th, info);
  }

  // "The Smith's Trade, part 3 of 7"
  partLabel(q) {
    const C = q.chain && CHAINS[q.chain.split('@')[0]];
    return C ? `${C.title}, part ${(q.stage ?? 0) + 1} of ${q.chainLen || C.stages.length}` : '';
  }

  busy(n) { return this.list.some((q) => q.giver === n.id && (q.state === 'offered' || q.state === 'active')); }

  // offer the next job in a questline if it's due; skip jobs that can't be had any more (a dungeon someone else
  // already sent you to)
  advance(P) {
    const g = this.game, C = CHAINS[P.chain];
    if (P.cur) {
      // whoever asked has died: that's the end of it
      const q = this.list.find((x) => x.id === P.cur);
      if (!q || q.state === 'failed') { P.ended = true; P.cur = null; }
      return false;
    }
    if (!C || P.ended) return false;
    while (P.stage < C.stages.length) {
      const key = C.stages[P.stage], def = T[key];
      if (def.dungeon && this.list.some((q) => q.key === key && q.state !== 'failed')) { P.stage++; continue; }
      break;
    }
    if (P.stage >= C.stages.length) { P.ended = true; return false; }
    if (g.sky.day < P.day) return false;
    const def = T[C.stages[P.stage]];
    if (Object.entries(def.lvl || {}).some(([k, v]) => g.skills.level(k) < v)) return false;
    const n = g.towns.people.find((p) => p.id === P.giver) || g.places.residents.find((p) => p.id === P.giver);
    if (!n || n.dead) { P.ended = true; return false; }
    if (this.busy(n)) return false;
    const t = g.world.towns.find((x) => x.id === P.town) || g.world.towns[0];
    const info = P.wild ? { people: [n], town: t } : g.towns.byTown.get(t.id);
    const q = this.offer(C.stages[P.stage], info, n);
    if (!q) { P.stage++; return this.advance(P); }
    q.chain = `${P.chain}@${P.wild ? P.giver : P.town}`; q.stage = P.stage; q.chainLen = C.stages.length;
    P.cur = q.id;
    return true;
  }

  // questlines waiting on you: for the journal, and for the giver to mention
  upcoming() {
    const g = this.game, out = [];
    for (const [id, P] of Object.entries(this.prog)) {
      const C = CHAINS[P.chain];
      if (!C || P.cur || P.ended || P.stage >= C.stages.length || P.stage === 0) continue;
      const def = T[C.stages[P.stage]];
      const n = g.towns.people.find((p) => p.id === P.giver) || g.places.residents.find((p) => p.id === P.giver);
      if (!n || n.dead) continue;
      const short = Object.entries(def.lvl || {}).filter(([k, v]) => g.skills.level(k) < v);
      const why = short.length ? `once your ${short.map(([k, v]) => `${SKILLS[k].name} reaches ${v}`).join(' and ')}` : g.sky.day < P.day ? 'tomorrow' : 'soon';
      out.push({ id, title: C.title, stage: P.stage, of: C.stages.length, giver: n, why, next: def.title });
    }
    return out;
  }

  // what a questline's giver says when they've nothing for you yet
  waitingFor(n) {
    const u = this.upcoming().find((x) => x.giver === n);
    return u ? `More work ${u.why}` : '';
  }

  // an older save: everything it already has stays; what's new comes in from today, and questlines pick up from
  // the furthest job you'd already done
  migrate() {
    const g = this.game, day = g.sky.day;
    // the favours an older version handed out all at once and you never took up: they come round again, in turn
    this.list = this.list.filter((q) => q.state !== 'offered');
    this.open = {};
    for (const t of g.world.towns) {
      if (t.idx !== 0 && !g.visited?.has(t.id)) continue;
      const done = this.plan(t).map((e) => e[1]).filter((th) => !th.startsWith('chain:') && this.list.some((q) => q.key === th && q.town === t.id));
      this.open[t.id] = { day, done };
    }
    this.prog = {};
    for (const [k, C] of Object.entries(CHAINS)) {
      const homes = C.wild ? [] : this.homeOf(k);
      const mine = this.list.filter((q) => C.stages.includes(q.key) && q.state !== 'failed' && (C.wild ? C.jobs.includes(g.places.residents.find((p) => p.id === q.giver)?.job) : homes.some((t) => t.id === q.town)));
      const byPlace = new Map();
      for (const q of mine) { const key = C.wild ? q.giver : q.town; (byPlace.get(key) || byPlace.set(key, []).get(key)).push(q); }
      for (const [where, qs] of byPlace) {
        const top = qs.reduce((a, b) => (C.stages.indexOf(b.key) > C.stages.indexOf(a.key) ? b : a));
        const i = C.stages.indexOf(top.key), open = top.state === 'offered' || top.state === 'active';
        const id = `${k}@${where}`;
        this.prog[id] = { chain: k, town: top.town, giver: top.giver, stage: open ? i : i + 1, day, cur: open ? top.id : null, wild: !!C.wild };
        if (open) { top.chain = id; top.stage = i; top.chainLen = C.stages.length; }
        if (!C.wild && this.open[top.town] && !this.open[top.town].done.includes('chain:' + k)) this.open[top.town].done.push('chain:' + k);
      }
    }
  }

  offer(key, info, who = null) {
    const def = T[key], g = this.game;
    // townsfolk ask one favour at a time (and questline givers have their next job saved for you)
    const taken = new Set(this.list.filter((q) => q.state === 'offered' || q.state === 'active').map((q) => q.giver));
    const chained = new Set(Object.values(this.prog).filter((P) => !P.ended).map((P) => P.giver));
    const cands = who ? [who] : info.people.filter((n) => def.jobs.includes(n.job) && !taken.has(n.id) && !chained.has(n.id) && !n.post && !n.dead && (!def.female || n.female));
    if (!cands.length) return null;
    const n = cands[(info.town.idx * 7 + key.length + this.list.length * 3) % cands.length];
    const q = { id: `${key}:${n.id}:${this.list.length}`, key, title: def.title, giver: n.id, giverName: n.name, town: info.town.id, state: 'offered', steps: def.steps.map((s) => ({ ...s, have: 0 })), reward: def.reward };
    if (key === 'locket') {
      // somewhere in the nearest woods
      const t = info.town;
      for (let k = 0; k < 200; k++) {
        const a = (k * 2.4) % 6.28, r = t.R + 90 + (k % 7) * 30;
        const x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r;
        if (g.world.forestMask(x, z) > 0.4 && g.world.height(x, z) > 2) { q.spot = { x, z }; break; }
      }
      if (!q.spot) q.spot = { x: t.x + t.R + 120, z: t.z };
      const DIRN = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
      q.where = `to the ${DIRN[Math.round(((Math.atan2(q.spot.z - t.z, q.spot.x - t.x) + 6.283) % 6.283) / 0.785) % 8]} of town`;
    }
    if (key === 'bandits') {
      const t = info.town, camps = g.bandits?.camps || [];
      const c = [...camps].sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))[0];
      if (!c) return null;
      q.camp = c.id; q.campName = c.name; q.spot = { x: c.x, z: c.z };
      const DIRN = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
      q.where = `${(Math.hypot(c.x - t.x, c.z - t.z) / 1000).toFixed(1)} km to the ${DIRN[Math.round(((Math.atan2(c.z - t.z, c.x - t.x) + 6.283) % 6.283) / 0.785) % 8]}`;
      q.steps[0].camp = c.id;
    }
    if (def.dungeon) {
      const d = g.dungeons.list.find((x) => x.id === def.dungeon);
      if (!d) return null;
      const t = info.town;
      const DIRN = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
      q.spot = { x: d.x, z: d.z }; q.dungeon = d.id;
      q.where = `${(Math.hypot(d.x - t.x, d.z - t.z) / 1000).toFixed(1)} km to the ${DIRN[Math.round(((Math.atan2(d.z - t.z, d.x - t.x) + 6.283) % 6.283) / 0.785) % 8]}`;
    }
    if (key === 'letter') {
      const others = g.towns.people.filter((p) => p.town !== info.town.id && p.job !== 'guard' && !p.visitor);
      const to = others[(info.town.idx * 13 + 5 + this.list.length * 11) % others.length];
      q.to = to.id; q.toName = to.name; q.toTown = g.world.towns.find((tt) => tt.id === to.town).name;
      const d = Math.hypot(g.world.towns.find((tt) => tt.id === to.town).x - info.town.x, g.world.towns.find((tt) => tt.id === to.town).z - info.town.z);
      q.reward = { ...def.reward, gold: def.reward.gold + Math.round(d / 60) };
    }
    q.text = def.text(n, q);
    this.list.push(q);
    return q;
  }

  forNpc(n) { return this.list.filter((q) => q.giver === n.id && q.state !== 'done'); }
  deliverTo(n) { return this.list.find((q) => q.key === 'letter' && q.state === 'active' && q.to === n.id); }
  active() { return this.list.filter((q) => q.state === 'active'); }

  accept(q) {
    const g = this.game;
    q.state = 'active';
    if (q.key === 'sales' || q.steps.some((s) => s.type === 'sales')) q.steps.forEach((s) => { if (s.type === 'sales') s.start = g.stats.sales || 0; });
    q.steps.forEach((s) => { if (s.type === 'pray') s.start = this.countPlaces('shrine', 'prayed'); if (s.type === 'dig') s.start = g.stats.maps || 0; });
    if (q.dungeon) {
      const st = g.dungeons.state[q.dungeon] || (g.dungeons.state[q.dungeon] = {});
      st.seen = true;
      // already done the deed before anyone asked
      if ((st.dead || []).some((id) => id.endsWith('B'))) q.steps.forEach((s) => { if (s.type === 'boss') s.have = 1; });
    }
    const lines = this.kit(q);
    if (q.key === 'letter') g.inv.add('letter');
    if (q.key === 'locket' && !g.props.list.some((p) => p.type === 'locket')) {
      const y = g.world.height(q.spot.x, q.spot.z);
      g.props.spawn('locket', q.spot.x, y + 0.05, q.spot.z, 0, { rest: true, data: { quest: q.id } });
    }
    g.ui.toast(`New quest: ${q.title}. It's in your journal (J).`);
    if (g.trackedSet && g.trackedSet.size < 3) g.trackedSet.add(q.id);
    g.audio.chime();
    this.refresh();
    return lines;
  }

  // does the player have a tool of this kind (or, for 'weapon', anything to fight with)?
  hasTool(kind) {
    const ids = Object.keys(this.game.inv.items);
    if (kind === 'weapon') return ids.some((id) => { const k = toolKind(id); return WEAPONS[k] > 0 && k !== 'pickaxe'; });
    return ids.some((id) => toolKind(id) === kind);
  }

  // set the player up for a favour they've just taken on; returns what the giver says as they hand things over
  kit(q) {
    const g = this.game, K = KIT[q.key];
    if (!K || q.kitted) return [];
    q.kitted = true;
    const given = g.stats.kit || (g.stats.kit = {});
    const lines = [];
    const due = (kinds) => (kinds || []).filter((k) => !this.hasTool(k) && !given[k]);
    // spare gear left out in the woods: go and get it
    const cacheTools = K.cache ? due(K.cache.tools || K.tools) : [];
    if (cacheTools.length) {
      const spot = this.cacheSpot(q);
      const items = {};
      for (const k of cacheTools) { items[HAND_ME_DOWN[k][0]] = 1; given[k] = true; }
      const c = g.props.spawn('chest', spot.x, g.world.height(spot.x, spot.z) + 0.05, spot.z, spot.rot, { rest: true, data: { items, cache: q.id } });
      if (c) c.data = { items, cache: q.id };
      q.cache = { x: spot.x, z: spot.z, label: K.cache.step.replace('{who}', q.giverName.split(' ')[0]), where: spot.where };
      q.steps.unshift({ type: 'fetch', have: 0 });
      lines.push(`Got nothing to do it with? ${K.cache.what[0].toUpperCase() + K.cache.what.slice(1)}'s in ${K.cache.place}, ${spot.where}. Go and fetch it; it's yours. I've marked the spot on your map.`);
    }
    lines.push(...this.supply(K, cacheTools));
    return lines;
  }

  // hand over whatever of a kit the player lacks (tools once ever; materials topped up; gold if they're short)
  supply(K, skip = []) {
    const g = this.game, given = g.stats.kit || (g.stats.kit = {}), lines = [];
    for (const k of K.tools || []) {
      if (skip.includes(k) || this.hasTool(k) || given[k]) continue;
      const [id, line] = HAND_ME_DOWN[k];
      given[k] = true;
      g.give(id, 1);
      lines.push(line);
    }
    const mats = Object.entries(K.mats || {}).map(([id, n]) => [id, Math.max(0, n - g.inv.count(id))]).filter(([, n]) => n > 0);
    for (const [id, n] of mats) g.give(id, n);
    if (mats.length) lines.push(K.say || `Take ${mats.map(([id, n]) => plural(ITEMS[id].name, n)).join(' and ')}, to get you started.`);
    if (K.gold && g.gold < 60) {
      g.gold += K.gold; g.audio.coins();
      lines.push(`And here's ${K.gold} gold up front. ${K.tools?.includes('weapon') ? 'Buy a healing draught with it, not ale.' : 'Don\'t spend it all at the tavern.'}`);
      g.ui.toast(`+${K.gold} gold up front`);
    } else if (!mats.length && K.say && !K.tools) lines.push(K.say);
    return lines;
  }

  // somewhere out in the woods near whoever asked
  cacheSpot(q) {
    const g = this.game;
    const giver = g.towns.people.find((p) => p.id === q.giver) || g.places.residents.find((p) => p.id === q.giver);
    const t = g.world.towns.find((tt) => tt.id === q.town) || g.world.towns[0];
    const o = giver?.wild ? { x: giver.x, z: giver.z, R: 10 } : { x: t.x, z: t.z, R: t.R || 40 };
    let best = null;
    for (let k = 0; k < 240 && !best; k++) {
      const a = (k * 2.39 + q.id.length) % 6.283, r = o.R + 70 + (k % 9) * 14;
      const x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r;
      if (g.world.forestMask(x, z) > 0.35 && g.world.height(x, z) > 2 && !g.world.townAt?.(x, z, 0)) best = { x, z };
    }
    if (!best) best = { x: o.x + o.R + 80, z: o.z };
    const DIRN = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
    const ang = Math.atan2(best.z - o.z, best.x - o.x);
    best.where = `${Math.round(Math.hypot(best.x - o.x, best.z - o.z) / 10) * 10} paces to the ${DIRN[Math.round(((ang + 6.283) % 6.283) / 0.785) % 8]}${giver?.wild ? ' of here' : ' of town'}`;
    best.rot = ang;
    return best;
  }

  // still to go and get the gear from the woods?
  fetching(q) { return !!q.cache && q.steps.some((s) => s.type === 'fetch' && !this.stepDone(q, s)); }

  cacheChest(q) { return this.game.props.list.find((p) => p.data?.cache === q.id); }

  // ---------- progress ----------
  event(type, data) {
    for (const q of this.active()) {
      for (const s of q.steps) {
        if (type === 'kill' && s.type === 'kill' && s.kind === data.kind) s.have = Math.min(s.n, s.have + 1);
        if (type === 'make' && s.type === 'make' && s.item === data.item) s.have = Math.min(s.n, s.have + (data.n || 1));
        if (type === 'craft' && s.type === 'craftAt' && s.station === data.station) s.have = Math.min(s.n, s.have + 1);
        if (type === 'clear' && s.type === 'clear' && s.camp === data.camp) s.have = 1;
        if (type === 'boss' && s.type === 'boss' && s.dungeon === data.dungeon) s.have = 1;
      }
    }
    this.refresh();
  }

  stepDone(q, s) {
    const g = this.game;
    switch (s.type) {
      case 'deliver': return this.count(s.item) >= s.n;
      case 'kill': case 'make': case 'craftAt': return s.have >= s.n;
      case 'clear': case 'boss': return s.have >= 1;
      case 'cleared': return g.dungeons.state[s.dungeon]?.cleared !== undefined;
      case 'pray': return this.countPlaces('shrine', 'prayed') - (s.start || 0) >= s.n;
      case 'stones': return this.countPlaces('stone', 'touched') >= s.n;
      case 'dig': return (g.stats.maps || 0) - (s.start || 0) >= s.n;
      case 'sales': return (g.stats.sales || 0) - (s.start || 0) >= s.n;
      case 'find': return g.inv.count(s.item) > 0;
      case 'fetch': { if (s.have) return true; const c = this.cacheChest(q); const done = !c || !Object.values(c.data?.items || {}).some((n) => n > 0); if (done) s.have = 1; return done; }
      case 'carry': return false;
      case 'home': return [...g.building.houses.values()].some((h) => h.owner === 'player') || this.builtHome();
      case 'level': return g.skills.level(s.skill) >= s.n;
      case 'rep': return g.law.repOf(q.town) >= s.n;
      default: return false;
    }
  }

  count(item) {
    const g = this.game;
    if (Array.isArray(item)) return item.reduce((a, k) => a + g.inv.count(k), 0);
    return g.inv.count(item);
  }

  builtHome() {
    const g = this.game;
    let door = 0, roof = 0, wall = 0;
    for (const p of g.building.pieces.values()) if (!p.town) { if (p.type === 'doorway') door++; else if (p.type === 'roof') roof++; else if (['wall', 'window', 'stonewall'].includes(p.type)) wall++; }
    return door && roof >= 2 && wall >= 3;
  }

  countPlaces(type, flag) { const P = this.game.places; return P.list.filter((p) => p.type === type && P.state[p.id]?.[flag] !== undefined).length; }

  // the folk who live out along the roads have favours too; and older saves get the new ones
  assignWild() {
    const g = this.game;
    const have = new Set(this.list.map((q) => q.key + ':' + q.giver));
    for (const n of g.places.residents) {
      const t = g.world.towns.find((tt) => tt.id === n.town) || g.world.towns[0];
      for (const [k, def] of Object.entries(T)) {
        if (!def.wild || !def.jobs.includes(n.job) || have.has(k + ':' + n.id)) continue;
        if (this.list.some((q) => q.key === k && (q.giver === n.id || def.dungeon))) continue;
        this.offer(k, { people: [n], town: t });
      }
    }
    // town favours that came with the wider world: one of each somewhere, if not already about
    const fresh = ['silverblade', 'greyfell', 'grumm', 'smugglers', 'abbot', 'echoes', 'silverdeep', 'pilgrim', 'stones', 'honey', 'cabbages', 'roofs', 'sicktea', 'goldcarp', 'drowned', 'redcap'];
    g.world.towns.forEach((t, ti) => {
      const info = g.towns.byTown.get(t.id);
      for (const k of fresh) {
        if (this.list.some((q) => q.key === k && (q.state !== 'done' || q.town === t.id || T[k].dungeon))) continue;
        if ((ti + k.length) % 3 !== 0 && ti !== 0) continue;
        this.offer(k, info);
      }
    });
  }

  ready(q) { return q.state === 'active' && q.steps.every((s) => this.stepDone(q, s)); }

  progressText(q, s) {
    const g = this.game;
    const name = (it, n) => (Array.isArray(it) ? (it.every((i) => /pie$/.test(i)) ? `${n} pies` : `${n} ${it.map((i) => ITEMS[i].name.toLowerCase()).join(' or ')}`) : plural(ITEMS[it].name, n));
    switch (s.type) {
      case 'deliver': return `Bring ${name(s.item, s.n)} to ${q.giverName} (${Math.min(s.n, this.count(s.item))}/${s.n})`;
      case 'kill': return `Kill ${plural(s.kind, s.n)} (${s.have}/${s.n})`;
      case 'make': return `Make ${name(s.item, s.n)} (${s.have}/${s.n})`;
      case 'craftAt': return `Forge something at an anvil (${s.have}/${s.n})`;
      case 'sales': return `Make ${s.n} sales in your own shop (${Math.min(s.n, (g.stats.sales || 0) - (s.start || 0))}/${s.n})`;
      case 'find': return g.inv.count(s.item) ? `Return the locket to ${q.giverName}` : 'Find the locket in the woods (marked on your map)';
      case 'fetch': return this.stepDone(q, s) ? `Got ${(q.cache?.label || 'the gear').replace(/,? in a chest.*$/, '')}` : `Fetch ${q.cache?.label || 'the gear'} (marked on your map)`;
      case 'carry': return `Take the letter to ${q.toName} in ${q.toTown}`;
      case 'home': return 'Build a house with walls, a door and a roof, or buy one';
      case 'clear': return s.have ? `Return to ${q.giverName}` : `Clear out ${q.campName} (marked on your map)`;
      case 'boss': { const d = g.dungeons.list.find((x) => x.id === s.dungeon); return s.have ? `Return to ${q.giverName}` : `Defeat ${d?.boss?.name || 'what lives'} in ${d?.name} (marked on your map)`; }
      case 'cleared': { const d = g.dungeons.list.find((x) => x.id === s.dungeon); return this.stepDone(q, s) ? `Return to ${q.giverName}` : `Clear out ${d?.name} (marked on your map)`; }
      case 'pray': return `Pray at ${s.n} wayside shrines (${Math.min(s.n, this.countPlaces('shrine', 'prayed') - (s.start || 0))}/${s.n})`;
      case 'stones': return `Touch ${s.n} of the standing stones (${Math.min(s.n, this.countPlaces('stone', 'touched'))}/${s.n})`;
      case 'dig': return `Dig up treasure from a map (${Math.min(s.n, (g.stats.maps || 0) - (s.start || 0))}/${s.n})`;
      case 'level': return `Reach ${SKILLS[s.skill].name} ${s.n} (now ${Math.min(s.n, g.skills.level(s.skill))})`;
      case 'rep': { const t = g.world.towns.find((x) => x.id === q.town); return `Be well thought of in ${t?.name || 'town'} (standing ${Math.max(0, Math.min(s.n, Math.round(g.law.repOf(q.town))))}/${s.n})`; }
      default: return '';
    }
  }

  // turn a finished quest in to its giver (or a letter to its recipient)
  complete(q) {
    const g = this.game;
    for (const s of q.steps) {
      if (s.type === 'deliver') {
        let need = s.n;
        for (const it of Array.isArray(s.item) ? s.item : [s.item]) { const k = Math.min(need, g.inv.count(it)); g.inv.take(it, k); need -= k; }
      }
      if (s.type === 'find') g.inv.take(s.item, 1);
    }
    if (q.key === 'letter') g.inv.take('letter', 1);
    q.state = 'done';
    const r = q.reward;
    const goldR = Math.round((r.gold || 0) * (g.skills.master('speech') ? 7 / 6 : 1));
    g.gold += goldR;
    for (const [k, v] of Object.entries(r.xp || {})) g.skills.add(k, v);
    for (const [k, v] of Object.entries(r.items || {})) g.give(k, v);
    if (r.rep) g.law.addRep(q.town, r.rep);
    const giver = g.towns.people.find((p) => p.id === q.giver) || g.places.residents.find((p) => p.id === q.giver);
    if (giver) g.minds.feel(giver, { anger: -3, fear: -2, trust: 3 }, `The newcomer helped me: ${q.title}.`);
    g.minds.rumor(q.town, 'help', true, 'the help');
    g.stats.quests = (g.stats.quests || 0) + 1;
    g.audio.coins(); g.audio.chime();
    g.ui.toast(`Quest complete: ${q.title}. +${goldR} gold${Object.keys(r.xp || {}).length ? ', ' + Object.entries(r.xp).map(([k, v]) => `+${v} ${SKILLS[k].name}`).join(', ') : ''}`);
    g.goal('quest');
    q.doneDay = g.sky.day;
    // the next job in the questline, tomorrow
    let more = '';
    const P = q.chain && this.prog[q.chain];
    if (P && P.cur === q.id) {
      P.cur = null; P.stage = (q.stage ?? 0) + 1; P.day = g.sky.day + 1;
      const C = CHAINS[P.chain];
      if (P.stage < C.stages.length) {
        const def = T[C.stages[P.stage]];
        const short = Object.entries(def.lvl || {}).filter(([k, v]) => g.skills.level(k) < v);
        more = short.length
          ? `I'll have more for you when you've got your ${short.map(([k, v]) => `${SKILLS[k].name.toLowerCase()} up to ${v}`).join(' and ')}. Keep at it.`
          : pick(['Come and see me tomorrow. I\'ll have something else for you.', 'Good work. Drop by tomorrow; there\'s more where that came from.', 'You\'re getting the hang of this. Come back tomorrow and we\'ll see about the next thing.']);
        setTimeout(() => g.ui.toast(`${C.title}: ${q.giverName.split(' ')[0]} will have more work for you ${short.length ? 'when your ' + short.map(([k, v]) => `${SKILLS[k].name} reaches ${v}`).join(' and ') : 'tomorrow'}.`), 1800);
      } else {
        P.ended = true;
        more = 'That\'s everything I had to teach you. The valley\'s lucky to have you.';
        setTimeout(() => g.ui.toast(`${C.title}: questline complete.`), 1800);
      }
    }
    this.release();
    this.refresh();
    return more;
  }

  // ---------- markers over heads ----------
  markTexture(ch, col) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const x = c.getContext('2d');
    x.font = 'bold 54px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 8; x.strokeStyle = 'rgba(40,25,10,0.9)'; x.strokeText(ch, 32, 34);
    x.fillStyle = col; x.fillText(ch, 32, 34);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.SpriteMaterial({ map: t, depthTest: true, transparent: true });
  }

  refresh() { this.dirty = true; }

  update() {
    const g = this.game;
    // new favours as the days go by (and the moment you're skilled enough for the next job in a questline)
    this.releaseT = (this.releaseT || 0) - 1;
    if (this.releaseT <= 0) { this.releaseT = 180; if (g.playing) this.release(); }
    // a favour for someone who has since died can't be finished
    this.deadT = (this.deadT || 0) - 1;
    if (this.deadT <= 0) {
      this.deadT = 120;
      const who = (id) => g.towns.people.find((p) => p.id === id) || g.places.residents.find((p) => p.id === id);
      for (const q of this.list) {
        if (q.state !== 'active' && q.state !== 'offered') continue;
        const giver = who(q.giver), to = q.to && who(q.to);
        if (giver?.dead || to?.dead) {
          if (q.state === 'active') g.ui.toast(`${q.title}: ${(giver?.dead ? giver : to).name} is dead. It can't be finished now.`);
          q.state = 'failed'; g.trackedSet?.delete(q.id);
          if (q.key === 'letter') g.inv.take('letter', 1);
        }
      }
    }
    if (!this.mats) this.mats = { offer: this.markTexture('!', '#ffd45a'), ready: this.markTexture('?', '#ffd45a'), letter: this.markTexture('✉', '#ffffff'), story: this.markTexture('★', '#ffcc33') };
    for (const n of g.people.active) {
      if (!n.body) continue;
      const qs = this.forNpc(n);
      let kind = null;
      if (qs.some((q) => this.ready(q))) kind = 'ready';
      else if (qs.some((q) => q.state === 'offered')) kind = 'offer';
      else if (this.deliverTo(n)) kind = 'letter';
      else if (g.story?.wants(n)) kind = 'story';
      if (n.down || n.hostile) kind = null;
      if (kind !== n.markKind) {
        if (n.mark) { n.body.grp.remove(n.mark); n.mark = null; }
        if (kind) { n.mark = new THREE.Sprite(this.mats[kind]); n.mark.scale.set(0.45, 0.45, 1); n.mark.position.y = 2.25; n.body.grp.add(n.mark); }
        n.markKind = kind;
      }
      if (n.mark && !n.body.grp.children.includes(n.mark)) { n.markKind = null; n.mark = null; }
    }
  }

  serialize() { return { list: this.list, open: this.open, prog: this.prog }; }
  load(s) {
    if (Array.isArray(s) || !s) { this.list = s || []; this.open = s?.length ? null : {}; this.prog = {}; return; }
    this.list = s.list || []; this.open = s.open || {}; this.prog = s.prog || {};
  }
}
