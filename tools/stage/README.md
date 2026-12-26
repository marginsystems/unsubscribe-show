# The studio

The set, curtain, fascia profiles, lamp housings and tiered rear stage are original procedural meshes. Blender builds 13 indexed material batches with 165,200 triangles. The browser draws the glow of 170 lamps in one additional batch. Units are metres. Three.js uses Y up and the camera looks down −Z. The reference pose is (0, 1.8, 7.3) looking at (0, 1.15, 0) through a 38° vertical field of view.

## Rebuild

Run from the game root with Blender 4.4.3 and Python 3.10 or newer. The scene builds in a fresh background session. Use the full command whenever geometry, emission or fixed lighting changes.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/stage/studio.py
python3 tools/stage/verify.py
```

By default Blender writes to `public/stage/` and keeps the linear EXR masters outside the game in `../stage-masters/`. Override these locations with `STUDIO_OUT` and `STUDIO_MASTER`. Keep the velvet assets in place. The verification script checks the capture against its source hashes, validates the packed field, inspects GLB primitives, checks both atlas headers and verifies the original fabric files against their download manifest.

## Materials and licensing

[Velour Velvet](https://polyhaven.com/a/velour_velvet) from Poly Haven is [CC0](https://polyhaven.com/license). Photography by colormass, processing by Rico Cilliers. Original 2K diffuse, OpenGL normal and ARM JPEGs are in `public/stage/velvet/` along with the provider URLs and SHA-256 hashes. Each image is 2048 × 1971. The material occupies about 284 × 274 mm. The 10.2 m projected opening consumes 15.86 m of folded fabric on average. Its UVs repeat at that measured scale. The runtime assigns sRGB only to base colour, uses the red channel for occlusion and green for roughness, and keeps the cloth dielectric. Mipmapped filtering requests 16× anisotropy within the device limit. The stage GLB is scenery. The weave maps bind in the browser to the geometry's non-overlapping UV chart. Gold, claret enamel, bronze and smoked glass use authored physical parameters in the GLB.

The room HDR is an indoor Cycles capture of these set pieces at (0, 1.2, 0), with no exterior sky. It supplies specular reflections, including on the performers. The set uses the MIT-licensed Margin Systems rendering kit in `src/kit` and `tools/kit`, extended for a pair of signed half-float probe textures.

## Light transport

Blender Cycles traces the practical lights and fixed washes at 64 samples and four bounces with denoising enabled. The moving platforms, dancers and live key, fill and rim lights are absent from those passes. The 2048 × 2048 floor sheet spans 16 × 16 m. The curtain has its own 2048 × 1024 chart. Both DIFFUSE passes include direct and indirect light and exclude the receiver colour. Their linear RGB16 PNGs are divided by the recorded peaks in `grid.json`. The runtime multiplies by the peak, applies albedo once, and preserves separate live highlights. The curtain uses top-left GLB UVs and the floor samples X and −Z. Brass, lamps and stepped trim use the room's environment capture and live lights.

At each of 7,072 sites, Cycles captures six opposed diffuse hemispheres from pairs of 2 mm receivers. Each face averages a 2 × 2 sample tile. The array is 32 × 13 × 17 with X fastest, from (−3.875, 0.018, −2) to (3.875, 2.682, 2) m. `probes.bin` contains two complete little-endian RGBA16F volumes. The first stores direction mapped to [0, 1] and half strength. The second stores half the signed directional colour and the ambient term. The 113,152-byte file preserves bright theatrical sources above the byte encoding's range. The shader interpolates at the deformed world point, transforms the shaded normal through the current view and uses the field for diffuse fill. This works in the main camera and in the planar reflection. One dominant direction approximates complex opposing light.

The shadow key uses 4096 × 4096 PCF. `stage.update()` invalidates its cached map for each new pose so both cameras use the same shadow. Dancer clones share material hooks by reference count. For visual checks, set `stage.probeGain.value`, `stage.velourScale.value` or the deck's `bake.value` to zero temporarily and compare from the same camera. Restore the saved value after each comparison.
