# The Sword Saint

Plays in the browser, on a computer or a phone. It is a plain static site: serve this folder with any web server, for example `python3 -m http.server`, and open it. There is nothing to build, no account and no other site involved. A downloaded copy also plays with a double click on `index.html`.

**GitHub Pages:** Settings, Pages, Deploy from a branch, `main`, `/ (root)`.

| | Mouse and keys |
|---|---|
| Walk | A D |
| Cut | left click |
| High, low | W or Shift + left click |
| Thrust | E + left click |
| Block | right click |
| Roll | Space |
| Leap | Shift + Space |

| | Phone and tablet |
|---|---|
| Walk | slide the left thumb |
| Stance | slide it up or down |
| Roll, dash back | double tap forward, back |
| Block, low, high | the three buttons on the right |

A gamepad works too. The browser needs WebGL 2.

The page loads `game.*.js`, which is `src/`, `engine/` and `fighters/` in one file. `src/` is the game, `engine/` the rules and the drawing, `fighters/` one folder a fighter, `live/` and `tables/` their drawings and joints, `stage/` the backdrops, `app/` the icon and fonts.
