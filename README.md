# Third Ball: table tennis simulator

**Play it: https://darklian.github.io/third-ball/** (Chrome or Edge on a PC, with a mouse and keyboard)

[![Eight seconds of a match through the player's eyes: around the net, a smashed lob, and a shot behind the back](media/preview.webp)](https://darklian.github.io/third-ball/media/match.mp4)

*Axiom against Axiom, through your own eyes. Click for the whole match with sound (4:24).*

The game is free. If you like it, you can [donate on Ko-fi](https://ko-fi.com/darklian).

`index.html` is that page, one self-contained file. To build it yourself see below: `node build.mjs` makes `table-tennis.html`, which works offline.

- `src/physics.js` ball flight (drag, Magnus), table, net, floor and rubber contact, 1 ms swept steps
- `src/solver.js` finds the blade angle for a swing; it never touches the ball
- `src/player.js` mouse and keyboard to racket. Assist levels are the `ASSISTS` table
  Sideways it has two parts: `feet` (body, view and racket together, automatic) and `arm_` (the racket from the body, only the mouse)
- `src/ai.js` the seven robots. Skill is the `ROBOTS` table
- `src/render/ownserve.js` your own serve: bent low, side-on, arms and paddle along the end line, then up with the ball and through it. All forehand serves start from the same hold; on the backhand you face your opponent. The forehand arm hangs from a whole body (`BODY`), shaped after motion captures of top players and checked by putting a robot into it; Four poses for each side, button and way across the ball. `BODY`, `BODY_O` and `BODY_B` are the bodies of a forehand serve, a reverse pendulum (after Fan Zhendong) and a backhand serve (after Ovtcharov). Q sweeps the paddle to the left and E to the right, but it always goes the way your hand sweeps; `serveStroke` in `player.js` tells the draw back from the stroke
- `src/render/hands.js` your two arms, as far as you see them. The upper arm always leads out of the picture, in a sleeve; your free arm balances you in a rally and keeps clear of the paddle; `OwnShade` is the rest of your body, seen only as its shadow
- `src/feeds.js` Practice returns: the balls you can choose (`FEEDS`), the places (`PLACES`), and how each ball is worked out. Add a row to `FEEDS` for another ball, with a key for it in `src/ui.js`
- `src/render/serves.js` the robots' serving motions; which robot uses which is `serve.mix` in `ROBOTS`
- `src/match.js`, `src/world.js` rules and the game loop, no DOM, also runs in Node
- `src/hits.js` room for recorded paddle and table hits, empty here. Put your own into `src/hits.local.js`; `src/audio.js` plays them
- `src/synth.js` the other sounds, worked out from what vibrates, and the hits as long as there is no recording
  The balance of paddle and table hits is tuned to two recordings, "Ping pong sounds" by Aj_ (https://opengameart.org/content/ping-pong-sounds, CC0). The recordings themselves are not in the game
- `src/render/spectator.js` the cameras of "Watch a match", where two robots play and you look on: `node test/spectate.mjs`
- `src/render/camera.js` your own eyes: low while the ball is in play, up for a high ball, close over the ball on your serve, on the forehand where the eyes of that body are. Eye height above 1.50 moves back behind you
- `src/render/`, `src/audio.js`, `src/ui.js`, `src/main.js` everything you see and hear

Build: `npm install --ignore-scripts`, then `node build.mjs`. The page on the web: `node build.mjs https://darklian.github.io/third-ball/`.
Your own body, view and arm: `node test/person.mjs`, `node test/heights.mjs`, `node test/arm.mjs`. High and fast balls, sidespin serves: `node test/swings.mjs`. Heavy spin, and one sound for each hit: `node test/heavy.mjs`. Your serve is in your hand, and can miss: `node test/servehand.mjs`. Side-on under high balls: `node test/sideon.mjs`. Where you stand, look and reach for each side: `node test/common.mjs`. The weight of the paddle in your wrist: `node test/wrist.mjs`. How the whole body goes into a stroke: `node test/alive.mjs`, and the upper body with every swing: `node test/torso.mjs`. The balls you can choose, and your swing in slow motion: `node test/feeds.mjs`. The paddle you see is the one that hits: `node test/seeaim.mjs`. Nothing you see skips: `node test/nojumps.mjs`. Your serve goes the way your hand goes: `node test/serveway.mjs`. Short balls, leaning in over the table: `node test/short.mjs`. The paddle stays in the picture and early or late swings still meet the ball: `node test/air.mjs`, and on your serve: `node test/serveseen.mjs`. Serve swing: `node test/serveswing.mjs`. The serve carries on through the ball, on uneven frames too: `node test/servesmooth.mjs`. Serves pushed at an angle: `node test/serveangle.mjs`, swept right across: `node test/servesweep.mjs`. Joints of the serving arm: `node test/servearm.mjs`. High balls, hit when you push: `node test/highball.mjs`. Serves as a hand really makes them, drawn back first: `node test/humanserve.mjs`. WASD before the serve: `node test/servewalk.mjs`. The spin is that of the swing you see: `node test/seenspin.mjs`. Steady view: `node test/steady.mjs`. The racket as a crosshair: `node test/crosshair.mjs`. Aiming is up to the player: `node test/blind.mjs`. Laying the racket before a serve: `node test/servelay.mjs`. Serve practice without an opponent: `node test/solo.mjs`. What you see through your own eyes: `node test/view.mjs`, on your serve `node test/serveview.mjs`. Walking with the keys: `node test/walk.mjs`. Serve timing: `node test/serverisk.mjs`. Sounds, also as wav files: `node test/sound.test.mjs <folder>`. Robot footwork: `node test/walking.mjs 5 6 60`. Against what a real player's body does and a head camera shows (nothing skips at the hit, the arm stays in its shoulder, hands and paddle never cross, the opponent's wrist and neck): `node test/pro.mjs [serveR|serveL|rallyA|rallyB|foe]`, with `LOOK=1` for where the worst is. Tests: `npm test`. Difficulty simulations: `sh test/all.sh 150`. Serve heights: `node test/serves.mjs`. Careless errors: `node test/mistakes.mjs 5 expert casual 300`. Racket height: `node test/height.mjs`. Racket touching the ball, and forehand/backhand changes: `node test/contact.mjs casual 5 expert 60`. What each robot plays, its tricks and misses: `node test/variety.mjs 5 expert casual`. Smooth movement: `node test/motion.mjs 5 4`. Your own racket and serve sides: `node test/own.mjs`. Rough hands, how often shots miss the table: `node test/wild.mjs 5 standard 2 200`. Nobody walks into the table: `node test/walkin.mjs 6 5 60`. Long shots and lobs: `node test/longshots.mjs`, `node test/faraway.mjs`, `node test/tricks.mjs`.

## License

[PolyForm Noncommercial 1.0.0](LICENSE.md): use it, change it and share it for anything that is not commercial. [three.js](https://threejs.org), which the page includes, is under the MIT license.
