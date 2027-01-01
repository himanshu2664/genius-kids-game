# Genius Kids: a multiverse of school life (3D)

## Context
The repo holds only `README.md` and a Python `.gitignore`, so this is a fresh start. You want a world-class, viral web game where kids aged 4–12 live a school life together, inspired by **Roblox** and **Bully** (Rockstar, PS2). So far you chose: 3D low-poly, shared rooms, invited friends only, in-game gifts bought with points, and Claude builds it with your guidance.

The game is original: its own name, characters, art, maps and music.

## Review of the previous plan
| Gap | Fix in this plan |
|---|---|
| Invite-only friends spread slowly, because young kids can't share links themselves | Growth goes through **teachers and parents**: one teacher class code brings 25–30 families |
| Graphics made in code look like a prototype, not a world-class game | A clear **art direction**, a professional asset base, and a budget for an artist and voices |
| No story, so little reason to come back after the novelty | A **season story**, **school houses** and a live event calendar |
| Roblox's real magic, making things, was left out | **Build Mode**: kids build and share obstacle courses and rooms with friends |
| Supabase Realtime is too loose for fast games like tag (no referee, about 1 update a second) | A dedicated **game server** (Colyseus) checks every move, 10–20 updates a second |
| No way to know if it's fun | Kid playtests every milestone and privacy-safe, anonymous play statistics |
| No sound, languages or accessibility | Music, effects and voiced teachers; translatable text; options for kids who can't read yet or have low vision |
| No plan for running costs | A free core game, with an optional paid family plan and school licence later |

## The pitch
> **"Your school. Every world. All your friends."**
> You're the new kid at a school that has portals to other worlds. Go to class, play at recess, run missions, earn points, deck out your room and build your own games. Your house competes against every other house in the world.

## What we borrow, and what we leave out
| Inspiration | What we take | What we leave out |
|---|---|---|
| Bully | A campus you roam freely, a clock and bell schedule, classes as mini-games, quirky teachers and classmates with routines, missions, cliques (turned into houses), unlockable areas and seasons | Fighting, bullying, pranks that hurt, punishment chases |
| Roblox | Expressive blocky avatar, playing with friends, many worlds, decorating, **building and sharing creations** | Public servers, open chat, strangers, real money buying advantages, unreviewed user content |

## Core game
**The campus (first world):** front gate, hallway with lockers, classrooms, library, science lab, gym, playground, cafeteria, your home room. Hidden corners and secrets reward exploring. Day and night lighting follows the in-game clock.

**A school day (10–15 minutes, the main loop):** bell → walk to class → lesson game → recess (roam, missions, multiplayer games) → second class → Star Challenge (the test) → home room (rewards, decorating, shop). Kids can also leave at any point and keep what they earned.

**Classes are real games, not quizzes with a 3D background.**

| Class | Example game |
|---|---|
| Maths | Run a cafeteria: make change, split pizzas into fractions |
| Science | Mix potions in the lab, grow plants against the clock |
| Reading | Spell words to build a bridge, finish a comic's speech bubbles from choices |
| Logic and coding | Program the class robot with arrow blocks |
| Art and music | Paint the hallway mural together, play a rhythm game in the band room |
| PE | Obstacle course, relay race, dodge-ball with soft foam balls |

Lessons follow common school curricula (for example Common Core, CBSE/NCERT), which sells it to parents and teachers. Questions adapt to each child's level, with hints and no fail state: 1–3 stars, and always a reward for effort.

**Characters:** 8–10 named teachers and classmates with voices, personalities and daily routines (the clumsy science teacher, the sporty twins, the shy librarian with a secret). They give missions and remember what you did for them.

**Houses (the cliques of Bully, made kind):** every kid joins one of four houses. Points from any child count toward their house. A weekly **House Cup** across all players is shown on a big scoreboard at school, so kids feel part of something huge without ever talking to strangers.

**Season story:** "The Multiverse Bell is cracked, and worlds are leaking into school." Each season (about 8 weeks) opens a new world, adds a story chapter, new missions and a finale event.

| World | Focus |
|---|---|
| Space Academy | Maths |
| Ocean School | Science and nature |
| Story Castle | Reading and words |
| Inventor Lab | Logic and coding |
| Dino Valley | History and earth science |

**Playing together:** up to 12 kids on one campus. Sit in the same class, co-op goals (fill the rocket fuel together), recess games (tag, relay quiz, treasure hunt, hide and seek), and a class photo at the end of the day.

**Build Mode (Roblox-inspired, from the second year of play):** build obstacle courses, mazes and rooms from blocks and props, then share with friends by code. No free text in creations, a parent approves before sharing, and only friends can play them.

**Points and the School Shop:** points come from classes, stars, missions, co-op and recess games. They buy outfits, hats, backpacks, emotes, pets, room and locker decorations. Every item has a fixed, visible price; no random boxes, expiring deals, trading or real money. Replays earn less, to stop farming.

**Coming back:** sticker book, yearbook, badges, clubs, the House Cup and season events. No streak pressure, no guilt messages.

**Three age tiers, one world**

| Tier | Ages | Differences |
|---|---|---|
| Little | 4–6 | Everything spoken aloud, tap where to go, a guide arrow, no timers |
| Junior | 7–9 | Short text with read-aloud, joystick or keys, simple missions |
| Senior | 10–12 | Multi-step missions, strategy games, Build Mode, optional friendly timers |

Friends of different ages share a campus; each gets tasks at their own level.

## Growth: how it becomes viral, safely
Kids under 13 can't be targeted by social media ads or share links themselves, so growth comes from the adults around them.

| Loop | How it works |
|---|---|
| **Teacher class codes** (biggest) | A teacher creates a free class and assigns lessons; 25–30 kids join, and each family can then continue at home. Free teacher dashboard with progress reports. |
| **Bring a friend** | A child's invite card, sent by the parent, gives both kids the same exclusive outfit once the friend finishes their first day |
| **Shareable moments for parents** | A weekly "report card" postcard and class photos, made for parents to share on WhatsApp or Instagram (avatars only, no real faces or names) |
| **Live events** | Sports Day, Science Fair, Graduation, plus local festivals, so there's always something new to talk about |
| **YouTube and creators** | A "creator mode" with clean camera angles and no personal info on screen, for family YouTubers |
| **App stores later** | The same web game wrapped as Android and iOS apps |

**Success measures:** day-1 return above 40%, day-7 above 20%, 3+ sessions a week, each active teacher bringing 20+ kids, and each new family inviting 0.3+ other families.

## Safety (non-negotiable)
- A parent or teacher creates the account. Kids have no email or password; they log in with a picture code.
- No real names or photos. Nicknames are picked from generated lists.
- No free-text or voice chat. Preset phrases and emotes only.
- Friends only by parent-approved codes or the teacher's class. No public rooms.
- Build Mode creations go through filters and parent approval before friends can see them.
- Play-time limits and bedtime set by parents. No ads, no tracking for ads. Parents can view and delete all data.
- Report and block buttons, and a moderator review queue.
- Before public launch, get legal advice on children's privacy rules where you release (COPPA in the US, GDPR in the EU, DPDP in India) and on school data rules for teacher accounts. Aim for a kidSAFE-style seal.

## Recommended build
| Part | Choice |
|---|---|
| 3D engine | Three.js + TypeScript + Vite, with the Rapier physics engine for movement and collisions |
| Art | A distinct, warm, toy-like low-poly style. Start from high-quality free (CC0) packs such as Kenney and Quaternius for speed, then an artist makes the signature characters and school |
| Animation and feel | Squash-and-stretch, particles, camera shake, satisfying sounds on every action: "game feel" is the difference between okay and world-class |
| Audio | Original music, sound effects, and voiced teachers (professional or licensed AI voices) |
| Real-time multiplayer | Colyseus game server (Node.js) as referee for rooms, movement and games |
| Accounts and data | Supabase Auth + Postgres with row-level security; points as a ledger |
| Web hosting | Vercel; game server on a host such as Fly.io, close to players |
| Install | Installable web app (PWA); later Android and iOS wrappers |
| Languages | All text in translation files from day one; English first, then Hindi and Spanish |
| Statistics | Privacy-safe, first-party, no personal data: which lessons kids finish, where they get stuck |

**Performance budget:** 30+ frames per second on a school Chromebook and a low-cost Android phone; first download under 15 MB; playable in under 10 seconds.

**Running cost (rough):** cheap until there are thousands of players a day. Supabase Pro is $25/month; the game server scales with concurrent players. An artist, a composer and voices are the main real costs if you want the world-class look.

## Planned layout
- `client/src/world/` (campus, rooms, portals), `client/src/player/` (avatar, controls, camera)
- `client/src/activities/` (one class game per file, shared interface), `client/src/npc/`
- `client/src/ui/`, `client/src/audio/`, `client/src/i18n/`
- `content/` (lessons, missions, dialogue, shop items as data by age tier)
- `server/` (Colyseus rooms and game rules)
- `supabase/migrations/`, `supabase/functions/`
- `shared/` (types used by client and server)

## Milestones
Each ends with something you can play. Your feedback decides the next step.

| # | Milestone | Done when |
|---|---|---|
| 1 | **Vertical slice:** avatar, camera, controls, one hallway + classroom + yard, polished art and sound, one teacher, one maths class game in 3 tiers, stars and points | It looks and feels great on a phone and a laptop, single player |
| 2 | **Playtest 1:** 5–10 kids play the slice | You have notes on what's fun and confusing; we fix it |
| 3 | **Together:** game server, invite codes, shared campus, emotes, tag at recess | 12 devices play together smoothly |
| 4 | **Accounts and school day:** parent and teacher sign-up, picture login, saved progress, full day schedule, 4 subjects, Star Challenge, School Shop, houses | A full day works with friends and progress is saved |
| 5 | **Closed beta:** teacher dashboard, parent dashboard, safety tools, translations, statistics | 3–5 classes use it for a month |
| 6 | **Launch, Season 1:** story chapter 1, first portal world, House Cup, Sports Day event, report-card postcards, bring-a-friend | Public launch |
| 7 | **Season 2 and beyond:** new world each season, Build Mode, app-store versions, paid family plan and school licence | Growth targets above are met |

**First build (on approval): Milestone 1 only.** No accounts, no servers, no costs, so you can judge the look and feel first.

### Status (January 2027)
Decisions since this plan: Supabase and Vercel on free plans; **no game server for now**, so rooms use Supabase Realtime and hold **6 players** (not 12); art is made in code for now; launch is a private, invite-only link first.

| # | Code | Still needs people |
|---|---|---|
| 1 | Done | Your feedback on look and feel |
| 2 | Playtest kit ready: [PLAYTEST.md](PLAYTEST.md) | 5–10 children with their parents' permission |
| 3 | Done: rooms of 6, smoothed movement, emotes, preset phrases, host-refereed tag, report and block | A test with 6 real devices |
| 4 | Done: invite-code sign-up, "Who's playing?", class login with picture passwords, saved progress, full day, Potion Lab, Word Bridge, Robot Paths, Star Challenge, shop, outfits, home room, houses | — |
| 5 | Done: parent, teacher and admin dashboards, play-time and bedtime limits, Hindi and Spanish, anonymous statistics | 3–5 classes for a month; a children's-privacy legal review before going public |
| 6 | Done: story chapter 1 (the cracked bell), Space Academy with co-op Rocket Fuel, House Cup, Sports Day race, postcard and photo, bring-a-friend codes | Public launch after the legal review |
| 7 | Started: Build Mode, Ocean School with Reef Rescue, installable web app; notes on [app stores](APP_STORES.md) and [paid plans](PAYMENTS.md) | Developer and payment accounts |

## Honest limits
- Claude can write the code, game systems, lessons, story and dialogue. A truly world-class look and voice need a human artist and voice actors (or carefully licensed tools), and only real kids can tell us if it's fun.
- Virality can't be guaranteed. The plan gives the game strong reasons to be shared; playtests and the numbers above tell us if it's working.

## What I need from you
- Milestone 1: a game name (working title "Genius Kids"), feedback on the look, a try on your phone.
- Milestone 2: kids to playtest, with their parents' permission.
- Milestone 3: go-ahead to create Supabase, Vercel and game-server accounts.
- Milestone 5: teachers or schools for the beta, and a budget decision on art, voices and legal advice.

## Verification
- `npm run build`, type checks and unit tests for collisions, scoring, points ledger, shop, tiers and content files.
- Playwright: walk the campus and finish a class at phone and laptop sizes, with screenshots for you; a frame-rate check in a throttled browser.
- From Milestone 3: automated bot players fill rooms (12 per room, 100 rooms) to test lag and server load; wrong or expired codes are refused.
- From Milestone 4: tests that one family or class can't read another's data, and that points can't be faked from the browser.
- Real kids playtest every milestone.
- Work goes on branch `claude/youthful-curie-q0nsz3`.
