# Prajwal's Timepass World

An original browser driving game built from a reverse-engineering study of the public
[StradaGame](https://stradagame.com/) client. It keeps the parts that make that game
distinctive — scenic 24 km roads, two-way traffic, photo postcards, coins for
new road, four upgrade cars, paints, and daily time trials — while adding smoother
handling, save/resume, ghost replays, share links, exportable postcards, accessibility
settings, and two bonus routes.


<img width="2940" height="1684" alt="image" src="https://github.com/user-attachments/assets/b772172e-c1b9-4ba2-b426-25a8b6a40310" />


The files in
`research/` are evidence from the public client and are not loaded by the game.

## Run it

Requires Node.js 18+ (tested on Node 26). No install step.

```bash
cd /Users/prajwal/Desktop/car
npm start
# open http://localhost:8123/
```

Or use any static server:

```bash
python3 -m http.server 8123
```

ES modules require HTTP; opening `index.html` directly with `file://` will not work.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Accelerate | `W`, `↑`, `Space`, `Enter` | GAS pedal |
| Brake | `S`, `↓` | BRAKE pedal |
| Steer | `A` / `D`, `←` / `→` | Drag wheel, or enable tilt in Settings |
| Change camera | `C` | ◉ button |
| Auto Gas on/off | `V` | AUTO button |
| Take postcard | `F` | ▣ button |
| Pause | `Esc`, `P` | Ⅱ button |

Easy Drive (default) gently centres the car. Auto Gas looks down the road and lifts for
tight bends; you still steer. Both can be turned off for a more raw drive.

## What is in the game

- **Delhi free roam**: choose **Delhi → Explore Delhi** to start on Deshbandhu Gupta Road.
  Turn at junctions with A/D or the steering wheel, hold brake at rest to reverse,
  and use **Reset car** to return to the starting street. **Routes** saves your position;
  scroll to **Your drive → Resume** to return. The map covers approximately
  1.14 × 1.30 km around Paharganj, with real street geometry and fictional storefronts.
  After the first 100 m, each new 100 m grid cell earns five coins once. Delhi has no timed finish.
  [Map attribution and data license](ATTRIBUTION.md).
- **19 scenic routes**: the 17 road themes identified from the original catalog, plus two
  progression-unlocked bonus roads. Each has deterministic curve/hill generation,
  left/right traffic side, time-of-day palette, and weather.
- **Free drive**: all 24 km, with save/resume between visits. Every newly explored
  100 m pays 5 coins; repeating a stretch on the same road does not pay again.
- **Time trial and daily challenge**: 3/6/12/24 km, star medals, personal bests, a
  recorded ghost, and a shareable `#trial=…` comparison link.
- **Garage**: Select **Change vehicle** on the route page. Atlas (box truck),
  Rangila (Indian lorry), Dart and Vortex (sport bikes) are included with both
  new and existing saves. Factory, Apex, Pulse, Storm and a bonus Aurora car have distinct 3D
  silhouettes, aero, wheels, lamps, paint and specs. Wet-road grip and low-speed
  acceleration perks matter; equipped car and paint persist in the local save.
- **Playlist** starts Truck Driver on shuffle. `npm start` indexes MP3s from the
  four local `Truck_driver_playlist-192-mp3-(…)` folders. Select a track or turn
  off shuffle for list order. **Add songs** opens a separate **My playlist**
  for the current tab; use the selector to switch back. **Back to drive** keeps
  the music playing. The local library and ZIPs are excluded from Git and Vercel.
  Static deployments start with an empty `playlist.json` and support **Add songs**.
- **Engine sound**: synthesized combustion pulses, induction noise, six-speed shifts
  and throttle lift follow the same RPM as the tachometer. Cars, bikes and trucks
  use separate firing patterns and rev ranges. Rangila adds a 620 RPM diesel
  idle, injection clatter, turbo spool, air-brake release and a dual-tone horn.
- **Street life**: Animated pedestrians walk along town and village sidewalks.
- **Passport**: per-road exploration, five photo-stop stamps, star medallions, and up
  to 12 locally saved postcards.
- **Settings**: graphics tier, weather override, traffic density (Off / Light /
  Normal / Heavy), two procedural radio stations, steering mode, volume, Easy
  Drive, Auto Gas, auto postcards, reduced motion.
- **Original assets**: sky shader, road/terrain ribbons, instanced trees/rocks/buildings,
  guardrails, chevrons, car models, hero art, postcard layout and Web Audio soundtrack
  are all generated in code.

## Reverse-engineering basis

REA browser capture of the public site:

- `ev_30e4c1ee889dbc1802286b974c6d3fea477afb5719d0cd9f627f20cb7ab1d70c`
  — StradaGame homepage, 274 events, no page errors.
- `ev_825a3eff9720a78e6f10f6a7b745015337d2509ffee5e2b927ebabcf8989a613`
  — first local boot → Free drive pass; exposed the buried-road rendering defect.
- `ev_aba3c09fc118ae71370f94cc4c32f7616f7db2f97bea020b4801988f69a115c2`
  — Auto Gas movement pass: HUD reached 77 km/h and 0.08 km in seven seconds.
- `ev_f2158c56953107097d5d84a8e5850e910782b4a1d60f02635f3413ec0fef8706`
  — final driving pass after the terrain fix: road markings visible, no errors or 404s.
- `ev_0a794eb6c44cfbee87cc3df90ff678c787ae2e952cfc3a78c4eb9d6677690307`
  — garage purchase, passport, daily trial, postcard, pause/resume and settings pass.

REA static JavaScript analysis:

- `ev_3a4fa072638a18f5135a31d3d8505f3a27f964041bdbab70a44a4d2ba854e437`
  — Italy route engine bundle analysis, SHA-256
  `044523220605af2d14959143158e8abd6f54f5ea6558b4f04286dbcbaa02ed61`.

Facts taken from the target: 17 routes × 24 km; iframe `postMessage({strada:i,…})`
telemetry; distance messages every 100 m; daily 3/6/12/24 km schedule; four cars with
turning grip, low-speed acceleration and wet-road grip perks; paint unlocks tied to
driving milestones; procedural road/forest/lake rendering; mobile steering boost.

Design choices made here rather than copied: the Prajwal's Timepass World name and identity,
deterministic route geometry, physics constants, ghost format, UI, postcard art, music,
bonus roads/car/paints, and the share-link scheme.

## Project layout

```
index.html          all screens and HUD markup
styles.css          responsive visual system
server.mjs          zero-dependency static server
src/routes.js       route catalog + deterministic centreline
src/world.js        Three.js scene, weather, scenery, cameras
src/game.js         driving physics, input, scoring, ghost, finish logic
src/progress.js     localStorage save, coins, cars, paints, medals
src/audio.js        procedural engine note and radio
src/main.js         screen controller, HUD, postcards, challenges
vendor/three.module.js  vendored Three.js r160 (offline)
vendor/addons/      MIT Three.js post-processing passes (offline)
ATTRIBUTION.md      source and license notes
research/           downloaded public client files used as evidence only
```

## Verification notes

- `npm run check` parses every source module.
- The browser scenario was run in headless Chrome 158 at 1280×720 with console,
  page-error and network event capture. After the favicon and gesture-audio fixes the
  only expected messages are browser autoplay notices before the first interaction.
- Static analysis of the original bundle is inert: it proves structure and constants,
  not executed behaviour. Visual/mechanical parity was judged from the public player
  experience, not from claimed byte-for-byte equivalence.
- Two later attempts to re-open an REA browser scenario were blocked by a browser
  transport cleanup timeout and produced no new evidence. A final direct Chrome check
  covered share-hash parsing after `hashchange`, Auto Gas movement, postcard pause and
  resume, result-overlay postcard behaviour, passport photo persistence, and settings
  persistence: no console errors, page errors, or failed requests.
- The full 3 km trial finish/finish-overlay path was not runtime-validated end to end
  because it exceeds short browser-scenario timeouts; it is source-checked only.
- Steering was validated with a prototype hook in headless Chrome: ArrowLeft produced
  positive lateral offset (+6.58 m) and ArrowRight produced negative lateral offset
  (-6.57 m), matching the visible chase-camera direction.
- Phase 1 renderer validation rendered all four graphics tiers at 1440×810 with no
  console errors, page errors, or failed requests. Auto/smooth/HD use PMREM lighting,
  soft directional shadows, ACES output, bloom, SMAA, and a restrained film pass;
  Lite disables the post chain and shadows.
- Phase 2 validation repeated the four-tier browser check after adding derived MIT
  asphalt/cobble textures, wet clearcoat asphalt, puddle meshes, worn paint, beveled
  curbs, cobbled sidewalks and leaves: no console errors, page errors or failed requests.
- Phase 3 added procedural Italian town facades with stucco texture, warm windows,
  shutters, balconies, flower boxes, terracotta roofs, striped awnings and the
  ALBERGO / VILLA ALBA signs, plus a crenellated stone gate with red banners. The
  phase-3 browser check again reported no console errors, page errors, or failed requests.
- Phase 4 added procedural snow-capped mountains, pine clusters, a teal lake on
  water-themed routes, and increased atmospheric fog density for those routes.
- Phase 5 enhanced the player car with a front wing, red LED tail bar, quad exhausts,
  badges, interior, droplet/dirt detail and a VR 518 CS plate, and added traffic cars
  on the opposite side of the player.
- Phase 6 rebuilt the drive HUD with SAN LUCA, the Val di Rocca waypoint, top-center
  route/music indicators, a center postcard/progress panel, top-right photo/sound/pause
  icons, a circular minimap with teal water/contours/yellow route/white arrow/N badge,
  a steering-wheel marker, AUTO GAS pill, tachometer readout and BRAKE/GAS/HORN pedals.
- Phase 7 added a loading overlay, restored the touch steering/pedal controls, and
  kept quality tiers, post-processing passes, instancing and shadow budgets in place.

## Limitations

Progress is per-browser `localStorage`; there is no account, leaderboard server or
multiplayer. Share links carry only a time and road id — friends drive independently
and compare locally. Postcards stay on the device unless downloaded. The original
game's licensed imagery and exact road geometry are intentionally not reproduced.

## Regional districts

**Tour build:** Press `C` to cycle Chase → Close → Hood → Cockpit → Bumper →
Orbit → Roadside → Drone → Photo → Director. Roadside watches the live drive.
Photo freezes simulation; `[` / `]` rotate, `F` captures a postcard, `C`
continues. Director changes views every six simulation seconds.

Select weather on Home or in Settings. Changing cycles at 22-second intervals.
Auto Gas responds to red lights and cars in its lane. Try Passo Sera around
0.9–1.2 km for alpine inns, the balustraded crossing and stone arcade.
Graphics includes Automatic, Low, Medium, High, Ultra and Cinematic. Expand
Advanced graphics to override preset defaults for the next drive. Automatic
adjusts resolution while moving. Cinematic starts at 115% internal scale.

**Visual checks:** [Before](research/city-italy.jpg) · [14-view sheet](research/tour-sheet.jpg)
· [Village](research/tour/village.jpg) · [Car](research/tour/orbit.jpg)
· [Mountain](research/tour/mountain.jpg) · [Rain](research/tour/wet.jpg)
· [Golden hour](research/tour/golden.jpg) · [Night](research/tour/night.jpg).
These are game-engine captures at fixed locations, not offline renders. See
[implementation log](IMPLEMENTATION.md) for remaining limitations.

### Regenerating the tour kit

The browser needs no Python installation. Generated files are checked in.
For a compatible Python 3.13 platform with Blender wheels available:

```sh
python3.13 -m venv .venv-tour
.venv-tour/bin/python -m pip install bpy==5.2.6 pillow==13.0.0
.venv-tour/bin/python tools/bake.py
.venv-tour/bin/python tools/foliage.py
```

The loader in `src/tour.js` caches the gzip archive and decodes indexed,
quantized positions, normals, UVs, sRGB colours and bounding boxes into Three.js
geometries. These bounds support culling, not rigid-body physics. The procedural
car remains usable if the kit cannot be loaded. See [manifest](ATTRIBUTION.md).

With Chrome, Playwright available to Node and `PORT=8124 node server.mjs`
running, use `node tools/shots.cjs` and `node tools/scenic-bench.cjs`. Set
`URL` to override the server. The latter drives the renderer on a scripted path
at 22 m/s, 862–1192 m, with 30 warm-up frames and a 15-second measurement.

**Apple M2, headless Chrome/Metal, frame limit and VSync disabled:** 55.2 FPS
on the wooded path, High, 1920×1080. A separate three-second gameplay test per
preset on consecutive sections of the first 230 m measured High 65.0, Medium
74.7, Low 287.2, Automatic 93.2, Ultra 63.2 and Cinematic 54.5 FPS. The viewport
was 1920×1080; Cinematic rendered at 2208×1242. Different road sections and short
samples are not controlled comparisons. Neither test establishes sustained
60 FPS on other devices.

All 19 routes stream fictional districts and quieter scenic stretches along the road. Select a numbered route to preview it, then choose Free Drive. The moving sedans and SUVs follow the local driving side, stop for signals and each other, and freeze with the simulation. Traffic density is adjustable in Settings. Collisions now separate both cars every frame, trigger mutual yaw/recoil, sparks/smoke, impact shake, a brief slow-motion beat and crash audio, then return control cleanly instead of freezing. High and Medium render local reflections on the coupe and glass using a throttled rolling cube capture. See [GRAPHICS_AUDIT.md](GRAPHICS_AUDIT.md) for matched captures and measured performance.

1920×1080 examples: [Italy](research/city-italy.jpg), [India](research/city-india.jpg), [Japan](research/city-japan.jpg), [Switzerland](research/city-swiss.jpg).

## San Luca — visual checkpoints

Start the server with `PORT=8124 node server.mjs`, select Passo Sera and choose Free Drive. Select High in Settings for two shadow cascades, AO, depth-aware defocus, planar wet-road reflections, bloom and SMAA. Low skips the composer and the reflection capture. Use the weather selector for light drizzle.

1920×1080, stationary at distance zero, High: [town](research/phase-3.jpg) · [coupe and traffic](research/phase-5.jpg) · [HUD](research/phase-6.jpg) · [optimized scene](research/high.jpg). All show the original San Luca design. The town covers the first 150 m, followed by the scenic route. The car and landscape are procedural, so there is no glTF asset to compress. Surface maps use KTX2 with a JPEG fallback.

The screenshots in this section predate the Blender tour kit and weather changes.

