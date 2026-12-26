# Graphics, Collision & Vehicle Audit — Prajwal's Timepass World

This audit documents the source locations, root causes, corrective work, matched runtime captures, measured performance, and remaining defects for the collision, garage, and vehicle-realism pass.

## 1. Scope and entry point

All captures use the normal game entry (`index.html` → `src/main.js` → `createWorld()` in `src/world.js` → `Drive` in `src/game.js`), never a separate demo scene. The audit harness is `tools/graphics-audit.cjs`, invoked with the same parameters for baseline and final captures:

```
NODE_PATH=/Users/prajwal/.npm/_npx/f0a362733743bae2/node_modules \
  EXTRA=1 PERF=1 node tools/graphics-audit.cjs after
```

Matched metadata (`artifacts/graphics-audit/before.json` and `after.json`): route `india` (Nilgiri / Tea Hills), stock car, `d=0`, `lateral=0`, `elapsed=0`, chase camera, rain, morning (`m`), forced Cinematic quality, viewport `1920×1080`, drawing buffer `2208×1242`, `0` service workers. Developer diagnostics are available locally via `?graphics=cinematic` (`src/graphics-debug.js:1-4`); production hides the overlay.

## 2. Root causes found in source

| Defect | Exact source | Cause |
| --- | --- | --- |
| **Game froze on first car-to-car collision** | `src/world.js` (`hit()`), `src/game.js:_frame` | `world.hit()` assigned to an undeclared `camShake` variable (`ReferenceError: camShake is not defined`). `Drive._frame` called `world.hit()` from `_collide()` before `requestAnimationFrame(this._frame)`, so the loop terminated permanently on impact. Reproduced in headless Chrome: first hit logged `camShake is not defined` thousands of times and car position stopped advancing. |
| Cars remained visually merged / "stuck" | `src/traffic.js` collision block, `src/game.js:_collide` | Separation was applied in two different frames (traffic updated before `_collide`; player nudged after), with no continuous penetration resolution during cooldown, no evasive yaw/lateral displacement for the struck AI car, and `hitCooldown=1.1 s` allowing the same car to re-trigger quickly. |
| Garage car selection barely changed the 3D car | `src/sport.js:sportCar` (pre-change), `src/main.js:319`, `src/world.js:862` | `startDrive()` already passed `{...s, model:P.get().car}` and `world.setCarColor()`, but all five `CARS` shared one body with only minor scale/scoop tweaks; no distinct silhouettes, aero, wheels, or lamp signatures. |
| Vehicle read as "CG / 3D" rather than photoreal | `src/sport.js` (pre-change), `bodyReflections`, `src/world.js` local-reflection intensity | Single high-metalness paint material (`.72`), heavy glass droplet bump (`.003`), plain cylinder/torus wheels with no brake hardware, no carbon/panel-seam/lens detail, `bodyReflections` at 160px with shader overlay strength tied solely to wetness (`reflection.value = damp`, i.e. nearly absent in dry weather). |

## 3. Corrective changes (exact source)

### 3.1 Cinematic, non-sticking collision
- `src/world.js:98,1377-1489` — Replaced the undefined `camShake` with real `hitShake`/`hitFlash` state, an `impact` uniform in `AtmosphereShader` (warm contact flash, edge chromatic shock, vignette/grain pulse), and an `impactFX` burst system (72 additive sparks + 36 soft smoke puffs, custom point shader, gravity/drag/lifetime, 2 draw calls) anchored to the actual road-frame contact point.
- `src/world.js:1251-1301` — Impact camera presentation: decaying high-frequency positional jolt + roll, temporary pull-back (`+.26×` chase distance) and `+.62 m` lift so both cars remain in frame, look-at blend toward the contact point, and `+7°` FOV punch.
- `src/world.js:1501-1508` — `hit(severity, info)` sets shake/flash, focus point, and spark/smoke burst; `impactFX.dispose()` at `src/world.js:1348`.
- `src/traffic.js:7,78,100,164-228` — Continuous minimum-translation-axis separation with margin: player half-extents `2.3 × .98`, traffic `length*.5 × width*.5`; lateral vs longitudinal axis selected by penetration depth; mutual recoil split (42% player / 58% traffic + 1.6 m recoil margin); struck car gets `hitYaw`, `hitJolt`, `hitFlash`, decaying `hitShift` (evasive swerve) and `hitCooldown = 1.9 s`; during cooldown remaining overlap is cleared every frame with no second crash event; `resolving` flag exposed for Auto Gas; `contactWorld` computed from the centerline sample.
- `src/game.js:123-160` — `_frame` wraps simulation in `try/finally` so no future presentation error can freeze the drive; `0.3 s` decaying slow-motion beat (`62%` dilation); `_collide()` applies player separation, severity-based speed scrub, yaw, brake state, `collisionCooldown = .65 s`, `world.hit(severity, hit)`, sound and event. `src/game.js:187,199-208` brakes Auto Gas while `trafficResolving` and damps steering/heading for clean recovery.
- `src/audio.js` (`blip('hit')`) — Added a band-limited procedural crash-noise burst over the low thud.
- `index.html`, `styles.css`, `src/main.js:397-404` — `#impactFlash` radial vignette pulse and severity-aware collision toast.
- `index.html` (`#setTraffic`), `src/main.js:258,293,300`, `src/traffic.js:7` — traffic-density control preserved (`Off / Light / Normal / Heavy` → `LEVELS = { off: 0, light: 3, normal: 6, heavy: 10 }`, live `world.setTraffic()`).

### 3.2 Multiple distinct garage cars and photoreal vehicle pass
- `src/progress.js:7-13` — Five selectable cars (`stock` M6 Sera, `apex` Corsa 6S, `pulse` Strale 82, `storm` Falco R, `aurora` Veloce GT) with distinct top speed / acceleration / brake / grip and perk; seven paints. `src/main.js:180-198` garage cards + spec bars; `src/main.js:319,322` spawns `sportCar(..., P.get().car)` and applies equipped paint.
- `src/sport.js:238-299` (`MODELS`) — Distinct per-model loft stations for body, greenhouse and roof, plus ride height, wheel geometry, track, aero and lamp signatures: GT lip wing (`stock`), carbon GT wing + splitter + louvers + canards (`apex`), wedge ducktail + side strakes (`pulse`), raised rally hatch + roof scoop + light bar + mudflaps (`storm`), long-tail hypercar + active wing + deep diffuser + quad exhaust + buttresses (`aurora`).
- `src/sport.js:36-140` — Procedural metallic flake/orange-peel normal map, 2×2 twill carbon weave, tyre tread bump, drilled brake-disc texture, honeycomb grille, soft radial contact shadow with wheel-contact blobs.
- `src/sport.js:301-599` — PBR vehicle rebuild: dielectric clearcoat paint (`metalness .54`, `roughness .2`, `clearcoat 1`, `clearcoatRoughness .05`, `envMapIntensity 1.4`, sheen), low-roughness tinted glass (`roughness .055`, `ior 1.52`, `envMapIntensity 1.85`), carbon/leather/chrome/caliper materials, projector headlamps with glass lenses and model-specific LED DRLs, 3D LED rear lamp housings, door shutlines/flush handles/mirrors/wipers, underbody + wheel-well liners, and detailed wheels (rounded tyre shoulders, rim barrel & lip, drilled rotor, painted caliper, split spokes, 5 lug nuts, centre cap).
- `src/sport.js:142-184`, `src/world.js:1006,1061-1062` — Local cube reflections upgraded to 192px HalfFloat mipmapped target, one face/frame with throttled refresh after the initial six faces, stronger Fresnel blend, and dry-weather base intensity `.72 + .28*damp`; `clearcoatRoughness` and glass bump recalibrated for wet/dry transitions; `src/world.js:1224` respects each wheel's `baseY` (rally ride height).
- `src/sport.js:601-660` — Traffic `streetCar()` material and lamp/headlight refinement.

### 3.3 Nilgiri benchmark retained from Pass 1
- `src/estate.js:7,13,28,155` surveyed Nilgiri slopes and contoured tea plantations; `src/districts.js:96` local facades; `src/world.js:444,496` PBR asphalt + normal and localized wetness; `src/world.js:935` HDR PMREM; `src/world.js:940-986` `RenderPass → SSAOPass → UnrealBloomPass → Film+DOF → OutputPass → SMAAPass`; `src/tour.js` decoded mesh archive (12 meshes).

## 4. Measured runtime results (matched capture)

| Metric | Baseline (`before.json`) | Pass 1 (`pass1.json`) | Final (`after.json`) |
| --- | --- | --- | --- |
| Fixed-frame diagnostics FPS / ms | — | 65.6 / 15.24 | 61.7 / 16.22 |
| 6-second auto-drive FPS / ms | 44.49 / 22.48 | — | **61.31 / 16.31** |
| Draw calls (snapshot) | — | 1266 (fixed) | **1277** |
| Triangles (snapshot) | — | 1,118,830 (fixed) | **1,532,060** |
| GPU textures (snapshot) | — | 54 (fixed) | **81** |
| Final route position (m) | 981.30 | — | 959.65 |
| Asset load time / pending / failed / fallback | — | 1748 ms / 0 / 0 / 0 | **700 ms / 0 / 0 / 0** |
| Console/page errors, service workers | 0 / 0 | 0 / 0 | **0 / 0** |
| Shadows / environment / reflections | — | 2×2048 PCF soft / HDR PMREM / cube+planar | same |

All recorded assets returned HTTP 200. The harness measures the six-second window after 24 warm-up frames, starting near the 901 m estate view. The end-frame counters vary with reflections and traffic. Loading time excludes shader warm-up.

Matched 1920×1080 entry captures: mean absolute RGB delta `[50.05, 47.48, 52.97]` (Pillow), a difference measure rather than a quality score.

### Delhi free roam

`artifacts/delhi/car.json` records a separate uncapped 4.7-second Chrome sample at 1280×720, Auto, clear weather: 200.32 FPS (~4.99 ms average), p95 8.6 ms, maximum 41.4 ms, 793 draws, 966,365 triangles, 63 textures and zero asset or console errors. The conditions differ from the Cinematic benchmark. Mobile screenshots use Chrome viewport emulation, not hardware performance tests.

`node tools/delhi-check.cjs` with Playwright and Chrome against `npm start` checks all four density limits, an actual traffic impact and recovery, a simulated right turn at a mapped junction into Galli Number 1, pose persistence, reverse and local playlist playback using silent PCM. See `artifacts/delhi/check.json`.

The first city pass removes duplicate wings, projects seams onto body contours, changes wheel liners, adds truck hardware and uses clothed MakeHuman derivatives with interpolated walking poses and a riding pose. Source and licenses: [ATTRIBUTION.md](ATTRIBUTION.md). Remaining defects include repeated storefronts and pedestrian appearances, occasional clipping around props and corners, faceted wheel arches, simple traffic turning and no real-time routing beyond the district.

## 5. Collision & garage verification

- Follow-up (`localhost:8123`, Chrome, Auto, 1440×900 DPR 2): `src/sport.js:streetCar` uses emissive lamps; `src/world.js:warmup` renders reflection and impact passes before driving. `src/traffic.js:update` reduces lateral margin to 2 cm and holds the oncoming car clear. `src/game.js:_frame` now limits slow motion to 180 ms with up to 35% dilation; cooldown no longer forces braking.
- Uncapped Italy run: opening three seconds p95 25.4 ms, max 33.7 ms; subsequent driving window including one crash p95 24.3 ms, max 63 ms. Shader programs stayed at 54, speed recovered to 12.21 m/s, no errors. A separate capped Nilgiri test recorded two impacts with p95 35.8 ms and max 74.8 ms.
- All five models rendered in the earlier garage test. Follow-up corrected wheel positions on the two axles (`src/sport.js:sportCar`); checked stock in the new `after-car.jpg`.

## 6. Evidence files

- `artifacts/graphics-audit/before.png`, `before.json`, `before-*.jpg` — baseline.
- `artifacts/graphics-audit/pass1.png`, `pass1.json`, `pass1-*.jpg`, `pass1-sheet.jpg` — Nilgiri pass 1.
- `artifacts/graphics-audit/after.png`, `after.json`, `after-*.jpg` — final matched pass.
- `tools/graphics-audit.cjs` — reproducible normal-entry harness.

## 7. Legal / provenance

All vehicle geometry, flake/carbon/tyre/brake/grille textures, impact particles, and UI effects are project-authored procedural assets (`src/sport.js`, `src/world.js`, `src/traffic.js`). CC0 Poly Haven assets are used for environment lighting and Nilgiri surfaces (`kloppenheim_06_1k.hdr`, `asphalt_02`, `rock_face_03`, `aerial_grass_rock`, `forest_ground_04`, `painted_plaster_wall`); Three.js r160 and selected addons are MIT (see `ATTRIBUTION.md`). No Strada meshes, textures, or screenshots are loaded by the game.

## 8. Honest remaining defects

- **Not Forza-level photorealism.** Cars are high-detail procedural PBR models with local cube reflections, not scanned/photogrammetric assets, ray-traced reflections, or path-traced lighting. Body panel curvature and interior detail remain stylized under close inspection.
- The short Cinematic average does not guarantee sustained 60 FPS or eliminate occasional long frames.
- **Collision remains road-frame AABB based**, not a full rigid-body physics solver; multi-car pile-ups use per-car cooldowns and continuous overlap clearance rather than true impulse coupling.
- **Camera obstruction, enclosed tunnels, banking, and full dynamic damage deformation** are still not implemented.
