// Everyone has a life. Built the same way every time from who they are (so nothing needs saving): how old they
// are, where they were born, who they live with (the real people in their house: husband, wife, brother, the
// children), the parents they came from, how they came to their trade and what they make of it, what keeps them
// up at night, what they hope for, what they like, the people they get on with and the ones they don't, a
// secret they'd only tell a friend, and the thing that happened that they still talk about. Conversation (with
// Claude writing the replies, or the scripted answers when it can't) draws on this.
import { identityOf } from '../build/Identity.js';
import { RNG } from '../core/math.js';

export const FEMALE = new Set(['Ada', 'Cora', 'Edda', 'Greta', 'Ida', 'Lena', 'Mabel', 'Rosa', 'Tilda', 'Vera', 'Yara', 'Bess', 'Dora', 'Fay', 'Hattie', 'Isolde', 'Kate', 'Maud', 'Nell', 'Peg', 'Sybil', 'Una', 'Wren', 'Agnes', 'Della', 'Hilde', 'Wenna', 'Agathe', 'Marigold', 'Edith', 'Joan', 'Alys', 'Matilda', 'Gwen', 'Elsa']);
export const MALE = new Set(['Bram', 'Dunstan', 'Finn', 'Hugh', 'Ned', 'Osric', 'Silas', 'Ulric', 'Wat', 'Alder', 'Cedric', 'Elric', 'Gil', 'Jasper', 'Lorne', 'Oswin', 'Walt', 'Basil', 'Jory', 'Hob', 'Roger', 'Godric', 'Aldous', 'Piers', 'Tobias']);
// is this first name a woman's or a man's? (null: could be either)
export function genderOf(name) {
  const f = String(name || '').split(' ')[0];
  return FEMALE.has(f) ? true : MALE.has(f) ? false : null;
}

const WOMEN = ['Agnes', 'Edith', 'Joan', 'Alys', 'Matilda', 'Gwen', 'Elsa', 'Hilde', 'Marigold', 'Wenna', 'Bess', 'Nell', 'Mabel', 'Ida'];
const MEN = ['Hob', 'Roger', 'Godric', 'Aldous', 'Piers', 'Tobias', 'Walt', 'Osric', 'Ned', 'Gil', 'Hugh', 'Silas'];
const FAR = ['the salt marshes in the south', 'over the eastern mountains', 'a fishing village up the coast, days from here', 'the city of Varn, across the water', 'the sheep country in the north', 'a mining town in the west that isn\'t there any more'];
const SPOTS = ['the bench by the well, of an evening', 'the corner by the tavern fire', 'the bridge at sundown', 'the old oak behind the hall', 'the edge of the barley when the wind gets in it', 'the hill above town, where you can see the sea on a clear day', 'my own doorstep with a pipe'];
const DRINKS = ['ale', 'cider', 'mead', 'a cup of wine when I can afford it', 'plain well water, and I\'m not ashamed of it'];
const FOODS = ['a good mutton stew', 'apple pie, still warm', 'smoked fish', 'fresh bread and butter', 'roast pork with crackling', 'honey cakes', 'mushroom soup', 'fish pie'];
const PASTIMES = ['dice at the tavern', 'fishing the lake on a rest day', 'whittling', 'singing, badly', 'walking out to the shrines', 'a bit of gossip by the well', 'telling stories to the little ones', 'arm-wrestling the smith (and losing)', 'keeping bees', 'listening to the minstrels when they come through'];
const DISLIKES = ['the tax the reeve takes at midsummer', 'wolves', 'rain on market day', 'people who don\'t say good morning', 'the smell from the tanner\'s', 'bandits, and anyone who trades with them', 'turnips', 'being rushed', 'young folk who think they know everything', 'the dark since the Hearth went out'];
const EVENTS = [
  'the hard winter when the well froze solid and we melted snow for six weeks',
  'the year the river burst and took the old bridge with it',
  'the night wolves came right into town and took the baker\'s dog',
  'the fire at the mill, when the whole town passed buckets till dawn',
  'the summer the barrow lights were seen up in the hills, and nobody went out after dark',
  'the fair where a juggler from the south set his own beard alight',
  'the year of the great harvest, when there wasn\'t barn room for all the wheat',
  'the fever that went round when I was small; I lost a brother to it',
];
const WORRIES = {
  any: ['the Hearth going cold. My grandmother said the winters came back hard the last time it went out', 'the wolves. They\'re bolder every week, and nobody can tell me why', 'money. There\'s never enough of it by the end of the month', 'my roof. It leaks over the bed and I\'ve no planks to fix it', 'my mother\'s cough. She won\'t see the herbalist, stubborn old thing', 'bandits on the roads. My cousin was robbed on the way to market', 'the prices. Bread costs what a whole loaf and a jug of ale cost when I was young'],
  farmer: ['the harvest. Too much rain and the wheat rots in the field', 'blight in the potatoes; I\'ve seen it on the next farm over', 'the boars tearing up my rows'],
  woodcutter: ['my back. Thirty years of swinging an axe and it\'s starting to tell me about it', 'the deep woods. I hear things out there I didn\'t used to'],
  fisher: ['the catch. The nets come up lighter every season', 'the weather. My father went out in a squall once and didn\'t come back'],
  smith: ['iron. The ore from the hills has been poor lately, all slag', 'my eyes. You stare into a forge long enough and it takes its due'],
  baker: ['flour. The miller\'s put his price up again', 'getting up before the sun every day of my life. I\'m tired'],
  innkeeper: ['trade. Fewer travellers on the roads since the bandits got bold', 'the cellar. Something\'s been at the barrels and I\'m not sure it\'s rats'],
  guard: ['the barrows. The lads joke about the lights in the hills but nobody volunteers for the night watch', 'how few of us there are. Two hundred souls and a handful of guards'],
  herbalist: ['glowcaps. I can\'t find enough, and half my remedies need them', 'the fever season coming on'],
  shopkeeper: ['debts. Half the town buys on credit and pays when it pleases them'],
  reeve: ['the Hearth, and what people will say if it stays cold', 'the town\'s accounts. The tax comes due and the chest is light'],
  vendor: ['the weather on market days', 'the new stall that opened across the square, cutting my prices'],
  stablemaster: ['the horses. One of the mares is lame and I can\'t find why'],
  carpenter: ['timber. Good oak is getting hard to find close by'],
  labourer: ['finding work. Some weeks there\'s plenty, some weeks nothing'],
  master: ['the apprentices. Half of them want the title without the years', 'the College roof. It leaks over the library and nobody will pay to mend it'],
  priest: ['the pilgrims. Fewer every year, and the alms box with them', 'the old shrine-bell. It cracked in the frost and I can\'t afford the founder'],
};
const HOPES = {
  any: ['to see the sea from the deck of a proper ship, just once', 'to put enough by that I needn\'t work through the winter', 'to see the Hearth lit again before I\'m old', 'to have a little house of my own, with a garden', 'to go to the great fair in the south one year', 'to learn my letters properly', 'to make my parents proud, wherever they are now'],
  farmer: ['a second field, down by the stream, if old {neighbour} ever sells', 'a plough horse of my own'],
  woodcutter: ['to build a cabin up by the lake when I\'m too old for the axe'],
  fisher: ['a bigger boat. Mine\'s more patch than plank'],
  smith: ['to forge a blade worth a song. Just one'],
  baker: ['to win the bread prize at the summer fair. I came second three years running'],
  innkeeper: ['to put rooms upstairs for proper travellers, with feather beds'],
  guard: ['to make sergeant before my knees go'],
  herbalist: ['to find the old monks\' herbal they say was buried with them'],
  vendor: ['a shop with a roof on it, instead of a stall in the rain'],
  labourer: ['to learn a trade, a proper one. Carpentry, maybe'],
  master: ['to write it all down, every trick of the trade, before I forget it', 'one apprentice who\'s better than me. Just one'],
  priest: ['to see the chapel full again, the way it was when I was a boy', 'a new bell, cast in the College forge'],
  child: ['to be a knight', 'to have a puppy', 'to see a dragon (they\'re real, Pip said so)'],
};
const JOB_STORY = {
  farmer: ['My family\'s worked the same fields for four generations.', 'I came to it late; I was a labourer till I married into the land.', 'My father left me the farm and a lot of debts. The farm\'s paid off now.'],
  woodcutter: ['My uncle taught me the axe when I was twelve.', 'I took to the woods after my first wife died; the quiet suits me.'],
  fisher: ['My father fished, and his father. The water\'s in the blood.', 'I tried farming once. The fish are easier to please.'],
  smith: ['I apprenticed seven years under old {mentor} before I got my own anvil.', 'My father was smith here before me, and his father before that.'],
  baker: ['My mother baked for this town for thirty years. I took over her ovens.', 'I came here as a kitchen girl at the tavern and learned the dough there.'],
  innkeeper: ['I won this place in a dice game, if you\'ll believe it. Twenty years ago now.', 'My husband\'s family built the tavern. I run it.'],
  server: ['I needed the work, and the tips aren\'t bad when the harvest\'s in.', 'I\'m saving up. I won\'t pour ale for ever.'],
  guard: ['I joined the watch when I was sixteen. Seemed better than the fields.', 'My father was a guard, and his brother. Nobody asked me what I wanted.'],
  herbalist: ['My grandmother taught me every herb in the valley before I could read.', 'I learned from the monks, before the chapel was abandoned.'],
  shopkeeper: ['I started with a barrow and a few pots. Now look at it: a roof and everything.', 'Bought the store off the widow who had it before. Still paying her.'],
  carpenter: ['I built my first chair at ten. It fell over, but I built it.', 'Apprenticed in {town}, came back home when my master died.'],
  reeve: ['The town chose me, heaven knows why. Twelve years of keeping records and settling quarrels.', 'My father was reeve. I said I never would be. Well.'],
  vendor: ['My mother had this stall before me, and the same pitch by the well.', 'I grow most of it myself and sell the rest for neighbours.'],
  stablemaster: ['Horses have always made more sense to me than people.', 'I came up as a groom for a lord\'s stables down south.'],
  labourer: ['I go where the work is. Digging, carrying, roofing.', 'I lost my farm in a bad year. Now I work other people\'s.'],
  master: ['Forty years at my trade, and the College asked me to teach it. I said yes before they\'d finished asking.', 'I was the worst apprentice my master ever had. That\'s why I\'m patient with mine.'],
  priest: ['I came to the chapel as a novice at fourteen and never left.', 'I was a soldier once. I\'ve seen enough to want to mend things now.'],
  townsfolk: ['I keep the house and do whatever needs doing.', 'A bit of everything: spinning, mending, minding other folks\' children.'],
};
const LIKES_JOB = { farmer: 'the smell of turned earth in spring', woodcutter: 'the woods first thing, before anyone else is up', fisher: 'the lake at dawn, flat as glass', smith: 'the ring of the hammer when the iron\'s just right', baker: 'the town waking up to the smell of my bread', innkeeper: 'a full room and a good song', guard: 'knowing everyone sleeps easier because I\'m up', herbalist: 'knowing every plant in the valley by name', vendor: 'the chatter of market day', carpenter: 'a joint that fits without a nail', reeve: 'a quarrel settled fair', shopkeeper: 'a full shelf and a fair price', labourer: 'a day\'s pay at the end of a day\'s work', stablemaster: 'a horse that trusts me', master: 'the moment an apprentice finally gets it', priest: 'the bell at evensong', server: 'the regulars; they\'re like family', townsfolk: 'a quiet evening and a full pot' };
const GRIPES_JOB = { farmer: 'the weather never asks you first', woodcutter: 'splinters and the cold', fisher: 'the stink never washes out', smith: 'the burns', baker: 'the hours', innkeeper: 'drunks who don\'t pay', guard: 'the night watch', herbalist: 'people who wait till they\'re dying to come to me', vendor: 'haggling over a ha\'penny', carpenter: 'customers who change their minds after I\'ve cut the wood', reeve: 'everyone thinks it\'s my fault', shopkeeper: 'credit', labourer: 'my back', stablemaster: 'the muck', master: 'pupils who think they know it all already', priest: 'the cold in the chapel in winter', server: 'hands that wander', townsfolk: 'the washing' };
const SECRETS = ['I owe the shopkeeper more than I\'ll ever pay', 'I\'ve been sweet on {crush} for years and never said a word', 'I\'m terrified of the dark. Always have been', 'I can\'t read. I just pretend to', 'I once saw a light up at the barrows myself, and ran all the way home', 'I took a coin from the shrine box once, when I was hungry. I\'ve put back ten since', 'I wanted to be a minstrel. I still sing when nobody\'s about', 'I don\'t believe in the Hollow King at all. Bedtime stories', 'I keep a bit of silver buried under the hearthstone, in case'];
const OPINIONS = {
  friend: ['{name}? A good soul. We\'ve known each other since we were small.', '{name}\'s the best friend I have. Would give you the shirt off their back.', 'I\'d trust {name} with my life. Have done, once.'],
  rival: ['{name}? Don\'t get me started. Thinks they\'re better than the rest of us.', 'We don\'t speak, {name} and I. It\'s about a fence. And a goat.', '{name} cheated me once and I haven\'t forgotten.'],
  crush: ['{name}? Oh. Well. {pron} has a lovely laugh. Why do you ask?', '{name}... is very nice. That\'s all I\'m saying.'],
  owes: ['{name} still owes me three silver from last winter.', '{name}? Borrows, never returns. Ask about my good ladder.'],
  admire: ['{name} works harder than anyone in this town.', 'I\'ve a lot of time for {name}. Says little, does a lot.'],
  wary: ['{name} keeps to themselves. Too much, if you ask me.', 'Something not right about {name}. Out at all hours.'],
};
const TOWN_KNOWN = ['its fleeces', 'its apples', 'the best ale this side of the mountains', 'its timber', 'its fishing', 'the market', 'its stubborn people', 'the old well, which they say never runs dry'];
const TOWN_EVENT = ['the founding, when three brothers came down from the hills with nothing but an axe each', 'the great fire forty years back that took half the main street', 'the year the old reeve ran off with the tax chest', 'when a wise woman lived in the woods and cured anything for a song', 'the time the Red Hand tried to take the town and the miller held the bridge with a pitchfork'];

const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const first = (name) => String(name || '').split(' ')[0];
const last = (name) => String(name || '').split(' ').slice(1).join(' ');

export class Lives {
  constructor(game) { this.game = game; this.cache = new Map(); this.towns = new Map(); }

  // the town's own story, the same for everyone in it
  townLore(t) {
    if (this.towns.has(t.id)) return this.towns.get(t.id);
    const r = new RNG(hashStr('town' + t.id + t.name));
    const w = this.game.world;
    let coast = false, hills = false;
    for (let k = 0; k < 8; k++) { const a = k * 0.785, h = w.height(t.x + Math.cos(a) * 350, t.z + Math.sin(a) * 350); if (h < 0) coast = true; if (h > 55) hills = true; }
    let known = coast ? 'its fishing' : hills ? r.pick(['its sheep', 'the iron in the hills', 'its timber']) : r.pick(TOWN_KNOWN);
    const L = { known, event: r.pick(TOWN_EVENT), coast, hills };
    // what the town really is (a fortress, the College's town, a port...) is what it's known for
    const id = identityOf(this.game, t.id);
    if (id) { known = id.known; L.known = known; L.what = id.title; }
    this.towns.set(t.id, L);
    return L;
  }

  of(n) {
    if (!n) return null;
    const hit = this.cache.get(n.id);
    if (hit) return hit;
    const g = this.game, r = new RNG(hashStr(n.id + '|' + n.name));
    const t = g.world.towns.find((tt) => tt.id === n.town) || g.world.towns[0];
    const others = g.world.towns.filter((o) => o !== t);
    const age = n.age === 'child' ? r.int(6, 10) : n.age === 'old' ? r.int(62, 81) : r.int(21, 52);
    const born = n.traveller ? r.pick(FAR) : r.next() < 0.6 ? 'here' : r.next() < 0.7 ? r.pick(others)?.name || 'down the valley' : r.pick(FAR);
    const yearsHere = born === 'here' ? age : Math.max(1, Math.min(age - 14, r.int(2, 30)));
    // the household: the real people under the same roof
    const house = n.wild ? g.places.residents.filter((p) => p.place === n.place && p !== n) : n.home && n.home.residents ? n.home.residents.filter((p) => p !== n) : [];
    const kin = [];
    let spouse = null;
    const sameName = (p) => last(p.name) === last(n.name);
    let mum = false, dad = false;
    for (const p of house) {
      if (p.job === 'child') { kin.push({ rel: n.age === 'child' ? (sameName(p) ? (p.female ? 'sister' : 'brother') : (p.female ? 'cousin' : 'cousin')) : sameName(p) ? (p.female ? 'daughter' : 'son') : (p.female ? 'niece' : 'nephew'), p }); continue; }
      if (n.age === 'child') {
        // the parent is the grown-up whose name they carry; the rest are aunts and uncles (or lodgers)
        if (sameName(p) && p.female && !mum) { mum = true; kin.push({ rel: 'mother', p }); continue; }
        if (sameName(p) && !p.female && !dad) { dad = true; kin.push({ rel: 'father', p }); continue; }
        kin.push({ rel: p.female ? 'aunt' : 'uncle', p }); continue;
      }
      if (n.job === 'guard' && p.job === 'guard') continue;
      if (n.shop && p.shop === n.shop && p.job !== n.job) { kin.push({ rel: n.job === 'server' ? 'employer' : 'help', p }); continue; }
      if (!spouse && p.female !== n.female && p.job !== 'guard') { spouse = p; kin.push({ rel: p.female ? 'wife' : 'husband', p }); continue; }
      kin.push({ rel: sameName(p) ? (p.female ? 'sister' : 'brother') : p.female === n.female ? 'friend' : 'lodger', p });
    }
    // and the ones who aren't here
    const absent = [];
    if (!spouse && n.age !== 'child' && age > 30 && r.next() < 0.45) absent.push(n.female ? `I was married once. My husband ${r.pick(MEN)} died ${r.pick(['of a fever', 'in a fall from a roof', 'in the hard winter', 'at sea'])} ${r.int(2, 15)} years ago` : `I was married once. My wife ${r.pick(WOMEN)} died ${r.pick(['in childbirth', 'of a fever', 'in the hard winter'])} ${r.int(2, 15)} years ago`);
    const mother = r.pick(WOMEN), father = r.pick(MEN);
    const parents = n.age === 'old' ? `My parents, ${father} and ${mother}, are long in the churchyard.` : r.pick([
      `My mother ${mother} is still alive, sharp as a tack, living with my aunt in ${r.pick(others)?.name || 'the next village'}.`,
      `My father ${father} ${n.job === 'fisher' ? 'was lost at sea' : r.pick(['died in the hard winter', 'still works at seventy and won\'t be told', 'was a guard here in his day'])}; my mother ${mother} ${r.pick(['keeps his house', 'passed when I was small', 'remarried a tanner'])}.`,
      `I never knew my father. My mother, ${mother}, raised me on her own, and I don\'t know how she did it.`,
    ]);
    if (r.next() < 0.35 && n.age !== 'child') { const sis = r.next() < 0.5; absent.push(`I've a ${sis ? 'sister' : 'brother'}, ${r.pick(sis ? WOMEN : MEN)}, who ${r.pick(['went off to be a soldier and writes once a year', 'married into a family in the south', 'went to sea; we haven\'t heard in years', 'runs a farm over the hills'])}`); }
    // people in town they have opinions about
    const townsfolk = (g.towns.byTown.get(t.id)?.people || []).filter((p) => p !== n && p.job !== 'child' && !house.includes(p));
    const views = [];
    const kinds = ['friend', 'rival', 'admire', 'owes', 'wary', 'crush'];
    for (let k = 0; k < Math.min(3, townsfolk.length); k++) {
      const p = townsfolk[r.int(0, townsfolk.length - 1)];
      if (views.some((v) => v.p === p)) continue;
      let kind = r.pick(kinds);
      if (kind === 'crush' && (spouse || p.female === n.female || n.age === 'child' || p.age === 'old')) kind = 'friend';
      views.push({ p, kind });
    }
    const crush = views.find((v) => v.kind === 'crush')?.p;
    const worry = r.next() < 0.55 && WORRIES[n.job] ? r.pick(WORRIES[n.job]) : r.pick(WORRIES.any);
    const hopePool = n.age === 'child' ? HOPES.child : [...(HOPES[n.job] || []), ...HOPES.any];
    const neighbour = townsfolk[0] ? first(townsfolk[0].name) : 'the miller';
    const L = {
      age, born, yearsHere, kin, spouse, absent, parents, views, crush,
      jobStory: (JOB_STORY[n.job] ? r.pick(JOB_STORY[n.job].filter((x) => born === 'here' || !/\b(here|this town|four generations|same fields|same pitch|before me)\b/.test(x)).concat(born === 'here' ? [] : [`I learned my trade in ${born}, and brought it here.`])) : '').replace('{mentor}', r.pick(MEN)).replace('{town}', r.pick(others)?.name || 'the city'),
      jobLike: LIKES_JOB[n.job] || 'a job done right', jobGripe: GRIPES_JOB[n.job] || 'the hours',
      worry, hope: r.pick(hopePool).replace('{neighbour}', neighbour),
      food: r.pick(FOODS), drink: r.pick(DRINKS), pastime: r.pick(PASTIMES.filter((x) => !(n.job === 'smith' && /smith/.test(x)) && !(n.job === 'fisher' && /fishing/.test(x)))), dislike: r.pick(DISLIKES), spot: r.pick(SPOTS),
      secret: r.pick(SECRETS).replace('{crush}', crush ? first(crush.name) : 'someone in town'),
      event: r.pick(EVENTS), believer: r.next() < 0.6,
      town: this.townLore(t),
    };
    this.cache.set(n.id, L);
    return L;
  }

  // how they'd describe someone they know
  viewOf(n, p) {
    const L = this.of(n);
    const v = L.views.find((x) => x.p === p);
    const r = new RNG(hashStr(n.id + p.id));
    const fill = (s) => s.replaceAll('{name}', first(p.name)).replace('{pron}', p.female ? 'She' : 'He');
    if (v) return fill(r.pick(OPINIONS[v.kind]));
    const k = L.kin.find((x) => x.p === p);
    if (k) return `${first(p.name)}? That's my ${k.rel}${k.rel === 'lodger' ? '. Pays on time, mostly' : ''}.`;
    const J = { farmer: 'farms out past the houses', woodcutter: 'cuts wood out in the forest', fisher: 'fishes', smith: 'keeps the forge', baker: 'bakes our bread', innkeeper: 'runs the tavern', server: 'serves at the tavern', guard: 'is one of the guards', herbalist: 'keeps the apothecary', shopkeeper: 'keeps the store', carpenter: 'is our carpenter', reeve: 'is the reeve', vendor: 'has a stall at the market', labourer: 'takes work where it comes', stablemaster: 'keeps the stables', master: 'teaches at the College', priest: 'keeps the chapel', child: 'is one of the little ones', townsfolk: 'lives down the street' }[p.job] || 'lives here';
    return `${first(p.name)}? ${p.female ? 'She' : 'He'} ${J}. ${r.pick(['Decent enough.', 'I don\'t know them well.', 'Nods good morning, that\'s about all.', 'Keeps to their own business, which I respect.'])}`;
  }

  // a short paragraph for Claude to play the part from
  sheet(n) {
    const L = this.of(n);
    if (!L) return '';
    const fam = L.kin.length ? L.kin.map((k) => `${k.rel} ${k.p.name}${k.p.job === 'child' ? ` (a child)` : k.p.job && k.rel !== 'son' && k.rel !== 'daughter' ? ` (${k.p.job})` : ''}`).join(', ') : 'nobody';
    return `Your life (draw on it; invent small consistent details if asked something it doesn't cover):
- You are ${L.age}. Born ${L.born === 'here' ? 'here in town' : `in ${L.born}`}${L.born === 'here' ? '' : `; you've lived here ${L.yearsHere} years`}.
- You live with: ${fam}.${L.absent.length ? ` Also: ${L.absent.join('; ')}.` : ''} ${L.parents}
- Your work: ${L.jobStory} You love ${L.jobLike}; you could do without ${L.jobGripe}.
- On your mind lately: ${L.worry}. You hope ${L.hope}.
- You like ${L.food}, ${L.drink}, and ${L.pastime}. Your favourite place is ${L.spot}. You can't stand ${L.dislike}.
- People you know: ${L.views.map((v) => `${v.p.name} the ${v.p.job} (${v.kind === 'crush' ? 'you are secretly sweet on them' : v.kind})`).join('; ') || 'everyone a little'}.
- You still talk about ${L.event}. Your town is known for ${L.town.known}; people tell of ${L.town.event}.
- You ${L.believer ? 'believe the old tales of the Barrow Folk and the Hollow King' : 'think the barrow stories are nonsense told to frighten children'}.
- A secret you'd only tell a real friend: ${L.secret}.`;
  }
}
