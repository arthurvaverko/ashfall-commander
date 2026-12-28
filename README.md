# ASHFALL COMMANDER

> *Earth burned. The Arks fled. Now they all want the same dead rock.*

A first-person vehicle-combat game with real-time-strategy command layered on top, inspired by the original *Battlezone*. You are the **Commander** of the Ark *Ashfall*, driving a hover tank across an airless world, bailing out on foot when you have to, and fighting rival Arks for the resources that decide who survives.

This repository holds the **first playable prototype (MVP 0.1)**: explore a large barren moonscape in a hover tank, fire ballistic shells, bail out into a space suit, and mine Lumenite crystals.

---

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static build in dist/
```

Click the window once to capture the mouse. Add `?nolock` to the URL to run without pointer lock (debugging).

### Controls

| | Tank (Warden Mk-II) | On foot (EVA Battle Suit) |
|---|---|---|
| Move | `W`/`S` thrust, `A`/`D` strafe | `WASD`, `Shift` run |
| Aim / Steer | Mouse steers hull & aims cannon | Mouse |
| Fire / Zoom | `LMB` - 120mm ballistic shell | `LMB` - Pulse Laser Carbine · `RMB` - Red Dot Zoom |
| Mine | — | `E` held near crystals (or shoot them) |
| Jump | `Space` held - jump jets | `Space` - hop; held - suit jets |
| Camera | `V` - toggle 1st / 3rd person | `V` - toggle 1st / 3rd person |
| Vision | `T` - toggle Threat Vision HUD | `T` - toggle Threat Vision HUD |
| Switch | `F` - bail out (must be < 14 m/s) | `F` - re-enter (within 12 m of the tank) |
| Hints | `H` toggles right-side keybind card | `H` toggles right-side keybind card |

### What is in the MVP

- **Airless world.** Black sky, hard sun, no atmosphere or weather, blue-grey regolith, a dead Earth hanging in the sky. Dust and debris fly in clean parabolas.
- **Low gravity** (1.62 m/s²). Shells fly long ballistic arcs; the HUD shows the predicted impact point, range and time of flight.
- **Hover tank.** Rides a hover cushion over any terrain (climbs ridges easily). Jump jets spend *jet pressure*, which recharges over time. Unlimited life support via O₂ recycling.
- **EVA.** Slow on foot. Suit jets use a separate pressure tank that also recharges. **Suit oxygen is finite (6 min)**; it refills inside the tank. Run out and you are recovered by the tank link.
- **Big map.** 3.6 km × 3.6 km of ridges, canyons and craters, ringed by an impassable mountain wall.
- **Lumenite deposits.** Glowing crystal clusters scattered around the map (and on the radar). Mine them on foot.
- **Interior-only audio.** No air means no sound outside the hull: engine vibration, breathing, jets, and ground-borne rumble.
- **Visuals.** Three.js with PBR materials, 4K shadow map, image-based lighting, MSAA, bloom, grading, grain.

### Not in the MVP (yet)

Enemy factions, AI units, command mode, base building, research, multiple vehicles, damage, saves. See the roadmap.

---

## The Story

### The Cataclysm
In 2381 a chain of disasters ended the old Earth: an asteroid strike, then a solar flare that stripped the surface and boiled the oceans. The ash fell for years. Governments, corporations and coalitions had one decade of warning, and they built **Arks**: huge sleeper-ships, each carrying a slice of humanity, each launched in a different direction. There was no plan to meet again.

### The Ark *Ashfall*
Your Ark is named for the grey snow that buried the Western seaboard. You were its Security & Surface Operations officer, and when the captain and bridge crew died in the crash landing, command passed to you. The ship's AI, **CINDER**, found a target: **Vesta Prime**, an airless, cratered world with water-ice in its polar shadows and veins of a strange crystalline mineral, **Lumenite**, that stores and releases energy like nothing in the old periodic table.

The *Ashfall* is wrecked. It will never fly again. Everything the colony becomes will be built here, from salvage and Lumenite.

### The Race
You are not alone. Other Arks reached Vesta Prime too, each carrying survivors with their own culture and their own idea of what humanity should become:

| Faction | Origin | Character |
|---|---|---|
| **Ashfall Colonials** (you) | Western survivors | Balanced, adaptable, improvisers |
| **Meridian Combine** | Corporate Ark | Heavy armour, industrial economy, ruthless contracts |
| **Red Lantern Pact** | Eastern coalition | Fast, cheap, swarm tactics; patient and coordinated |
| **The Remnant** | Splinter / cult Ark | Stealth, sabotage, a faith they won't explain |
| **Unknown** | Late arrival | Appears mid-campaign |

Lumenite and ice decide who lives through the first winter. Alliances are possible; so is betrayal.

### The Truth
CINDER's deep archives hold a secret: the asteroid that killed Earth was not random. Its trajectory was altered. Whoever did it left a signature in the rock, and the same signature is buried under Vesta Prime. The Lumenite is not a natural mineral. Something made it, and something is waiting under it.

### Endings
1. **Dominion.** Seize the planet and the secret. One Ark inherits everything, and the rest are left to freeze.
2. **Concord.** Unite the Arks and face what is under the ice together, at a cost.
3. **Departure.** Take what you can and leave quietly before it wakes.

### Story arc, by act
1. **Landfall** *(MVP ground)*: secure the crash site, learn the terrain, find the first Lumenite.
2. **The Race**: meet the rival Arks. Fight, trade or ally over deposits and ice.
3. **The Truth**: recover the data that proves the Cataclysm was engineered.
4. **Reckoning**: choose the ending.

---

## Game design pillars

- **First-person command.** You are a body on the battlefield, not a floating camera. Orders are given from the cockpit, and then you drive out and fight alongside your units.
- **Vacuum rules.** No air: no sound outside, no drag on shells, ballistic arcs, finite suit oxygen, sharp shadows, slow dust.
- **On foot or on wheels (hover).** Leave the tank to mine, repair, sabotage, scout or hijack, at the cost of speed and air.
- **Vector heritage.** Clean silhouettes and glowing outlines, rendered with modern lighting.

## Vehicle roster (planned)

| Vehicle | Role |
|---|---|
| **Warden** *(in MVP)* | Command hover tank |
| Hopper | Light scout, long jumps |
| Crawler | Heavy mining rig |
| Howitzer | Long-arc artillery |
| Lifter | Transport for units and infantry |
| Medic Pod | Repairs vehicles and refills suit air |
| Interceptor | Fast skirmisher |

## Roadmap

- [x] **0.1** Explore: hover tank, EVA, low-g, oxygen, jets, shells, Lumenite
- [ ] **0.2** Enemy: one hostile faction, AI tanks, damage and wrecks
- [ ] **0.3** Command mode: holographic map, waypoints, unit orders
- [ ] **0.4** Economy: Crawlers, refineries, base building
- [ ] **0.5** More vehicles, hijacking, enter/exit any vehicle
- [ ] **0.6** Campaign: Landfall to The Race

## Project layout

```
index.html
src/
  main.js      game loop, physics (hover tank, EVA), weapons, mining, camera, post-processing
  terrain.js   procedural height field (ridges, canyons, craters), chunked mesh, deposit placement
  models.js    procedural meshes: Warden tank, deposits, rocks, props, Ark wreck, sky
  fx.js        ballistic particle system (dust, sparks)
  hud.js       canvas HUD (compass, ballistic pip, radar, gauges, canopy/visor)
  audio.js     synthesised interior audio
  noise.js     noise helpers
```

Everything is generated in code: no external assets.

## License

MIT
