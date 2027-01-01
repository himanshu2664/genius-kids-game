# Genius Kids

A 3D school-life game for kids aged 4–12, played in the browser. Kids walk around a toy-like campus, go to class, play learning games, earn points and explore at recess. The full product plan is in [docs/PLAN.md](docs/PLAN.md).

## What's in it

- **A school day:** Pizza Café maths, recess with golden stars, the teacher's subject of the day (Potion Lab science, Word Bridge reading or Robot Paths coding), the Star Challenge, then home. Every class has questions for ages 4–6, 7–9 and 10–12, read aloud on request.
- **Worlds:** the campus, your own room to decorate, Space Academy (Rocket Fuel, fuelled together with friends), Ocean School (Reef Rescue), the Sports Field race and the Maker Lab, where kids build obstacle courses.
- **Rewards:** points buy hats, backpacks, shirts, pets, room things and dance moves in the School Shop. Four houses compete for the House Cup. Season 1's story: find the three pieces of the cracked bell.
- **Together:** rooms of up to 6 with invited friends. Made-up nicknames, preset phrases only, emotes, tag, report and block.
- **Grown-ups:** sign-up with an invite code; parent dashboard (progress, play-time and bedtime limits, approving courses, bring-a-friend codes); teacher dashboard (classes, printable picture-password login cards, subject of the day); admin page (invite codes, reports, statistics).
- English, Hindi and Spanish. Installable as an app; guest play works offline.

Backend: Supabase (database functions check every action; see [supabase/README.md](supabase/README.md)). Docs: [plan](docs/PLAN.md), [playtests](docs/PLAYTEST.md), [app stores](docs/APP_STORES.md), [paid plans](docs/PAYMENTS.md).

## Run it

```bash
npm install
npm run dev
```

Other commands:

```bash
npm test          # unit tests (every class game, points, schedule, rooms, guest rules, translations)
npm run build     # type-check and build to client/dist
npm run smoke     # build, then play a whole day, accounts and a shared room in a browser (needs Playwright)
```

Add `?mock` to the address to try accounts and rooms without a server (test codes: `PARENT1`, `TEACHER1`, `ADMIN1`; data stays in that browser).

## Layout

- `client/src/game/`: engine (rendering, movement, camera), game rules and school day, rooms, Maker Lab
- `client/src/worlds/`: campus, home, space, ocean, sports field, Maker Lab island
- `client/src/activities/`: class games and the shared quiz screen
- `client/src/data/`: guest (this device), online (Supabase) and mock backends
- `client/src/net/`: Supabase client, room channels, movement messages
- `client/src/ui/`: HUD, start screens, dashboards, shop, panels
- `client/src/player/`, `client/src/audio/`, `client/src/i18n/`, `client/src/core/`
- `supabase/migrations/`: database tables, functions and seed data
- `tests/`: unit tests and the browser smoke test
