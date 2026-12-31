# Offcut

A free video editor that runs in the browser. No account, no watermark, no upload: footage stays on your device.

## Run it

    cd offcut
    python3 -m http.server 8000

Open http://localhost:8000 in Chrome, Edge, or a current Safari or Firefox. Any static host (GitHub Pages, Netlify, your own server) works the same way: upload the folder as it is. There is no build step.

Opening `index.html` directly also works, except for the features that load a model (auto captions, background removal, text to speech), which need a web address.

## What it does

- Timeline with a fixed playhead on phones, layers, overlays, trimming, groups, repeat, boomerang, reverse, freeze, keyframes
- Any speed from 0.001x to 1000x, speed curves you draw yourself, blended slow motion
- Slider numbers can be typed, and most go past the ends of the slider
- **Auto edit**: makes a video from your files cut to music, finishes an edit you started, tidies up talking, turns a long video into shorts, or reuses an old edit with new clips
- Moving stickers, emoji, stickers from your own photos, drawing, title templates, avatars that lip-sync to any voice
- Curved, glowing and 3D text, counting numbers, your own fonts, bars and waves that move with the sound
- Resize one clip: its own aspect ratio, a crop box with a grid, and a rotate dial
- Move triggers: move, flip, spin, size, shake or fade a clip at any moment, and save your own animations
- Split screen, zoom to a spot, 3D tilt, motion blur, blur or any effect in one area that follows motion
- Effects, filters, transitions, colour curves and wheels, green screen, masks, blend modes, blurred, picture or moving backgrounds
- Background removal, follow motion, steadying, and reframing that keeps the action in view
- Auto captions, captions from a script, editing by deleting words, silence and beat cutting
- Text to speech, voice effects, equaliser, echo, reverb, noise removal, built-in music and sound effects
- Export to MP4, WebM, GIF, PNG, WAV and subtitles, up to 8K and 240 frames a second where the device can manage it

## What is where

| File | Job |
| --- | --- |
| `js/core.js` | Project model, split/trim rules, undo, media, saving, project files |
| `js/gl.js` | WebGL 2 compositor: colour, keying, masks, blends, joins, scenes |
| `js/fx.js` | Effects, extra filters, transitions and animations |
| `js/text.js` | Titles, captions, shapes, .srt/.vtt/.cube reading |
| `js/stickers.js` | Stickers, avatars, drawing, title templates |
| `js/audio.js` | Mixer, time-stretch, noise removal, beat finding, built-in music and effects |
| `js/engine.js` | Playback, handles on the picture |
| `js/timeline.js` | Timeline |
| `js/panels.js` | Library, inspector, clip commands |
| `js/tools.js` | Phone tool strip, sheets, search, quality menu |
| `js/smart.js` | Auto captions, edit by reading, silence and beat cutting |
| `js/vision.js` | Cutouts, follow motion, steadying, reframing |
| `js/say.js` | Text to speech |
| `js/auto.js` | Auto edit | Also understands typed requests.
| `js/create.js` | Things made by asking Claude, and the cover picker |
| `js/more.js` | Speed curves, colour grading, sound bars, split screen, zooms, counters, groups, more effects and sounds |
| `js/connect.js` | Connecting to the person's own Claude: on claude.ai, with an API key, or by copy and paste |
| `js/tour.js` | The skippable tutorial and its moving pictures |
| `stamp.py` | Run `python3 stamp.py .` before each upload, so browsers never mix old and new files |
| `js/triggers.js` | Move triggers and saved animations |
| `js/crop.js` | The Resize screen for one clip |
| `js/export.js` | MP4, WebM, GIF, PNG, sound and subtitle export |
| `js/main.js` | Start-up, shortcuts, projects, the sample |

## Limits worth knowing

- Auto captions and text to speech are English only. "Captions from a script" times any language from pasted text.
- "Make with AI" and "Ask for a change" need Claude connected (Connect Claude in the tool row). An API key is kept only in the browser, never in a project file. `vendor/anthropic.js` is Anthropic's own library, loaded only when a key is used.
- Background removal is best with one clear subject. Fine hair and fast movement leave rough edges.
- Projects are saved in this browser. Clearing site data removes them, so save a project file for backups.
- Which formats open depends on the browser. MP4 (H.264) and WebM are the safe choices.
- Finished exports are held in memory, so very long 4K videos, 8K and 240 frames a second need a computer with plenty of it.
- "Smooth slow motion" shows in the exported video, not while you edit.

## Third-party parts

- [Mediabunny](https://github.com/Vanilagy/mediabunny) and its AAC encoder (MPL-2.0, encoder built from FFmpeg): reads and writes video files
- [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (MIT): runs the models
- `models/speech-en.bin`: NVIDIA NeMo `stt_en_conformer_ctc_small`, converted by the sherpa-onnx project, then quantized and slimmed for this app
- `models/person.bin`: MediaPipe selfie segmentation (Apache-2.0), converted to ONNX
- `models/subject.bin`: U2-Net, small version (Apache-2.0), as packaged by rembg, resized for this app
- `models/voice-en.bin`, `models/voice-en.json`: KittenTTS nano 0.2 (Apache-2.0); the voice names in Offcut are its own
- `models/words-en.txt`: CMU Pronouncing Dictionary, by way of the `cmu-pronouncing-dictionary` package (ISC)
- Typefaces from Google Fonts (open licences)

The model files are ONNX files with a `.bin` ending. Licence texts are in `licenses/`. The music, sound effects, scenes, stickers and avatars were written for Offcut in code.
