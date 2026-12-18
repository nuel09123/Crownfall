# Crownfall
Chess Game I Made With GPT Astra 6.3 + Three.js

**[Play Crownfall in your browser](https://nuel09123.github.io/Crownfall/)**

![Crownfall title screen with the Vanguard](docs/forge-1440.jpg)

Play timed chess against three computer opponents or a friend on the same device. Three.js brings each capture to life with a close-up of the duel. The chess rules use chess.js.

## Quick start

Install Node.js 22.12+ or 24, then run these commands in the project directory.

```sh
npm ci
npm run dev -- --port 3000
```

Open [localhost:3000](http://localhost:3000). The Blender assets are included, so you can play without installing Blender.

| Royal Citadel | The Vanguard |
| --- | --- |
| ![Game board](docs/forge-play.jpg) | ![Model viewer](docs/forge-view.jpg) |

## Controls

Crownfall is a 3D chess game for browsers with WebGL 2. Choose a portrait in the top left to name your character. Select **Inspect Knight** to examine The Vanguard. Drag to rotate, use the zoom controls or pinch to see the armour, switch between White and Black, and select **Play attack** to preview the animation.

## Choose a battlefield

Choose **Start Duel** or challenge a rival in the castle to pick an arena, board finish and piece set. Royal Citadel, Wildflower Vale, Throne Hall and Sunspire Colosseum each have their own setting. Match any arena with one of five board themes. Living Army uses animated warriors. Classic Pieces uses traditional chess pieces.

## Play

- **Start Duel** to play one of three computer opponents or take turns with another player on the same device. Each player gets 3, 5, 10 or 15 minutes with no increment. The clock pauses during move animations.
- **Explore Castle** to find a rival in the courtyard. Walk with WASD or the arrow keys, tap the ground or select a rival’s name. Press E or select **Challenge** when you’re close.
- Select a piece and its destination, or drag the piece to move. The camera button cycles between three angles. The curved arrow flips the board.
- Skip a battle scene with a tap or Escape. Enable **Quick moves** in Settings to shorten moves and automatically skip battle scenes.
- Settings, character names, portraits, arena, pieces, board and wins are saved locally when browser storage is available. Reloading ends the current duel.

## The Vanguard in Blender

The Vanguard is an armoured foot soldier who plays the pawn role. In the hosted version, **Inspect Knight → Download .blend** saves the editable portrait scene with materials, lights and camera. It was made with Blender 4.3.2. Open it in Blender and press F12 to render. The title screen combines a still rendered in Cycles with separate landscape art. In the viewer and during play, Three.js animates smaller versions of the Blender model. The 16 pawns in Living Army use these meshes. The other ranks retain their existing models.

To see a close-up capture, leave **Quick moves** off. Choose **Start Duel → Two Players → Living Army**, start the duel and play e2–e4, d7–d5 and e4×d5.

The editable scene is in `public/Vanguard.blend`. It contains the portrait mesh in a display pose. The movement is driven by the Three.js rig in `src/army.js` and `src/vanguard.js`. From the project directory, `blender -b -t 2 -P blender/forge.py -- game` regenerates the high and low detail meshes in `public/vanguard.glb`. With a writable `../work` folder, `blender -b -t 2 -P blender/forge.py -- portrait 640 4` produces a draft PNG. The generator is separate from the editable scene, so manual edits to the .blend do not propagate to the game automatically.

## Build and play offline

Use Node 22.12+ or 24. Run `npm ci` and `npm run dev -- --port 3000`. Audio starts after the first interaction.

Run `npm run build` to generate the static website in `dist/` and a self-contained game in `dist/Crownfall.html`. Serve the website at the domain root. On the built site, choose **Settings → Download offline game (.html)** to save a copy that includes the graphics, fonts and computer opponent. Open the downloaded file in a browser to play offline.

## Verification

Run `npm test` to check the AI. Run `node tests/vanguard.mjs` for the GLB, joint assignments, five finishes and both detail levels. With the production build served on port 3000, `node tests/showcase.mjs` checks the title screen, viewer, Blender download and duel setup. Run `npm run qa` with the development server on port 3000 and Chromium at `/usr/bin/chromium`. Set the `URL` environment variable to change the test address. The position editor and renderer diagnostics are only exposed in development mode.

For the offline test, serve the build using `python3 -m http.server 4162 --directory dist`, then run `SINGLE=1 URL=http://127.0.0.1:4162/Crownfall.html node tests/offline.mjs`. To test the mobile download and touch controls, serve the production build on port 3000 and run `node tests/release.mjs`.

The AI uses the internal move API from the pinned version of chess.js 1.4.0.

To see a capture quickly, choose **Start Duel → Two Players → Living Army** with **Quick moves** off. Move the white pawn from e2 to e4, the black pawn from d7 to d5, then capture from e4 to d5. Both clocks pause during the scene. The position is the same if you skip it.

Run `node tests/rig.mjs` to check the uniforms and joint transforms. With the development server on 5173, run `node tests/battle.mjs` to check the arena choices, close-ups, skipping and the classic set.
