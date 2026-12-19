# Code0 notes

This is the full log of the real development tasks I did with Code0, the Frigga VS Code extension. The README lists the best five.

Claude Code was a support tool. It helped with setup, reviewed Code0's output and ran checks. Each entry says which checks Claude Code did.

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

- **What I checked myself:**
  > _(to fill in)_

- **Checks done by Claude Code:**
  - Compared every claim with the real model files and the queries in section 6. All of Code0's points were correct.
  - Pointed out what Code0 missed. The `rootCause` and `resolutionNotes` fields from section 6 were not in the Incident model yet. A partial index on `nextCheckAt` (only monitors that are not paused) would also work. It also noted that the Check index serves the dashboard's 24-hour uptime query.
  - After Code0 applied the changes, loaded each model and printed its indexes, and tested the 1000-character limit: 1001 characters is rejected, 1000 is accepted.

- **What I accepted or rejected, and why:**
  - **Accepted** both index changes.
  - **Added** a request for the two missing fields (`rootCause`, `resolutionNotes`, max 1000 characters). Code0 applied all of it.
  - **Did not use** the partial-index alternative. At this size, Code0's compound index works just as well.
- **Final outcome:** Both index changes and the two new fields are in the models. Committed and pushed as `8e1b34a`.

- **Screenshot:** _(to add)_

---

## Task 2: Auth API

**Type:** API creation

- **What I asked:** the Task 2 prompt from my plan: build signup and login using the existing User model, with routes, controller, Zod validation, `requireAuth` middleware, rate limiting and Supertest tests, and show the plan before editing. Code0 saved a summary of the approved plan in `.code0/tasks/6b26d6411e966c2ba1d56cda.md`.

- **What Code0 did or suggested:**
  - It first proposed a plan. I reviewed that plan with Claude and **asked for 7 changes before approving it.**
    1. _(to fill in)_
    2. _(to fill in)_
    3. _(to fill in)_
    4. _(to fill in)_
    5. _(to fill in)_
    6. _(to fill in)_
    7. _(to fill in)_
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

- **What I checked myself:**
  > _(to fill in)_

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

- **Screenshot:** _(to add)_
