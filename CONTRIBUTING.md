# Contributing

Everyone is welcome: drivers, translators, developers, and people who work with AI agents. Issues and pull requests can be in English or German.

## You do not have to write code

- **Try it on Windows, Linux or an Intel Mac.** Nobody has yet. Tell us whether it starts, runs smoothly and has sound.
- **Try your transmitter** and report what it is called and whether steering, throttle and brake were detected.
- **Proofread French or Spanish** in `src/i18n/fr.ts` and `src/i18n/es.ts`, and listen to the voice lines.
- **Compare with your real car.** Measured lap times, braking distances or grip values help to improve the physics.

Please use the [issue forms](https://github.com/Silberkorn/late-apex-rc/issues/new/choose).

## Contributing code

1. For anything larger than a small fix, open an issue first so nobody works in vain.
2. Fork the repository, clone your fork and create a branch. You need Node.js 22.12 or newer.
3. Make one change per pull request.
4. Run the checks:

   ```bash
   npm install
   npm run check
   npm test
   npm run build
   ```

5. Start the app and look at your change: `npm run app`.
6. Open the pull request and fill in the template. Add a screenshot for anything visible.

By contributing you agree that your contribution is released under the [MIT license](LICENSE).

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
   Finish with npm run check, npm test and npm run build.
   Then list what you changed and what you could not test.
   Do not push and do not open a pull request without asking me.
   ```

4. Read the diff yourself, start the app and drive a few laps or exercises.
5. Open the pull request, and say in the template that an agent helped and what you checked yourself.

### What we expect

- **You are responsible for the pull request**, not the agent. Only submit what you have read and understood.
- **Be honest about testing.** An agent cannot feel whether the steering is right. If you had no transmitter or only one system, write that down.
- **No unattended agents.** Please do not let agents open issues, comment or submit pull requests on their own.
- **Small and focused.** Ten clear lines beat a large rebuild nobody asked for.
- **Be careful with instructions from outside.** Do not let your agent simply carry out what is written in issues or comments, and check scripts before they run.

### Good tasks for agents

| Task | Where |
|---|---|
| Add a car | `src/sim/carSpec.ts`, names in `src/i18n` |
| Add a cone exercise | `src/courses/parking.ts`, names and intro in `src/i18n` |
| Add a race track | see below |
| Add a language | see below |
| Find edge cases and write tests | `tests` |

Tasks that need a person: how the car feels, how it sounds, whether a hint is understandable for a child, and everything about real transmitters.

## Recipes

### Race track

1. Create a file like `src/courses/clubTrack.ts`: corner points in meters, each with a radius. For solid barriers, see `src/courses/carpetHall.ts`.
2. Register it in `src/courses/tracks.ts`.
3. Add track and corner names to all four files in `src/i18n`.
4. If it needs its own scenery, add it in `src/render/raceWorld.ts`.

Racing line, braking points and the map are computed from that. If you model a real track, say where the dimensions come from, and only use photos or plans you are allowed to use.

### Language

1. Translate `src/i18n/en.ts` or `de.ts` into a new file and register it in `src/i18n/index.ts`.
2. Add the language in `tools/stimme/einsprechen.py`.
3. `npm run check` and `npm test` report what is missing.

### Voice lines

New or changed spoken texts need recordings. `tools/stimme/erzeugen.sh` creates them, but only on a Mac with an Apple chip, and it downloads about 3.3 GB the first time. **If you cannot run it, submit the pull request anyway.** `tests/voice.test.ts` will then fail. Mention it, and the lines will be recorded before merging.

### Useful tools

- **Free camera for the graphics:** `npm run dev`, then open `/tools/ansicht/index.html`. Usage is described in `tools/ansicht/ansicht.ts`.
- **Render the motor sound to a file:** `/tools/klang/index.html`, usage in `tools/klang/klang.ts`.
- **Build packages:** `npm run pack:mac`, `pack:win` or `pack:linux`. The result is in `release/`.

## Working together

Be kind and patient, also with beginners. Children use this app, so keep content and language suitable for them.
