// Hand-authored layout of the kingdom of Eldmoor.
// Coordinates are metres. +x = east, +z = south (so north is -z). The world is WORLD_SIZE square, centred on 0,0.
// The terrain generator shapes itself around these features (mountain ranges, the lake, the river, flattened town sites),
// and auto-places smaller sites (watchtowers, caves, camps, ruins...) on suitable ground.

export const WORLD_SIZE = 6144;
export const HALF = WORLD_SIZE / 2;
export const CELL = 4; // heightmap resolution in metres
export const SEA_LEVEL = 0;
export const SEED = 1337;

// Major settlements. r = radius of the flattened, built-up area.
export const SETTLEMENTS = [
  { id: 'aldenford', name: 'Aldenford', type: 'town', x: 150, z: 250, r: 135, houses: 46, walls: true, desc: 'A river town and market at the heart of the realm.' },
  { id: 'ravenhold', name: 'Ravenhold Castle', type: 'castle', x: 560, z: -170, r: 75, desc: 'Seat of the Jarl, high above the Aldwater.' },
  { id: 'gullhaven', name: 'Gullhaven', type: 'port', x: -600, z: 2010, r: 115, houses: 32, desc: 'A salt-stained fishing port on the southern sea.' },
  { id: 'brackenridge', name: 'Brackenridge', type: 'village', x: -1720, z: 700, r: 95, houses: 20, desc: 'Shepherds and stonecutters in the western downs.' },
  { id: 'thornwick', name: 'Thornwick', type: 'village', x: 1700, z: 900, r: 90, houses: 18, desc: 'Woodcutters living in the shadow of the old forest.' },
  { id: 'frostholm', name: 'Frostholm', type: 'village', x: -380, z: -1840, r: 85, houses: 16, desc: 'A hardy mountain hold beneath the Frostfangs.' },
  { id: 'millbrook', name: 'Millbrook', type: 'hamlet', x: -260, z: 1120, r: 60, houses: 8, windmill: true, desc: 'Fields of barley and a creaking windmill.' },
  { id: 'ashby', name: 'Ashby', type: 'hamlet', x: 930, z: 1480, r: 60, houses: 8, windmill: true, desc: 'A quiet farming hamlet.' },
  { id: 'oakhollow', name: 'Oakhollow', type: 'hamlet', x: -930, z: -700, r: 55, houses: 7, desc: 'Charcoal burners in a wooded hollow.' },
  { id: 'highcairn', name: 'Highcairn', type: 'hamlet', x: 760, z: -1150, r: 50, houses: 6, desc: 'A lonely hamlet on the road to the high passes.' },
  { id: 'saltcliff', name: 'Saltcliff', type: 'hamlet', x: 2120, z: 360, r: 55, houses: 7, desc: 'Cliff-top crofts above the eastern sea.' },
];

// Roads between settlements (by id). The router finds a natural path across the terrain.
export const ROAD_LINKS = [
  ['aldenford', 'ravenhold'],
  ['aldenford', 'millbrook'],
  ['millbrook', 'gullhaven'],
  ['aldenford', 'oakhollow'],
  ['oakhollow', 'frostholm'],
  ['aldenford', 'brackenridge'],
  ['aldenford', 'ashby'],
  ['ashby', 'thornwick'],
  ['thornwick', 'saltcliff'],
  ['ravenhold', 'highcairn'],
  ['gullhaven', 'brackenridge'],
  ['highcairn', 'frostholm'],
];

export const LAKE = { id: 'mirrormere', name: 'Mirrormere', x: -1080, z: 240, r: 330, level: 14 };

// The Aldwater runs from the Frostfangs in the north, through Aldenford, to the southern sea.
export const RIVER = {
  id: 'aldwater', name: 'The Aldwater',
  ctrl: [
    { x: 330, z: -2350 }, { x: 160, z: -1700 }, { x: 330, z: -1050 }, { x: 240, z: -500 },
    { x: 115, z: 120 }, { x: 110, z: 380 }, { x: -40, z: 820 }, { x: 80, z: 1380 },
    { x: -80, z: 1850 }, { x: -230, z: 2350 }, { x: -260, z: 2900 },
  ],
};

// Mountain ranges and hills. Each shapes a 0..1 mask that ridged noise is multiplied by.
export const RANGES = [
  { name: 'The Frostfangs', kind: 'band', axis: 'z', from: -1450, to: -2350, height: 920 }, // northern wall
  { name: 'The Westwall', kind: 'band', axis: 'x', from: -1950, to: -2650, height: 820 },   // western wall
  { name: 'Greyspire Massif', kind: 'blob', x: 1380, z: -620, r: 700, height: 620 },
  { name: 'Wolfback Ridge', kind: 'ridge', ax: -2000, az: -950, bx: -1250, bz: -1350, r: 330, height: 330 },
  { name: 'Bracken Downs', kind: 'blob', x: -1900, z: 1500, r: 650, height: 150 },
  { name: 'Eastfell', kind: 'ridge', ax: 2150, az: -1400, bx: 2400, bz: -300, r: 320, height: 300 },
  { name: 'Cairn Hills', kind: 'blob', x: 1100, z: 2050, r: 420, height: 120 },
];

// Hills raised deliberately (e.g. for the castle) — added before flattening.
export const BUMPS = [
  { x: 560, z: -170, r: 230, height: 55 },
];

export const PEAK_NAMES = ['Greyspire', 'The Old Tooth', 'Hrothgar\'s Crown', 'Mount Ysolde'];

export const NAME_POOLS = {
  watchtower: ['Ravenwatch Tower', 'Old Sentinel', 'Hawkspire', 'Greywatch', 'Kingsight Tower', 'Northwatch', 'Dunmore Tower', 'Eastwatch', 'Stormwatch', 'Highguard Post'],
  camp: ['Cutthroat Camp', 'Redfang Hideout', 'Wolfshead Camp', 'Blackbriar Outpost', 'Mudwater Camp', 'Hollow Pine Outpost', 'Crowfoot Camp', 'Grimmock Outpost'],
  cave: ['Bleakrock Cave', 'Wyrmhole', 'Shadowmaw Cavern', 'Drip Hollow', 'Bonechill Grotto', 'Glimmerdeep', 'Howling Cave', 'Mossgut Cave', 'Ironvein Mine'],
  ruins: ['Ruins of Caer Dun', 'Fallen Abbey', 'Old Hallow Keep', 'Broken Crown Ruins', 'Ruins of Elsmere', 'Sunken Chapel'],
  stones: ['The Nine Maidens', 'Moonstones', 'The Grey Ring', 'Whispering Stones'],
  shrine: ['Shrine of the Mother', 'Wayshrine of Saint Odo', 'Shrine of the Traveller', 'Hearth Shrine', 'Shrine of the Hunt'],
  farm: ['Haywood Farm', 'Brindle Farm', 'Coldwell Farm', 'Fennick Farmstead', 'Larkspur Farm', 'Oxley Farm', 'Pellham Farm', 'Barrow Croft'],
};

export const AUTO_COUNTS = { watchtower: 9, camp: 7, cave: 8, ruins: 6, stones: 4, shrine: 5, farm: 8 };

// Location type presentation (map + compass)
export const LOCATION_STYLE = {
  town: { icon: '♜', label: 'Town', discoverR: 190 },
  castle: { icon: '♛', label: 'Castle', discoverR: 140 },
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
