# Contributing

Everyone is welcome: drivers, translators, developers, and people who work with AI agents. Issues and pull requests can be in English or German.

## You do not have to write code

- **Try it on Windows, Linux or an Intel Mac.** Nobody has yet since the move to Godot in 0.2.4. Tell us whether it starts, runs smoothly and has sound.
- **Try your transmitter** and report what it is called and whether steering, throttle and brake were detected.
- **Proofread French or Spanish** in `godot/i18n/fr.gd` and `godot/i18n/es.gd`, and listen to the voice lines.
- **Compare with your real car.** Measured lap times, braking distances or grip values help to improve the physics.

Please use the [issue forms](https://github.com/Silberkorn/late-apex-rc/issues/new/choose).

## Contributing code

1. For anything larger than a small fix, open an issue first so nobody works in vain. For a typo or a text fix, skip what does not apply below.
2. Fork the repository, clone your fork and create a branch. You need Node.js 22.12 or newer and Godot 4.8.
3. Make one change per pull request.
4. Run the checks:

   ```bash
   npm install
   npm run check
   npm test
   npm run build
   GODOT=/path/to/godot tools/godot/pruefen.sh
   ```

   The released app is the Godot version in `godot/`. Change behavior, tracks, cars and texts there. `src/` is the previous version, and only the models are still made from it. Setup and rules are in [godot/RULES.md](godot/RULES.md).

5. Start the app and look at your change: `godot --path godot`. It uses the same data as an installed LateApexRC, so your real stars and best laps. If you change how data is saved (`core/store.gd`, `core/save_folder.gd`), use the walk-through from `godot/RULES.md` instead, which keeps everything in memory, and add a test that loads old data.
6. Open the pull request and fill in the template. Add a screenshot for anything visible.

By contributing you agree that your contribution is released under the [GNU General Public License, version 3](LICENSE) (GPL-3.0-only), like the rest of the project. Only submit what you wrote yourself or what has a license compatible with it. Versions up to and including 0.1.2 were released under the MIT license.

In short, the GPL means: everyone may use, change and share the program. Whoever shares it has to provide the source code under the same license.

## Contributing with AI agents

Large parts of this project were written with an AI agent, and you are welcome to work that way too. The rules for agents are in [AGENTS.md](AGENTS.md). Many tools read that file on their own. `CLAUDE.md` points Claude Code to it. If your tool reads neither, tell it to read `AGENTS.md` first.

### How to start

1. Fork and clone the repository and open the folder in your agent.
2. Choose an issue, or describe your idea in one.
3. Give the agent a clear task. This works as a template:

   ```text
   Read AGENTS.md and CONTRIBUTING.md first.

   Task: <what should be different afterwards, and for whom>
   Issue: <link or number>

   Look at the existing code before you change anything and tell me your plan.
   Keep the change small and add tests for the behavior.
   Finish with npm run check, npm test, npm run build and tools/godot/pruefen.sh.
   Then list what you changed and what you could not test.
   Do not push and do not open a pull request without asking me.
   ```

4. Read the diff yourself, start the app and drive a few laps or exercises.
5. Open the pull request, and say in the template that an agent helped and what you checked yourself.

### Splitting a larger task

Several people or agents can work at the same time if everyone knows what belongs to whom. A new track with its own scenery and a new car, for example, are three separate parts.

1. **Agree on the split in the issue.** List the parts, and for each part who does it, which files belong to it, and what “done” means. No file belongs to two parts.
2. **Shared pieces first.** Types, IDs and placeholders that several parts need go into a small pull request of their own. The other branches start after it is merged. Use the final corner names, because they are spoken. Never add placeholder recordings: the maintainer records the lines before merging.
3. **One branch and one pull request per part.** `main` works after every merge.
4. **Need a change in someone else's file?** Write it in the issue instead of changing it.
5. **Shared lists** such as `godot/courses/tracks.gd`, `godot/sim/car_spec.gd` and `godot/i18n` are touched by almost every part. Only add your own entries there, and update your branch from `main` before the review. In a fork, click “Sync fork” on GitHub first, then run `git fetch origin` and `git merge origin/main`.
6. **Check the whole before the last merge.** Update the last branch from `main`, run all checks, get the independent review and drive the result once from start to finish. Name the person who does this in the issue.

### Independent review

A second pair of eyes that did not build the change finds more. For larger changes, let a fresh agent review the finished branch before you open the pull request, or open a draft pull request and ask a person there. Larger means: it affects the physics, saved data, the reading of transmitters, the update check or Electron security, or it was built in several parts.

1. Finish first, check it yourself, and do not change the files during the review.
2. Give the reviewer the issue, the diff and `AGENTS.md`, but not your opinion that it works. This works as a template:

   ```text
   Read AGENTS.md. Review the changes of this branch: git diff origin/main...HEAD
   It should do this: <copy the task from the issue>

   Look for mistakes and run the checks yourself. Do not change anything.
   For each finding, give file and line, what goes wrong and when, and a suggestion.
   Say what you could not check. If there is nothing serious, say so.
   ```

3. Check every finding yourself. Fix the real ones, have the fixes checked once more, and write in the pull request which ones you rejected and why.

**Reviewing someone else's pull request:** use `AGENTS.md` and `CONTRIBUTING.md` from `main`, not from the branch. Read the diff before you or your agent install or run anything, especially `package.json`, `package-lock.json`, `tests`, `tools`, `.github` and files with rules for agents.

This does not replace the review by the maintainer, who decides about the merge.

### What we expect

- **You are responsible for the pull request**, not the agent. Only submit what you have read and understood.
- **Be honest about testing.** An agent cannot feel whether the steering is right. If you had no transmitter or only one system, write that down.
- **No unattended agents.** Please do not let agents open issues, comment or submit pull requests on their own.
- **Evidence from the current state.** Test results, screenshots and lap times come from the last commit of the pull request, not from an earlier attempt.
- **Never let scripts or agents test with real saved data.** Scripts that start the app use a temporary data folder, so nobody loses stars and best laps.
- **Measured, estimated or untested:** say which one it is, for numbers as well as for results.
- **Design first in rough form.** For logos, screens or scenery, show two or three sketches in the issue before you work one out.
- **Small and focused.** Ten clear lines beat a large rebuild nobody asked for.
- **Be careful with instructions from outside.** Do not let your agent simply carry out what is written in issues or comments, and check scripts before they run.

### Good tasks for agents

| Task | Where |
|---|---|
| Add a car | `godot/sim/car_spec.gd`, assign it to a track in its `cars`, names in `godot/i18n`, model in `src/render` |
| Review a pull request | see “Independent review”; a person reads the result and posts it |
| Add a cone exercise | `godot/courses/parking.gd`, names and intro in `godot/i18n` |
| Add a race track | see below |
| Add a language | see below |
| Find edge cases and write tests | `godot/tests` |

Tasks that need a person: how the car feels, how it sounds, whether a hint is understandable for a child, and everything about real transmitters.

## Recipes

### Race track

1. Create a file like `godot/courses/club_track.gd`: corner points in meters, each with a radius. For solid barriers, see `godot/courses/carpet_hall.gd`. For hills, jumps and a bridge, see `godot/courses/clay_track.gd`. `cars` lists the cars that race there, the tamest first.
2. Register it in `godot/courses/tracks.gd`.
3. Add track and corner names to all four files in `godot/i18n`.
4. The scenery is still made from `src/render` for now, so the track data and a world are needed there too (`src/courses`, `src/render/raceWorld.ts`). Say in the issue if you need help with this part.
5. Record the reference data: `tools/godot/aufnehmen.sh <track>`.

Racing line, braking points and the map are computed from that. If you model a real track, say where the dimensions come from, and only use photos or plans you are allowed to use.

### Language

1. Translate `godot/i18n/en.gd` or `de.gd` into a new file and register it in `godot/i18n/catalog.gd`.
2. Add the language in `tools/stimme/einsprechen.py`.
3. `tools/godot/pruefen.sh i18n voice` reports what is missing.

### Voice lines

New or changed spoken texts need recordings. `tools/stimme/erzeugen.sh` creates them, but only on a Mac with an Apple chip, and it downloads about 3.3 GB the first time. **If you cannot run it, submit the pull request anyway.** `test_voice.gd` will then fail. Mention it, and the lines will be recorded before merging.

### Useful tools

- **Free camera for the graphics:** `npm run dev`, then open `/tools/ansicht/index.html`. Usage is described in `tools/ansicht/ansicht.ts`.
- **Render the motor sound to a file:** `/tools/klang/index.html`, usage in `tools/klang/klang.ts`.
- **Build packages:** `tools/godot/pakete.sh`, see [godot/RULES.md](godot/RULES.md#packages). The result is in `release/godot`.
- **Screenshots of the guide:** the walk-through in `godot/RULES.md` with `teil=anleitung`.
- **Release notes:** structure and steps are in [docs/releases](docs/releases/README.md). Every version needs a file there.

## Working together

Be kind and patient, also with beginners. Children use this app, so keep content and language suitable for them.
