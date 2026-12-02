// Quests from townsfolk. People with a favour to ask have a "!" over their heads; talk to them to hear it.
// Each quest has steps (bring something, hunt something, build or make something, carry a letter) and
// pays in gold, experience and goodwill. New favours turn up as you finish old ones.
import * as THREE from 'three';
import { ITEMS, toolKind } from '../items/Items.js';
import { SKILLS } from './Skills.js';
import { WEAPONS } from './Combat.js';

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
  silverblade: { title: 'A Blade for the Dead', jobs: ['smith'],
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
};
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
  }

  // hand out the first favours: a different set in each town
  assign() {
    if (this.list.length) return;
    const g = this.game;
    g.world.towns.forEach((t, ti) => {
      const info = g.towns.byTown.get(t.id);
      const keys = ti === 0 ? ['firewood', 'home', 'apprentice', 'flour', 'business', 'locket', 'wolves', 'feast', 'glowcaps', 'bandits', 'letter'] : Object.keys(T).filter((k, i) => !T[k].wild && !T[k].dungeon && ((i + ti * 3) % 4 === 0 || k === 'letter'));
      for (const k of keys) this.offer(k, info);
    });
  }

  offer(key, info) {
    const def = T[key], g = this.game;
    // townsfolk ask one favour at a time; folk out on the roads see fewer people and save up a few
    const taken = def.wild ? new Set(this.list.filter((q) => q.state !== 'done' && q.key === key).map((q) => q.giver)) : new Set(this.list.filter((q) => q.state !== 'done').map((q) => q.giver));
    const cands = info.people.filter((n) => def.jobs.includes(n.job) && !taken.has(n.id) && (!def.old || n.age === 'old' || true) && (!def.female || n.female));
    if (!cands.length) return null;
    const n = cands[(info.town.idx * 7 + key.length) % cands.length];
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
      const to = others[(info.town.idx * 13 + 5) % others.length];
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
    const name = (it, n) => (Array.isArray(it) ? `${n} pies` : plural(ITEMS[it].name, n));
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
    // somebody else in town will have something new
    const info = g.towns.byTown.get(q.town);
    const next = Object.keys(T).filter((k) => !T[k].wild && !this.list.some((x) => x.key === k && x.town === q.town && x.state !== 'done') && !(T[k].dungeon && this.list.some((x) => x.key === k)));
    if (q.giver.startsWith('wild_')) this.assignWild();
    else if (next.length) this.offer(next[(g.sky.day + this.list.length) % next.length], info);
    this.refresh();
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

  serialize() { return this.list; }
  load(s) { this.list = s || []; }
}
