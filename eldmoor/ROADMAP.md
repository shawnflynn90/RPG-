# Eldmoor: from prototype to a real game

This is the plan for turning the browser prototype into a full open-world RPG in the spirit of Skyrim and
Kingdom Come: Deliverance II, with a strong optional story and the freedom to do anything: pick up and move
anything, make items, build things, raise an army, rule or burn the realm.

---

## 0. Where we are, honestly

**What the prototype proves.** The design works: a 6 km kingdom with mountain ranges, roads, walled towns
laid out like real medieval boroughs, about 600 people with homes, jobs and daily routines, Claude-written
conversations with memory, enterable buildings, bandit camps, caves, combat and a crime system. All of that
design (the world layout, the town planner, NPC routines, dialogue prompts, crime rules) carries over.

**What it cannot become.** A browser game built from code-generated shapes, running on WebGL, will not reach
Skyrim or KCD2 quality, and it already runs poorly on modest hardware. Those games use a full game engine,
thousands of hand-made or photo-scanned assets, motion-captured animation and large teams (Skyrim had roughly
100 developers, KCD2 a few hundred over about six years).

**What that means for us.** Moving to a real engine and building from bought or free professional assets,
with Claude Code writing the systems code, is how a very small team gets close. We should plan in stages and
prove each stage before scaling up.

---

## 1. Decisions to make first (week 1)

| Decision | Recommendation | Why |
|---|---|---|
| Engine | **Unreal Engine 5** | Photoreal out of the box (Lumen lighting, Nanite geometry), built-in open-world streaming (World Partition), procedural placement (PCG), MetaHuman characters, Chaos physics, free until a game earns over $1M. KCD2's look is achievable here. |
| Fallback engine | Godot 4 | If hardware or complexity is a blocker. Free, light, runs on modest laptops, but realism takes much more manual work. |
| Development hardware | A desktop or laptop with an RTX 3070-class GPU or better, 32 GB RAM, a fast SSD | UE5 open worlds are heavy to edit. A weak laptop can play a well-optimised game but cannot comfortably build one. |
| Programming approach | **C++ for all game systems**, Blueprints only for small glue | Claude Code reads and writes C++ and Python (editor scripting) directly. Blueprints are binary files it cannot edit as text. |
| Scope | Start with **one region**, not the whole realm | A finished, polished 2–3 km² region beats an unfinished 38 km² one. More regions are added once the pipeline works. |
| Business | Solo / small team, Steam release via Early Access | Early Access funds and tests the game while it grows. |

**Done when:** engine installed, hardware sorted, a Git repository with Git LFS (large file storage) set up for
the engine project, and this plan agreed.

---

## 2. Phase 1: Engine foundation (months 1–3)

Goal: the prototype's skeleton running in UE5 at real-game quality, but with placeholder content.

1. **Project setup.** UE5 C++ project, Git + LFS, folder conventions, a coding standard, automated builds.
2. **Character controller.** First-person (and optional third-person) movement, sprint, crouch, jump, swim,
   stamina, head-bob, full-body awareness (seeing your own legs and arms). Start from Epic's free *Game Animation
   Sample* (motion-matched locomotion) so movement looks real from day one.
3. **World generation, ported.** Recreate Eldmoor's macro layout (the ranges, river, lake, roads) with UE's
   Landscape and World Partition. Use our existing generator to export a heightmap and road/town data, then
   sculpt by hand on top. Use the PCG framework for forests, rocks and grass.
4. **Town planner, ported.** Our gate-plaza-ring-street planner becomes an editor tool that places modular
   house kits, walls and gates. The output is then hand-adjusted; procedural is a starting point, not the end.
5. **Assets.** Fab (Epic's marketplace, which absorbed Quixel Megascans) for photoscanned terrain, rocks and
   props; a medieval village modular kit for buildings; MetaHuman for people; free animation libraries
   (Mixamo, the Game Animation Sample) for a start.
6. **Save system.** Every object, NPC and world change is saveable from the start (this matters enormously
   later, because "do anything" means the save must remember everything).

**Done when:** you can walk from the Aldenford gate across a photoreal landscape to a forest at a steady
60 fps on the target hardware.

---

## 3. Phase 2: The vertical slice (months 3–9)

Goal: one small region at final quality with every core system working in miniature. This is the most
important milestone: it shows what the full game will feel like and exposes every hard problem early.

**Contents:** Aldenford (inside its walls), two villages, Ravenhold Castle, one bandit camp, one cave, the
fields and forest between them.

1. **Physical interaction: "grab everything".** Every loose object is a physics object with weight. Pick up,
   carry, drop, throw, stack, push, open, break. Furniture can be dragged; doors can be barred; carts can be
   pulled. Built on Chaos physics with a "physics handle" grab like Skyrim's, plus inventory pickup.
2. **Ownership and theft.** Every object knows its owner. Taking things others own is stealing if seen;
   NPCs notice items moved in their homes and react.
3. **Combat, done properly.** Directional melee (like KCD2: attack direction, parries, feints, stamina,
   armour zones), archery, shields, blocking, hit reactions, injuries. Motion-capture-quality animation is
   essential here. Buy a melee animation pack.
4. **Inventory and equipment.** Weight-based inventory, layered clothing and armour (shirt, gambeson, mail,
   plate, tabard like KCD2), condition and repair.
5. **NPCs, the real version.** Port our schedules and routines; add needs (hunger, sleep, work, social),
   relationships, memory of events (what they saw you do, not just what you said), reactions to crime, fear
   and morale. MetaHumans with a crowd-LOD system so towns of 150+ stay fast.
6. **Dialogue.** Two layers (see section 6): authored, voiced story dialogue, and Claude-driven free
   conversation with memory, running through a secure backend server.
7. **One complete quest line** with several solutions (talk, sneak, fight, bribe, ignore) to prove the
   quest framework.

**Done when:** a stranger can play 2–3 hours in the slice, do things you didn't plan for, and come away
convinced. Then show it publicly (trailer, Discord, Steam page) to build an audience.

---

## 4. Phase 3: Freedom systems (months 9–24)

These are what make the world "the player's oyster". Each is a self-contained system with data-driven
content so it scales.

### 4.1 Crafting and item creation
- **Material × form system.** Every item is a form (sword, axe, helmet, chair, cart wheel) made from materials
  (iron, steel, oak, linen, leather) with quality. Stats come from the combination, so thousands of items
  arise from a few dozen forms and materials.
- **Crafting stations:** forge (heat, hammer and quench as a skill mini-game, like KCD2's smithing), carpentry
  bench, loom, tannery, alchemy table, kitchen.
- **Player-designed items:** name, colour, heraldry and simple decoration choices; your own sigil on shields
  and banners.
- **Gathering:** mining, logging, hunting, farming, fishing feed the crafting economy.

### 4.2 Building
- **Free construction** in the wild and on land you own: snap-based building parts (foundations, walls, roofs,
  palisades, gates, towers), like Valheim or Fallout 4 but medieval.
- **Claiming property:** buy a house in town, take over a bandit camp, build a farmstead, earn or seize a
  manor, eventually rule a hold.
- **Settlements that live:** settlers move in, work fields and workshops, pay taxes, and need defending.

### 4.3 Followers and armies
- **Companions** (a few deep, voiced characters with their own stories and opinions of your choices).
- **Hired men and retinues:** recruit anyone (villagers, mercenaries, freed prisoners, converted bandits).
  Pay, feed, equip and train them. Morale, loyalty and desertion are systems.
- **Army command:** form squads, give orders (follow, hold, charge, flank, form shield wall), campaign
  across the map. Mount & Blade II: Bannerlord is the reference here.
- **Battles at scale:** hundreds of soldiers using level-of-detail AI (individual simulation near you,
  group simulation far away), sieges of the walled towns we already designed.

### 4.4 Economy, factions and politics
- **Living economy:** goods flow between towns along the roads; prices follow supply and demand; raids,
  wars and your actions change them.
- **Factions:** each hold, the merchant league, the chapel order, the bandit brotherhood, the cults.
  Reputation per faction and per town.
- **Law:** bounties per hold, trials, jail time, fines, outlawry. Guards investigate rather than simply
  aggro.
- **Politics:** jarls court, betray and war with each other whether or not you get involved. You can back a
  claimant, become a lord, or crown yourself.

### 4.5 Systemic world events
- Bandit raids on villages, wolf packs, plague, harvest failure, festivals, tournaments, travelling
  merchants, refugees: events that happen whether or not you are watching, so the world feels alive.

---

## 5. Phase 4: The story (written in parallel from month 3; produced months 12–36)

**The rule:** the main story is always available and never forced. Every main-quest beat can be
reached late, approached in different ways, or ignored forever. If a key character dies, the story
routes around it.

### 5.1 Premise (draft)
*The old king of Eldmoor died without a clear heir. Three claimants gather support: Jarl Halvard of
Ravenhold (the old king's general), Lady Isolde of Gullhaven (backed by the merchant league's coin) and the
Thane of Frostholm (who claims the old blood). While the lords quarrel, the caves are filling: the ghouls
in the deep places answer to something called the Hollow King, sealed beneath the Greyspine long ago, and
the old king's death has loosened the seal.*

You arrive as nobody: no prophecy, no chosen bloodline. What you become is up to you.

### 5.2 Structure
- **Act I, The Empty Throne:** you are drawn in by chance (a bandit ambush, a dying messenger, a debt). You
  learn of the succession crisis and the stirring below.
- **Act II, Choosing Sides:** each claimant offers a questline. You can serve one, play them against each
  other, back none, or start your own claim with the army and holdings from Phase 3.
- **Act III, What Lies Beneath:** the Hollow King rises; the realm must unite or fall. Which coalition faces
  it depends on your choices. You can also join the Hollow King.
- **Endings** shaped by who rules, who lives, what you built and who you betrayed.

### 5.3 Side content
Faction questlines (the merchant league, the chapel order, the bandit brotherhood, the guard), companion
stories, regional stories per town, and procedural "radiant" jobs to fill the gaps. Every quest is designed
with at least three approaches.

### 5.4 Writing pipeline
1. **Story bible:** history, factions, characters, places, tone (Claude can help draft and keep it
   consistent).
2. **Quest design docs** with states, outcomes and failure handling.
3. **Authored dialogue** in a branching-dialogue tool (articy:draft or Yarn Spinner style), voiced.
4. **Claude improvisation layer** for everything the script doesn't cover (see 6).

---

## 6. NPCs who are people (ongoing)

The prototype already does live Claude dialogue with memory. The real version:

1. **Backend server** that holds the API key, rate-limits, caches, logs and filters. Never put keys in the
   game.
2. **Grounding:** each NPC's prompt is built from game state: their identity, schedule, relationships, what
   they saw, current events, the player's reputation. The model can only *say* things; game-state changes
   (a discount, a quest offer, turning hostile) go through a fixed set of tool calls the game validates.
3. **Memory:** short-term (this conversation), long-term (summarised notes per NPC), and shared gossip
   (rumours spread between NPCs over days).
4. **Voice:** text-to-speech per NPC voice so improvised lines are spoken. Voice actors for the main cast.
5. **Authored and improvised together:** story-critical scenes are written and voiced; Claude handles
   small talk, questions, haggling, gossip and reactions, and can hand off into authored quests.
6. **Cost and offline play:** cache common replies; scripted fallback when offline (as the prototype does);
   possibly a smaller local model for background chatter.

---

## 7. Phase 5: Content production (months 12–40)

- **Regions:** expand from the slice to the full realm region by region (Heartlands → Gullhaven coast →
  Brackenfells → Greyspine & Frostholm → the far north).
- **Dungeons:** caves, mines, ruins, crypts and the Hollow King's halls, built from modular kits with
  hand-placed set pieces.
- **Characters:** MetaHumans for named characters; a parametric crowd system for townsfolk.
- **Animation:** buy core packs (locomotion, melee, crafting, idles); a hired motion-capture session later
  for signature moments.
- **Audio:** foley, ambience per region and time of day, a composed score (a composer, or licensed
  medieval-style music).
- **Localisation** once the text is stable.

---

## 8. Phase 6: Polish, performance and release (months 30–48+)

1. **Performance targets:** 60 fps on a mid-range PC at medium settings, 30+ fps on a Steam Deck–class
   device at low. Scalability presets, upscaling (DLSS/FSR/TSR), streaming and LOD budgets.
2. **QA:** automated tests for systems (Claude Code can write these), bug-tracking, playtest rounds.
3. **Steam page and Early Access** with the first region and Act I; update in regular content drops.
4. **Mod support:** data-driven content plus modding tools. Skyrim lives because of its mods.

---

## 9. Who does what

| Work | Claude Code | You | Hire or buy |
|---|---|---|---|
| C++ game systems (physics interaction, crafting, building, armies, AI, saves, economy) | Writes, tests and refactors | Reviews, plays, directs | |
| Editor tools (town planner, PCG rules, data import) | Writes | Uses | |
| Story bible, quest docs, NPC personas | Drafts and keeps consistent | Decides the story | Optional: a narrative designer |
| Level design and world art | Generates layouts and data | Places, sculpts, judges | Asset packs |
| Characters and animation | Integration code | Directs | MetaHuman, animation packs, mocap |
| Voice and music | | Directs | Actors / TTS, composer |
| Playtesting | Writes automated tests | Plays constantly | Community testers |

Claude Code works best with the engine project on your machine (connect it via Claude Code on your
computer), where it can build, run tests and read logs.

---

## 10. Realistic timeline and costs

| Milestone | Solo + Claude Code | With 2–4 people |
|---|---|---|
| Engine foundation | 3 months | 2 months |
| Vertical slice | 9–12 months | 6–8 months |
| Early Access (one region, Act I) | 2–3 years | 1.5–2 years |
| Full release | 4–6 years | 3–4 years |

**Costs:** hardware ($1,500–2,500 if needed), asset packs ($500–3,000 over time; many good assets are free),
animation packs ($200–1,000), API usage for NPC dialogue (scales with players; budget for a backend), voice
and music (from TTS at near-zero to several thousand for actors and a composer), Steam fee ($100). Unreal is
free until the game earns $1M, then a 5% royalty.

---

## 11. What we can do next

1. **Pick the engine and check your hardware.** If you don't have a capable machine yet, we can keep
   prototyping systems here in the meantime.
2. **Write the story bible together:** history, factions, the three claimants, the Hollow King, the tone.
3. **Prototype the freedom systems in the current web build** (grabbing and moving objects, a crafting
   bench, recruiting a follower) to try out designs cheaply before committing to them in the engine.
4. **Make the current build run better on your laptop** (lower default settings, shorter draw distance,
   fewer townsfolk rendered at once) so it stays useful as a design sandbox.
5. **Set up the UE5 project** with the folder structure, Git LFS and the first C++ classes, and port the
   world layout.
