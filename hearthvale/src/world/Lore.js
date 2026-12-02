// The history of the valley, as its people tell it, and the books they wrote it down in.
//
// Long ago a star fell into the cold valley: the Ember, a coal that never cooled. Aldra the Kindler carried it
// to a meadow by the river and lit the Hearth, and wherever the Hearth's warmth reached, winters softened and
// crops grew. Seven towns were lit from it. The old chieftains of the hills, the Barrow Folk, wanted the Ember
// for themselves; their last king, Morvane the Hollow King, was beaten at Greyfell and sealed with his host
// in the Barrow of Kings under the Kindler's Seal. Three hundred years on, the Hearth in Hearthvale's hall has
// gone cold. The Ember has been stolen.
//
// Every book gives a little experience in a skill the first time you read it, the way a good book does.

export const BOOKS = {
  kindling: { title: 'The Kindling of the Hearth', author: 'Reeve Osric the Elder', color: [0.6, 0.18, 0.12], skill: 'speech', xp: 30, text: [
    'Before the towns, before the roads, the valley was a cold country. Snow lay in the meadows until midsummer and the rivers ran grey with ice. The hill-chieftains, whom we call the Barrow Folk, kept their fires in the earth and their dead in great mounds, and they did not welcome strangers.',
    'In the Year of the Falling Star a light came down over the eastern hills and did not go out. Aldra, a shepherd\'s daughter, walked three days to find it. In a crater of glassy stone lay a coal the size of a fist, red as a heart, warm in the snow. She wrapped it in her cloak and it did not burn her. That coal we call the Ember.',
    'Aldra carried the Ember to the meadow where the two rivers meet and laid it in a ring of stones. From that fire, the Hearth, the warmth spread: the snow drew back, the barley grew, and the people came. From the Hearth were lit the hearths of the Seven Towns, and every hearth in the valley still holds a little of that first fire.',
    'So long as the Hearth burns in the hall, they say, the valley will not freeze. Keep it fed. Keep it close.',
  ] },
  barrowfolk: { title: 'On the Barrow Folk', author: 'Maester Gwyl of Oakhollow', color: [0.25, 0.25, 0.3], skill: 'combat', xp: 35, text: [
    'The Barrow Folk were not monsters, whatever the tavern songs say. They were a proud, hard people who buried their kings with their swords and their gold, and believed the dead kept watch over the living from the mounds.',
    'When the Ember came, their last king, Morvane, called it a theft: fire that fell on his hills belonged to his hills. He came down with his host at midwinter. At Greyfell, below the high passes, Aldra\'s people met him with spears and torches, and Morvane fell.',
    'He was not burned, as was the custom. He was laid in the Barrow of Kings with his whole host around him, and Aldra sealed the door with her own hand: the Kindler\'s Seal. The barrow-wights, the old songs say, do not sleep. They wait.',
    'A word to the young and the foolish: the old mounds in the hills are not treasure-houses. The dead keep what is theirs. Strike hard, strike first, and never fight them in the dark.',
  ] },
  wailing: { title: 'The Wailing at Deepholt', author: 'Gerda Ironside, mine-wife', color: [0.35, 0.3, 0.22], skill: 'mining', xp: 35, text: [
    'Deepholt was the richest iron in the valley. My husband worked the lower galleries thirty years. We had a good house, a pig, a cart.',
    'In the autumn of the long rains the diggers broke through into a passage that was not theirs: dressed stone, old carvings, a cold that came out of it like breath. They said they heard singing down there. The foreman said it was the wind. The foreman went down to look.',
    'That night the whole hill wailed. Men came up with their lamps out and their eyes wide and would not say what they had seen. Nineteen did not come up at all. My husband among them.',
    'They boarded the mouth and left the rails to rust. They say the old passage runs on, deep under the mountains, toward the Barrow of Kings. I say: let it lie. If you must go down, take a good lamp, and do not follow the singing.',
  ] },
  almanac: { title: 'A Herbalist\'s Almanac', author: 'Sister Maud of the Wayside', color: [0.3, 0.5, 0.25], skill: 'alchemy', xp: 45, reveal: [['moss', 'growth'], ['glowcap', 'heal'], ['river_mint', 'burden'], ['nightshade', 'shadow']], text: [
    'Every growing thing carries two virtues, hidden like seeds in a fruit. Taste a leaf and the first virtue will show itself on your tongue; the second you must coax out in the brewing, by pairing it with another herb that shares it.',
    'Hearthmoss heals, but it also quickens growing things: a wash of it on the fields is worth a week of sun. Glowcaps, besides their gift for seeing in the dark, close wounds. River mint will let a tired back carry more.',
    'Nightshade grows where the light does not reach, and those who drink its brew are hard to see. A thief\'s herb. I set it down here only so honest folk may know it.',
    'Three ingredients in one brew make a stronger potion than two, if they share a virtue between them. A practised hand gets more from the same leaves.',
  ] },
  tracks: { title: 'Tracks and Signs', author: 'Hunter Bryn Ashwood', color: [0.45, 0.32, 0.18], skill: 'hunting', xp: 35, text: [
    'Deer graze in the open at dawn and dusk and bolt at the first wrong sound. Come at them from downwind, slowly, crouched. A deer that never sees you is a deer you can reach.',
    'Wolves hunt in threes and fours in the deep woods after dark, and they will not run from one person. Keep your back to a tree and your blade up. A wolf that leaps at a raised guard is a wolf off balance.',
    'Bears keep a patch of forest as their own and will come for anyone who walks into it. Do not run: a bear is faster than you. Strike, step aside, strike again.',
    'They tell of a white wolf in the high woods, bigger than any I have seen, that has taken sheep from three villages. I have seen the tracks. I have never seen the wolf.',
  ] },
  redhand: { title: 'The Red Hand: A Warning', author: 'Captain Hale of the Hearthvale guard', color: [0.55, 0.1, 0.1], skill: 'stealth', xp: 35, text: [
    'Travellers on the valley roads should know the sign of the red hand: a palm print in red paint on a tree or a stone. It marks the country of the Red Hand, a brotherhood of cutthroats founded by Corwin Redhand, once of this very guard, dismissed for theft.',
    'They keep camps in the wild places: tents around a fire, a stash of stolen goods, a chief who takes the largest share. They attack on sight and they follow a long way.',
    'Of late they have been flush with coin: old coin, stamped with faces no one living remembers. Someone is paying them. They speak of a Warden.',
    'If you must deal with them, deal with them at night, from behind, one at a time. A sleeping camp is a camp half beaten.',
  ] },
  hearthtable: { title: 'Hearth and Table', author: 'Mother Ilse of the Brackenford inn', color: [0.75, 0.55, 0.25], skill: 'cooking', xp: 35, text: [
    'A stew wants time and patience: meat, a potato, a carrot, and a pot that never quite stops bubbling. Pies want a hot oven and a light hand with the flour.',
    'Honey cakes are the valley\'s festival bread: flour, an egg, and a spoon of honey from a wild hive. Children will follow you anywhere for one.',
    'A good cook feeds the body and the mood. Nobody stays angry with someone who brings them a pie.',
  ] },
  smithsecret: { title: 'The Smith\'s Secret', author: 'Unsigned', color: [0.3, 0.3, 0.32], skill: 'smithing', xp: 40, text: [
    'Iron wants heat, and patience, and a steady arm. Two ore to the bar in a hot furnace; a bar and a stick make a blade at the anvil, if your hand is good enough.',
    'Silver comes from the deep places, where the old rock is pale. It will not hold an edge, but the dead fear it. A silver-edged blade bites the barrow-wights where iron only scratches.',
    'The secret? There is no secret. Strike a thousand times and the thousandth blow will be a good one.',
  ] },
  horses: { title: 'Of Horses and Their Keeping', author: 'Wenna, stablemistress', color: [0.5, 0.35, 0.2], skill: 'riding', xp: 30, text: [
    'A wild horse wants three things before it will carry you: patience, apples, and to see that you are not afraid of it. Approach slowly. Offer from the hand.',
    'A bought horse knows the saddle already. Whistle and it will come to you if it can hear you. Keep it out of fights: a horse is braver than you think and less armoured than you hope.',
  ] },
  seventowns: { title: 'The Seven Hearths', author: 'Traveller\'s guide, much thumbed', color: [0.2, 0.35, 0.55], skill: 'trading', xp: 30, text: [
    'Hearthvale, the capital, where the Hearth burns in the hall. Market every day, a fine tavern, the reeve\'s seat.',
    'Millbrook for flour, Oakhollow for timber, Brackenford for the best inn on the north road, Fernwick for apples, Saltmarsh for fish and salt, Wolfden for furs and the hard folk of the high woods.',
    'Every town keeps its own hearth lit from the Hearth of Hearthvale. Travellers say you can tell a town\'s mood by its fire: a cold hearth means hard times.',
    'The roads between are good, but watch for the red hand on the trees, and for the shrines along the way: a prayer costs nothing.',
  ] },
  longwinter: { title: 'Songs of the Long Winter', author: 'Collected by the bards of Brackenford', color: [0.75, 0.78, 0.85], skill: 'speech', xp: 25, text: [
    '"The fire went low in the hall of the king, / and the snow came down where the meadows ring, / and the dead in the mound sang under the stone: / give back the coal that was ever our own."',
    '"Then Aldra rose with a torch in her hand / and the barrow-host came over the land; / at Greyfell field in the frozen dawn / the Hollow King fell, and the night was gone."',
    '"Keep the fire, keep the fire, keep the fire high, / for the king in the mound has an open eye."',
  ] },
  stones: { title: 'The Old Stones', author: 'A wandering scholar', color: [0.5, 0.5, 0.45], skill: 'athletics', xp: 30, text: [
    'Seven standing stones stand scattered over the valley, older than the towns, older perhaps than the Barrow Folk. Each is carved with a single sign.',
    'Those who lay a hand on a stone feel something of it settle in them: a little more strength, a surer foot, a keener eye. Those who have touched all seven, it is said, are never quite tired again.',
    'I have found three. I set them down here for whoever comes after: one in the high snows, one by still water, one where the forest is oldest.',
  ] },
  thief: { title: 'A Thief\'s Primer', author: 'Anonymous', color: [0.15, 0.15, 0.15], skill: 'stealth', xp: 45, text: [
    'One: if they did not see you take it, you did not take it. Two: they see in front of them and they hear close by. Three: the dark is your friend, and a lit torch is your enemy.',
    'Four: iron clanks. Wear leather. Five: a purse at a belt is easy, if the belt\'s owner is looking the other way.',
    'Six: a blade from the shadows does the work of three in the open. Seven: never steal from someone who has been kind to you. It is bad luck, and worse manners.',
  ] },
  timber: { title: 'On Building with Timber', author: 'Master Carpenter Odo', color: [0.6, 0.45, 0.25], skill: 'building', xp: 30, text: [
    'Lay a level foundation and the rest follows. Walls on the foundation, a door in the wall, a roof on the walls. Stairs for a second floor if you are ambitious.',
    'A house is not a home until there is a bed in it, a table, and a fire. Build the hearth first.',
  ] },
  fishing: { title: 'Fishing the Still Waters', author: 'Old Tam of Saltmarsh', color: [0.25, 0.45, 0.55], skill: 'fishing', xp: 30, text: [
    'Cast where the water is deep and still. Wait for the float to dip, then strike. Patience catches more fish than skill.',
    'There is a pike in the big lake north of Oakhollow as long as a man is tall. I hooked her once. She took the line, the rod and very nearly me.',
  ] },
  farmyear: { title: 'The Farmer\'s Year', author: 'The Millbrook Grange', color: [0.6, 0.55, 0.2], skill: 'farming', xp: 30, text: [
    'Till, sow, water, wait. Wheat in two days, carrots in two, potatoes in three. Hearthmoss tonic on the field and they come up faster.',
    'Mind whose field you dig in. A farmer will forgive many things, but not a stranger turning over his barley.',
  ] },
  // story documents
  vaneledger: { title: 'Steward Vane\'s Ledger', author: 'Edric Vane', color: [0.35, 0.2, 0.15], quest: true, text: [
    'Paid to the men of the Red Hand: forty barrow-crowns, for the night of the new moon. Paid for the hall door key copied: six crowns. Paid to the lamp-boy to be elsewhere: one crown.',
    'He speaks to me again tonight. Not in words: in warmth, the way the Ember is warm. He says the coal was his, and the cold is his, and that when he wakes the valley will remember who it belongs to.',
    'The Ember is to go to the Deepholt first. The old passage there runs all the way to his door.',
  ] },
  wardenjournal: { title: 'The Warden\'s Journal', author: 'Edric Vane, "the Warden"', color: [0.2, 0.2, 0.25], quest: true, text: [
    'Twenty years I kept the reeve\'s accounts. Twenty years of counting other men\'s coin by the light of other men\'s fires.',
    'Then I found the old passage under Deepholt, and the singing. He is not dead. Morvane is not dead. He lies in the barrow and he dreams, and his dreams are cold, and he showed me the valley as it was before: white, silent, his.',
    'I have the Ember. The Red Hand carried it out of the hall and never knew what it was. I go now to the Barrow of Kings, to lay it at his feet and break the Kindler\'s Seal. The key is with my lieutenant at the mine, in case I do not come back for it.',
    'If you are reading this, whoever you are: turn back. He is waking.',
  ] },
  wardenletter: { title: 'A Sealed Letter', author: 'Signed only "W."', color: [0.88, 0.84, 0.72], quest: true, text: [
    'To the chief of the camp on the east road. Forty crowns, as agreed, for the coal and for your silence. Do not try to sell it: it will not cool, and any smith who sees it will know it.',
    'Bring the coal-bearer\'s share to the Deepholt Mine by the dark of the moon. My man Gorm keeps the lower galleries. The old passage is open.',
    'Burn this. W.',
  ] },
  tides: { title: 'The Drowned Chapel', author: 'Brother Anselm', color: [0.22, 0.35, 0.42], skill: 'speech', xp: 30, text: [
    'Our chapel stood on the headland, where the monks rang the bell to warn the fishing boats off the rocks. Father Cuthwin rang it every night of his life, even after the bell cracked.',
    'In the great storm the sea came over the headland and took the chapel, the bell and the father with it. They say he rang it all the way down.',
    'When the tide is low the roof shows. Fishermen swear they hear the bell in bad weather still, out under the water, and that something walks the flooded nave with a lantern, waiting for boats that never come.',
  ] },
  redcap: { title: 'The Redcap Ledger', author: 'Unsigned', color: [0.55, 0.12, 0.1], skill: 'trading', xp: 25, text: [
    'Received of the Hearthvale road, this month: eleven purses, two horses, a cartload of salt, one silver chalice (sold on). Paid to the lads their share. Paid to the Captain his.',
    'The Captain says Redcap Hold will never be taken: one way in, through the old quarry gallery, and every lad inside knows it. He keeps the best of it in the deep store.',
    'Note: the new lad asked who we pay for the old coin. Captain had him put out on the road with nothing. Nobody asks that.',
  ] },
  skylore: { title: 'Signs in the Sky', author: 'A shepherd of the high pastures', color: [0.45, 0.55, 0.7], skill: 'farming', xp: 30, text: [
    'Mist in the morning burns off by noon. Mist that does not burn off brings rain by nightfall.',
    'Rain is no enemy to a farmer. A wet day brings the crops on faster than any amount of hoeing; plant before the rain if you can smell it coming.',
    'When thunder walks the hills, keep off the tops and away from lone trees. The fish bite best before a storm, and the wolves hunt worst in it.',
  ] },
  angler: { title: 'The Valley Angler', author: 'Wenna Reed', color: [0.3, 0.5, 0.45], skill: 'fishing', xp: 35, text: [
    'Most of what bites is the common grey. But fish the lakes and streams by day and you will take speckled trout, sweeter than any.',
    'Eels feed in the dark. Sit out by the water after sunset with a lantern and patience.',
    'Pike are rare and old and cunning; a skilled hand lands more. And there is the golden carp, that my grandmother swore rises only in the rain. I have seen one. Once. I did not land it.',
  ] },
  lostminer: { title: 'Scrawled Notes', author: 'A lost miner', color: [0.55, 0.5, 0.4], skill: 'mining', xp: 20, text: [
    'Third day. Lamp oil low. The new gallery goes down and down, dressed stone now, not ours. There is writing on the walls. Pictures of a king with a hollow crown.',
    'The singing again. Bram went toward it. I did not.',
    'If anyone finds this: tell Gerda I was sorry about the pig.',
  ] },
};

// the seven standing stones: what each gives, permanently, to whoever touches it
export const STONES = [
  { sign: 'the Hearth', gift: 'health', text: 'A spiral like a flame. Warmth runs up your arm. (+10 health)' },
  { sign: 'the Hare', gift: 'speed', text: 'A running hare. Your legs feel light. (+4% speed)' },
  { sign: 'the Ox', gift: 'carry', text: 'Two horns. Your back straightens. (+10 kg carrying)' },
  { sign: 'the Owl', gift: 'stealth', text: 'Two wide eyes. The shadows seem kinder. (harder to notice)' },
  { sign: 'the Anvil', gift: 'damage', text: 'A hammer on an anvil. Your grip tightens. (+5% damage)' },
  { sign: 'the River', gift: 'stamina', text: 'Three wavy lines. Your breath comes easy. (stamina recovers faster)' },
  { sign: 'the Star', gift: 'xp', text: 'A star with a tail of fire, the Ember falling. Your mind clears. (+5% experience)' },
];

// prayers at the wayside shrines: a blessing for a day
export const SHRINES = [
  { name: 'Shrine of Aldra', blessing: 'regen', text: 'A worn stone figure of a woman holding a fire in her cupped hands. Fresh flowers at her feet.', effect: 'Aldra\'s warmth: wounds slowly mend' },
  { name: 'Shrine of the Wanderer', blessing: 'swift', text: 'A cairn with a staff carved on its face, and a dish of copper coins left by travellers.', effect: 'The Wanderer\'s stride: you move a little faster' },
  { name: 'Shrine of the Smith', blessing: 'strength', text: 'A small anvil of black stone, polished by a thousand hands.', effect: 'The Smith\'s arm: your blows land harder' },
  { name: 'Shrine of the Hearth-Mother', blessing: 'fortune', text: 'A stone hearth with a little bowl of ash. Someone has kept a candle burning.', effect: 'The Hearth-Mother\'s favour: better prices' },
  { name: 'Shrine of the Watchers', blessing: 'shadow', text: 'Two hooded stone figures facing away from each other, one toward the hills, one toward the towns.', effect: 'The Watchers\' cloak: you are harder to notice' },
];

// the caves, mines and barrows, with what people say about them
export const DUNGEONS = [
  { id: 'deepholt', kind: 'mine', name: 'Deepholt Mine', legend: 'The richest iron in the valley, abandoned after the Wailing. The Red Hand use it now.', foes: 'bandit', boss: { name: 'Gorm the Lieutenant', job: 'chief', hp: 220, dmg: 18, drops: ['barrow_key', 'book_wardenjournal'] }, size: 9, story: true },
  { id: 'barrow', kind: 'crypt', name: 'Barrow of Kings', legend: 'Where Morvane the Hollow King was sealed with his host. Nobody goes near it.', foes: 'undead', boss: { name: 'Morvane, the Hollow King', job: 'barrow_king', hp: 420, dmg: 24, drops: ['ember'] }, miniboss: { name: 'Edric Vane, the Warden', job: 'warden', hp: 200, dmg: 16, drops: ['book_vaneledger'] }, size: 12, story: true, locked: 'barrow_key' },
  { id: 'webs', kind: 'cave', name: 'Hollow of Webs', legend: 'A cave where goats go in and do not come out. The webs at the mouth are as thick as rope.', foes: 'spider', boss: { name: 'The Old Mother', job: 'spider_queen', hp: 260, dmg: 20, drops: ['spider_silk', 'cave_pearl'] }, size: 7 },
  { id: 'greyfell', kind: 'crypt', name: 'Greyfell Cairn', legend: 'A war-grave from the battle of Greyfell. The dead here fell on the wrong side.', foes: 'undead', boss: { name: 'Thane Hrothgar', job: 'wight_lord', hp: 240, dmg: 18, drops: ['silver_sword'] }, size: 8 },
  { id: 'smugglers', kind: 'cave', name: 'Smugglers\' Grotto', legend: 'Salt and stolen goods came through here once. The smugglers never left.', foes: 'bandit', boss: { name: 'Salty Wenna', job: 'chief', hp: 180, dmg: 15, drops: ['treasure_map'] }, size: 7 },
  { id: 'trollden', kind: 'cave', name: 'Grumm\'s Hole', legend: 'Shepherds tell of a great shape that comes out at night and carries off sheep, and once a cart.', foes: 'spider', boss: { name: 'Old Grumm', job: 'troll', hp: 380, dmg: 26, drops: ['troll_tusk', 'cave_pearl'] }, size: 6 },
  { id: 'silverdeep', kind: 'mine', name: 'Silverdeep', legend: 'A silver mine worked out generations ago. Some say not all the way out.', foes: 'undead', boss: null, size: 8 },
  { id: 'echoes', kind: 'cave', name: 'Cave of Echoes', legend: 'Shout your name at the mouth and the cave says it back, a little wrong.', foes: 'spider', boss: null, size: 6 },
  { id: 'monkscrypt', kind: 'crypt', name: 'The Monks\' Undercroft', legend: 'Beneath a ruined chapel. The brothers were buried with their books.', foes: 'undead', boss: { name: 'The Abbot', job: 'wight_lord', hp: 200, dmg: 16, drops: ['book_almanac', 'amethyst'] }, size: 7 },
  { id: 'wolfcave', kind: 'cave', name: 'The White Wolf\'s Den', legend: 'High in the woods. Bones at the entrance, and big tracks.', foes: 'wolfpack', boss: { name: 'The White Wolf', job: 'white_wolf', hp: 260, dmg: 22, drops: ['white_pelt'] }, size: 5 },
  // a later pair, placed after everything else so older valleys keep their shape
  { id: 'drowned', kind: 'crypt', late: true, name: 'The Drowned Chapel', legend: 'A headland chapel the sea took in a great storm. Fishermen still hear its bell in bad weather.', foes: 'undead', boss: { name: 'Father Cuthwin, the Drowned', job: 'wight_lord', hp: 250, dmg: 18, drops: ['book_tides', 'cave_pearl', 'silver_amulet'] }, size: 7 },
  { id: 'redcap', kind: 'mine', late: true, name: 'Redcap Hold', legend: 'An old quarry gallery the Red Hand made their stronghold. One way in.', foes: 'bandit', boss: { name: 'Captain Redcap', job: 'chief', hp: 280, dmg: 19, drops: ['book_redcap', 'treasure_map', 'scale_mail'] }, size: 8 },
];

export const PLACES_LORE = {
  hermit: 'Old Brannoc has lived at the crossroads longer than anyone can remember. He knew Reeve Osric\'s grandfather.',
  hunter: 'The hunters of the high woods trade pelts for salt and news, and keep a tally of every wolf they kill.',
  fisher: 'A hut on stilts by the water, nets hung to dry, and a smell of smoke and fish.',
  inn: 'A waystation on the long road: hot food, a bed, and gossip from both directions.',
  ruin: 'A watchtower from the Barrow wars, roofless now. Travellers shelter in it, and some leave things behind.',
  farmstead: 'An abandoned farm. The door hangs open and the hearth is cold.',
};
