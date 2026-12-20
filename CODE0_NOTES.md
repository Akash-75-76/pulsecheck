# Code0 notes

This is the full log of the real development tasks I did with Code0, the Frigga VS Code extension. The README lists the best five.

Claude Code was a support tool. It helped with setup, reviewed Code0's output and ran checks. Each entry says which checks Claude Code did. Claude drafted these entries from the session record, and I reviewed them.

---

## Task 1: Review the Mongoose models

**Type:** application understanding

- **What I asked:**
  > Read section 6 of CLAUDE.md, then review my four Mongoose models. Are the indexes right for finding due monitors, loading recent checks and allowing one open incident per monitor? Suggest changes with reasons, but don't edit the files.

- **What Code0 did or suggested:**
  - **First attempt: Code0 refused.** Code0 uses Claude as its AI provider. It loaded `CLAUDE.md`, the project's private planning file, and followed the rules written there for Claude Code, which say not to write section 9 tasks. It told me to take the task to Code0. Claude Code added one line to `CLAUDE.md` saying that Code0 is the builder. Then I started a new Code0 chat and ran the task again.
  - **Second attempt: Code0 read all four models and suggested:**
    - **Monitor:** replace the single `nextCheckAt` index with a compound `{ isPaused: 1, nextCheckAt: 1 }` index. It matches the scheduler's query (exact match on `isPaused`, then a range on `nextCheckAt`).
    - **Check:** no change. `{ monitor: 1, checkedAt: -1 }` already serves "recent checks, newest first".
    - **Incident:** keep the partial unique index (one open incident per monitor). Add `{ monitor: 1, startedAt: -1 }` for the incidents list, because the partial index only covers open incidents.
    - **User:** no change. The unique `email` index serves signup and login.

- **How it helped:** It found that the scheduler's query did not have a matching index, and that the incidents list had no index at all.

- **Checks done by Claude Code:**
  - Compared every claim with the real model files and the queries in section 6. All of Code0's points were correct.
  - Pointed out what Code0 missed. The `rootCause` and `resolutionNotes` fields from section 6 were not in the Incident model yet. A partial index on `nextCheckAt` (only monitors that are not paused) would also work. It also noted that the Check index serves the dashboard's 24-hour uptime query.
  - After Code0 applied the changes, loaded each model and printed its indexes, and tested the 1000-character limit: 1001 characters is rejected, 1000 is accepted.

- **What I accepted or rejected, and why:**
  - **Accepted** both index changes.
  - **Added** a request for the two missing fields (`rootCause`, `resolutionNotes`, max 1000 characters). Code0 applied all of it.
  - **Did not use** the partial-index alternative. At this size, Code0's compound index works just as well.
- **Final outcome:** Both index changes and the two new fields are in the models. Committed and pushed as `8e1b34a`.

---

## Task 2: Auth API

**Type:** API creation

- **What I asked:** the Task 2 prompt from my plan: build signup and login using the existing User model, with routes, controller, Zod validation, `requireAuth` middleware, rate limiting and Supertest tests, and show the plan before editing. Code0 saved a summary of the approved plan in `.code0/tasks/6b26d6411e966c2ba1d56cda.md`.

- **What Code0 did or suggested:**
  - It first proposed a plan. I reviewed that plan with Claude and **asked for 7 changes before approving it.**
    1. set a test-only `JWT_SECRET`, because tests don't load `.env`
    2. raise Vitest's hook timeout to 120 seconds for the first MongoDB download
    3. wait for the unique email index before testing duplicates
    4. make the rate limiter return our JSON error format
    5. make login require only a non-empty password; the 8 to 72 rule is for signup
    6. limit passwords by bytes (72), not characters, because bcrypt ignores the rest
    7. return 400 for a request with no body, with a test
  - After approval it built the feature in 4 subtasks:
    - **Validation:** `validation/authSchemas.js` and `middleware/validate.js`
    - **Token check:** `middleware/requireAuth.js`
    - **Controller and routes, with rate limiting:** `controllers/authController.js` and `routes/authRoutes.js`
    - **Tests:** `tests/auth.test.js`, `tests/requireAuth.test.js` and a test setup that uses `mongodb-memory-server`
  - When I first reported the task as done, no files had been written yet. Code0 was still waiting for me to approve its plan. Claude Code found this by checking `git status` and the folders.
  - **Code0 committed the work itself,** with the message "Test infrastructure and tests". That was the name of its last subtask, but the commit held the whole feature (14 files).

- **How it helped:** It built a complete auth feature with tests. It also covered the edge cases from the plan:
  - duplicate email returns 409, including MongoDB's duplicate-key error
  - the same 401 message for a wrong email and a wrong password
  - the password hash is never returned
  - the 72-byte password limit
  - test settings so the rate limit does not block the tests

- **Checks done by Claude Code:**
  - Reviewed every changed file against `CLAUDE.md` sections 5 and 6.
  - Ran `npm test`: **8 of 8 tests passed**, against the in-memory test database. The real database still had 0 users.
  - Started the real server and tested it with a throwaway account:

    | Request | Result |
    |---|---|
    | Signup | 201 |
    | Duplicate email | 409 |
    | Bad email and short password | 400, with an error for each field |
    | Login with the email in capital letters | 200 |
    | Wrong password | 401 |
    | Unknown email | 401, same message as a wrong password |
    | 73-byte password | 400 |
    | Malformed JSON | 400 |
    | 11th auth request in 15 minutes | 429 |

    It also confirmed the password is stored as a bcrypt hash and that the email has a unique index. Then it deleted the throwaway account.
  - Ran `npm audit --omit=dev`: 0 problems in the production packages. The 3 critical warnings from a full `npm audit` are all in the test-only package `mongodb-memory-server`, which bundles its own older MongoDB driver.

- **What I accepted or rejected, and why:**
  - **Changed Code0's plan** with the 7 changes above before approving it.
  - **Accepted** the code as built. It met every auth rule in `CLAUDE.md` and passed all checks.
  - **Rejected Code0's commit message.** It described only the last subtask. I reworded it to "Add auth API: signup, login, JWT middleware, rate limiting and tests" and kept Code0's co-author line, before pushing.

- **Known limitations:**
  - **Login timing.** For an unknown email the server skips the bcrypt comparison, so it replies slightly faster than for a wrong password. Timing could therefore show whether an email is registered, even though the message is the same.
  - **Rate limit.** There are only 10 signup and login requests per 15 minutes per IP address, counted together. The count is kept in memory and resets when the server restarts.

- **Final outcome:** Signup, login, the `requireAuth` middleware and rate limiting work. 8 of 8 tests pass. Committed and pushed as `87e8dc8`.

---

## Task 3: Monitor API

**Type:** API creation and database integration

- **What I asked:** create, list, update and delete for monitors, plus the checks and incidents lists. Every query limited to the logged-in user, 404 for another user's monitor, 400 for an invalid id, at most 20 monitors, cascade delete, and tests. I asked Code0 to show its plan first and not to commit.

- **What Code0 did or suggested:**
  - Its first plan covered all the rules. It used a regex for ids instead of `isValid`, which accepts any 12-character string, and a `findOwnedMonitor` helper so another user's monitor looks the same as a missing one.
  - I reviewed the plan with Claude Code and **asked for 4 changes before approving:**
    1. Write the update schema separately, with no defaults. Its plan said "the same four fields, all optional". In Zod 4, `createMonitorSchema.partial()` still fills in the defaults, so renaming a paused monitor would have silently un-paused it and reset its interval to 5 minutes. Claude Code confirmed this by running it in Zod 4.6.7.
    2. Reject an empty PATCH body with 400.
    3. Limit URLs to 2048 characters.
    4. Don't commit.
  - Code0 applied changes 1 to 3 and added a test for the Zod bug. **It committed anyway,** as 4 commits named after its subtasks.

- **How it helped:** It built the whole monitor API with 13 tests. The plan review caught a real bug before any code was written.

- **What I checked myself:** I paused a monitor, changed its name in the app, and it stayed paused.

- **Checks done by Claude Code:**
  - Compared the code with the approved plan.
  - Ran `npm test`: **21 of 21 passed**.
  - Ran **35 checks on the real server with 2 throwaway accounts.** User B gets 404 on PATCH, DELETE, checks and incidents for user A's monitor, and A's monitor is unchanged afterwards. Fields like `user`, `status` and `consecutiveFailures` sent by the client are ignored. Validation errors (including an interval of 7 or the string `"5"`) return 400. A name-only PATCH keeps the monitor paused at 15 minutes. Resuming sets `nextCheckAt` to now. A URL change resets the status and closes the open incident, while sending the same URL changes nothing. Delete also deletes the checks and incidents.
  - Deleted both accounts afterwards.

- **What I accepted or rejected, and why:** accepted the plan only after the 4 changes. The Zod default bug would have changed data the user never asked to change.

- **Known limitations:**
  - The 20-monitor limit counts first and then creates, so two requests at once could make 21.
  - Delete removes the monitor first and its checks and incidents after, so a crash in between could leave records with no monitor.

- **Final outcome:** the monitor API works. 21 of 21 tests passed. Pushed as 4 commits (`e617d58` to `5a1fd59`).

---

## Task 4: URL safety (SSRF protection)

**Type:** problem-solving

- **What I asked:** build `utils/urlSafety.js` following section 6, with tests for every blocked address type, use it when a monitor is created or its URL changes, and explain how someone could still get around it. Show the plan first and don't commit.

- **What Code0 did or suggested:**
  - Its plan covered http/https only, no username or password, a check on every resolved address, an injectable DNS lookup for tests, and `ALLOW_PRIVATE_URLS` ignored in production. It said openly that the "check again before each request" half belongs to the checker, in Task 5.
  - **It had a bug that would only show up on Linux.** `new URL("http://[::1]").hostname` keeps the brackets, so `net.isIP("[::1]")` returns 0 and the address goes to a DNS lookup. On Windows that lookup happens to return `::1`, so it would be blocked and the tests would pass. On Linux it usually fails, and the plan treated a failed lookup as safe, so `http://[::1]` would get through. Claude Code confirmed this by running it.
  - **I asked for 3 changes:**
    1. Remove the brackets before `net.isIP`, with a test that blocks `[::1]` even when the injected DNS lookup fails.
    2. Also block the old IPv4-compatible form (`::127.0.0.1`, which becomes `::7f00:1`).
    3. Don't commit.
  - Code0 applied 1 and 2. It committed again, as 3 commits.
  - Code0's answer to "how could someone get around it": I didn't save the full answer. The gaps we know about are listed under "Known limitations" below.

- **How it helped:** a complete SSRF check, used by both monitor create and URL change, with 15 unit tests and 2 API tests.

- **What I checked myself:** With `ALLOW_PRIVATE_URLS=false`, I tried to add `http://localhost:4000` in the app and it was rejected.

- **Checks done by Claude Code:**
  - Ran `npm test`: **38 of 38 passed**.
  - Tested **34 tricky addresses** directly. Blocked: `0x7f.1`, `2130706433`, `017700000001`, `127.1`, `172.31.255.255`, `[::]`, `[0:0:0:0:0:0:0:1]`, `[::ffff:169.254.169.254]`, `fd00::`, `fe80::` and `febf::`, plus public hostnames that point to private IPs (`localtest.me`, `127.0.0.1.nip.io`). Allowed: `172.32.0.1` and public IPv6.
  - On the real server, creating monitors for `localhost`, `169.254.169.254`, `[::1]`, `[::ffff:127.0.0.1]`, `127.0.0.1.nip.io` and URLs with credentials returned 400 with an error on `url`. A hostname that doesn't resolve can still be saved (201).

- **What I accepted or rejected, and why:** rejected the first plan because of the bracket bug. The tests would have passed on my Windows laptop while the hole stayed open on Linux.

- **Known limitations:**
  - These IPv6 forms are not blocked: NAT64 (`64:ff9b::/96`), 6to4 (`2002::/16`) and multicast (`ff00::/8`).
  - DNS rebinding: a hostname can change its address between the check and the request.

- **Final outcome:** URL safety works on create and on URL change. 38 of 38 tests passed. Pushed as 3 commits (`fcda8e5` to `38b9591`).

---

## Task 5: Incident rules and checker

**Type:** component development

- **What I asked:**
  - `incidentRules.js` as a pure function with a test for every row of the incident table.
  - `checker.js`: re-check URL safety before each request, use a 10-second timeout, don't follow redirects, treat 200 to 399 as up, and never throw.

- **What Code0 did or suggested:** built `applyCheckResult` (it returns the new failure count, the new status or `null` for unchanged, and `open`, `keep`, `close` or `none` for the incident) and `runCheck`, using Node's `http`/`https`, which don't follow redirects. I approved its plan without a Claude Code review. It committed as 3 commits.

- **How it helped:** the incident logic is a pure function that can be tested without a database. There's one test for each row of the table.

- **Checks done by Claude Code:**
  - Ran `npm test`: **48 of 48 passed**.
  - **Found 3 real bugs** in `checker.js` by testing it against small local servers:
    1. `HTTPS://` in capitals always failed.
    2. The timeout was an idle timeout, so a server sending one byte every 500 ms was still not timed out after 6 seconds. Because the scheduler doesn't start a new run while one is still going, that could stop all checks.
    3. `res.resume()` kept downloading after the result was known: 1.4 MB arrived in the 3 seconds after `runCheck` returned.
  - These were fixed in Task 11.

- **What I accepted or rejected, and why:** accepted the incident rules. Sent the checker back for fixes (Task 11).

- **Final outcome:** the incident rules are correct. The checker was fixed in Task 11. Pushed in `ecd1872`.

---

## Task 6: Scheduler and demo target

**Type:** problem-solving

- **What I asked:**
  - The scheduler from section 6: a 15-second loop with no overlapping runs, up to 20 due monitors, an atomic claim, checks in parallel, and one monitor's error never stopping the others. It should start from `server.js` and be tested with a mocked `runCheck`.
  - `scripts/demo-target.js`, switched between healthy and failing with `/toggle`.

- **What Code0 did or suggested:**
  - Its plan ran one pass straight away and then every 15 seconds. It claimed each monitor with `findOneAndUpdate` matching the old `nextCheckAt`. It treated the duplicate-key error from the one-open-incident index as "already open". It also added `Incident.init()` to the test setup, so that index really exists in tests.
  - Its tests include one that **runs 2 passes at the same moment** and proves a monitor is checked only once.
  - It also changed Mongoose's deprecated `{ new: true }` to `{ returnDocument: "after" }`.
- **Problems along the way:**
  - The plan was approved before Claude Code reviewed it. Claude Code then found a gap: the claim didn't check `isPaused`, so a monitor paused between the find and the claim would still be checked once. That fix was applied in Task 7.
  - CodeZero couldn't start for a while. Its check on Claude Code took 22 to 37 seconds and failed, with about 15 leftover `claude.exe` processes running.
  - The work was committed with CodeZero's commit button even though CodeZero said its own verification hadn't passed. The first commit also contained the Task 11 checker fix.

- **How it helped:** the core feature of the app. Monitors are now checked automatically.

- **Checks done by Claude Code:**
  - Ran `npm test`: **55 of 55 passed**. One earlier run failed intermittently, which became the Task 10 test bug.
  - **Ran the live outage demo on the real server:**
    - healthy: up
    - 1st failure: still up, 1 failure
    - 2nd failure: **down, 1 incident opened**
    - 3rd failure: still 1 incident
    - recovered: **up, incident closed** after 30 seconds
    - no extra checks while the monitor wasn't due
  - Split the mixed-up commits into 2 clear commits and pushed them, at my request.

- **What I accepted or rejected, and why:** accepted the scheduler. Asked for the `isPaused` claim fix, which was done in Task 7.

- **Final outcome:** Milestone 2's "done when" was met: the demo target went down, one incident opened, and it closed when the target recovered. Pushed in `2896109`.

---

## Task 7: Trace the flow, incident notes and dashboard APIs

**Type:** code understanding and API creation

- **What I asked:**
  - Add `isPaused: false` to the scheduler's claim filter.
  - Trace the flow from the scheduler finding a due monitor to an incident opening, including the race conditions, without fixing them.
  - Add `PATCH /api/incidents/:id` (notes, owner only) and `GET /api/dashboard` (totals and 24-hour uptime, `null` when there are no checks).

- **What Code0 did or suggested:**
  - Code0's trace and race conditions: I didn't save the full answer. The flow in the code is: `tick` → `runSchedulerPass` finds due monitors → `claimMonitor` claims each one → `processMonitor` → `runCheck` → save the `Check` → `applyCheckResult` → update the `Monitor` → open or close the `Incident`.
  - Added the `isPaused` fix with a test.
  - Ownership of an incident is checked through its monitor, so another user's incident returns 404.
  - The dashboard calculates uptime for every monitor in one MongoDB aggregation and returns `null` when a monitor has no checks.

- **How it helped:** finished the backend API from section 6.

- **What I checked myself:** I compared the Up and Down checks on a monitor's page with its uptime % on the dashboard, and they matched.

- **Checks done by Claude Code:**
  - Ran `npm test`: **62 of 62 passed**.
  - Tested on the real server with 2 throwaway accounts:
    - the dashboard totals were correct
    - 3 successes and 1 failure in 24 hours gave **75%**, and a check older than 24 hours was left out
    - a monitor with no checks showed **null**
    - user B's dashboard was empty
    - B editing A's incident got **404**, and A's notes stayed unchanged
    - an empty body, 1001 characters and a bad id each returned 400
  - A race Claude Code already knew about: if the URL changes while a check is running, the old URL's result is saved against the monitor.

- **What I accepted or rejected, and why:** accepted the `isPaused` fix and both APIs. Left the URL-change race unfixed and documented it, because fixing it was outside this task.

- **Final outcome:** the incident notes and dashboard APIs work. Committed as `2c9afcd`.

---

## Tasks 8 and 9: React app (login, dashboard, monitor detail)

**Type:** component development

- **What I asked:** a React + Vite app following section 7:
  - one API wrapper that goes to the login page on a 401
  - an auth context
  - login and signup pages
  - a dashboard with summary cards, the monitor list, uptime, and add, edit, pause and delete
  - a monitor detail page with a response-time chart, recent checks, and incidents with editable notes
  - loading, empty and error states, a 30-second refresh that stops when you leave the page, and phone support

- **What Code0 did or suggested:**
  - It built 4 pages, 9 components, 5 API modules and an auth context, in 6 commits (`9911c71` to `65c85a9`).
  - A decision it made: on a 401, the wrapper removes the token and does a full redirect to `/login`.

- **How it helped:** the whole frontend.

- **Checks done by Claude Code:**
  - Ran `npm run build` in `client`: it built successfully. The only warning is about a large JavaScript file.
  - Claude tested the full flow in a real browser and found 3 bugs. See "Client bugs found by browser testing" below.

- **What I accepted or rejected, and why:** accepted after the 3 bugs found by browser testing were fixed.

- **Final outcome:** the app builds and works end to end in the browser, from signup to saving incident notes.

---

## Task 10: Missing tests and a test bug that came and went

**Type:** testing

- **What I asked:**
  - Compare the tests with "Minimum tests" in section 8 and add what is missing.
  - Explain and fix a real test bug: `npm test` sometimes failed because `monitors.test.js` didn't start (all 15 of its tests were skipped, and the run took 75 seconds), while the next run passed.

- **What Code0 did or suggested:**
  - **Gaps:** every category in section 8 was already covered. Code0 then compared the tests with other rules in `CLAUDE.md` and found 3 that had no tests:
    1. an interval of 7 returning 400
    2. incident notes over 1000 characters returning 400
    3. the scheduler's handling of the duplicate-key error when an incident is already open
  - **Cause of the test bug:** each test file starts its own in-memory MongoDB. When the files run in parallel, they compete for CPU and disk, and some miss `mongodb-memory-server`'s 10-second startup limit. A different file fails each time. A second effect: the real DNS lookups in the monitor tests sometimes went over Vitest's 5-second limit, and a request that was still running then failed when the test database was cleared.
  - **Fix:** `fileParallelism: false` and `testTimeout: 20000` in `vitest.config.js`.

- **How it helped:** the tests are reliable now, and 3 rules have tests for the first time.

- **What I checked myself:** I ran `npm test` on my laptop and all 66 tests passed.

- **Checks done by Claude Code:**
  - Reported the symptom after seeing it happen once in 3 runs.
  - After the fix, ran `npm test`: **65 of 65 passed** in 40 seconds.

- **What I accepted or rejected, and why:** accepted the 3 new tests and the `vitest.config.js` fix.

- **Final outcome:** 65 of 65 tests pass reliably. Committed as `fd21634`.

---

## Task 11: Debugging real bugs in the checker

**Type:** debugging

- **What I asked:** I gave Code0 the 3 bugs Claude Code had found by testing (Task 5), each with the error, what was expected and how to reproduce it, and asked for the cause before any fix.

- **What Code0 did or suggested:** it explained each cause correctly:
  1. `startsWith("https:")` is case-sensitive, while Node's URL parser lowercases the protocol.
  2. The `timeout` option is a socket idle timer, and every byte resets it.
  3. `res.resume()` throws away the data but leaves the connection open.
  - Its fix: compare `new URL(url).protocol`, add a hard total deadline, use `res.destroy()`, and start the response timer just before the request.
  - **I asked for 2 changes to its plan:**
    1. In the body test, check that the server sees the connection close, instead of counting bytes. Counting bytes would fail randomly because of operating-system buffers.
    2. Make the deadline cover all of `runCheck`, including the DNS safety lookup.
  - Code0 applied both. It said it confirmed each new test fails on the old code.
  - **A mix-up:** Code0's final message said this should be logged as Claude Code's work. That was wrong. Code0 did this fix in the CodeZero panel; it had read the Claude Code rules in `CLAUDE.md` and got confused about which tool it was.

- **How it helped:** fixed a bug that could have stopped all checks, and a connection leak.

- **What I checked myself:** I added `HTTPS://EXAMPLE.COM` in capital letters and the monitor showed Up.

- **Checks done by Claude Code:**
  - Ran `npm test`: **51 of 51 passed**.
  - Re-ran its own tests on the new code:
    - `HTTPS://` in capitals: 200
    - slow server: "Request timed out" after 1.4 seconds
    - endless body: **0 bytes** after returning
    - a redirect to `169.254.169.254` is not followed
    - a closed port is recorded as a failure
  - Found one leftover: if the deadline fires during the DNS lookup, the HTTP request still starts afterwards. This was added to the Task 12 list.

- **What I accepted or rejected, and why:** accepted, after my 2 changes to the plan.

- **Final outcome:** the checker has a hard time limit and closes its connections. Pushed in `ecd1872`.

---

## Client bugs found by browser testing

**Type:** debugging

- **What I asked:** after the React app was built, Claude tested the whole flow in a real browser while the screenshots were being taken. It found 3 bugs. I gave them to Code0 to diagnose and fix.

- **What Code0 did or suggested:** it diagnosed and fixed all 3:
  1. **The edit form showed the wrong monitor.** After editing one monitor, opening Edit on a different monitor still showed the first monitor's values. **Cause:** React reused the same `MonitorForm` component instance, so its state was kept. **Fix:** give the form a `key` tied to the monitor being edited (or to "add").
  2. **A wrong password showed "Session expired".** Login's own 401 was handled like an expired token on a logged-in request, so the real message was replaced. **Fix:** treat a 401 as an expired session only when the request actually sent a token.
  3. **The incident card never showed what failed.** `IncidentCard` didn't display `incident.cause`. **Fix:** show it as "What failed".
  - The same commit also shows an error message when pausing or deleting a monitor fails, instead of failing silently.

- **How it helped:** none of these were caught by the API tests, because they only show up in the browser. Bug 2 gave users a misleading message on every wrong password.

- **Who did what:** Claude found the 3 bugs by browser testing. Code0 diagnosed and fixed them. The commit credits both.

- **What I accepted or rejected, and why:** accepted all 3 fixes. Claude then retested them in a browser, and 66 of 66 tests passed.

- **Final outcome:** fixed in commit `8283893`. The screenshots in `docs/screenshots/` show the fixed app, including "What failed" on the incident card.

- **Screenshot:** `docs/screenshots/incident-notes.png`
