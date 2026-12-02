// The town crier. Twice a day (mid-morning and early afternoon) a bell rings in the square of whatever town you're
// in, and the news is called: the weather, what's dear and what's cheap at the market, trouble on the roads, and
// whatever the town is gossiping about (which may well be you).
import { identityOf } from '../build/Identity.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
// a line about the town's own trade, by what the town is
const OWN = {
  capital: ['The Hearth-hall is open to all who would see it.', 'The reeve sits in the hall every forenoon to hear disputes.'],
  fortress: ['By order of the garrison: the gates close to strangers without a writ or a reason. Tolls at the gatehouse.', 'The garrison drills at noon. Keep clear of the training yard.'],
  college: ['The College of the Trades takes pupils! Smithing, joinery, cookery, alchemy, masonry and trade, a lesson a day.', 'The College masters will teach any who can pay. Ask at the College by the square.'],
  port: ['The boats came in heavy this morning. Fish is cheap at the quay!', 'Mind the tide, and mind the nets drying by the square.'],
  mining: ['Iron from the hills, cheapest in the valley. Bring meat; the miners are hungry.', 'Ore carts on the high street. Step lively.'],
  timber: ['Timber and planks cheap as anywhere in the valley. Builders, take note!', 'Bread is dear here; the woods feed the fire, not the belly.'],
  holy: ['Evensong at the chapel; all are welcome. The priest blesses travellers for a coin in the box.', 'Pilgrims, the shrine is in the square. Keep the peace on holy ground.'],
  market: ['Traders from every road! The best haggling in the valley, they say, and they say right.', 'Hides and leather cheap at the stalls. Bring your coin!'],
  farming: ['A good harvest coming, God willing. Vegetables cheap at the stalls!', 'Iron is dear here; the smith pays well for ore.'],
};

export class Crier {
  constructor(game) { this.game = game; this.done = new Set(); this.t = 0; }

  update(dt) {
    const g = this.game;
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 2;
    if (g.underground || !g.playing || g.ui.panelOpen) return;
    const h = g.sky.hour, slot = h >= 8.5 && h < 9.5 ? 'am' : h >= 13 && h < 14 ? 'pm' : null;
    if (!slot) return;
    const P = g.player.pos;
    const t = g.world.townAt(P.x, P.z, 30);
    if (!t) return;
    const key = `${g.sky.day}:${slot}:${t.id}`;
    if (this.done.has(key)) return;
    this.done.add(key);
    if (this.done.size > 60) this.done = new Set([...this.done].slice(-30));
    this.cry(t);
  }

  cry(t) {
    const g = this.game, E = g.economy, W = g.weather;
    const lines = [`Hear ye, hear ye, good people of ${t.name}!`];
    const id = identityOf(g, t.id);
    if (id && OWN[id.id] && Math.random() < 0.8) lines.push(pick(OWN[id.id]));
    if (W) lines.push({ Clear: 'Fair skies today, and fair winds.', Fair: 'A fair day, with some cloud.', Overcast: 'Grey skies, but dry, they say.', Mist: 'Mist on the low roads; mind your way.', Rain: 'Rain over the valley: good for the fields, bad for your boots.', Storm: 'A storm on the hills! Keep off the high ground.' }[W.word] || '');
    const m = E.market(t.id);
    const cap = (x) => x.name[0].toUpperCase() + x.name.slice(1), is = (x) => (x.pl ? 'are' : 'is');
    if (m) lines.push(`${cap(m.short)} ${is(m.short)} dear in ${t.name} today: sellers, bring it in! ${cap(m.glut)} ${is(m.glut)} cheap.`);
    // the next town over
    const other = g.world.towns.filter((o) => o !== t).sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))[0];
    const om = other && E.market(other.id);
    if (om) lines.push(`Word from ${other.name}: they're crying out for ${om.short.name} there.`);
    const fort = g.civic?.forts.find((F) => F.t !== t);
    if (fort && Math.random() < 0.3) lines.push(`Travellers to ${fort.t.name}: the wardens there turn away strangers. A reeve's writ will see you through.`);
    // trouble on the roads
    const camps = g.bandits.camps.filter((c) => !g.bandits.cleared(c)).sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z));
    if (camps[0] && Math.random() < 0.7) lines.push(`The Red Hand are camped ${this.where(t, camps[0])}. Travel in daylight.`);
    // gossip
    const rs = g.minds.rumors[t.id] || [];
    const r = rs[rs.length - 1];
    const talk = r && ({ help: 'the stranger from the beach, who\'s been lending folk a hand', bandits: 'a Red Hand camp put to flight by a stranger, no less', murder: 'a killing! The guard asks anyone who saw anything to speak up', theft: 'a thief at work in town. Lock your doors', assault: 'a brawl, and a stranger in it', knockout: 'a beating in the streets. For shame', vandalism: 'some lout smashing up a good yard', trespass: 'a break-in. Bar your doors at night', killing: 'someone\'s beast killed, and nobody owning up' }[r.kind]);
    if (talk) lines.push(`And the talk of the town: ${talk}!`);
    else if ((g.law.bounty[t.id] || 0) > 0) lines.push(`The guard seeks a stranger for crimes in ${t.name}. A reward is offered!`);
    else if (g.story?.ch && !g.story.lit() && g.story.pro !== 'beach') lines.push(pick(['The Hearth is still cold. The reeve asks anyone with news of the Ember to come forward.', 'Keep your hearths banked tonight, friends. The cold is creeping in.']));
    else if (g.story?.finished()) lines.push(pick(['They\'re still singing about the fall of Redcap Hold! God bless the Kindler!', 'Every hall in the valley warm again, thanks to the Kindler!']));
    else if (g.story?.lit()) lines.push('The Hearth burns again in Hearthvale! Long live the Kindler!');
    lines.push('God keep the valley!');
    g.audio.ding();
    setTimeout(() => g.audio.ding(), 400);
    g.ui.subtitle('Town crier', lines.filter(Boolean).join(' '), 14);
    g.hints?.show('crier');
  }

  where(t, c) {
    const D = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
    const a = Math.atan2(c.z - t.z, c.x - t.x);
    return `${(Math.hypot(c.x - t.x, c.z - t.z) / 1000).toFixed(1)} km ${D[Math.round(((a + 6.283) % 6.283) / 0.785) % 8]} of here`;
  }
}
