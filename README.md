# Third Ball: table tennis simulator

**English** | [繁體中文](README.zh-TW.md)

**Play it: https://darklian.github.io/third-ball/** (Chrome or Edge on a PC, with a mouse and keyboard)

[![Eight seconds of a match through the player's eyes: around the net, a smashed lob, and a shot behind the back](media/preview.webp)](https://darklian.github.io/third-ball/media/match.mp4)

*Axiom against Axiom, through your own eyes. Click for the whole match with sound (4:24).*

The game is free. If you like it, you can [donate on Ko-fi](https://ko-fi.com/darklian).

## Strokes

Recorded in the game, through your own eyes, and slowed down around the hit. The little mouse shows the way your hand goes, and which buttons and keys to hold. The same recordings are in the game, under **Strokes**.

<table>
<tr>
<td width="33%" valign="top"><img src="media/strokes/drive.gif" alt="Forehand drive" width="100%"><br><b>Forehand drive</b><br><kbd>No button</kbd><br>Put the racket on the ring, then push forward as it closes.</td>
<td width="33%" valign="top"><img src="media/strokes/block.gif" alt="Block" width="100%"><br><b>Block</b><br><kbd>No button</kbd><br>Only put the racket on the ring. Do not push.</td>
<td width="33%" valign="top"><img src="media/strokes/loop.gif" alt="Forehand topspin" width="100%"><br><b>Forehand topspin</b><br><kbd>Left button</kbd><br>Draw back a little, then push forward fast.</td>
</tr>
<tr>
<td width="33%" valign="top"><img src="media/strokes/backhand.gif" alt="Backhand topspin" width="100%"><br><b>Backhand topspin</b><br><kbd>Left button</kbd><br>Push forward fast. A ball at your body or on the other side is a backhand by itself.</td>
<td width="33%" valign="top"><img src="media/strokes/push.gif" alt="Backspin push" width="100%"><br><b>Backspin push</b><br><kbd>Right button</kbd><br>Push forward gently under a backspin ball.</td>
<td width="33%" valign="top"><img src="media/strokes/aim.gif" alt="Aiming to the side" width="100%"><br><b>Aiming to the side</b><br><kbd>Left button</kbd><br>Push at an angle: the ball goes the way you push.</td>
</tr>
<tr>
<td width="33%" valign="top"><img src="media/strokes/hook.gif" alt="Sidespin loop" width="100%"><br><b>Sidespin loop</b><br><kbd>Left button</kbd> + <kbd>Q</kbd><br>Push forward fast. Q brushes the ball to the left, E to the right.</td>
<td width="33%" valign="top"><img src="media/strokes/fast.gif" alt="Fast and deep" width="100%"><br><b>Fast and deep</b><br><kbd>Left button</kbd> + <kbd>W</kbd><br>Press W once the ball is on its way, and push hard. It has to be a clean hit.</td>
<td width="33%" valign="top"><img src="media/strokes/drop.gif" alt="Drop shot" width="100%"><br><b>Drop shot</b><br><kbd>Right button</kbd> + <kbd>S</kbd><br>Press S once the ball is on its way, and push gently.</td>
</tr>
<tr>
<td width="33%" valign="top"><img src="media/strokes/banana.gif" alt="Banana flick" width="100%"><br><b>Banana flick</b><br><kbd>Left button</kbd> + <kbd>E</kbd> + <kbd>W</kbd><br>A short ball on the backhand, over the table: push forward fast. Left-handed, hold Q instead of E.</td>
<td width="33%" valign="top"><img src="media/strokes/smash.gif" alt="Smash" width="100%"><br><b>Smash</b><br><kbd>No button</kbd><br>A high ball: put the racket on the ring, wait until the ball has come down, then push hard.</td>
<td width="33%" valign="top"><img src="media/strokes/lob.gif" alt="Lob" width="100%"><br><b>Lob</b><br><kbd>S</kbd><br>Hold S early to back away from the table, then push gently.</td>
</tr>
<tr>
<td width="33%" valign="top"><img src="media/strokes/topserve.gif" alt="Topspin serve" width="100%"><br><b>Topspin serve</b><br><kbd>Space</kbd> + <kbd>Left button</kbd><br>Space throws the ball up. Push through it as it falls.</td>
<td width="33%" valign="top"><img src="media/strokes/backserve.gif" alt="Backspin serve" width="100%"><br><b>Backspin serve</b><br><kbd>Space</kbd> + <kbd>Right button</kbd><br>Space throws the ball up. Push gently through it as it falls.</td>
<td width="33%" valign="top"><img src="media/strokes/sideserve.gif" alt="Sidespin serve" width="100%"><br><b>Sidespin serve</b><br><kbd>Space</kbd> + <kbd>Right button</kbd> + <kbd>E</kbd><br>Space throws the ball up. Draw the mouse to the left, then sweep it to the right through the falling ball. With Q, the other way round.</td>
</tr>
</table>

## Suggestions and bugs

Ideas are welcome, big or small.

- **A suggestion, a question or a bug:** [open an issue](https://github.com/DarkLian/third-ball/issues/new). For a bug, say what you did, what happened, and which browser you use.
- **A change you made yourself:** [open a pull request](https://github.com/DarkLian/third-ball/pulls). Please run `npm test` first.

English and Chinese are both fine.

## Build

```sh
npm install --ignore-scripts
node build.mjs
```

This makes `table-tennis.html`, one self-contained file that works offline. Only the recordings under "Strokes" are apart from it, in `media/strokes/`: without that folder they come from the web.

`index.html` is the page on the web, also one file. To make it as well:

```sh
node build.mjs https://darklian.github.io/third-ball/
```

## Code

### Game

- `src/physics.js`: ball flight (drag, Magnus), table, net, floor and rubber contact, 1 ms swept steps
- `src/solver.js`: finds the blade angle for a swing; it never touches the ball
- `src/player.js`: mouse and keyboard to racket. Assist levels are the `ASSISTS` table
  - W and S belong to the stroke when pressed while the ball comes (`MEANT`: fast and deep, or soft and short), and walk when pressed at any other time
  - Sideways it has two parts: `feet` (body, view and racket together, automatic) and `arm_` (the racket from the body, only the mouse)
  - When you hit it counts (`WHEN`): early goes across the table, late down the line. Drawing the mouse back first is a back swing (`LOAD`)
- `src/ai.js`: the seven robots. Skill is the `ROBOTS` table. `choosePlan` picks the shot, `work` turns it into a swing
- `src/feeds.js`: Practice returns: the balls you can choose (`FEEDS`), the places (`PLACES`), and how each ball is worked out. Add a row to `FEEDS` for another ball, with a key for it in `src/ui.js`
- `src/moves.js`: the recorded strokes: names, keys, and how each one is played. `node tools/record.mjs [id]` records them again after `node build.mjs` (needs Playwright and ffmpeg)
- `src/match.js`, `src/world.js`: rules and the game loop, no DOM, also runs in Node

### What you see

- `src/render/camera.js`: your own eyes: low while the ball is in play, up for a high ball, close over the ball on your serve, on the forehand where the eyes of that body are. Eye height above 1.50 moves back behind you
- `src/render/hands.js`: your two arms, as far as you see them
  - The upper arm always leads out of the picture, in a sleeve; your free arm balances you in a rally and keeps clear of the paddle
  - `OwnShade` is the rest of your body, seen only as its shadow
- `src/render/ownserve.js`: your own serve: bent low, side-on, arms and paddle along the end line, then up with the ball and through it
  - All forehand serves start from the same hold; on the backhand you face your opponent
  - The forehand arm hangs from a whole body (`BODY`), shaped after motion captures of top players and checked by putting a robot into it
  - Four poses for each side, button and way across the ball. `BODY`, `BODY_O` and `BODY_B` are the bodies of a forehand serve, a reverse pendulum (after Fan Zhendong) and a backhand serve (after Ovtcharov)
  - Q sweeps the paddle to the left and E to the right, but it always goes the way your hand sweeps; `serveStroke` in `player.js` tells the draw back from the stroke
- `src/render/serves.js`: the robots' serving motions; which robot uses which is `serve.mix` in `ROBOTS`
- `src/render/spirit.js`: what opponents do when the ball is not in play: seven victory dances after famous ones (`DANCES`: Pip the [Griddy](https://en.wikipedia.org/wiki/Griddy), Dexter Peter Crouch's robot, Mira [Roger Milla](https://en.wikipedia.org/wiki/Roger_Milla) at the corner flag, Viktor Ronaldo's Siu, Sora Gangnam Style, Zenith Usain Bolt's To Di World, Axiom the [moonwalk](https://people.howstuffworks.com/moonwalk.htm)), short reactions (`MOODS`) and who does what (`NATURE`). Only a picture: it never reaches the ball or the match
- `src/render/spectator.js`: the cameras of "Watch a match", where two robots play and you look on
- `src/pad.js`: the little mouse in the corner: where your hand has just been, and what you hold
- The rest of `src/render/`, `src/ui.js` and `src/main.js`: everything else on the screen

### What you hear

- `src/audio.js`: plays the sounds
- `src/hits.js`: the recorded paddle and table hits, cut from "Ping pong sample" by freesound_community on [Pixabay](https://pixabay.com/service/license-summary/). They stay under the Pixabay Content License, not the licence of this game
- `src/synth.js`: the other sounds, worked out from what vibrates, and the hits if the recording cannot be played
  - The balance of paddle and table hits is tuned to two recordings, ["Ping pong sounds" by Aj_](https://opengameart.org/content/ping-pong-sounds) (CC0). Those two are not in the game

## Tests

`npm test` runs the main ones. Each can also be run on its own:

<details>
<summary><b>Your body, view and racket</b></summary>

| What it checks | Command |
|---|---|
| Your own body, view and arm | `node test/person.mjs`<br>`node test/heights.mjs`<br>`node test/arm.mjs` |
| What you see through your own eyes | `node test/view.mjs` |
| Steady view | `node test/steady.mjs` |
| Nothing you see skips | `node test/nojumps.mjs` |
| The racket as a crosshair | `node test/crosshair.mjs` |
| Aiming is up to the player | `node test/blind.mjs` |
| The paddle you see is the one that hits | `node test/seeaim.mjs` |
| The paddle stays in the picture, and early or late swings still meet the ball | `node test/air.mjs` |
| Racket height | `node test/height.mjs` |
| The weight of the paddle in your wrist | `node test/wrist.mjs` |
| How the whole body goes into a stroke | `node test/alive.mjs` |
| The upper body with every swing | `node test/torso.mjs` |
| Every swing runs on after the ball, and never stops or skips | `node test/arc.mjs` |
| Where you stand, look and reach for each side | `node test/common.mjs` |
| Your own racket and serve sides | `node test/own.mjs` |
| Walking with the keys | `node test/walk.mjs` |
| Nobody walks into the table | `node test/walkin.mjs 6 5 60` |
| Against what a real player's body does and a head camera shows: nothing skips at the hit, the arm stays in its shoulder, hands and paddle never cross, the opponent's wrist and neck. `LOOK=1` shows where the worst is | `node test/pro.mjs [serveR\|serveL\|rallyA\|rallyB\|foe]` |

</details>

<details>
<summary><b>Your serve</b></summary>

| What it checks | Command |
|---|---|
| Your serve is in your hand, and can miss | `node test/servehand.mjs` |
| Your serve goes the way your hand goes | `node test/serveway.mjs` |
| Laying the racket before a serve | `node test/servelay.mjs` |
| WASD before the serve | `node test/servewalk.mjs` |
| Serves as a hand really makes them, drawn back first | `node test/humanserve.mjs` |
| Serve swing | `node test/serveswing.mjs` |
| The serve carries on through the ball, on uneven frames too | `node test/servesmooth.mjs` |
| Serves pushed at an angle | `node test/serveangle.mjs` |
| Serves swept right across | `node test/servesweep.mjs` |
| Joints of the serving arm | `node test/servearm.mjs` |
| What you see on your serve | `node test/serveview.mjs` |
| The paddle stays in the picture on your serve | `node test/serveseen.mjs` |
| Serve timing | `node test/serverisk.mjs` |
| Serve heights | `node test/serves.mjs` |
| Serve practice without an opponent | `node test/solo.mjs` |

</details>

<details>
<summary><b>Balls, spin and sound</b></summary>

| What it checks | Command |
|---|---|
| High and fast balls, sidespin serves | `node test/swings.mjs` |
| High balls, hit when you push | `node test/highball.mjs` |
| Side-on under high balls | `node test/sideon.mjs` |
| Short balls, leaning in over the table | `node test/short.mjs` |
| Long shots, lobs and trick shots | `node test/longshots.mjs`<br>`node test/faraway.mjs`<br>`node test/tricks.mjs` |
| Heavy spin, and one sound for each hit | `node test/heavy.mjs` |
| A harder push is never a much weaker ball, and the word on each hit | `node test/harder.mjs` |
| Every stroke of the game can be played, and W and S as part of it | `node test/strokes.mjs` |
| The banana flick, as it is seen and as it is hit | `node test/banana.mjs` |
| Early goes across the table and late down the line, a back swing gives more, and a clean hit never misses | `node test/timing.mjs` |
| A forehand is as easy to reach as a backhand | `node test/forehand.mjs` |
| A swing goes round you in an arc, with the ball on the middle of the blade, and is not an arm put out to it | `node test/round.mjs` |
| Your arm is shaped like an arm, your view goes with the swing, and a high ball is hit in front of you | `node test/ownarm.mjs` |
| The spin is that of the swing you see | `node test/seenspin.mjs` |
| The balls you can choose, and your swing in slow motion | `node test/feeds.mjs` |
| The recorded strokes, and the mouse on the screen | `node test/moves.mjs` |
| Sounds, also as wav files | `node test/sound.test.mjs <folder>` |

</details>

<details>
<summary><b>Robots and difficulty</b></summary>

| What it checks | Command |
|---|---|
| The robots play real strokes, and with an arm a person could have | `node test/bots.mjs` |
| What each robot plays, its tricks and misses | `node test/variety.mjs 5 expert casual` |
| Robot footwork | `node test/walking.mjs 5 6 60` |
| Smooth movement | `node test/motion.mjs 5 4` |
| Racket touching the ball, and forehand/backhand changes | `node test/contact.mjs casual 5 expert 60` |
| Careless errors | `node test/mistakes.mjs 5 expert casual 300` |
| Rough hands: how often shots miss the table | `node test/wild.mjs 5 standard 2 200` |
| Opponents dance, react and fidget with a body that never stretches, slides or jumps, stop before the ball is played, and play exactly the same match as without it | `node test/lively.mjs` |
| The cameras of "Watch a match" | `node test/spectate.mjs` |
| Difficulty simulations | `sh test/all.sh 150` |

</details>

## License

- **The game:** [PolyForm Noncommercial 1.0.0](LICENSE.md). Use it, change it and share it for anything that is not commercial.
- **[three.js](https://threejs.org)**, which the page includes: MIT license.
- **The recorded hits:** [Pixabay Content License](https://pixabay.com/service/license-summary/).
