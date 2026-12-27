# Unsubscribe!

Nineteen years ago, you rotated one PDF. Tonight you get a chance to stop paying for it.

![The contestants of Unsubscribe!](cover.jpg)

[Play on Open Web Arcade](https://openwebarcade.com/games/unsubscribe) · [Asset credits](ASSETS.md) · [Meet the band](AUDIO.md)

## Play

Follow the dancer with the green **Cancel** sign. When the platforms stop, tap a dancer or press **1**, **2** or **3**. The first six successful requests cancel the plan. Three strikes renew it. All fees are fictional. There is no account, payment or form submission.

| Control | Action |
| --- | --- |
| Hold Space or the on-screen bar | Slow the shuffle for up to 2.55 seconds per round |
| Click, tap or use the numbered keys | Pick a dancer or answer the survey |
| Pointer or X, then Confirm | Complete human verification |
| Esc | Pause or resume |
| M or F | Toggle audio or fullscreen |
| Enter | Start or skip the opening |

The six rounds are split into three pairs. The survey follows round two and the drawing prompt follows round four. Overtime adds three moves per round, speeds up each crossing and skips both intermissions.

## Run the source edition

Use Node.js 22.12 or newer and a browser with WebGL 2. Run from the project root.

```sh
npm ci
npm test
npm run dev
```

Visit the local URL with `?mute=1` for a silent playtest. This disables the audio engine before startup. Use `npm run build` to generate the self-contained site in `dist/`. Serve it over HTTP. All stage assets, the original score, audience cues and fonts load locally.

The public version puts dancing printers on stage and uses captions for the hosts. The broadcast edition on Open Web Arcade uses the same game with eight Mixamo dancers and 37 recorded lines. The performance packs stay out of Git. With your own licensed [actor exports](tools/cast/README.md) and matching MP3s named after the keys in [lines.js](src/lines.js), place the two collections in sibling folders called `cast` and `voice`. Run `node tools/season.js /path/to/cast` before building. The packer writes one compressed bundle per round and a shared dialogue file. Restart Vite after changing editions.

## How it works

The game tracks identities along continuous paths in world space. Adjacent swaps, feints and three-person rotations share a clearance test. Scoring rewards remaining slow motion, fast picks and consecutive correct answers. The drawn mark exists only in the page’s canvas.

[Blender Cycles](tools/stage/README.md) bakes the indoor set at 64 samples and four bounces. Two half-float volumes store the directional light field from 42,432 hemisphere captures. Three.js interpolates it at the surface of moving objects in both cameras. The polished marble uses a live mirrored view, a view-dependent reflection term and a separate lighting atlas. The main and reflected targets match the drawing buffer and request 4× MSAA, with 2× linear supersampling on unsupported formats.

Touch devices play the same show from [their own small files](tools/phone/README.md): halved light sheets, pictures up to 1024², costumes of at most 16,000 triangles and an MP3 of the loop. Their picture is capped at 1.4 million pixels in packed 32-bit color, the mirror holds a quarter of the pixels and every shader is built behind the loading bar. The choice depends on touch alone, so a computer always gets the full set. Run `node tools/phone/pack.mjs` again whenever a full file changes.

The [Open Web Arcade listing](openwebarcade.json) describes the broadcast release. Publish the built folder with the Open Web Arcade CLI. A first submission uses the six-guest premiere generated with `--premiere` in the adjacent premiere directory. Replace the built show's packs with that set for submission. Subsequent releases use the full eight-performer build and the CLI’s multipart version upload.
