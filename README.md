# LateApexRC

[Deutsch](README.de.md) · **English**

> **Public beta:** LateApexRC works, but it is still young. Expect rough edges and changes, and please [tell us](https://github.com/Silberkorn/late-apex-rc/issues) what you notice.

A driving trainer for 1/10 on-road RC cars. You steer with your own RC transmitter, plugged in over USB, and stand where you would stand at the track: on the driver's stand.

![Guided lap on the club track, seen from the driver's stand](docs/images/en/race-club.jpg)

- **Free driving:** six cone exercises on a parking lot that teach steering back to center in time, plus driving without any exercise on the lot or in an indoor hall.
- **Race track:** braking points and corners on an asphalt track or a carpet track. First guided, then with brake boards only, then on your own. Drive full laps or repeat a single corner.
- **Your transmitter:** any transmitter that shows up as a USB game controller. [Which ones work?](docs/transmitters.md) Please [report yours](https://github.com/Silberkorn/late-apex-rc/issues/new?template=test-report.yml). Steering expo and EPA for steering, throttle and brake can be set in the app.
- **Languages:** English, German, French and Spanish, for text and voice. French and Spanish have not been proofread by a native speaker yet.

**[User guide with screenshots](docs/guide.md)** · **[Downloads](https://github.com/Silberkorn/late-apex-rc/releases)** · **[Contributing, also with AI agents](CONTRIBUTING.md)**

## Why this exists

I wanted something my 8-year-old son could practice with, and something that lets me work on braking points and cornering in a targeted way. I had not found that in VRC Pro or similar simulators.

LateApexRC is not meant to replace VRC Pro or any other simulator. It is a small training aid that sits next to them.

## Install

Get the file for your system from the [releases page](https://github.com/Silberkorn/late-apex-rc/releases):

| System | File |
|---|---|
| Mac with Apple chip | `…-mac-arm64.dmg` |
| Mac with Intel chip | `…-mac-x64.dmg` |
| Windows | `…-windows.exe`, runs without installing |
| Linux | `…-linux.AppImage`, make it executable first |

This is a public beta. It has been run on Macs with Apple chip and, by a first tester, on Windows. **The Linux and Intel builds are untested**, so reports are very welcome.

The builds are not signed with a developer certificate, so your system will warn you on first start:

- **macOS:** try to open the app once, then allow it under System Settings, Privacy & Security.
- **Windows:** choose “More info”, then “Run anyway”.

When it starts, the app asks GitHub whether there is a newer version and shows a notice on the start screen. It sends nothing about you or your driving, and it also works offline.

## Run from source

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
git clone https://github.com/Silberkorn/late-apex-rc.git
cd late-apex-rc
npm install
npm run app
```

`npm run dev` starts it in the browser instead (Chrome or Edge recommended).

## What you cannot adjust yet

To keep things simple, the car itself cannot be tuned so far: no motor power, no geometry, no setup such as springs, dampers, tires or gearing. You choose between ready-made cars. What you can set is steering expo and EPA for steering, throttle and brake.

## How accurate is it?

The car values are plausible choices, not measurements from a real car. Braking points in meters are therefore only valid inside the simulation. What carries over is the sequence, where you look, and the timing.

The carpet track is modeled on the hall of the RC club MCC Fellbach, from an ultra-wide photo. Scale and driving direction are estimates.

## Project layout

| Folder | Content |
|---|---|
| `src/core` | geometry, path, racing line, storage |
| `src/sim` | car data, physics, barriers, autopilot |
| `src/input` | transmitter, calibration, expo and EPA, keyboard |
| `src/coach` | judging steering and braking, sound |
| `src/courses` | cone exercises and race tracks |
| `src/session` | flow of an exercise or a stint |
| `src/render` | 3D world and driver's view |
| `src/i18n` | all texts, one file per language |
| `src/ui`, `src/app.ts` | menus, display, wiring |
| `electron` | desktop shell |
| `tools` | recording voice lines, preparing textures, previews |

How to add cars, tracks, exercises and languages is described in [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Fonts, photos and libraries by others are listed in [THIRD-PARTY.md](THIRD-PARTY.md). The spoken lines are computer-generated. The name and banners of MCC Fellbach are not covered by the MIT license.
