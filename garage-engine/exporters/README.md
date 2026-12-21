# Exporters

One car, many destinations. The garage page and every exporter use the same engine, recipes and parts.

```
vehicles/*.js + parts/*.js      the car and the shared parts
        |  core/assemble.js     builds the chosen car
        +--> web/               the garage page
        +--> neutral.mjs        a plain car file that belongs to no game
                 +--> fivem/    the only place that knows FiveM's names and rules
                 +--> <next>/   another game goes here
```

## Export a car to FiveM

```
npm i meshoptimizer                          # once
pip install szio numpy pillow manifold3d     # once
node neutral.mjs kaido out '{"wheel":"mesh","rim":18}' kaido
python fivem/build.py out kaido out/fivem_kaido
python fivem/check.py out/fivem_kaido kaido
```

The files in `convert_these/` are the readable form of the game's files. They still have to be converted to
`.yft` and `.ytd` on Windows and placed in a folder called `stream/`. **No car from here has been loaded in the game yet.**

## Add another game

1. Make a folder next to `fivem/`.
2. Read `<car>.json` and `<car>.bin`. The format is below.
3. Map our part names to that game's names, and our materials to its materials.
4. Write a `check` that reopens the result and tests it against that game's rules.

Change nothing in `core/`, `parts/` or `vehicles/` for a game. If a game needs something the plain file lacks, add it to `neutral.mjs` so every exporter gets it.

## The plain car file

Metres. x is right, y is forward, z is up. The origin is on the ground, midway between the axles.

| Field | Meaning |
| --- | --- |
| `parts[]` | `part` (door_fl, hood, lamp_rr...), `mat` (paint, chrome, glass...), `lods` (4 detail levels) |
| `lods[].pos / nor / uv / ix` | `[byte offset, count]` into the `.bin`: 32-bit floats, and 32-bit whole numbers for `ix` |
| `wheel` | one wheel, facing the driver's side, with radius, rim and width |
| `rig` | where each part pivots, its parent, and for doors, hood and trunk the hinge axis and opening angle |
| `colors`, `config`, `size` | the customer's choices, and the car's length, wheelbase, track and mass |

## Known gaps in the FiveM exporter

- Windows do not shatter. That needs a break pattern for each window.
- Turn signals, brake and reverse lights share the headlight and taillight switches.
- No engine model under the hood, only the bay.
- The paint layer and collision material numbers in `fivem/build.py` need confirming in the game.
- Parts are fixed at export. They are not yet separate items in the game's own mod shop.
