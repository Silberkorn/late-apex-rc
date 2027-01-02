# Rules for the Godot version

The Godot version is the released app since 0.2.4. Behavior, tracks, cars, texts and voice lines are changed here and only here. `src/` is the previous version and no longer follows. One thing still comes from it: scenery and car models, see “Setting up after cloning”. [AGENTS.md](../AGENTS.md) applies here too, apart from what belongs to TypeScript, Three.js and Electron.

## Check

```bash
GODOT=/path/to/godot tools/godot/pruefen.sh
```

Needs Godot 4.8. Add part of a file name to run only some tests: `tools/godot/pruefen.sh car marshal`. Exit code 0 means everything passed. Missing types, whole-number division and runtime errors count as failures, also in files that no test uses. Loading data does not count as a check.

## Setting up after cloning

The models are made from `src/render` and not checked in, because they are large. Needs `npm install`, then once, and again after changes to `src/render`:

```bash
node tools/godot-export/erzeugen.mjs
```

The scenery is built from the track data in `src/courses`. Until a track has scenery made in Godot, a change to its route, ramps or barriers therefore has to be made there as well. `tests/modell_export.gd` compares the car data.

Then open `godot/` in the editor or run `godot --path godot`. That uses the real save folder. To see every page without it, use the walk-through, it takes photos with a simulated transmitter and keeps everything in memory. `teil` is `menue`, `fahrt`, `ergebnis`, `strecken` (with loading times and frame rates) or `anleitung` (all pictures of the guide, `--resolution 2560x1592`, then scale to 1280x796):

```bash
godot --path godot res://proben/rundgang.tscn -- bilder=/some/folder sprache=en teil=menue
```

## Packages

`VORLAGEN=/path/to/templates GODOT=/path/to/godot tools/godot/pakete.sh [mac] [windows] [linux]` builds into `release/godot`. `VORLAGEN` is the unpacked `templates` folder of the official export templates for exactly the same Godot version. Settings are in `export_presets.cfg`.

## Where things go

The layout follows the previous version, so its file is easy to find: `src/<folder>/<fileName>.ts` became `godot/<folder>/<file_name>.gd`, `tests/<name>.test.ts` became `godot/tests/test_<name>.gd`. `render` became `welt`. New files follow the same pattern.

## Names

- Classes keep their name: `RaceSession`, `BrakeCoach`, `Car`. One `class_name` per file, so each larger class or interface gets its own file, next to the others from the same source.
- Functions, fields and local variables: the same word in `snake_case`, so `yawRate` becomes `yaw_rate`. Private ones start with `_`. Constants stay in capitals.
- Free functions become static functions of a class named after the file: `racingLine.ts` becomes `RacingLine.compute_speed_profile(...)`.
- Getters become functions without parameters: `car.speed` becomes `car.speed()`.
- Taken by Godot, therefore different: `core/math.ts` is `MathUtil`, `Projection` is `PathHit`, `Corner` in `core/path.ts` is `PathCorner`.

## Already there

Use these, do not create your own: `MathUtil` (`core/math_util.gd`), `Vec2` (`core/vec2.gd`), `Surface` with the five surfaces (`sim/surface.gd`), `DriverInput` with `lever()` (`sim/driver_input.gd`). If two tasks need the same further type, it belongs to the task that ports its original file. Until that is merged, keep a stand-in inside your own file without `class_name` and report it.

## Shapes of data

| Original | Godot |
|---|---|
| interface with fixed fields | `RefCounted` class with typed fields |
| event (`{ type: 'lap', lap }`) | `Dictionary` with exactly the keys and strings of the original, `String` keys |
| result inside an event | `Dictionary` too, same keys; a whole `RaceCorner` appears as its `id` |
| `null` or missing number | a field is `NAN`, unless the key is left out in a `Dictionary` |
| `Infinity` | `INF` |
| `DriverInput` | class with `steer`, `throttle`, `wheel`, `trigger`; the last two are `NAN` when missing |
| `Ground` | `Callable` taking `x` and `y`, an invalid `Callable()` on flat tracks |
| `Float64Array`, `number[]` | `PackedFloat64Array` |
| `Float32Array` | `PackedFloat32Array`, keep it 32-bit as in the original |
| IDs, keys, saved data | unchanged, also upper and lower case |

## Saved data

`SaveFolder` keeps one file per key in `user://spielstand`, in the same format as the browser storage of the app. On the first start it takes over `spielstand.json`, which `electron/main.cjs` writes into the data folder of the app. Stored transmitter setups are left out on purpose: Godot counts axes differently. Expo and EPA stay and are found by vendor and product number (`Store._find`).

## Traps

- **No `Vector2` or `Vector3` in the logic.** They hold 32-bit numbers and drift away from the original. Use `float`.
- `smoothstep`, `round` and sorting behave differently from JavaScript. Use `MathUtil.smooth`, `MathUtil.round_js` and `MathUtil.sort_stable`.
- `%` only takes whole numbers. For `float` use `fmod`; both keep the sign of the left side, as in JavaScript.
- `5 / 2` is 2. Write `5.0 / 2.0`.
- `Packed…Array` is shared when it is assigned or passed on, like arrays in JavaScript (measured in 4.8). Use `duplicate()` where the original copies.
- Numbers in texts follow the language: French groups thousands with a narrow no-break space (U+202F), Spanish only from 10,000, and 7.005 becomes 7.01.
- There is no Unicode normalization. `voiceKey` needs a small table for the accents that occur in the texts.
- Random numbers in `engineSound.ts` use 32-bit whole numbers. Godot has 64, so cut off with `& 0xFFFFFFFF` and mind the sign.
- Logic (`core`, `sim`, `courses`, `coach`, `session`, `input` without devices) has no nodes, no scenes, no clock and no random numbers.

## Speed

GDScript is about ten times slower than the original: the racing line of one track takes 0.3 s instead of 0.03 s. Port it straightforwardly first. In `Car`, `Path.project`, `Relief.height` and `Barriers.collide`, which run a thousand times per simulated second, avoid creating objects. Function calls in inner loops cost a lot: writing out the small helper in `computeRacingLine` took the test from 1.2 s to 0.4 s. If loading a track or the motor sound takes longer than 1 s, report the measured time. Do not invent a shortcut.

## Reference data

`godot/tests/daten/*.json` holds recorded values of tracks and drives, so that an unintended change is noticed. Most were first calculated by the previous version, and the recorder in `tests/aufnahme.gd` reproduces them. It also shows exactly how each file came about.

After an **intended** change to a car, a track or the physics, record again and look at the difference in git:

```bash
GODOT=/path/to/godot tools/godot/aufnehmen.sh [part of a file name ...]
```

**Never record again, and never change the tolerances, just to make a test pass.** If you cannot explain a difference, report it. `mathe`, `eingabe`, `spielstand` and `klang` are fixed values of the previous version and are not recorded again.

| File | Content |
|---|---|
| `mathe` | example, see `tests/test_math_util.gd` |
| `autos` | all car specs, motor, drag, lap keys, cars per place |
| `strecke-<track>` | center, room, racing line; per car speed profile and corners, `sanft` with gas 0.6 and brake 0.5 |
| `parkplatz` | paths and cones of all exercises and loops |
| `auto` | drives with fixed inputs, flat and on the grounds in `tests/boeden.gd` |
| `banden` | a drive between barriers, and free distances |
| `gelaende-<track>` | heights, edges, banks, rails |
| `rennen-`, `wild-`, `helfer-`, `kurve-` | `RaceSession`: clean, with crashes, with the marshal called in the frames `rufe`, practicing corner 1 |
| `frei-<track>` | `FreeDrive`; the marshal is called in the frames `rufe` and whenever `crashed` is true before a frame |
| `uebungen` | parking exercises, loops, braking |
| `eingabe`, `spielstand` | expo, EPA, transmitter setup; a made-up save file from 0.2.2 |
| `saetze` | numbers, times and composed sentences in all languages |
| `klang` | levels, hearing, and every 97th sample of the sound loops |

Points of a path are `[x, y, s, heading, curvature]`. `null` means no number: infinite in distances, missing in results such as `meanBrakeDelta`, no ground in `boden`. `Pruefung` accepts `NAN` and `INF` for it. Drives have `eingaben` (one `[steer, throttle]` per frame at 1/60 s), `lagen` (every sixth frame, columns in `spalten`, the first is the start) and `ereignisse` (`[frame, event]`).

### How close is close enough

| What | Allowed |
|---|---|
| tracks, lines, settings | 0.000001 |
| heights and everything from 32-bit arrays | 0.00001 |
| position in drives up to frame `sicherBis` | 0.001 m |
| angles in drives up to frame `sicherBis` | 0.001 rad |
| other numbers in `lagen`: speeds, `z`, `s`, `guide`, `lapTime` | 0.001; `s` may also be one whole lap apart |
| `airborne`, `rolledOver`, `onTrack`, `crashed`, `dir`, `laps` | the same |
| `landungen`, `stoesse` | same order, at most 3 frames apart, strength 0.001 |
| `summary` | 0.001 |
| events up to frame `sicherBis` | same order, at most 3 frames apart, numbers 0.001 |
| sound loops | 0.0001 |

Without `sicherBis` the whole drive counts. Jumps and hits amplify even the tiniest rounding difference until it is a different drive, in the original as well. `sicherBis` is the last frame before that happens, measured by moving the car by 0.000000000001 m. What comes after it must not be compared; `Pruefung.ereignisse` takes it as its last argument. `summary` is `summarize` of the results of the first `summaryAus` `corner` events, all of them before `sicherBis`.

For `rennen-…` there is a second test: `race_driver` drives on its own for 60 s. Lap times may differ by 0.05 s from the recording, and there must be no `reset`.
