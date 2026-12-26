# Cinematic drive — implementation log

- [x] 1. Audit. `main.js` manages DOM and persistence via `progress.js`; `game.js`
  integrates speed and steering in route coordinates. `world.js` builds ribbons,
  CSM, PMREM, a rolling cube probe, planar mirror, AO/film/SMAA. `sport.js`
  lofts sections, `districts.js` repopulates batches every 36 m. Risks: full
  route draws, repeated shadow/probe passes, wetness fixed in Italy, camera lag
  even for mounted views, flat wheels, repetitive elevations, no tyre clearance.
  Baseline: `research/city-italy.jpg`.
  [Strada](https://github.com/Leonxlnx/Strada/tree/49c6e86) MIT, reviewed
  `art/{coachwork,villages}.py` (Blender, AO, alternate meshes), `src/renderer.js`
  (layered cube/mirror targets, cached sun depth), `light.js` (surface maps),
  `climate.js` (fronts), `landscape.js` (bounded worker), `coach-lod.js`,
  `fidelity.js`, `driving-resolution.js` (view budgets separate from pixel scale).
  No reference assets or code imported. Live page exposes drive/steer/brake/C/menu.
- [x] 2. Material and lighting controls
- [x] 3. Headless asset build: Blender 5.2.6, `tools/bake.py`
- [x] 4. Vehicle integration: running gear, arch relief, front intake, cockpit
- [x] 5. Scenic kit: inns, arcades, drains, benches, streamed hillside and firs
- [x] 6. Road and lighting: water film, ripple distortion, headlamp
- [x] 7. Weather: time-of-day presets and repeatable changing fronts
- [x] 8. Cameras: ten positions including freeze-frame and director
- [x] 9. Quality budgets: six profiles and individual overrides
- [x] 10. Visual iteration. Reviewed all 14 views as contact sheets over several
  passes. Corrected cockpit roof obstruction, exposed dashboard in exterior views,
  terrain clipping the sky, windowless inn ends and sparse lake shores. Compared
  to the reference's forest image, the canopy, ground cover, atmospheric shafts,
  contact shading and car panels still look less natural.
- [x] 11. Regression and documentation. `npm run check`, Chrome/Metal driving
  smoke test (all six settings), ten camera positions, photo freeze, postcard,
  changing weather and graphics override. Simulated pause and crossing signals
  on 19 routes. Verified queue and restart on a straight test road. Rendered
  all five garage choices. See README for benchmark conditions.
- [x] 12. Nilgiri benchmark, cinematic collision and vehicle realism.
  Fixed the fatal `camShake` reference in `world.hit()` that froze
  the drive on first collision; added minimum-translation separation, mutual
  recoil/swerve, sparks/smoke, slow-motion, impact shake/FOV/flash, crash audio;
  rebuilt `sport.js` with five distinct model silhouettes, clearcoat/flake paint,
  tinted glass, carbon aero, LED lamps, detailed wheels/brakes, and throttled
  192px local cube reflections. Kept user-controlled traffic density. See
  `GRAPHICS_AUDIT.md` for matched captures and measured performance.

## Open acceptance criteria

- [ ] Sustain 60 FPS through the wooded pass at forced Cinematic quality;
  confirm on other GPU classes.
- [ ] Photogrammetry-tier car fidelity, cabin detail and road grime; functional
  reverse lights with reverse driving.
- [ ] Full rigid-body collision meshes/impulse coupling, more robust camera
  obstruction handling, recorded roadside replay (currently a live trackside camera).
- [ ] More varied urban blocks, fully enclosed mountain tunnels, banked roads,
  stronger terrain textures, moving vegetation and convincing volumetric light.
- [ ] Validate all route kilometres, mobile performance and long sessions.
