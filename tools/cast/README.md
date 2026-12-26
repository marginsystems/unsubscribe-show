# Stage performers

The premiere and full cast use eight [Adobe Mixamo](https://www.mixamo.com/) character and motion pairs. [Adobe's Mixamo FAQ](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html) covers use in video games. The MIT license covers the surrounding code. Mixamo retains separate terms for the models, textures and animations. Keep FBX originals, extracted textures, standalone GLBs, and game-only bundles outside public source distributions. The source build has procedural understudies. The blending helpers in `src/motion` come from The Lost Storm and include their own MIT license.

| Character | Take | Loop (s) | Joints | Triangles | Material maps | Peak reach (m) |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| Boss | Twerk | 15.200 | 68 | 10,220 | 1 × 1024² | 1.831 |
| Fitness Grandma | Skate | 2.167 | 99 | 10,728 | 2 × 2048² + 1 × 1024² | 1.831 |
| Mutant | Macarena | 8.233 | 37 | 11,271 | 1 × 2048² | 2.035 |
| Tactical officer | Belly dance | 19.633 | 65 | 46,301 | 2 × 4096² | 2.060 |
| Castle guard | Jumping jacks | 1.067 | 43 | 4,531 | 1 × 1024² | 2.060 |
| Armored alien | Robot dance | 15.433 | 65 | 46,108 | 2 × 4096² | 1.831 |
| Demon | Samba | 10.767 | 79 | 16,318 | 1 × 2048² | 1.831 |
| White clown | Chicken dance | 4.767 | 67 | 9,714 | 1 × 2048² | 1.831 |

The premiere features the castle guard in act four and the samba guest in act five. The full production adds the tactical officer and the armored alien.

Peak reach is the highest vertex in the clip, including raised hands. Every set contains an sRGB base color, tangent-space normal and spatially varying linear roughness in the green channel. GLTFLoader selects the color spaces. Gloss or specular inputs drive roughness, with fitted variation for the mutant and facial decals. The glasses use a tinted hard-coat material. The facial decal and lens normals are generated from surface detail. The two armored performers have emissive accents. Three.js uses its derivative tangent frame for meshes without explicit tangents. The renderer caps the requested 16× anisotropy to hardware support.

## Rebuilding a licensed performance

Use one 30 fps binary FBX with skin per performance, keeping the original armature, motion, UVs and embedded textures together. Name each input `id-take.fbx` using the IDs and take names from [manifest.json](manifest.json). No cross-character mapping is used. Install the game's Node dependencies and Python 3 with NumPy and Pillow, then run the following from the game root. Set `PRIVATE` to a private working directory containing a `source` folder with the inputs.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/cast/convert.py -- \
  "$PRIVATE/parts" "$PRIVATE/source/"*.fbx
node tools/cast/measure.mjs "$PRIVATE/parts/"*
python3 tools/cast/pack.py "$PRIVATE/cast" "$PRIVATE/parts/"*
```

Blender 4.4.3 exports a single skinned action per body. The measurement pass samples every skinned vertex at 30 fps. The packing pass removes travel, adjusts hip height against the measured shoe surface and preserves the castle guard's jumps. The moving plinth owns stage translation. No weapon, attack, walk or run actions are used.

## Checks

- Inspected each of the 12 material sets in the finished GLBs with the rendering kit's GLB checker. Decoded the embedded images to confirm roughness variation. The manifest lists pre-encoding roughness extrema and the final file hashes.
- Checked front, three-quarter and side views in an isolated muted WebGL2 scene. Three copies of each performer shared geometry and materials while using independent skeletons. The most detailed trio rendered 138,903 triangles in one view.
- Resampled the packed geometry at every authored frame. The nearest vertex on the seven grounded clips stayed 0.82–1.02 mm above the platform. The jumping guard reached 84.31 mm of clearance. At the loop seam, head, hip, foot and toe joints differed by at most 0.02 mm. The farthest toe joint was 0.777 m from the platform center.
- Some horizontal glide remains where travel was removed from skating and dancing. Median horizontal displacement of near-floor toe joints was 12.44 mm per 30 Hz frame on Grandma's skate and 15.11 mm on the guest's samba. These measurements cover the sampled poses, including intentional slides, and do not establish continuous foot locking between keys.
