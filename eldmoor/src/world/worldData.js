// Hand-authored layout of the kingdom of Eldmoor.
// Coordinates are metres. +x = east, +z = south (so north is -z). The world is WORLD_SIZE square, centred on 0,0.
// The terrain generator shapes itself around these features (mountain ranges, the lake, the river, flattened town sites),
// and auto-places smaller sites (watchtowers, caves, camps, ruins...) on suitable ground.

export const WORLD_SIZE = 6144;
export const HALF = WORLD_SIZE / 2;
export const CELL = 4; // heightmap resolution in metres
export const SEA_LEVEL = 0;
export const SEED = 1337;

// Major settlements. r = radius inside the town wall. walls: stone curtain wall with gatehouses.
// lord: the castle or hall at the rear of the town.
export const SETTLEMENTS = [
  { id: 'aldenford', name: 'Aldenford', type: 'town', x: 340, z: 290, r: 180, walls: true, lord: { kind: 'castle', name: 'Ravenhold Castle' }, desc: 'The river town and market at the heart of the realm, ruled from Ravenhold Castle.' },
  { id: 'gullhaven', name: 'Gullhaven', type: 'port', x: -600, z: 2000, r: 135, walls: true, lord: { kind: 'castle', name: 'Gullhaven Keep' }, desc: 'A salt-stained fishing port on the southern sea.' },
  { id: 'brackenridge', name: 'Brackenridge', type: 'village', x: -1720, z: 700, r: 105, walls: true, lord: { kind: 'hall', name: 'Bracken Hall' }, desc: 'Shepherds and stonecutters below the Brackenfells.' },
  { id: 'thornwick', name: 'Thornwick', type: 'village', x: 1790, z: 900, r: 100, walls: true, lord: { kind: 'hall', name: 'Thornwick Hall' }, desc: 'Woodcutters living in the shadow of the old forest.' },
  { id: 'frostholm', name: 'Frostholm', type: 'village', x: -380, z: -1640, r: 95, walls: true, lord: { kind: 'hall', name: 'Frostholm Longhall' }, desc: 'A hardy hold between the Greyspine and the Frostfangs.' },
  { id: 'millbrook', name: 'Millbrook', type: 'hamlet', x: -260, z: 1120, r: 70, windmill: true, desc: 'Fields of barley and a creaking windmill.' },
  { id: 'ashby', name: 'Ashby', type: 'hamlet', x: 880, z: 1480, r: 70, windmill: true, desc: 'A quiet farming hamlet.' },
  { id: 'oakhollow', name: 'Oakhollow', type: 'hamlet', x: -930, z: -640, r: 65, desc: 'Charcoal burners in a wooded hollow.' },
  { id: 'highcairn', name: 'Highcairn', type: 'hamlet', x: 900, z: -1580, r: 60, desc: 'A lonely hamlet in the high valley beyond the Greyspine.' },
  { id: 'saltcliff', name: 'Saltcliff', type: 'hamlet', x: 2150, z: 360, r: 65, desc: 'Cliff-top crofts above the eastern sea.' },
];

// Roads between settlements (by id). The router finds a natural path across the terrain and over passes.
export const ROAD_LINKS = [
  ['aldenford', 'millbrook'],
  ['millbrook', 'gullhaven'],
  ['aldenford', 'oakhollow'],
  ['oakhollow', 'frostholm'],
  ['aldenford', 'brackenridge'],
  ['aldenford', 'ashby'],
  ['ashby', 'thornwick'],
  ['thornwick', 'saltcliff'],
  ['aldenford', 'highcairn'],
  ['gullhaven', 'brackenridge'],
  ['highcairn', 'frostholm'],
];

export const LAKE = { id: 'mirrormere', name: 'Mirrormere', x: -1080, z: 240, r: 330, level: 14 };

// The Aldwater runs from the Frostfangs in the north, cuts a gorge through the Greyspine,
// passes the walls of Aldenford and reaches the southern sea.
export const RIVER = {
  id: 'aldwater', name: 'The Aldwater',
  ctrl: [
    { x: 330, z: -2350 }, { x: 180, z: -1750 }, { x: 260, z: -1250 }, { x: 240, z: -700 },
    { x: 130, z: -150 }, { x: 105, z: 290 }, { x: 60, z: 760 }, { x: 80, z: 1380 },
    { x: -80, z: 1850 }, { x: -230, z: 2350 }, { x: -260, z: 2900 },
  ],
};

// Mountain ranges. 'band' = the walls at the map edge; 'chain' = a ridge line running through the land,
// each point with its own crest height (h) and half-width (r). Low points are passes the roads use.
export const RANGES = [
  { name: 'The Frostfangs', kind: 'band', axis: 'z', from: -1800, to: -2550, height: 920 },
  { name: 'The Westwall', kind: 'band', axis: 'x', from: -2150, to: -2700, height: 820 },
  {
    name: 'The Greyspine', kind: 'chain', pts: [
      { x: -2200, z: -1050, h: 520, r: 380 }, { x: -1600, z: -980, h: 600, r: 420 }, { x: -1050, z: -1120, h: 460, r: 360 },
      { x: -560, z: -1180, h: 110, r: 260 }, { x: -120, z: -1060, h: 500, r: 360 }, { x: 240, z: -1000, h: 260, r: 280 },
      { x: 640, z: -1060, h: 540, r: 380 }, { x: 1080, z: -980, h: 640, r: 430 }, { x: 1480, z: -820, h: 700, r: 460 },
      { x: 1900, z: -700, h: 520, r: 380 }, { x: 2300, z: -560, h: 340, r: 320 },
    ],
  },
  {
    name: 'The Dragonback', kind: 'chain', pts: [
      { x: 1400, z: -450, h: 560, r: 380 }, { x: 1260, z: 80, h: 480, r: 380 }, { x: 1180, z: 560, h: 380, r: 330 },
      { x: 1270, z: 1050, h: 120, r: 260 }, { x: 1420, z: 1480, h: 430, r: 340 }, { x: 1520, z: 1950, h: 300, r: 300 },
    ],
  },
  {
    name: 'The Brackenfells', kind: 'chain', pts: [
      { x: -2500, z: 1300, h: 460, r: 380 }, { x: -1950, z: 1520, h: 520, r: 400 }, { x: -1450, z: 1680, h: 380, r: 340 },
      { x: -1060, z: 1560, h: 110, r: 240 }, { x: -760, z: 1360, h: 260, r: 250 },
    ],
  },
  { name: 'Cairn Hills', kind: 'blob', x: 700, z: 2150, r: 420, height: 120 },
];

export const BUMPS = [];

export const PEAK_NAMES = ['Greyspire', 'The Old Tooth', 'Hrothgar\'s Crown', 'Mount Ysolde', 'Dragon\'s Brow', 'Fellhorn', 'Stormcrag'];

export const NAME_POOLS = {
  watchtower: ['Ravenwatch Tower', 'Pass Watch', 'Old Sentinel', 'Hawkspire', 'Greywatch', 'Kingsight Tower', 'Northwatch', 'Dunmore Tower', 'Eastwatch', 'Stormwatch', 'Highguard Post'],
  camp: ['Cutthroat Camp', 'Redfang Hideout', 'Wolfshead Camp', 'Blackbriar Outpost', 'Mudwater Camp', 'Hollow Pine Outpost', 'Crowfoot Camp', 'Grimmock Outpost', 'Highrock Lair', 'Ashen Pass Camp'],
  cave: ['Bleakrock Cave', 'Wyrmhole', 'Shadowmaw Cavern', 'Drip Hollow', 'Bonechill Grotto', 'Glimmerdeep', 'Howling Cave', 'Mossgut Cave', 'Ironvein Mine', 'Ravensgate Grotto', 'Old Delve Mine', 'Whisperfall Cave'],
  ruins: ['Ruins of Caer Dun', 'Fallen Abbey', 'Old Hallow Keep', 'Broken Crown Ruins', 'Ruins of Elsmere', 'Sunken Chapel', 'Watcher\'s Ruin', 'Skyhold Ruins'],
  stones: ['The Nine Maidens', 'Moonstones', 'The Grey Ring', 'Whispering Stones'],
  shrine: ['Shrine of the Mother', 'Wayshrine of Saint Odo', 'Shrine of the Traveller', 'Hearth Shrine', 'Shrine of the Hunt', 'Shrine of the Mountain'],
  farm: ['Haywood Farm', 'Brindle Farm', 'Coldwell Farm', 'Fennick Farmstead', 'Larkspur Farm', 'Oxley Farm', 'Pellham Farm', 'Barrow Croft'],
};

export const AUTO_COUNTS = { watchtower: 10, camp: 10, cave: 12, ruins: 8, stones: 4, shrine: 6, farm: 8 };

// Location type presentation (map + compass)
export const LOCATION_STYLE = {
  town: { icon: '♜', label: 'Town', discoverR: 190 },
  castle: { icon: '♛', label: 'Castle', discoverR: 70 },
  port: { icon: '⚓', label: 'Port', discoverR: 170 },
  village: { icon: '⌂', label: 'Village', discoverR: 140 },
  hamlet: { icon: '⌂', label: 'Hamlet', discoverR: 110 },
  farm: { icon: '✿', label: 'Farm', discoverR: 70 },
  watchtower: { icon: '♖', label: 'Watchtower', discoverR: 70 },
  camp: { icon: '⚔', label: 'Outpost', discoverR: 70 },
  cave: { icon: '◗', label: 'Cave', discoverR: 45 },
  ruins: { icon: '☗', label: 'Ruins', discoverR: 70 },
  stones: { icon: '⁂', label: 'Standing Stones', discoverR: 55 },
  shrine: { icon: '✚', label: 'Shrine', discoverR: 35 },
  peak: { icon: '▲', label: 'Peak', discoverR: 120 },
  lake: { icon: '≈', label: 'Lake', discoverR: 380 },
};
