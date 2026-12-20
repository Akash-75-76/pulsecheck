# PulseCheck

An API and website uptime monitor. You give it a URL; it checks that URL on a
schedule, records whether it was up and how fast it responded, opens an
incident after two checks in a row fail, closes the incident the moment it
recovers, and lets you record what actually caused it and how you fixed it.

PulseCheck doesn't just tell you a site is down. It records what failed, for
how long, and what fixed it.

Built as a technical assessment for the Software Developer Intern role at
Frigga Cloud, using the MERN stack (MongoDB, Express, React, Node) with
[Code0](https://marketplace.visualstudio.com/items?itemName=frigga.code0) as
the main development tool.

## Features

- Sign up / log in with a JWT, kept in `localStorage`
- Create, list, edit, pause, resume and delete monitors (max 20 per user)
- Automatic checks on a 1/5/15-minute schedule, each with a 10-second timeout
- An SSRF check on every monitor URL — at save time and again right before
  each request — so the server can't be turned into a tool for probing
  internal addresses
- Incidents open automatically after 2 consecutive failures and close on the
  next success, with editable root cause and resolution notes
- A dashboard: totals (monitors, up, down, paused, open incidents) and each
  monitor's 24-hour uptime %
- A monitor detail page: a response-time chart, recent checks, and incidents
  with duration
- A small local "demo target" server you can flip between healthy and
  failing, to watch an incident open and close live
- Automated tests for the incident rules, URL safety, auth, monitors, the
  checker and the scheduler

## Tech stack

**Server:** Node.js, Express 5, Mongoose 9 (MongoDB), Zod 4 (validation),
jsonwebtoken + bcryptjs (auth), Helmet + CORS + express-rate-limit, Vitest +
Supertest + mongodb-memory-server (tests).

**Client:** React 18 + Vite (JavaScript, no TypeScript), React Router,
Recharts for the response-time chart, plain CSS — no UI library.

## Architecture

```
┌─────────────┐   HTTPS + JSON, Bearer JWT   ┌───────────────┐   Mongoose   ┌──────────┐
│   Browser    │ ───────────────────────────▶│  Express API  │─────────────▶│ MongoDB  │
│ (React app,  │◀─────────────────────────────│  (server/)    │◀─────────────│          │
│  client/)    │                              └──────┬────────┘              └──────────┘
└─────────────┘                                      │
                                                       │ reads/claims due Monitors,
                                                       │ writes Checks and Incidents
                                                       ▼
                                              ┌─────────────────────┐   plain HTTP GET    ┌────────────────────┐
                                              │  Scheduler loop      │────────────────────▶│  whatever URL the  │
                                              │  (every 15s, in the  │◀────────────────────│  user is monitoring │
                                              │  same server process)│  200-399 / error /  │  (incl. demo-target)│
                                              └─────────────────────┘   timeout            └────────────────────┘
```

The scheduler runs inside the same Node process as the API (started from
`server.js` after the database connects), not as a separate service — simple
for this project's size, at the cost of the scheduler stopping if the
process does (see Known limitations).

## Setup

### Server

```
cd server
copy .env.example .env   REM Windows Command Prompt
```

Edit `.env`:

| Variable | Meaning |
|---|---|
| `PORT` | API port (default `5000`) |
| `MONGO_URI` | Your MongoDB connection string |
| `JWT_SECRET` | Any long random string |
| `CLIENT_URL` | Where the React app runs (default `http://localhost:5173`) — CORS only allows this origin |
| `ALLOW_PRIVATE_URLS` | Set to `true` **only for the local demo** below, so a monitor can point at `localhost`. Ignored automatically if `NODE_ENV=production`. |

```
npm install
npm run dev
```

The API runs at `http://localhost:5000`, and the scheduler starts
automatically once MongoDB connects.

### Client

```
cd client
copy .env.example .env   REM optional - the default already matches the server above
npm install
npm run dev
```

Open `http://localhost:5173`, sign up, and add a monitor.

### Running the local demo (watch an incident open and close)

```
cd server
npm run demo-target
```

This starts a tiny server on `http://localhost:4000` that answers `200`
when "healthy" and `500` when "failing" (toggle it with
`GET http://localhost:4000/toggle`, e.g. by opening that URL in a browser or
`curl`-ing it). Since `localhost` is normally blocked by the SSRF check, set
`ALLOW_PRIVATE_URLS=true` in `server/.env` first, then add a monitor pointed
at `http://localhost:4000` with a 1-minute interval. Toggle it to failing and
wait for two check cycles — the monitor goes `down` and an incident opens.
Toggle it back healthy and wait one more cycle — it closes.

### Running the tests

```
cd server
npm test
```

Runs against an in-memory MongoDB (`mongodb-memory-server`) that's thrown
away afterward — this **never** touches your real database. If the package's
one-time binary download ever fails in your environment, CLAUDE.md's fallback
plan was a separate `TEST_MONGO_URI` database instead; that fallback wasn't
needed here.

The client has no automated tests yet; `cd client && npm run build` at least
confirms it compiles.

## API

All routes except health, signup and login need `Authorization: Bearer <token>`.

| Method | Route | Notes |
|---|---|---|
| GET | `/api/health` | |
| POST | `/api/auth/signup` | 201; 409 if the email exists |
| POST | `/api/auth/login` | 200; 401 with one generic message for wrong email or password |
| GET | `/api/monitors` | only the user's own |
| POST | `/api/monitors` | 201; max 20 per user |
| PATCH | `/api/monitors/:id` | name, url, intervalMinutes, isPaused |
| DELETE | `/api/monitors/:id` | 204; also deletes its checks and incidents |
| GET | `/api/monitors/:id/checks` | newest first, limit 100 |
| GET | `/api/monitors/:id/incidents` | newest first |
| PATCH | `/api/incidents/:id` | rootCause, resolutionNotes (max 1000 chars each) |
| GET | `/api/dashboard` | totals plus 24-hour uptime % per monitor |

Every route scopes its query to the logged-in user; another user's resource
returns a plain `404`, not a `403`, so its existence is never revealed.
Validation errors are `400` with `{ "message": "...", "errors": { "field": "..." } }`.
An invalid id is always `400`, never a `500`.

## Design decisions

- **Two failures before an incident, not one.** A single failed check could
  just be a brief network blip. Requiring two in a row cuts down on false
  alarms, at the cost of the first failure going unreported (see Known
  limitations).
- **Atomic claim with `findOneAndUpdate`.** The scheduler finds due monitors,
  then "claims" each one with a single `findOneAndUpdate` that matches the
  exact `nextCheckAt` it just read and moves it forward. If anything else
  (another pass, or the monitor getting paused) changed that document first,
  the match fails and the monitor is skipped — no monitor is ever checked
  twice for the same time slot, without needing a lock.
- **SSRF protection on every monitor URL.** The server makes outbound HTTP
  requests to whatever URL a user types, so that URL is checked — at save
  time *and* again right before every request — for anything pointing at a
  loopback, private, link-local or otherwise reserved address (covering
  IPv4, IPv6, and IPv4-mapped/IPv4-compatible IPv6). Otherwise this becomes a
  tool for scanning or hitting internal services from the outside.
- **Checks expire after 7 days.** `Check` documents have a TTL index, so the
  collection doesn't grow forever. The dashboard's uptime % only ever looks
  at the last 24 hours anyway, so this never affects anything the UI shows.
- **JWT in `localStorage`, not an httpOnly cookie.** Simpler to implement for
  a project this size, but it's a real trade-off: an httpOnly cookie can't be
  read by JavaScript at all, so it's meaningfully safer against XSS stealing
  the token. Worth revisiting if this became a real product.

## Known limitations

- **DNS can change between the safety check and the actual request.** The
  SSRF check re-runs right before every check, but there's still a small gap
  between resolving the hostname to check it and connecting to it
  (DNS rebinding) — documented as an accepted limitation in CLAUDE.md, not
  fixed here.
- **A handful of IPv6 special-purpose ranges aren't blocked** (6to4
  `2002::/16`, Teredo, NAT64 `64:ff9b::/96`) — the ones CLAUDE.md names
  explicitly (loopback, private, link-local incl. the cloud metadata
  address, IPv4-mapped/compatible forms) are covered; the full IANA registry
  isn't.
- **A monitor's URL change, pause, or delete that happens while a check for
  it is already in flight** can still race with that check finishing — e.g.
  a check started against the old URL can overwrite a status you just reset
  by editing it. Traced through in detail with Code0 (task 7); not fixed, by
  design, in this pass.
- **Login responds very slightly faster for an unknown email than for a
  wrong password** (the bcrypt comparison is skipped when there's no user to
  compare against), a timing side-channel that could reveal whether an email
  is registered even though the message is identical either way.
- **The incident-ownership check (`PATCH /api/incidents/:id`) takes a
  different number of database calls depending on whether the incident
  exists at all vs. exists but belongs to someone else** — the same category
  of timing side-channel as the login one above, just not previously
  written down.
- **The auth rate limit (10 requests / 15 min) is per-IP, in memory, and
  resets on restart** — fine for a demo, not for a real deployment behind a
  proxy or with multiple instances.
- **No rate limiting outside the auth routes** — e.g. `POST /api/monitors`
  triggers a real DNS lookup per request with nothing throttling it. Out of
  CLAUDE.md's stated scope (only the auth routes were asked to be
  rate-limited).
- **Required environment variables like `JWT_SECRET` aren't checked at
  startup** — a missing one fails confusingly on the first signup/login
  attempt instead of immediately when the server starts.
- **The scheduler runs inside the API process.** If the process sleeps or
  restarts (common on free hosts), monitoring stops until it's back.
- No password reset, email/Slack alerts, teams, public status pages or
  multi-region checks (all explicitly out of scope — see Future scope).

## Future scope

Email or Slack alerts on incidents, team/multi-user accounts per monitor,
public status pages, checks from multiple regions, password reset, and
moving the scheduler to its own process so it survives the API restarting.

## Screenshots

_TODO: add screenshots of the login page, dashboard, and monitor detail page
(with a chart and at least one incident) before submitting._

- [ ] Login / signup
- [ ] Dashboard with at least one monitor of each status
- [ ] Monitor detail page with a response-time chart
- [ ] An open incident with root cause and resolution notes filled in

## AI development experience

Frigga requires using Code0 (their own VS Code extension), which did the
actual building; Claude Code was support only. Full log of every real task:
[`CODE0_NOTES.md`](./CODE0_NOTES.md). Plan summaries for each approved task
are also kept under [`.code0/tasks/`](./.code0/tasks/).

Two tasks are fully written up in `CODE0_NOTES.md` right now:

**Task 1 — reviewing the Mongoose models.** Code0 initially refused the
task outright, because it had read `CLAUDE.md` (the private planning file)
and followed the rule there that Claude Code shouldn't do section 9 tasks —
it didn't yet know *it* was Code0, not Claude Code. One line added to
`CLAUDE.md` fixed that. On the second attempt it correctly found that the
scheduler's query (`isPaused` + `nextCheckAt`) had no matching compound
index, and that the incidents list had no index at all beyond the
one-open-incident constraint — both real gaps, both fixed. It missed that
`rootCause`/`resolutionNotes` weren't in the `Incident` model yet; that was
added on top of what Code0 suggested.

**Task 2 — the auth API.** Code0 proposed a plan that needed 7 changes
before approval (the specifics aren't filled in in `CODE0_NOTES.md` yet).
It then built the whole feature — validation, `requireAuth` middleware, the
controller and routes, rate limiting, and tests — in one go, and committed
it itself with a commit message that only named its last sub-task even
though the commit held all 14 files; that message was rewritten before
pushing. All 8 tests passed, and a manual pass against the real server
(signup, duplicate email, bad input, login, wrong password, the 73-byte
password edge case, malformed JSON, the 11th rate-limited request) matched
every rule in `CLAUDE.md`.

**TODO:** `CODE0_NOTES.md` doesn't yet have write-ups for tasks 3 through
12 (monitor API, URL safety, incident rules & checker, scheduler, incidents
& dashboard APIs, the React app, the test-gap pass, a real debugging
session, and the refactor review) even though the underlying work for most
of them is done and committed. Before picking the final "best 5" for
submission, those entries need to be filled in from what actually happened
in each of those sessions — this README deliberately doesn't invent them.

Claude Code's own role, honestly: Claude Code (Anthropic) wrote the starter
backend (models, app.js, server.js) and the project plan, created the local
.env, reviewed Code0's plans and code, found bugs by testing (Zod
.partial() defaults, IPv6 bracket check, checker timeout/https/body-
draining), ran real-server checks and npm audit, and tidied commits.
