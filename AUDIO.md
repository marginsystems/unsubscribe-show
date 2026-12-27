# Audio credits

## The voices

Rick and Carol perform original dialogue written for *Unsubscribe!* Rick uses the stock Chris voice and Carol uses the stock Sarah voice. Both were generated with [Eleven v3](https://elevenlabs.io/blog/eleven-v3-is-now-generally-available) on a paid subscription under [ElevenLabs’ publishing terms](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform).

The release contains 37 performances with 44.1 kHz mono sound. Rick has a little room reverb and Carol has a filtered call-center sound. The finished performances are separate from the MIT code license. The public source includes the script and cue times in [src/lines.js](src/lines.js) so a different cast can record the same show.

For the fully voiced build, keep the licensed MP3 masters in a private `voice/` directory next to the private `cast/` directory. Pass the path to `cast/` as the argument to `node tools/season.js`. Each line uses its ID as the MP3 filename. The packer includes these recordings only in the release game data.

## The audience

The four audience reactions use [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) Freesound recordings from [FSD50K](https://zenodo.org/records/4060432). Each was edited for timing, layered in stereo with subtle pitch variation, filtered, mixed with short reflections and encoded as a 44.1 kHz MP3.

| Game file | Recording | Contributor | Cut length |
| --- | --- | --- | --- |
| `public/fx/applause.mp3` | [applause.wav](https://freesound.org/s/57587/) | cognito perceptu | 2.40 s |
| `public/fx/gasp.mp3` | [Gasp 4.wav](https://freesound.org/s/333396/) | jayfrosting | 1.12 s |
| `public/fx/cheer.mp3` | [Crowd cheer 2.wav](https://freesound.org/s/346689/) | Adam_N | 3.45 s |
| `public/fx/boo.mp3` | [To_Be_Booed2_ses1.wav](https://freesound.org/s/25270/) | freesound | 2.20 s |

## The band

*Nothing Due Today* is an original eight-bar disco-funk theme for this game. The stereo music runs at 118 BPM, with an uncompressed 44.1 kHz loop and four separately arranged cues for the shuffle, a correct answer and the two endings. The [score and rendering instructions](tools/music/README.md) include sample-level provenance and checksums. No outside music service is contacted during play. Touch devices play the same loop as `public/phone/loop.mp3`, a 128 kbit/s copy made by [tools/phone](tools/phone/README.md).

| Instrument | Recording source | License |
| --- | --- | --- |
| Trumpet, trombone, pizzicato double bass | [Versilian Studios Chamber Orchestra 2 Community Edition](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e) by Sam Gossner and Simon Dalzell | [CC0](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/LICENSE) |
| FM electric piano, clavinet and tambourine | [Versilian Community Sample Library](https://github.com/sgossner/VCSL/tree/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e) by Versilian Studios | [CC0](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/LICENSE) |
| Kick, snare, toms, cymbals and hi-hat | [Virtuosity Drums](https://github.com/sfzinstruments/virtuosity_drums/tree/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc) by Versilian Studios and Karoryfer Samples, performed by Austin McMahon | [CC0](https://github.com/sfzinstruments/virtuosity_drums/blob/9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/LICENSE) |

The band combines pitched, edited samples with synthesized bass, percussion and room reflections. The CC0 terms cover the individual recordings. The game's original music and rendered mixes are separate from the MIT code license.
