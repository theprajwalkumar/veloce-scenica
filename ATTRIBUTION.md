# Attribution

## Delhi, people and audio

- [Delhi data](public/assets/delhi.json) © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
  The adapted database is available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
  `tools/delhi.py` projects and clips [this extract](https://api.openstreetmap.org/api/0.6/map?bbox=77.202,28.640,77.214,28.652),
  estimates widths, triangulates roads and adds fictional building infill (level −1).
  Shop signs, façades, props, heights and traffic are artistic approximations.
  The supplied Hyperhoods coordinates identify the area; no Hyperhoods tiles are bundled.
- `public/assets/people.mesh.gz`: simplified, clothed meshes, walking cycle and
  riding pose baked by `tools/people.py` from MakeHuman Community
  [base.obj](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj)
  and [default_weights.mhw](https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/rigs/default_weights.mhw),
  both [CC0](https://static.makehumancommunity.org/about/license.html). Trucks, bikes and helmets are procedural.
- Playlist playback uses the user's local Truck Driver MP3 folders and optional
  browser-selected files. Engine and horn effects
  are synthesized locally with Web Audio.
- RoundedBoxGeometry is a Three.js r160 MIT example with a local import.

## Third-party code

- Three.js r160 KTX2Loader, WorkerPool and accompanying ktx-parse and zstddec modules, distributed with the Three.js examples. Basis Universal transcoder by Binomial LLC, Apache 2.0 (`vendor/addons/libs/basis/LICENSE`). `tar.ktx2` and `pavers.ktx2` are mipmapped Basis encodings of the original procedural JPEGs. Vehicles and terrain are generated at runtime, not glTF imports.

- Three.js r160 addons: RGBELoader, CSM and Reflector, MIT (see `vendor/addons/LICENSE`).
- `public/assets/hdri/kloppenheim_06_1k.hdr`: [Kloppenheim 06](https://polyhaven.com/a/kloppenheim_06), Poly Haven, CC0. A procedural sky supplies reflections during loading.

- **Three.js r160** — `vendor/three.module.js` and selected MIT-licensed examples
  in `vendor/addons/` (EffectComposer, RenderPass, ShaderPass, OutputPass,
  UnrealBloomPass, SSAOPass, SMAAPass, and their shader/math dependencies).
  License: MIT, Copyright © 2010-2024 three.js authors.
  Source: https://threejs.org/ and https://github.com/mrdoob/three.js

## Reference material

- **StradaGame** by doanchithien-26081001 — MIT-licensed reference project used
  for visual targets and implementation research. `media/Strada.png` from that
  repository is used only as the local visual comparison target and is not
  loaded by this game.
  Source: https://github.com/doanchithien-26081001/stradagame
  License copy: `public/assets/LICENSE.stradagame`

## Derived textures

The current road uses original procedurally generated `tar`, `tar-n`, `wet`, `plaster`, `pavers` and `pavers-n` JPEGs (seeded multiscale noise, staggered stone courses and height gradients). No external material packs required.

Poly Haven CC0 surface and environment textures loaded by the Nilgiri benchmark and other routes:

| Local path | Poly Haven asset | Licence |
| --- | --- | --- |
| `public/assets/hdri/kloppenheim_06_1k.hdr` | `kloppenheim_06` | CC0 |
| `public/assets/textures/asphalt_02_diff_2k.jpg`, `asphalt_02_nor_gl_1k.jpg` | `asphalt_02` | CC0 |
| `public/assets/textures/rock_face_03_diff_1k.jpg` | `rock_face_03` | CC0 |
| `public/assets/textures/aerial_grass_rock_diff_1k.jpg` | `aerial_grass_rock` | CC0 |
| `public/assets/textures/forest_ground_04_diff_1k.jpg` | `forest_ground_04` | CC0 |
| `public/assets/textures/painted_plaster_wall_diff_1k.jpg` | `painted_plaster_wall` | CC0 |

Vehicle paint flake, carbon weave, tyre tread, drilled brake rotor, honeycomb
grille, glass droplets and contact-shadow maps are generated procedurally at
runtime in `src/sport.js`; impact spark/smoke shaders are authored in
`src/world.js`.

These legacy textures are no longer loaded by the scene. They were produced from MIT-licensed
StradaGame surface art in `public/surface/` and are redistributed under the same
MIT license:

- `public/assets/textures/asphalt.jpg` — derived from `surface/chip.png`
- `public/assets/textures/asphalt-rough.jpg` — derived from `surface/chip.png`
- `public/assets/textures/cobble.jpg` — derived from `surface/slate.png`
- `public/assets/textures/stucco.jpg` — derived from `surface/forte.webp`

Original signage and fabric:

- `public/assets/textures/awning.png`, `public/assets/textures/albero.png`,
  `public/assets/textures/villalba.png` — generated for this project

Other runtime assets remain procedural unless listed here.

## Assets

### Tour asset manifest

| Local path | Source | Licence / attribution |
| --- | --- | --- |
| `public/assets/tour.mesh.gz` | [Original geometry generator](tools/bake.py), Blender 5.2.6 Python module | Project-authored meshes. No external model or third-party credit requirement. |
| `public/assets/textures/copse.png` | [Seeded foliage generator](tools/foliage.py), Pillow | Original procedural image; no external texture or credit requirement. |
| `public/assets/hdri/kloppenheim_06_1k.hdr` | [Poly Haven](https://polyhaven.com/a/kloppenheim_06) | [CC0](https://polyhaven.com/license); credit optional. |
| `research/tour/*.jpg`, `research/tour-sheet.jpg` | [Local WebGL capture](tools/shots.cjs) | Rendered project scenes, including CC0 environment lighting. |

[Leonxlnx/Strada at 49c6e86](https://github.com/Leonxlnx/Strada/tree/49c6e86)
was inspected as a technical reference ([MIT](https://github.com/Leonxlnx/Strada/blob/49c6e86/LICENSE)).
No code, car meshes, Blender files, textures or screenshots from that checkout
are included in this pass. Blender and Pillow are offline tools, not bundled.

`public/assets/previews/*.jpg` are HUD-free renders of the original in-game districts and sports car. Storefront signs, windows and vehicle grilles are generated locally using Canvas. The fictional districts are not maps of actual towns.

This project currently uses procedural geometry, procedural canvas textures,
and CSS/SVG generated at runtime. If external art assets are added in later
phases, they will be listed here with their source and license.
