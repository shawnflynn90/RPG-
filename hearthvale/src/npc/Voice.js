// Memory of conversations, and an answer for anything. Every person keeps what passed between you: what you
// told them about yourself (your name, where you're from, what you do, what you like), what you asked them
// about, and the last things said. Next time they greet you by name, pick up where you left off, and don't
// tell you their life story twice. And when you ask them something no set answer covers ("can you swim?",
// "do you like cats?", "have you ever seen the sea?", "why is the sky blue?") they still answer, as themselves:
// from their own tastes, their trade, what they've seen and the way they talk.
import { ITEMS } from '../items/Items.js';

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const pickH = (arr, key) => arr[hash(key) % arr.length];
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const STOP = new Set('a an the of to in on at for with about from by is are was were be been am do does did have has had can could will would should shall may might must you your yours yourself me my i we our us it its this that these those there here what where when why how who whom which whose ever really just very much many any some and or but if so not no yes ok okay please tell think know like'.split(' '));

// what people in the valley know and feel about things, by subject
const TOPICS = [
  { k: 'sea', re: /\b(sea|ocean|ships?|boats?|sail|sailing|waves|tide|coast|beach|shore)\b/, fact: 'The sea\'s all round the valley. Nobody sails far; the currents are cruel past the headlands.', love: 'I could watch it for hours.', hate: 'Took too many good folk. I keep away from it.', jobs: { fisher: 2 } },
  { k: 'wolves', re: /\b(wolf|wolves|wolfs)\b/, fact: 'They hunt the deep woods after dark, and they\'re bolder since the Hearth went out.', love: 'Handsome beasts, from a distance.', hate: 'Took my neighbour\'s ewes. I\'d see the lot of them skinned.' },
  { k: 'bears', re: /\b(bears?)\b/, fact: 'Bears keep to the deep forest. Leave them be and they mostly leave you be.', love: 'Grand creatures.', hate: 'One chased my uncle up a tree for a whole night.' },
  { k: 'bandits', re: /\b(bandits?|red hand|robbers?|thieves|outlaws?)\b/, fact: 'The Red Hand. They camp off the roads and rob anyone on them.', love: 'Some of them were honest folk once, poor devils.', hate: 'Hang the lot, I say.' },
  { k: 'dead', re: /\b(ghosts?|dead|undead|skeletons?|spirits?|haunted|barrows?|hollow king|morvane|graves?)\b/, fact: 'The barrow kings are buried up in the hills with their dead. Folk see lights up there some nights.', love: 'The old dead deserve their rest, that\'s all.', hate: 'Don\'t talk of them after dark. Please.', belief: true },
  { k: 'hearth', re: /\b(hearth|ember|aldra|kindler|fire in the hall)\b/, fact: 'The Hearth in Hearthvale\'s hall was lit from the Ember three hundred years ago. Every fire in the valley came from it. Now it\'s cold.', love: 'It\'s the heart of us. I want it lit again.', hate: 'Old superstition. A fire\'s a fire.' },
  { k: 'magic', re: /\b(magic|witch(es|craft)?|wizards?|spells?|curses?|sorcery|enchant\w*)\b/, fact: 'There\'s no magic here but what the herbalist brews. Though the old stones are strange.', love: 'I\'d like to believe in it.', hate: 'Witchcraft\'s a sin and a nonsense both.' },
  { k: 'dragons', re: /\b(dragons?|giants?|monsters?|trolls?|mermaids?|fairies|faeries|elves|unicorns?)\b/, fact: 'Old Grumm the troll is real enough, they say. Dragons are for children\'s stories.', love: 'I\'d give a year\'s wages to see one.', hate: 'I\'ve enough to fear without inventing more.' },
  { k: 'gods', re: /\b(gods?|pray|prayers?|shrines?|church|chapel|monks?|faith|heaven|holy)\b/, fact: 'There are wayside shrines along the roads. Folk leave a coin and say a word for safe travels.', love: 'I say my prayers every night. Can\'t hurt.', hate: 'I\'ll pray when the shrines start answering.' },
  { k: 'love', re: /\b(love|romance|sweetheart|marry|marriage|wedding|kiss|courting|crush)\b/, fact: 'Most here marry young, and stay put.', love: 'Love\'s the only thing worth the trouble.', hate: 'Love! A good way to lose your wits and your savings.' },
  { k: 'death', re: /\b(death|dying|die|died|funeral|afterlife)\b/, fact: 'We bury our own in the churchyard behind the hall.', love: 'It comes for us all. No sense fearing it.', hate: 'I don\'t like to think on it.' },
  { k: 'money', re: /\b(money|gold|coins?|rich|poor|wealth|silver|debt|tax|taxes)\b/, fact: 'Gold comes and goes. Mostly goes, at the end of the month.', love: 'A full purse makes a merry heart.', hate: 'Money spoils people. I\'ve seen it.' },
  { k: 'war', re: /\b(war|wars|soldiers?|armies|army|battle|fighting|fight|swords?|knights?)\b/, fact: 'No war in the valley in living memory, thank the stars. The barrow kings were the last.', love: 'There\'s honour in a good fight.', hate: 'War\'s just young men dying for old men\'s quarrels.' },
  { k: 'music', re: /\b(music|songs?|sing|singing|dance|dancing|minstrels?|fiddle|lute|harp)\b/, fact: 'The minstrels come through in summer. The tavern has a fiddle for anyone brave.', love: 'Nothing like a song at the end of a long day.', hate: 'Caterwauling, most of it.' },
  { k: 'books', re: /\b(books?|read|reading|write|writing|letters|scholars?|learning|school)\b/, fact: 'Not many here can read. The reeve can, and the herbalist.', love: 'I wish I had more time for books.', hate: 'Never needed letters to plough a field.' },
  { k: 'travel', re: /\b(travel|travell?ing|journey|adventure|explore|exploring|abroad|far away|the world)\b/, fact: 'Most folk here never go further than the next town.', love: 'I\'d see the whole world if I could.', hate: 'Everything I need is right here.' },
  { k: 'sickness', re: /\b(sick|sickness|ill|illness|fever|plague|cough|healer|medicine|disease|hurt|wound)\b/, fact: 'The herbalist has something for most things. For the rest, rest and broth.', love: 'Broth and a warm bed, that\'s my cure.', hate: 'I\'ve buried too many to fevers.' },
  { k: 'children', re: /\b(children|kids?|babies|baby|little ones)\b/, fact: 'Plenty of little ones about the streets, getting under everyone\'s feet.', love: 'They keep a town young.', hate: 'Noisy little beggars.' },
  { k: 'night', re: /\b(night|dark|darkness|stars?|moon)\b/, fact: 'Nights are darker since the Hearth went out, or so folk say.', love: 'I like a clear night full of stars.', hate: 'Nothing good walks about after dark.' },
  { k: 'dreams', re: /\b(dreams?|dreamt|dreamed|nightmares?|sleep|sleeping)\b/, fact: 'My grandmother said dreams were the dead talking.', love: 'I dream of the sea, mostly.', hate: 'I don\'t sleep well these days.' },
  { k: 'fishing', re: /\b(fishing|fish|trout|eels?|pike|carp|golden carp|angling|nets?)\b/, fact: 'Grey fish most days. Trout in the lakes by day, eels after dark, and a pike if you\'re lucky. They say the golden carp only rises in the rain.', love: 'Nothing like a quiet hour with a rod.', hate: 'Sitting for hours to catch nothing? Not for me.', jobs: { fisher: 2 } },
  { k: 'bees', re: /\b(bees?|honey|hives?|beekeepers?|wax|mead)\b/, fact: 'There are bee farms along the roads now. The beekeepers say you have to tell the bees all your news, or they leave.', love: 'Honey on bread. What more do you want?', hate: 'Got stung on the eyelid once. Never again.' },
  { k: 'farming', re: /\b(farming|farm|crops?|harvest|plough|plow|fields?|cabbages?|onions?|planting)\b/, fact: 'Wheat and carrots take two days, potatoes and cabbages three, onions two. Rain brings them on faster.', love: 'There\'s honest work in a field.', hate: 'Bent double in the mud all day? I\'ll leave it to the farmers.', jobs: { farmer: 2 } },
  { k: 'crier', re: /\b(crier|town crier|announcements?|bell in the square)\b/, fact: 'The crier rings his bell in the square mid-morning and again after noon. Prices, weather, who\'s been up to what.', love: 'Best way to hear the news, the crier.', hate: 'Shouting at decent folk at that hour.' },
  { k: 'weather', re: /\b(weather|rain|raining|snow|snowing|storm|storms|sun|sunny|wind|cold|hot|warm|winter|summer|spring|autumn|seasons?)\b/, fact: 'The winters have been creeping in earlier.', love: 'I like a crisp morning, frost on the grass.', hate: 'Rain, rain, and more rain.' },
  { k: 'animals', re: /\b(dogs?|cats?|horses?|sheep|cows?|pigs?|chickens?|hens?|goats?|birds?|pets?|animals?|deer|rabbits?|boars?)\b/, fact: 'Every house has its hens, and most a dog.', love: 'I\'ve always had a soft spot for animals.', hate: 'Animals are for working or eating, not cooing over.' },
  { k: 'food', re: /\b(food|eat|eating|bread|cheese|meat|stew|pie|cook|cooking|dinner|supper|breakfast|lunch|apples?|soup|fish)\b/, fact: 'The tavern does a fair stew, and the baker\'s bread is the best in the valley.', love: 'I do love my food.', hate: 'I eat to live, not the other way round.' },
  { k: 'drink', re: /\b(drink|drinking|ale|beer|wine|mead|cider|drunk|tavern)\b/, fact: 'The tavern pours ale, cider and mead. The wine comes from the south and costs the earth.', love: 'A pint of an evening keeps the doctor away.', hate: 'Drink\'s ruined better men than me.' },
  { k: 'work', re: /\b(work|working|labour|toil|lazy|hard work|job|jobs)\b/, fact: 'There\'s always work if you\'re not proud.', love: 'Hard work never killed anyone.', hate: 'Work, work, work. Is that all there is?' },
  { k: 'strangers', re: /\b(strangers?|newcomers?|outsiders?|foreigners?|castaway)\b/, fact: 'We don\'t get many strangers here. You\'re the talk of the town.', love: 'New faces are good for a place.', hate: 'Strangers bring trouble, as a rule.' },
  { k: 'law', re: /\b(law|laws|guards?|reeve|crime|criminals?|justice|jail|prison|stocks)\b/, fact: 'The reeve keeps the records and the guards keep the peace. Steal and they\'ll have you.', love: 'Good laws keep good folk safe.', hate: 'The guards are lazier than my cat.' },
  { k: 'festival', re: /\b(festivals?|fairs?|feasts?|celebrations?|holidays?|midsummer|harvest festival)\b/, fact: 'Midsummer fair is the big one. Games, dancing, a pig on the spit.', love: 'I live for the midsummer fair.', hate: 'Too many people, too much noise.' },
  { k: 'games', re: /\b(games?|dice|cards|chess|gamble|gambling|bet|betting|sport|wrestling)\b/, fact: 'Dice at the tavern, mostly, and wrestling at the fair.', love: 'I\'m not bad at dice, if I say so myself.', hate: 'Gambling\'s a fool\'s tax.' },
  { k: 'forest', re: /\b(forest|woods|trees?|woodland|wild|wilds)\b/, fact: 'The woods go on for miles. Good timber, and things you don\'t want to meet.', love: 'I\'m happiest under the trees.', hate: 'I don\'t go in the woods. Not since I was small.' },
  { k: 'mountains', re: /\b(mountains?|hills?|peaks?|snow caps|cliffs?)\b/, fact: 'The mountains ring the valley. Old mines up there, and the barrows.', love: 'The view from the hills on a clear day!', hate: 'Too steep, too cold, too far.' },
  { k: 'lake', re: /\b(lakes?|rivers?|streams?|ponds?|water|swim|swimming)\b/, fact: 'The lakes are full of fish, and cold enough to stop your heart.', love: 'A swim in summer, nothing like it.', hate: 'Never learned to swim. Never will.' },
  { k: 'colour', re: /\b(colou?rs?|red|blue|green|yellow|purple|black|white)\b/, fact: 'Dyes are dear. Most of us wear what the sheep gave us.', love: 'Blue, like the sea on a still day.', hate: 'Colours are for the gentry.' },
  { k: 'potions', re: /\b(potions?|alchemy|herbs?|brew|brewing|draughts?|elixirs?)\b/, fact: 'The herbalist brews draughts from what grows in the woods. Two herbs that share a virtue make a potion.', love: 'Clever stuff. I\'d like to learn it.', hate: 'I don\'t trust anything that bubbles.' },
  { k: 'beauty', re: /\b(beautiful|pretty|handsome|ugly|looks|beauty)\b/, fact: 'Beauty fades; a good cook is for ever. My grandmother said that.', love: 'A pretty sunset still stops me in my tracks.', hate: 'Looks are a poor guide to anything.' },
  { k: 'age', re: /\b(old age|getting old|young|youth|elders?|old people)\b/, fact: 'The old folk here remember the last time the Hearth flickered.', love: 'Every grey hair\'s a lesson learned.', hate: 'Getting old is not for the faint of heart.' },
  { k: 'happiness', re: /\b(happy|happiness|joy|content|sad|sadness|lonely|loneliness|alone|meaning|life)\b/, fact: 'Happiness is a full belly and a dry roof, most days.', love: 'I\'m a happy soul, mostly. Why not?', hate: 'Happy? Who has time for happy?' },
];
// skills a trade gives you, for "can you..." questions
const CAN = { smith: /forge|smith|hammer|metal|iron|fix|mend/, farmer: /farm|plough|plow|plant|grow|milk|harvest|cook/, townsfolk: /cook|sew|spin|mend|knit/, fisher: /fish|swim|sail|row|knot/, woodcutter: /chop|cut|climb|carve/, baker: /bake|cook|knead/, innkeeper: /cook|brew|pour|sing/, herbalist: /heal|brew|cure|read/, guard: /fight|sword|run|wrestle/, carpenter: /build|carve|make|fix/, reeve: /read|write|count|sum/, hunter: /hunt|track|shoot|skin/, vendor: /sell|haggle|count/ };

const JOKES = [
  'Why did the farmer win a prize? He was outstanding in his field. ...My father\'s joke. Not mine.',
  'What do you call a sheep with no legs? A cloud. ...I\'ll stop.',
  'The reeve asked the miller why he worked so slow. "Because the mill grinds slow, and I\'m loyal to the mill." He was sacked by noon.',
  'How many guards does it take to light a lantern? Three: one to hold it, two to blame the newcomer.',
  'A skeleton walks into the tavern. Orders an ale, and a mop.',
  'Why don\'t bandits ever play dice with the smith? He always forges the result.',
  'My wife says I\'ve two faults: I don\'t listen, and something else. I forget what.',
  'What\'s a troll\'s favourite meal? Whatever was walking past.',
];
const TALES = [
  'There was a girl in Thornbury who fished up a golden carp in the rain and let it go. Next morning there was a gold coin on her doorstep for every scale. Or so her grandson tells it.',
  'Old Grumm the troll once carried off a whole cart, horse and all, and left the driver sitting in the road holding the reins. He went home and never drove again.',
  'They say the bell of the Drowned Chapel rings before every wreck. My uncle heard it the night his boat went down. He swam home. The boat didn\'t.',
  'When the Hearth was first lit, Aldra\'s dog lay down in front of it and wouldn\'t move for a week. Every tavern dog since sleeps by the fire, and that\'s why.',
  'A Red Hand captain once stole the reeve\'s chain of office. Wore it to the fair. Nobody dared say a word until his own mother did.',
];
const SONGS = [
  '♪ Oh the Hearth burned bright in the hall of old, and the Ember kept away the cold... ♪ That\'s all I remember.',
  '♪ The miller\'s daughter\'s gone to town, with flour on her nose and her hair all down... ♪ There\'s more, but it gets rude.',
  '♪ Row, row, the tide is low, the bell is under the water... ♪ The fishermen sing that one. Gives me the shivers.',
  '♪ Tell the bees, tell the bees, tell them all your news... ♪ My gran sang that to the hives every morning.',
];

export class Voice {
  constructor(game) { this.game = game; }

  // what they keep between conversations
  mem(n) {
    if (!n.talk) n.talk = { asked: [], told: {}, last: [], convos: 0, day: null, topics: [] };
    return n.talk;
  }

  // a conversation begins: what (if anything) they bring up from last time
  begin(n) {
    const T = this.mem(n), g = this.game;
    T.prev = new Set(T.asked);
    const first = T.convos === 0;
    T.convos++;
    const day = g.sky.day;
    const since = T.day === null ? null : day - T.day;
    T.day = day;
    if (first || n.age === 'child' && Math.random() < 0.5) return '';
    const name = T.told.name ? `, ${T.told.name}` : '';
    const bits = [];
    if (T.told.name) bits.push(pickH([`Ah${name}! I remembered your name, see?`, `${cap(T.told.name)}! Good to see you again.`, `Back again${name}?`], n.id + day));
    else bits.push(pickH(['You again! I never did get your name.', 'Oh, it\'s you. The one from the beach.', 'Back again, are you?'], n.id + day));
    if (since !== null && since >= 3) bits.push(`Haven't seen you in ${since} days.`);
    // pick up a thread from last time
    const L = g.lives.of(n);
    const topic = T.topics[T.topics.length - 1];
    const thread = {
      family: (() => { const k = L.kin.find((x) => ['son', 'daughter', 'wife', 'husband'].includes(x.rel)); return k ? `You asked after my ${k.rel} last time. ${k.p.name.split(' ')[0]}'s ${pickH(['well, thank you', 'been under the weather, but mending', 'driving me to distraction, as ever'], n.id + day)}.` : ''; })(),
      worry: `I've been thinking about what I told you, about ${L.worry.split('.')[0]}. ${pickH(['No better, I\'m afraid.', 'It\'s eased a little.', 'Talking helped, oddly.'], n.id + day)}`,
      job: `Still at the ${n.job === 'townsfolk' ? 'chores' : 'work'}, as you see.`,
      hope: `I haven't stopped thinking about ${L.hope.replace(/^to /, '')}, since you asked.`,
    }[topic];
    if (thread) bits.push(thread);
    else if (T.told.job) bits.push(`How's the ${T.told.job} business?`);
    else if (T.told.feeling) bits.push(`Are you feeling any better than last time?`);
    else if (T.told.likes?.length) bits.push(`Still fond of ${T.told.likes[T.told.likes.length - 1]}?`);
    return bits.join(' ');
  }

  // keep the last few things said either way
  note(n, me, text) {
    const T = this.mem(n);
    T.last.push({ me: !!me, text: String(text).slice(0, 200) });
    if (T.last.length > 10) T.last.splice(0, T.last.length - 10);
  }

  topic(n, k) {
    const T = this.mem(n);
    const again = T.prev?.has(k);
    if (!T.asked.includes(k)) T.asked.push(k);
    T.topics.push(k); if (T.topics.length > 6) T.topics.shift();
    return again;
  }

  // what you've told them, in a few words for Claude
  brief(n) {
    const T = this.mem(n), t = T.told, out = [];
    if (t.name) out.push(`the newcomer's name is ${t.name}`);
    if (t.from) out.push(`they say they're from ${t.from}`);
    if (t.job) out.push(`they work as a ${t.job}`);
    if (t.likes?.length) out.push(`they like ${t.likes.join(', ')}`);
    if (t.dislikes?.length) out.push(`they don't like ${t.dislikes.join(', ')}`);
    if (t.feeling) out.push(`last time they said they felt ${t.feeling}`);
    for (const x of (t.other || []).slice(-4)) out.push(`they told you: "${x}"`);
    const last = T.last.slice(-6).map((l) => `${l.me ? 'Newcomer' : 'You'}: ${l.text}`).join('\n');
    return `${T.convos > 1 ? `You have talked with the newcomer ${T.convos - 1} time(s) before${T.asked.length ? `; they asked you about: ${T.asked.join(', ')}` : ''}.` : 'This is your first proper conversation with the newcomer.'}
${out.length ? `What you know about them: ${out.join('; ')}.` : 'They have told you nothing about themselves yet.'}
${last ? `The last things said between you:\n${last}` : ''}
If you've talked before, pick up naturally from it (use their name if you know it; don't repeat stories you already told, refer back to them instead).`;
  }

  // things you say about yourself, which they'll remember; returns a reply, or null if it wasn't about you
  learn(n, raw) {
    const T = this.mem(n), t = T.told, g = this.game;
    const s = raw.trim().replace(/[.!]+$/, '');
    const low = ' ' + s.toLowerCase() + ' ';
    const L = g.lives.of(n);
    let m;
    if ((m = s.match(/\b(?:my name is|my name's|call me|i'm called|i am called|name's)\s+([A-Za-z][A-Za-z'-]{1,20})/i)) || ((m = s.match(/^(?:i'm|i am|it's|its)\s+([A-Z][a-z'-]{1,20})$/)) && !/^(fine|good|well|ok|okay|tired|sad|happy|sorry|here|lost|hungry|new)$/i.test(m[1]))) {
      const nm = cap(m[1].toLowerCase());
      const had = t.name;
      t.name = nm;
      return had && had !== nm ? `${nm}, is it? Last time you told me ${had}. Hm.` : pickH([`${nm}. I'll remember that.`, `${nm}! Well met, ${nm}. I'm ${n.name.split(' ')[0]}.`, `${nm}. A good name. Better than "the one from the beach".`], n.id + nm);
    }
    if ((m = low.match(/\b(?:i'm from|i am from|i come from|i came from|i was born in|i grew up in)\s+([a-z' ]{2,40}?)\s*$/))) {
      t.from = m[1].trim();
      return /don't know|dont know|no idea|not sure|nowhere|the sea|the beach/.test(t.from) ? pickH(['From the sea, then. Well, the sea\'s as good a mother as any.', 'You truly don\'t remember? That\'s a hard thing.'], n.id) : `${cap(t.from)}? ${pickH(['Never been. Is it far?', 'I\'ve heard of it, I think. Long way from here.', 'Can\'t say I know it. You\'re a long way from home, then.'], n.id + t.from)}`;
    }
    if (/\b(i don't remember|i dont remember|can't remember|cant remember|i lost my memory|no memory|i woke up on the beach|washed up)\b/.test(low)) {
      t.other = [...(t.other || []), 'they can\'t remember who they are; they woke up on the beach'].slice(-6);
      return pickH(['Lord. Nothing at all? Well, you\'re among folk now. That\'s a start.', 'So it\'s true, what they say. You washed up with nothing. Something\'ll come back to you, give it time.', `That's a hard thing. ${L.believer ? 'The sea gives back what it takes, my gran used to say.' : 'Memory\'s a funny thing. It comes back in pieces.'}`], n.id);
    }
    if ((m = low.match(/\b(?:i am a|i'm a|i am an|i'm an|i work as an?|i'm the|i am the)\s+([a-z]+(?: [a-z]+)?)\b/))) {
      const what = m[1].replace(/ (and|but|so|now)$/, '');
      if (!/^(bit|little|lot|good|bad|stranger|newcomer|castaway)$/.test(what.split(' ')[0])) {
        t.job = what;
        return what === n.job ? `A ${what}! Same as me. We'll have to talk shop.` : `A ${what}, eh? ${pickH(['Useful trade.', 'We could do with one of those.', 'Never would have guessed.', 'Is there much call for that?'], n.id + what)}`;
      }
    }
    if ((m = low.match(/\b(?:i (?:really )?(?:like|love|enjoy|adore)|my favou?rite (?:thing )?is)\s+([a-z' ]{2,30}?)\s*$/))) {
      const what = m[1].trim();
      if (/^(you|it|that|this|her|him|them|it here|this place|this town)$/.test(what)) return null;
      t.likes = [...new Set([...(t.likes || []), what])].slice(-5);
      const st = this.stance(n, what);
      return `${cap(what)}? ${st > 0 ? pickH(['So do I!', 'A person after my own heart.', 'Now we\'re talking.'], n.id + what) : st < 0 ? pickH(['Each to their own.', 'Can\'t say I share it.', 'Really? I can\'t abide it.'], n.id + what) : pickH(['I\'ll remember that.', 'Fair enough. Each to their own.'], n.id + what)}`;
    }
    if ((m = low.match(/\b(?:i (?:hate|can't stand|cant stand|don't like|dont like|loathe))\s+([a-z' ]{2,30}?)\s*$/))) {
      const what = m[1].trim();
      t.dislikes = [...new Set([...(t.dislikes || []), what])].slice(-5);
      return `${cap(what)}? ${this.stance(n, what) < 0 ? 'Me neither! Good riddance to it.' : 'Oh, I don\'t mind it myself.'}`;
    }
    if ((m = low.match(/\b(?:i'm|i am|i feel|i'm feeling|i am feeling)\s+(?:so |very |really |a bit |quite )?(sad|tired|hungry|lonely|lost|happy|scared|afraid|cold|sick|ill|hurt|angry|bored|worried|well|fine|good|great)\b/))) {
      t.feeling = m[1];
      const f = m[1];
      const r = { sad: 'I\'m sorry to hear it. A bit of company helps, I find.', tired: 'Then sit a while. The day\'s not going anywhere.', hungry: `Get yourself ${L.food} at the tavern. Tell them I sent you.`, lonely: 'Well, you\'ve got me to talk to. For what that\'s worth.', lost: 'We all are, some days.', happy: 'Good! There\'s not enough of that about.', scared: 'Of what? You can tell me.', afraid: 'Of what? You can tell me.', cold: 'It\'s the Hearth, I tell you. The cold\'s got into everything.', sick: 'See the herbalist. Don\'t wait.', ill: 'See the herbalist. Don\'t wait.', hurt: 'Let me see. ... You\'ll live. Bind it and rest.', angry: 'Take a breath. It\'ll pass.', bored: 'Bored! There\'s always work, if you want it.', worried: 'Aren\'t we all. What about?', well: 'Glad to hear it.', fine: 'Good, good.', good: 'Good to hear.', great: 'Well! Somebody\'s day is going right.' }[f];
      return r;
    }
    if (/^(?:i |i'm |i've |my )/.test(s.toLowerCase()) && s.length > 8) {
      t.other = [...(t.other || []), s].slice(-6);
      return null;
    }
    return null;
  }

  // how much they like a thing (-1, 0, 1): what's in their life first, then by nature
  stance(n, what) {
    const L = this.game.lives.of(n), w = what.toLowerCase();
    const has = (s) => s && w.split(/\s+/).some((x) => x.length > 2 && s.toLowerCase().includes(x));
    if (has(L.food) || has(L.drink) || has(L.pastime) || has(L.jobLike) || has(L.spot)) return 1;
    if (has(L.dislike)) return -1;
    const T = TOPICS.find((t) => t.re.test(' ' + w + ' '));
    if (T?.belief) return L.believer ? 1 : -1;
    if (T?.jobs?.[n.job]) return 1;
    const h = hash(n.id + '|' + (T?.k || w)) % 5;
    return h < 2 ? 1 : h < 4 ? 0 : -1;
  }

  // anything at all: works out what sort of question it is and what it's about, and answers as this person
  answer(n, raw) {
    const g = this.game, L = g.lives.of(n);
    const s = raw.trim();
    const low = s.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
    const key = n.id + low;
    const words = low.split(' ');
    const first = words[0];
    const T = TOPICS.find((t) => t.re.test(' ' + low + ' '));
    const item = Object.entries(ITEMS).find(([id, d]) => d.name && new RegExp(`\\b${d.name.toLowerCase().replace(/[^a-z ]/g, '')}s?\\b`).test(low))?.[0];
    const content = words.filter((w) => !STOP.has(w) && w.length > 2);
    const subj = (low.match(/\b(?:like|about|think of|seen|know|of|believe in|afraid of|scared of|been to)\s+(?:the |a |an |any |your )?([a-z' ]{2,30})$/)?.[1] || content.slice(-2).join(' ') || 'that').trim();
    const stanceLine = (st) => st > 0 ? pickH(['I do, as it happens.', 'Very much.', 'More than I should, probably.', 'Aye, I\'m fond of it.'], key) : st < 0 ? pickH(['Not much, no.', 'Can\'t abide it.', 'No. Don\'t ask me why.', 'Not one bit.'], key) : pickH(['Never given it much thought.', 'It\'s alright, I suppose.', 'Some days.', 'Neither here nor there to me.'], key);
    const now = T?.k === 'weather' && g.weather ? `${{ clear: 'Not a cloud today.', fair: 'Fair enough today.', overcast: 'Grey, but dry so far.', mist: 'This mist! Can\'t see the end of the street.', rain: 'Raining, as you see.', storm: 'Listen to that thunder!' }[g.weather.kind]} ` : '';
    const topicTake = () => T ? `${now}${T.fact} ${this.stance(n, T.k) > 0 ? T.love : this.stance(n, T.k) < 0 ? T.hate : ''}`.trim() : null;
    const job = n.job;
    // where to get something, how to make it
    if (item && /\b(where|how|get|find|buy|make|craft)\b/.test(low)) {
      const how = g.journal?.itemHow?.(item);
      if (how) return `${cap(ITEMS[item].name)}? ${how}`;
    }
    // yes/no questions
    if (/^(can|could) (you|ya)\b/.test(low)) {
      const what = low.replace(/^(can|could) (you|ya) /, '').replace(/\?$/, '');
      if (/\b(help|tell|show|give|teach|lend|fix|make)\b/.test(what) && /\bme\b/.test(what)) return pickH([`Depends what you need. ${job === 'townsfolk' ? 'I\'m no expert at anything.' : `I know my ${job === 'smith' ? 'forge' : 'trade'}, mostly.`}`, 'I\'ll do what I can. What is it?'], key);
      const good = CAN[job] && CAN[job].test(what);
      return good ? pickH([`${cap(what)}? It's my trade, near enough. Of course I can.`, `Better than anyone in town, if I say so myself.`], key) : pickH([`${cap(what)}? Me? ${pickH(['Not to save my life.', 'A little, when I was young.', 'Never tried. Never will.', 'I\'d make a fool of myself.', 'Better than you\'d think!'], key + 'c')}`], key);
    }
    if (/^(have|has) you (ever )?(been|seen|met|heard|tried|done|had|eaten|killed|left|visited|travelled|traveled)\b/.test(low)) {
      const what = low.replace(/^(have|has) you (ever )?/, '');
      if (T) return `${cap(what)}? ${pickH(['Once.', 'Never, and I\'m glad.', 'More times than I can count.', 'Not yet.'], key)} ${topicTake() || ''}`.trim();
      return `${cap(what)}? ${pickH(['Once, years ago. I don\'t talk about it.', `Never. The furthest I've been is ${g.world.towns[hash(n.id) % g.world.towns.length].name}.`, 'Can\'t say I have.', 'Ha! You\'d be surprised.'], key)}`;
    }
    if (/^(do|did) you (like|love|enjoy|hate|prefer|fancy)\b/.test(low)) return `${cap(subj)}? ${stanceLine(this.stance(n, subj))}${T ? ` ${this.stance(n, T.k) > 0 ? T.love : this.stance(n, T.k) < 0 ? T.hate : ''}` : ''}`.trim();
    if (/^(do|did) you (believe|think)\b/.test(low)) return topicTake() || `${cap(subj)}? ${L.believer ? 'I believe more than I let on.' : 'I believe what I can see and touch.'}`;
    if (/^(do|did) you (know|remember)\b/.test(low)) return topicTake() || pickH([`${cap(subj)}? Can't say I do.`, `${cap(subj)}... rings a bell. Ask ${L.views[0] ? L.views[0].p.name.split(' ')[0] : 'the reeve'}, they'd know.`], key);
    if (/^(do|does|did) you (have|own|keep)\b/.test(low)) return pickH([`${cap(subj)}? ${pickH(['Had one once.', 'Not of my own.', 'What would I want with that?', 'I do, as it happens.'], key)}`], key);
    if (/^(are|were) you\b/.test(low)) {
      const what = low.replace(/^(are|were) you (a |an |the )?/, '');
      if (/\b(ok|okay|alright|well|fine|good)\b/.test(what)) return `${pickH(['Well enough.', 'Better for asking.', 'Can\'t complain.'], key)} ${L.worry ? `Bit worried about ${L.worry.split('.')[0]}, truth be told.` : ''}`.trim();
      const of = what.match(/\b(?:afraid|scared|frightened) of (.+)$/)?.[1];
      if (/\b(afraid|scared|frightened)\b/.test(what)) return T ? (this.stance(n, T.k) < 0 ? `Of ${of || T.k}? I am, and I'm not ashamed to say it. ${T.hate}` : `Of ${of || T.k}? Not me. ${T.love}`) : pickH(['Of what? Say it plain.', 'Afraid? I\'m afraid of the dark since the Hearth went out, if you want the truth.'], key);
      return `${cap(what)}? ${pickH(['Some days.', 'I hope not!', `My ${L.spouse ? (L.spouse.female ? 'wife' : 'husband') : 'mother'} would say so.`, 'Only before breakfast.', 'What makes you ask?', 'I like to think so.'], key)}`;
    }
    if (/^(will|would|should|shall) you\b/.test(low)) return pickH(['For the right price.', 'Ask me again when I know you better.', 'Maybe. What\'s in it for me?', 'I might, at that.'], key);
    if (/^(is|are|was|were|does|do|did|can|will|would|should) /.test(low)) return topicTake() || `${cap(subj)}? ${pickH(['I\'d say so.', 'Not that I\'ve heard.', 'Who knows? Not me.', 'Some say yes, some say no. I\'m keeping out of it.'], key)}`;
    // questions with a question word
    if (first === 'why') return `${topicTake() ? topicTake() + ' ' : ''}${pickH(['Why? Because that\'s how it\'s always been in the valley.', 'Couldn\'t tell you why. Some things just are.', `My gran would've said the Hearth. ${L.believer ? 'She might be right.' : 'She blamed the Hearth for everything.'}`], key)}`;
    if (first === 'when') return pickH([`When? Not soon enough, if you ask me.`, `Couldn't say. After the harvest, maybe.`, `Before the Hearth went out, that's when.`], key);
    if (first === 'who') return pickH([`Who? ${L.views[0] ? `Ask ${L.views[0].p.name.split(' ')[0]}, they know everyone's business.` : 'No one I know.'}`, 'No one I know by that description.'], key);
    if (first === 'where') return topicTake() || pickH([`Where? Couldn't say. ${n.job === 'guard' ? 'And I know most corners of this town.' : `Ask at ${g.towns.byTown.get(n.town)?.houses.find((h) => h.kind === 'tavern') ? 'the tavern' : 'the hall'}; somebody always knows.`}`], key);
    if (first === 'how' && /^how (much|many)/.test(low)) return pickH(['More than you\'d think.', 'A fair few.', 'Not as many as there used to be.', 'Too many, if you ask me.'], key);
    if (first === 'how') return topicTake() || pickH([`How? Practice, mostly. And a bit of luck.`, `Same way my ${pickH(['father', 'mother'], key)} did, I suppose.`, 'Carefully.'], key);
    if (first === 'what' && /\b(think|feel|make) (of|about)\b/.test(low)) return `${cap(subj)}? ${topicTake() || stanceLine(this.stance(n, subj))}`;
    if (first === 'what' || first === 'which') return topicTake() || `${cap(subj)}? ${pickH(['Hard to say.', `That's a question for the reeve, not a ${job === 'townsfolk' ? 'plain body' : job} like me.`, 'I\'ve wondered that myself.'], key)}`;
    // asking for something: "tell me a story", "sing a song"
    if (/^(tell me|sing|dance|show me|teach me)\b/.test(low)) {
      if (/joke/.test(low)) return pickH(JOKES, key + (n.talk?.convos || 0));
      if (/story|tale/.test(low)) return pickH([`Here's one: ${L.event[0].toUpperCase() + L.event.slice(1)}. ${pickH(['True as I stand here.', 'Ask anyone old enough.'], key)}`, ...TALES], key + (n.talk?.convos || 0));
      if (/sing|song/.test(low)) return this.stance(n, 'music') > 0 ? pickH(SONGS, key) : 'Sing? Not without three ales in me.';
      if (/dance/.test(low)) return 'Here? In the street? You\'re mad. ...Maybe at the fair.';
      return topicTake() || pickH(['Teach you? I\'d need a year and you\'d need patience.', 'Some other time.'], key);
    }
    // things you say: a reaction in their own manner
    if (/\b(thank|thanks)\b/.test(low)) return pickH(['Don\'t mention it.', 'Any time.'], key);
    if (/^(yes|yeah|aye|yep|sure)\b/.test(low)) return pickH(['Good.', 'Well then.', 'There we are.'], key);
    if (/^(no|nope|nah|never)\b/.test(low)) return pickH(['Suit yourself.', 'No? Well.', 'Fair enough.'], key);
    if (T) return topicTake();
    if (/\?\s*$/.test(s)) return `${pickH([`Can't say I know about ${content.slice(-1)[0] || 'that'}.`, `${cap(content.slice(-1)[0] || 'that')}? You ask the strangest things.`, `I'm only a ${job === 'townsfolk' ? 'plain body' : job}; ${content.slice(-1)[0] || 'that'}'s beyond me.`], key)} ${pickH([`Ask me about ${n.job === 'townsfolk' ? 'the town' : 'my trade'} instead.`, `If you want to know about ${L.worry.split('.')[0]}, that I can tell you.`, ''], key + 'x')}`.trim();
    return `${pickH(['Well, I never.', 'You don\'t say.', 'Hm. I\'ll think on that.', 'Go on, then.'], key)} ${pickH([`Me, I've had ${L.worry.split('.')[0]} on my mind.`, `Reminds me of ${L.event.split(',')[0]}.`, `${cap(L.food)} would set me right about now.`], key + 'y')}`;
  }
}
