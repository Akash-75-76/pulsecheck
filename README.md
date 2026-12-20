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

## The problem

Small teams often learn that their site or API is down from their users. When
it happens, they usually have no record of when it failed, how long it was
down, or what fixed it, so the same outage is harder to understand and
prevent next time. PulseCheck checks each URL on a schedule, opens an incident
automatically, and keeps the root cause and the fix with it.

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
┌─────────────┐  HTTP(S) + JSON, Bearer JWT  ┌───────────────┐   Mongoose   ┌──────────┐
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
copy .env.example .env
```

That's the Command Prompt / PowerShell copy command; on macOS or Linux use
`cp .env.example .env` instead.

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
copy .env.example .env
npm install
npm run dev
```

The `copy` step is optional — the default in `client/src/api/client.js` already
matches the server setup above. Once it's running, open
`http://localhost:5173`, sign up, and add a monitor.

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
one-time binary download ever fails in your environment, the project plan's fallback
was a separate `TEST_MONGO_URI` database instead; that fallback wasn't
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
  (DNS rebinding) — documented as an accepted limitation in the project plan, not
  fixed here.
- **A handful of IPv6 special-purpose ranges aren't blocked** (6to4
  `2002::/16`, Teredo, NAT64 `64:ff9b::/96`) — the ones the project plan names
  explicitly (loopback, private, link-local incl. the cloud metadata
  address, IPv4-mapped/compatible forms) are covered; the full IANA registry
  isn't.
- **A monitor's URL change, pause, or delete that happens while a check for
  it is already in flight** can still race with that check finishing — e.g.
  a check started against the old URL can overwrite a status you just reset
  by editing it. Identified during Task 7; not fixed, by design, in this
  pass.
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
  the project plan's stated scope (only the auth routes were asked to be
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

**Login:** the login page, with a link to sign up.

![Login page](docs/screenshots/login.png)

**Dashboard:** summary cards and the monitor list, with one monitor up, one down and one paused, and the 24-hour uptime of each.

![Dashboard](docs/screenshots/dashboard.png)

**Monitor detail:** the response-time chart and recent checks for a monitor that failed and then recovered.

![Monitor detail](docs/screenshots/monitor-detail.png)

**Incident notes:** a resolved incident showing its duration, what failed, the root cause and the resolution.

![Incident notes](docs/screenshots/incident-notes.png)

## AI development experience

Frigga requires using Code0 (their own VS Code extension), which did the
actual building; Claude Code was support only. Full log of every real task:
[`CODE0_NOTES.md`](./CODE0_NOTES.md). Plan summaries for each approved task
are also kept under [`.code0/tasks/`](./.code0/tasks/).

Five tasks, one of each kind, picked from the full log:

| Task | How Code0 helped | What I checked myself | Outcome |
|---|---|---|---|
| 3. Monitor API | Built the CRUD routes, ownership checks and tests | A paused monitor stays paused after a rename | 21 of 21 tests passed |
| 4. URL safety | Built the SSRF checks and tests | `localhost` is rejected in the app | 38 of 38 tests passed |
| 7. Flow and dashboard APIs | Added the incident notes and dashboard APIs | Uptime % matches the checks listed | 62 of 62 tests passed |
| 10. Missing tests | Found 3 untested rules and fixed flaky tests | Ran the full test suite on my laptop | 65 of 65 tests passed |
| 11. Checker bugs | Explained and fixed 3 real bugs | An `HTTPS://` address in capitals shows Up | 51 of 51 tests passed |

Test counts are from when each task was finished. The final suite has 66 tests.

**Task 3 — Monitor API** *(API creation)*. Reviewing Code0's plan before
any code was written caught a real bug: the plan would have derived the
update schema from `createMonitorSchema.partial()`, but in Zod 4,
`.partial()` keeps the original field defaults — so renaming a paused
15-minute monitor would have silently un-paused it and reset its interval
to 5 minutes. Code0 rewrote the update schema with no defaults instead, and
added a test for it. It also added the 2048-character URL limit and a
400 on an empty PATCH body, both requested before approval. It was asked
not to commit, and committed anyway, as 4 commits named after its own
subtasks. 21 of 21 tests passed, and Claude Code ran 35 checks against the
real server with two throwaway accounts — including that another user gets a
404 on every route for someone else's monitor, with that monitor
unchanged afterwards.

*What I checked myself:* I paused a monitor, changed its name in the app, and it stayed paused.

**Task 4 — URL safety (SSRF protection)** *(problem-solving)*. Code0's
first plan had a bug that would only show up on Linux: `new
URL("http://[::1]").hostname` keeps the brackets, so `net.isIP("[::1]")`
returns `0` and the address falls through to a DNS lookup — which happens
to return `::1` on Windows (so the address still gets blocked and the
tests pass), but fails on Linux, where a failed lookup is treated as safe,
letting `http://[::1]` straight through. The plan was rejected and sent
back with two changes: strip the brackets before calling `net.isIP`, with
a test that blocks `[::1]` even when the injected DNS lookup is made to
fail; and also block the older IPv4-compatible IPv6 form
(`::127.0.0.1` → `::7f00:1`). Code0 applied both (and committed again,
despite being asked not to). 38 of 38 tests passed, and Claude Code
tested 34 more tricky addresses, including several numeric-IP obfuscation
tricks (`2130706433`, `0x7f.1`, octal `017700000001`) that were correctly
blocked.

*What I checked myself:* With `ALLOW_PRIVATE_URLS=false`, I tried to add `http://localhost:4000` in the app and it was rejected.

**Task 7 — tracing the scheduler-to-incident flow, plus the incident notes
and dashboard APIs** *(code understanding)*. The flow is: find due monitors,
claim each one, run the check, save it, apply the incident rules, then open or
close the incident. Ownership of an incident is
checked through its monitor (not directly), so another user's incident
also returns a plain 404. The dashboard computes 24-hour uptime for every
monitor in a single MongoDB aggregation rather than one query per monitor.
62 of 62 tests passed, and Claude Code's checks against the real server
confirmed the uptime math (3 successes and 1 failure in 24 hours gave
75%, a check older than 24 hours was correctly excluded), a monitor with
no checks showed `null`, and editing another user's incident returned 404
leaving it unchanged.

*What I checked myself:* I compared the Up and Down checks on a monitor's page with its uptime % on the dashboard, and they matched.

**Task 10 — finding missing tests, and a real flaky-test bug**
*(testing)*. Every category in the project plan's minimum-tests list already had
coverage; comparing against other rules in the project plan instead turned up 3
untested cases (an invalid `intervalMinutes`, incident notes over 1000
characters, and the scheduler's handling of the duplicate-key error when
an incident is already open), each closed with a new test. Separately,
`npm test` sometimes failed because `monitors.test.js` didn't even start —
caused by every test file spinning up its own in-memory MongoDB in
parallel, with some missing `mongodb-memory-server`'s 10-second startup
limit under that contention (a different file failed each time), compounded
by real DNS lookups in the monitor tests occasionally exceeding Vitest's
5-second default test timeout under the same load. Fixed with
`fileParallelism: false` and `testTimeout: 20000` in `vitest.config.js`.
65 of 65 tests passed afterward.

*What I checked myself:* I ran `npm test` on my laptop and all 66 tests passed.

**Task 11 — debugging 3 real bugs in the checker** *(debugging)*. Given
3 bugs already found by testing (an uppercase `HTTPS://` always failing,
a slow-trickle server never timing out because Node's `timeout` option is
an idle timer that every byte resets, and a large response body still
downloading for seconds after the result was already returned), Code0
correctly diagnosed all three causes before touching any code, then fixed
them by comparing `new URL(url).protocol` instead of a case-sensitive
string prefix, replacing the idle timer with a hard total deadline, and
calling `res.destroy()` instead of draining the body. Two changes were
requested before accepting the fix: test the real effect (the server
seeing its connection close) rather than counting bytes, which would be
flaky; and make the hard deadline cover the whole check, including the
SSRF DNS lookup. 51 of 51 tests passed. Claude Code's review then found
one more gap: if the deadline fires *during* that DNS lookup, the HTTP
request could still start afterward with no limit. Code0 fixed it in the
final review (Task 12).

*What I checked myself:* I added `HTTPS://EXAMPLE.COM` in capital letters and the monitor showed Up.

Claude Code's own role, honestly: Claude Code (Anthropic) wrote the starter
backend (models, app.js, server.js) and the project plan, created the local
.env, reviewed Code0's plans and code, found bugs by testing (Zod
.partial() defaults, IPv6 bracket check, checker timeout/https/body-
draining), ran real-server checks and npm audit, and tidied commits.
Claude drafted most of CODE0_NOTES.md and parts of this README from the
session record. I did the checks in the "What I checked myself" lines, and
Claude helped word them. Claude Code also ran the live outage demo, and
Claude found the 3 client bugs by browser testing.
