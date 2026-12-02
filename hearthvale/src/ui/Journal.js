// The journal: one menu for your quests (every step, with advice on how to do it, and which ones you're
// following on screen), your skills, your character and the books you've read. J opens it.
import { ITEMS, RECIPES } from '../items/Items.js';
import { SHOP_STOCK } from '../systems/Economy.js';
import { NATURE } from '../world/Nature.js';
import { REAGENTS } from '../systems/Alchemy.js';
import { SKILLS } from '../systems/Skills.js';
import { BOOKS } from '../world/Lore.js';
import { esc } from './UI.js';

const STATION = { hand: 'by hand (Tab)', workbench: 'a workbench', anvil: 'an anvil', furnace: 'a furnace', campfire: 'a campfire', stove: 'a stove', oven: 'an oven', quern: 'a quern', tanning: 'a tanning rack', brewing: 'a brewing keg', alchemy: 'an alchemy table' };
const SELLER = { store: 'the general store', smith: 'the smithy', baker: 'the bakery', apothecary: 'the apothecary', innkeeper: 'taverns', server: 'taverns', produce: 'market stalls', grocer: 'market stalls', fishmonger: 'the fish stall', stablemaster: 'stables', carpenter: 'the carpenter', hermit: 'Old Brannoc', hunter: 'hunters\' lodges', fisher: 'fishers\' huts', waystation: 'roadside inns', peddler: 'peddlers', farm: 'farms', brewery: 'breweries', apiary: 'bee farms', spa: 'bathhouses', mill: 'windmills', lumber: 'lumber camps' };
const DROPS = {
  trout: 'Fish lakes and streams by day', eel: 'Fish after dark: eels only bite at night', pike: 'A rare catch anywhere; the better you fish, the more you land',
  golden_carp: 'Fish in the rain. Rare, and rarer still for an unskilled hand', raw_fish: 'Fish any lake, river or the sea with a rod',
  cabbage: 'Grow it from cabbage seeds in tilled ground (three days; rain speeds it)', onion: 'Grow it from onion sets in tilled ground (two days)',
  fox_pelt: 'Hunt foxes at the forest edges', plank: 'Saw a log at a workbench: four planks a log',
  raw_meat: 'Hunt deer, boars or rabbits', hide: 'Hunt deer, boars or bears', wolf_pelt: 'Wolves, in the deep woods after dark', wolf_fang: 'Wolves, in the deep woods after dark',
  bear_claw: 'Bears, deep in the forests', feather: 'Hens, in the villages and on farms', egg: 'Hens lay them about the villages and farms', raw_fish: 'Fish with a rod at any lake or the sea',
  wheat: 'Farm it (a hoe and seeds) or buy it', carrot: 'Farm it or buy it at the market', potato: 'Farm it or buy it at the market', log: 'Fell a tree with an axe', firewood: 'Split a log with an axe',
  stone: 'Break rocks with a pickaxe', iron_ore: 'Mine the rusty-streaked rocks in the hills', silver_ore: 'Silver veins deep in mines and caves', gem: 'Gem-studded rock deep underground',
  bones: 'In the barrows and caves', white_pelt: 'The White Wolf, in its den', glowcap: 'The darkest woods; they glow at night',
};

export class Journal {
  constructor(game) {
    this.game = game;
    this.sel = null;
  }

  tabs(cur) {
    const g = this.game;
    return [['quests', 'Quests', () => this.open('quests')], ['skills', 'Skills', () => g.openSkills()], ['character', 'Character', () => g.character.openSheet()], ['books', 'Books', () => this.open('books')], ['stats', 'Stats', () => this.stats()]].map(([id, label, fn]) => ({ id, label, fn, on: id === cur }));
  }

  // ---------- how to get something ----------
  itemHow(id) {
    const out = [];
    if (DROPS[id]) out.push(DROPS[id]);
    const pick = Object.values(NATURE).find((n) => n.pick?.[0] === id);
    if (pick && !DROPS[id]) out.push(`Pick ${pick.name.toLowerCase()}${pick.where ? `: ${pick.where.toLowerCase()}` : ' in the meadows and woods'}`);
    else if (REAGENTS[id] && !DROPS[id]) out.push(REAGENTS[id].where);
    const r = RECIPES.find((x) => x.out === id);
    if (r) {
      const at = Array.isArray(r.at) ? r.at.map((a) => STATION[a] || a).join(' or ') : STATION[r.at] || r.at;
      out.push(`Make it at ${at} from ${Object.entries(r.in).map(([k, n]) => `${n} ${ITEMS[k].name.toLowerCase()}`).join(', ')}${r.lvl ? ` (${SKILLS[r.skill]?.name || r.skill} ${r.lvl})` : ''}`);
    }
    const sellers = [...new Set(Object.entries(SHOP_STOCK).filter(([, l]) => l.includes(id)).map(([k]) => SELLER[k]).filter(Boolean))];
    if (sellers.length) out.push(`Sold at ${sellers.slice(0, 3).join(', ')}`);
    if (id.startsWith('potion_')) out.push('Brew it at an alchemy table from two ingredients that share the right property');
    return out.slice(0, 2).join('. ') || 'Ask around: someone in the valley will know.';
  }

  stepHow(q, s) {
    const g = this.game;
    const D = (id) => g.dungeons.list.find((d) => d.id === id);
    switch (s.type) {
      case 'deliver': return (Array.isArray(s.item) ? s.item : [s.item]).map((i) => this.itemHow(i)).join(' Or: ');
      case 'make': return this.itemHow(s.item);
      case 'fetch': return `It's ${q.cache?.where || 'out in the woods'}: the ✕ on your map. Open the chest and take what's inside.`;
      case 'kill': return { wolf: 'Wolves hunt in the deep forests and hills, mostly at night. Fight with your back to a tree.', boar: 'Boars root about the woods near the farms. They charge when hurt: step aside.', bear: 'Bears guard patches of deep forest.', spider: 'Giant spiders live in the caves.', skeleton: 'The restless dead lie in the barrows.' }[s.kind] || 'Look in the wilds.';
      case 'craftAt': return 'Forge something at an anvil: the smithy in town has one, or build your own at a workbench.';
      case 'sales': return 'Craft a shop counter at a workbench, set it down, put goods in it (E) and open it. Customers come by day.';
      case 'find': return 'It\'s somewhere in the area marked on your map. Look carefully on the ground.';
      case 'carry': return `Travel to ${q.toTown} and look for ${q.toName} (a ✉ over their head).`;
      case 'home': return 'With a hammer, press B: lay foundations, raise walls, add a doorway and a roof. Or buy an empty house from a reeve.';
      case 'clear': return 'The camp is marked on your map. Go at night and sneak in (C), or bring armour and healing draughts. The chief carries the best loot.';
      case 'boss': { const d = D(s.dungeon); return `${d?.name || 'The place'} is marked on your map. Bring a torch, food and healing; ${d?.boss?.name || 'it'} waits in the deepest room.${d?.foes === 'undead' ? ' Silver and fire hurt the dead.' : ''}`; }
      case 'cleared': { const d = D(s.dungeon); return `Every creature in ${d?.name || 'there'} must fall. It's marked on your map.`; }
      case 'pray': return 'Wayside shrines stand by the roads between towns. Press E at one to pray.';
      case 'stones': return 'The standing stones stand in rings out in the wilds, away from the roads. Lay a hand on the tall carved stone.';
      case 'dig': return 'Buy a treasure map from a peddler or find one, read it in your pack, then dig at the X with a hoe.';
      case 'level': return `${SKILLS[s.skill]?.how || 'Practise'}: every one you do teaches you a little. The masters at the College of the Trades give lessons too.`;
      case 'rep': return 'Help people in town, finish their favours, trade fairly and keep out of trouble.';
      default: return '';
    }
  }

  // ---------- the entries: story first, then everything else ----------
  entries() {
    const g = this.game, Q = g.quests, S = g.story;
    const tname = (id) => g.world.towns.find((t) => t.id === id)?.name || g.places.list.find((p) => p.npc?.town === id)?.name || '';
    const out = [];
    const pro = S.prologue?.();
    if (pro) out.push({ id: 'prologue', group: 'Story', title: pro.title, who: 'Your own story', steps: pro.steps, text: pro.text, story: true });
    if (!pro && (S.step() >= 1 || S.ch === 'start')) {
      const c = S.chapter();
      out.push({ id: 'story', group: 'Story', title: `${c.title}${S.finished() ? ' (complete)' : ''}`, who: 'The Cold Hearth', text: S.chapterLabel(), steps: [{ text: c.goal, done: S.finished(), how: S.finished() ? '' : 'Follow the gold star on your map and compass.' }], story: true, done: S.finished() });
    }
    for (const q of Q.active()) {
      out.push({ id: q.id, group: 'Active', title: q.title, ready: Q.ready(q), who: `${q.giverName}${tname(q.town) ? `, ${tname(q.town)}` : ''}${q.chain ? ` · ${Q.partLabel(q)}` : ''}`, text: q.text,
        steps: q.steps.map((s) => ({ text: Q.progressText(q, s), done: Q.stepDone(q, s), how: Q.stepDone(q, s) ? '' : this.stepHow(q, s) })).concat(Q.ready(q) ? [{ text: `Go back to ${q.giverName} for your reward`, done: false, how: 'They\'re marked on your map.' }] : []),
        reward: q.reward, q });
    }
    // favours you've heard of: in towns you've been to, and from roadside folk whose places you've found
    const found = (q) => { const n = g.places.residents.find((p) => p.id === q.giver); return !!n && !!g.places.state[n.place]?.seen; };
    for (const q of Q.list.filter((x) => x.state === 'offered' && (x.giver.startsWith('wild_') ? found(x) : g.visited.has(x.town)))) {
      out.push({ id: q.id, group: 'Heard about', title: q.title, who: `${q.giverName}${tname(q.town) ? `, ${tname(q.town)}` : ''}${q.chain ? ` · ${Q.partLabel(q)}` : ''}`, text: q.text, steps: [{ text: `Talk to ${q.giverName} to take it on`, done: false, how: `Look for the "!" over their head in ${tname(q.town) || 'the wilds'}.` }], reward: q.reward, q, offered: true });
    }
    // questlines with more to come
    for (const u of Q.upcoming()) {
      out.push({ id: 'up:' + u.id, group: 'Coming up', title: u.title, who: `${u.giver.name}${tname(u.giver.town) ? `, ${tname(u.giver.town)}` : ''}`, text: `You've done ${u.stage} of ${u.of} jobs in this line of work. ${u.giver.name.split(' ')[0]} will have the next one ${u.why}.`, steps: [{ text: `Next: ${u.next}`, done: false, how: u.why === 'tomorrow' ? 'Come back after a night\'s sleep.' : `Practise, or take a lesson at the College of the Trades.` }], offered: true });
    }
    for (const q of Q.list.filter((x) => x.state === 'done')) out.push({ id: q.id, group: 'Done', title: q.title, who: q.giverName, text: q.text, steps: [], done: true, q });
    for (const q of Q.list.filter((x) => x.state === 'failed')) out.push({ id: q.id, group: 'Failed', title: q.title, who: q.giverName, text: `${q.giverName} is dead. This one can never be finished.`, steps: [], done: true, q });
    return out;
  }

  isTracked(id) { return this.game.trackedSet.has(id); }
  toggleTrack(id) {
    const T = this.game.trackedSet;
    if (T.has(id)) T.delete(id);
    else { T.add(id); while (T.size > 3) T.delete(T.values().next().value); }
  }

  open(tab = 'quests', sel = null) {
    const g = this.game;
    if (sel) this.sel = sel;
    if (tab === 'books') return this.books();
    g.ui.open({
      id: 'journal', title: 'Journal', sub: 'Your quests: what to do, and how. Track up to three to see them on screen.',
      tabs: this.tabs('quests'),
      body: () => {
        const list = this.entries();
        if (!list.find((e) => e.id === this.sel)) this.sel = list.find((e) => !e.done)?.id || list[0]?.id;
        const cur = list.find((e) => e.id === this.sel);
        let left = '', grp = '';
        for (const e of list) {
          if (e.group !== grp) { grp = e.group; left += `<h3>${esc(grp)}</h3>`; }
          left += `<button class="jq ${e.id === this.sel ? 'on' : ''} ${e.done ? 'done' : ''}" data-act="sel" data-arg="${esc(e.id)}">${this.isTracked(e.id) ? '◆ ' : ''}${esc(e.title)}${e.ready ? ' <span class="have">✓</span>' : ''}${e.offered ? `<small class="jwho">${esc((e.who || '').split(',')[0])}</small>` : ''}</button>`;
        }
        if (!list.length) left = '<p class="note">Nothing yet. People with a "!" over their heads need a hand.</p>';
        let right = '';
        if (cur) {
          right = `<h2 class="jt">${esc(cur.title)}</h2><p class="jw">${esc(cur.who || '')}</p>${cur.text ? `<p class="jtext">${esc(cur.text)}</p>` : ''}`;
          if (cur.steps.length) right += `<h3>Steps</h3>${cur.steps.map((s) => `<div class="jstep ${s.done ? 'ok' : ''}"><b>${s.done ? '✓' : '•'} ${esc(s.text)}</b>${s.how ? `<small>${esc(s.how)}</small>` : ''}</div>`).join('')}`;
          if (cur.reward) right += `<h3>Reward</h3><p class="jw">${cur.reward.gold || 0} gold${Object.keys(cur.reward.xp || {}).length ? ', ' + Object.entries(cur.reward.xp).map(([k, v]) => `${v} ${SKILLS[k]?.name || k}`).join(', ') : ''}${Object.keys(cur.reward.items || {}).length ? ', ' + Object.entries(cur.reward.items).map(([k, v]) => `${v > 1 ? v + ' ' : ''}${ITEMS[k]?.name || k}`).join(', ') : ''}</p>`;
          if (!cur.done && !cur.offered) right += `<div class="dlg-opts"><button class="btn ${this.isTracked(cur.id) ? 'primary' : ''}" data-act="track" data-arg="${esc(cur.id)}">${this.isTracked(cur.id) ? '◆ Following on screen' : 'Follow on screen'}</button><button class="btn" data-act="map">Show on the map</button></div>`;
        }
        return `<div class="journal"><div class="jlist">${left}</div><div class="jdetail">${right}</div></div>`;
      },
      actions: {
        sel: (id) => { this.sel = id; },
        track: (id) => { this.toggleTrack(id); },
        map: () => { g.ui.closePanel(); g.ui.openMap(); },
      },
    });
  }

  // a life in numbers
  stats() {
    const g = this.game, S = g.stats || {};
    const n = (k) => S[k] || 0;
    const cleared = Object.values(g.dungeons.state || {}).filter((s) => s.cleared !== undefined).length;
    const found = Object.values(g.places.state || {}).filter((s) => s.seen).length;
    const camps = Object.values(g.bandits.state || {}).filter((s) => s.cleared !== undefined).length;
    const catches = S.catches || {};
    const fishLine = Object.entries(catches).map(([k, v]) => `${v} ${ITEMS[k]?.name.toLowerCase() || k}`).join(', ');
    const rows = [
      ['Life', [['Days in the valley', g.sky.day + 1], ['Distance walked', `${(n('dist') / 1000).toFixed(1)} km`], ['Character level', g.skills.charLevel()], ['Gold in your purse', g.gold], ['Houses owned', [...g.building.houses.values()].filter((h) => h.owner === 'player').length]]],
      ['Deeds', [['Quests completed', n('quests')], ['Odd jobs from the boards', n('jobs')], ['Towns visited', `${g.visited.size} of ${g.world.towns.length}`], ['Roadside places found', found], ['Shrines prayed at', n('prayers')], ['Treasure maps dug up', n('maps')], ['Books read', `${g.read.size} of ${Object.keys(BOOKS).length}`]]],
      ['Fighting', [['Bandits defeated', n('bandits')], ['Camps cleared', camps], ['Things slain underground', n('foes')], ['Dungeons cleared', `${cleared} of ${g.dungeons.list.length}`], ['Critical blows', n('crits')], ['Beasts hunted', n('hunted')]]],
      ['Work', [['Trees felled', n('trees')], ['Crops harvested', n('harvested')], ['Fish caught', n('fish') + (fishLine ? ` (${fishLine})` : '')], ['Dishes cooked', n('cooked')], ['Things crafted', n('crafted')], ['Potions brewed', n('brewed')], ['Sales in your shops', n('sales')]]],
    ];
    if (n('murders')) rows[2][1].push(['Murders', n('murders')]);
    if (n('lessons')) rows[3][1].push(['Lessons at the College', n('lessons')]);
    g.ui.open({
      id: 'stats', title: 'Journal', sub: 'Your life in the valley, so far.',
      tabs: this.tabs('stats'),
      body: () => `<div class="jstats">${rows.map(([h, list]) => `<h3>${h}</h3>${list.map(([k, v]) => `<div class="row"><span class="name">${esc(k)}</span><span class="have">${esc(String(v))}</span></div>`).join('')}`).join('')}</div>`,
    });
  }

  books() {
    const g = this.game;
    const have = Object.keys(BOOKS).filter((k) => g.read.has(k) || g.inv.count(`book_${k}`));
    g.ui.open({
      id: 'books', title: 'Journal', sub: 'Books you have read or carry. The first reading of each teaches you something.',
      tabs: this.tabs('books'),
      body: () => (have.length ? have.map((k) => `<div class="row"><span class="name">${esc(BOOKS[k].title)}<small>${esc(BOOKS[k].author)}${g.read.has(k) ? '' : ' · not read yet'}</small></span><span class="btns"><button class="btn" data-act="read" data-arg="${k}">Read</button></span></div>`).join('') : '<p class="note">No books yet. They turn up on shelves, in ruins and caves, and for sale.</p>') + `<p class="note">${g.read.size} of ${Object.keys(BOOKS).length} books read.</p>`,
      actions: { read: (k) => { g.readBook(k); } },
    });
  }
}
