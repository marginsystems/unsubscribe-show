# The light show

Touch devices get their own small files. `src/phone.js` decides by touch alone (`(pointer: coarse)`), never by memory or screen size, so a computer always loads the full set. The full files are only read here and never changed.

Run from the game root with Node.js 22 and FFmpeg on the path. The packing tools are not dependencies of the game, so install them without saving. With performance packs in `public/show/`, the tool also writes their light copies to `public/show/phone/`. That folder is ignored by Git like the packs themselves: the costumes stay under Mixamo's terms and are never distributed on their own.

```sh
npm i --no-save sharp@0.34 meshoptimizer@0.25 \
  @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4
node tools/phone/pack.mjs
npm run build
```

Name one or more jobs to run only those: `photographs`, `sheets`, `room`, `loop`, `studio`, `cast`.

| Light file | Made from | How |
| --- | --- | --- |
| `floor*.webp` | Marble 01, 4096² | 1024² colour, 512² normal and ARM |
| `velvet*.webp` | Velour Velvet, 2048 × 1971 | 256² each, a tile is 28 cm of cloth |
| `light.webp`, `velour.webp` | The two baked sheets | Halved in linear light, stored with the sRGB curve |
| `room.bin` | `studio.hdr` | 512 × 256, averaged in linear light, gzip |
| `studio.bin` | `studio.glb` | Simplified and quantized, gzip |
| `loop.mp3` | `loop.wav` | 128 kbit/s with a quarter second of the loop on either side |
| `show/phone/act*.bin` | `show/act*.bin` | Pictures up to 1024², at most 16,000 triangles, 16-bit rotations |

The credits of the originals in [ASSETS.md](../../ASSETS.md) and [AUDIO.md](../../AUDIO.md) hold for these copies.
