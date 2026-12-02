// What makes each town itself. Hearthvale is the old capital; two of the far towns are walled frontier fortresses
// that only let you in with good reason (or the right coin); one keeps the College of the Trades, where masters
// teach for a fee; the rest are a fishing port, a mining town, a timber town, a cathedral town, a market town or a
// farming village, chosen by where they sit. Each has its own look (plaster, timber and roofs), its own trade
// (what's cheap there), its own landmarks and its own story. All worked out from the map, so nothing is saved.

export const IDENTITIES = {
  capital: { title: 'old capital', style: 'tile', blurb: 'Seat of the Hearth and the valley\'s oldest town. Red tile roofs, a broad square, and the hall where the Hearth burns.', known: 'the Hearth in its hall, and being the oldest town in the valley' },
  fortress: { title: 'frontier fortress', style: 'slate', walled: true, blurb: 'A walled border town. Grey stone, slate roofs, and a gate warden who asks your business before the portcullis goes up.', known: 'its walls, and its gate wardens, who let nobody in without good reason', cheap: 'iron', dear: 'vegetables' },
  college: { title: 'college town', style: 'whitewash', college: true, blurb: 'Home of the College of the Trades, where the valley\'s masters teach smithing, carpentry, cooking, alchemy, building and trade, for a fee.', known: 'the College of the Trades, and its masters', cheap: 'timber' },
  port: { title: 'fishing port', style: 'blue', blurb: 'Whitewashed cottages and blue-grey roofs above the water, a jetty, and boats drawn up on the shingle.', known: 'its fishing fleet', cheap: 'fish', dear: 'timber' },
  mining: { title: 'mining town', style: 'slate', blurb: 'Dark stone and slate below the hills. Ore carts by the road and the smell of the smelter.', known: 'the iron in the hills', cheap: 'iron', dear: 'meat' },
  timber: { title: 'timber town', style: 'plankhouse', blurb: 'Plank-built houses at the edge of the great woods, log stacks at every turn.', known: 'its timber and its woodcutters', cheap: 'timber', dear: 'grain and bread' },
  holy: { title: 'cathedral town', style: 'whitewash', blurb: 'Pilgrims come to its chapel and the shrine-bell in the square. Quieter than most, and cleaner.', known: 'its chapel, and the pilgrims', cheap: 'herbs', dear: 'ale and cider' },
  market: { title: 'market town', style: 'ochre', blurb: 'Ochre plaster, a crowded square of stalls, and traders from every road in the valley.', known: 'its market, the busiest in the valley', cheap: 'hides and leather' },
  farming: { title: 'farming village', style: 'ochre', blurb: 'Thatch and warm plaster among the fields. Haystacks, scarecrows and plenty of hens.', known: 'its harvests', cheap: 'vegetables', dear: 'iron' },
};

// how each kind of town builds: plaster and timber for the walls, and what goes on the roof. `ground` is the ground
// floor, where a town builds it in stone.
export const PALETTE = {
  capital: { wall: 'tile', roof: 'tile' },
  fortress: { wall: 'grey', roof: 'slate', ground: 'stone' },
  college: { wall: 'whitewash', roof: 'tile' },
  port: { wall: 'blue', roof: 'blue' },
  mining: { wall: 'soot', roof: 'slate', ground: 'stone' },
  timber: { wall: 'plank', roof: 'shingle' },
  holy: { wall: 'whitewash', roof: 'slate' },
  market: { wall: 'ochre', roof: 'tile' },
  farming: { wall: 'ochre', roof: 'timber' },
};

// the name for it, fitted to the size of the place
export function titleOf(id, t) {
  const small = t && (t.kind === 'village' || t.kind === 'hamlet');
  const word = t ? t.label.toLowerCase() : 'town';
  switch (id) {
    case 'mining': return `mining ${word}`;
    case 'timber': return `timber ${word}`;
    case 'holy': return small ? `pilgrim ${word}` : 'cathedral town';
    case 'market': return `market ${word}`;
    case 'farming': return `farming ${word}`;
    case 'port': return small ? `fishing ${word}` : 'fishing port';
    default: return IDENTITIES[id]?.title || word;
  }
}


// decide every town's identity (the same answer every time for the same valley)
export function assignIdentities(world) {
  const T = world.towns, cap = T[0], out = new Map();
  if (!cap) return out;
  out.set(cap.id, 'capital');
  const d = (t) => Math.hypot(t.x - cap.x, t.z - cap.z);
  const big = T.filter((t) => t !== cap && (t.kind === 'town' || t.kind === 'city') && t.arms.length >= 3);
  // the two big towns furthest out guard the borders
  const forts = [...big].sort((a, b) => d(b) - d(a)).slice(0, Math.min(2, Math.max(1, big.length - 1)));
  for (const t of forts) out.set(t.id, 'fortress');
  // the nearest other big town keeps the College
  const college = big.filter((t) => !forts.includes(t)).sort((a, b) => d(a) - d(b))[0] || T.find((t) => t !== cap && !out.has(t.id));
  if (college) out.set(college.id, 'college');
  // the rest by what's around them: the most coastal become ports, the hilliest mine, the most wooded cut timber
  // (no more than two of each, so the valley stays varied), and the others take what the valley still lacks
  const rest = T.filter((t) => !out.has(t.id)).map((t) => {
    let coast = 0, hills = 0, forest = 0;
    for (let k = 0; k < 12; k++) {
      const a = k * Math.PI / 6;
      for (const r of [180, 320]) {
        const x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r, h = world.height(x, z);
        if (h < 0) coast++;
        if (h > 55) hills++;
        if (world.forestMask(x, z) > 0.5) forest++;
      }
    }
    return { t, coast, hills, forest };
  });
  const take = (id, key, min, n) => {
    rest.filter((r) => !out.has(r.t.id) && r[key] >= min).sort((a, b) => b[key] - a[key] || a.t.idx - b.t.idx).slice(0, n).forEach((r) => out.set(r.t.id, id));
  };
  take('port', 'coast', 3, 2);
  take('mining', 'hills', 6, 2);
  take('timber', 'forest', 9, 2);
  const spare = ['holy', 'market', 'farming', 'farming', 'market', 'holy'];
  let k = 0;
  for (const r of rest) if (!out.has(r.t.id)) out.set(r.t.id, spare[k++ % spare.length]);
  return out;
}

export function identityOf(game, townId) {
  const id = game.towns?.identity?.get(townId);
  if (!id) return null;
  const t = game.world.towns.find((x) => x.id === townId);
  return { id, ...IDENTITIES[id], title: titleOf(id, t) };
}
