# LateApexRC

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.png">
  <img src="docs/images/logo.png" alt="LateApexRC" width="460">
</picture>

[Deutsch](README.de.md) · **English**

> **Public beta:** LateApexRC works, but it is still young. Expect rough edges and changes, and please [tell us](https://github.com/Silberkorn/late-apex-rc/issues) what you notice.

A driving trainer for 1/10 RC cars, on-road cars, buggies and a monster van. You steer with your own RC transmitter, plugged in over USB, and stand where you would stand at the track: on the driver's stand.

![Guided lap on the club track, seen from the driver's stand](docs/images/en/race-club.jpg)

| | |
|---|---|
| ![The clay track with jumps and bridge](docs/images/en/race-clay.jpg) | ![The sports hall with wooden ramps](docs/images/en/race-arena.jpg) |
| ![Choosing a car](docs/images/en/choose-car.jpg) | ![Choosing a track](docs/images/en/choose-track.jpg) |

- **Free driving:** nine cone exercises on a parking lot: six for steering back to center in time, an oval and a small circuit to drive as long as you like, and braking into a box. Plus driving without any exercise: on the lot or on any of the five tracks, with the car of your choice.
- **Race track:** braking points and corners on five tracks. Drive on asphalt, carpet or clay with jumps and a bridge. Try the wooden ramps in the Sports hall and the red twin jumps in the Hangar. Both halls have a wall ride. First guided, then with brake boards only, then on your own. Drive full laps or repeat a single corner.
- **Cars:** a cup coupe and a fast prototype for asphalt and carpet, two off-road buggies for the clay track, sports hall and hangar, and a monster van that drives everywhere, lifts its front wheels and can tip over.
- **Marshal:** the space bar puts the car back on the track at any time, where it was driving or where it left the track. After a crash, a button on your transmitter does the same.
- **Your transmitter:** any transmitter that shows up as a USB game controller. [Which ones work?](docs/transmitters.md) Please [report yours](https://github.com/Silberkorn/late-apex-rc/issues/new?template=test-report.yml). Steering expo and EPA for steering, throttle and brake can be set in the app.
- **Drivers:** everyone has their own stars, best laps and settings. Expo and EPA can be saved for each car.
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

When it starts, the app asks GitHub whether there is a newer version and shows it on the start screen. You can also check yourself at the top right. It sends nothing about you or your driving, and it also works offline.

### Minimum requirements

This means “playable”: about 30 frames per second with simple graphics.

| | Windows | Mac |
|---|---|---|
| System | Windows 10, 64-bit | macOS 13 Ventura |
| Processor | 2 cores, Intel or AMD* | Apple chip or Intel |
| Memory | 8 GB* | 8 GB* |
| Graphics | integrated graphics from about 2017, such as Intel UHD 620, with WebGL 2* | the built-in one* |
| Free space | 500 MB | 300 MB |

\* Estimated, not tested on such computers. Measured on a Mac: the game needs about 1 GB of memory. If it runs well or badly on your older computer, [please tell us](https://github.com/Silberkorn/late-apex-rc/issues).

On Linux you need a current 64-bit system with an Intel or AMD processor; otherwise the same applies as for Windows.

If the picture stutters, the game simplifies its graphics by itself after a few seconds. If that is not enough, make the window smaller and close other programs. The keyboard is enough for practice, a [transmitter with USB](docs/transmitters.md) is better.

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

The carpet track is modeled on the hall of an RC club, from an ultra-wide photo. Scale and driving direction are estimates.

The clay track follows a real track. Its course was derived from a photo, heights and jumps are estimates. The sports hall is based on a video, its dimensions are estimates too. The hangar is based on video stills. Its dimensions are estimates and parts of the infield were filled in. The values of the buggies are assumptions as well, and so is how they behave in the air.

## Project layout

| Folder | Content |
|---|---|
| `src/core` | geometry, path, racing line, storage |
| `src/sim` | car data, physics, terrain heights, barriers, autopilot |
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

Copyright (C) 2026 Silberkorn. LateApexRC is free software under the [GNU General Public License, version 3](LICENSE) (GPL-3.0-only). Versions up to and including 0.1.2 were released under the MIT license and stay under it.

In short: you may use, change and share LateApexRC. If you share it, changed or not, you have to provide the source code under the same license. There is no warranty. Only the license text itself is binding.

Fonts, photos and libraries by others are listed in [THIRD-PARTY.md](THIRD-PARTY.md). The spoken lines are computer-generated.
