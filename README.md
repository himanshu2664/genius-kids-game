# Genius Kids

A 3D school-life game for kids aged 4–12, played in the browser. Kids walk around a toy-like campus, go to class, play learning games, earn points and explore at recess. The full product plan is in [docs/PLAN.md](docs/PLAN.md).

## Milestone 1: vertical slice (single player)

- Pick a safe nickname (from preset word lists), an age band and a look
- Walk the campus: yard, hallway with lockers, classroom (keyboard, tap-to-walk or on-screen joystick)
- Meet Ms. Marigold and run the **Pizza Café** maths class, with questions for each age band:
  - 4–6: counting and "which has more", all read aloud
  - 7–9: making change and adding
  - 10–12: fractions and multiplication
- Earn 1–3 stars and points (points are kept as a ledger), then find 5 golden stars at recess
- Synthesised music and sound effects, read-aloud voice, progress saved in the browser

## Run it

```bash
npm install
npm run dev
```

Other commands:

```bash
npm test          # unit tests (lessons, points, collisions, nicknames)
npm run build     # type-check and build to client/dist
npm run smoke     # build, then play through in desktop and phone browsers (needs Playwright)
```

## Layout

- `client/src/world/`: campus, materials, effects
- `client/src/player/`: avatar, follow camera, input
- `client/src/activities/`: class games (one folder per game)
- `client/src/ui/`, `client/src/audio/`, `client/src/i18n/`, `client/src/core/`
- `content/`: lesson settings and dialogue as data
- `tests/`: unit tests and the browser smoke test
