# Three things: (1) small fix in server/src/services/scheduler.js's claimMonitor findOneAndUpdate filter to add isPaused: false, so a monitor paused between the find and the claim step is never checked, plus a test for it. (2) Add the incident notes API (PATCH /api/incidents/:id: rootCause/resolutionNotes, strings max 1000, owner-only via the incident's monitor's user, 404 for another user's incident, 400 for invalid id, at least one field required) and the dashboard API (GET /api/dashboard: totals of monitors/up/down/paused/openIncidents plus each monitor's 24-hour uptime % = successful/total checks in last 24h, null not 0/100 when there are no checks in that window, scoped to the logged-in user's monitors only) from CLAUDE.md section 6, with tests covering ownership 404 and the null-uptime case. The flow trace/race-condition explanation (scheduler finding a due monitor through to an incident opening, and what happens if the URL changes/monitor is paused/monitor is deleted mid-check) is pure explanation with no file changes, so it doesn't need separate planning - it'll be answered directly once the plan for the two code changes above is approved and built.

Plan: `6b27b8aa1b66acaa64cf56bf`
Repositories: Akash-75-76/PulseCheck

## Tasks

- [x] API wrapper, auth context, routing shell
- [x] Login and Signup pages
- [x] Dashboard page
- [ ] Monitor detail page
- [ ] Mobile styling and build verification
- [ ] Close the 3 gaps found vs section 8 and other explicit rules
- [ ] Explain and verify the npm test flakiness fix
- [ ] Review server/src, fix high-importance findings
- [ ] Write README.md

---

Written by code0 when the plan was approved. The plan itself lives outside this
repository — see `~/.code0/plans/` — because a plan can span repositories and is
not a source file. This note is the thread back to it.
