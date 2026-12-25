# Status

Accountable was built in eight phases (`docs/plan.md`). **All eight are done.** What's left is for the project owner to try it and decide whether it's finished (success criterion 10 in `docs/intent.md`).

## Install Node and uv

Accountable needs two programs installed first: **Node 24 or later** and **uv**. It fetches everything else itself.

| | Node | uv |
|---|---|---|
| **Windows** | Run `winget install OpenJS.NodeJS.LTS`, or use the installer from https://nodejs.org | Run `winget install --id=astral-sh.uv -e` |
| **Mac** | Run `brew install node`, or use the installer from https://nodejs.org | Run `curl -LsSf https://astral.sh/uv/install.sh \| sh`, or `brew install uv` |
| **Linux** | Follow https://nodejs.org/en/download, because many systems' own Node is too old | Run `curl -LsSf https://astral.sh/uv/install.sh \| sh` |

Close your terminal and open a new one, then check both with `node --version` and `uv --version`.

## Commands

Run these in the `accountable` folder.

| Command | Does |
|---|---|
| `npm run dev` | Starts Accountable and prints its address, http://localhost:5173. Press Ctrl+C to stop it. |
| `npm test` | Runs every test, and fails if any test fails. It needs Google Chrome. |
| `npm run seed` | Replaces all the data with the sample data. It says what will be lost, and only goes ahead if you type "yes". |
| `npm run seed -- --large` | The same, with a large set for checking speed: 250 organizations, 1,000 contacts, 500 deals and about 5,000 activities. |
| `npm run empty` | Removes every record, to start with your own data. It asks first in the same way. |

- **The first start** downloads what's missing, so it needs the internet and takes a minute or so. After that it works offline.
- **If a port is in use:** set `ACCOUNTABLE_WEB_PORT` (normally 5173) or `ACCOUNTABLE_API_PORT` (normally 8000) to another number.
- **Seed and empty** work while Accountable is running. Refresh the page afterwards.
- **Links after a seed:** seed numbers the sample records from 1 again, so a link to a record saved before it may open a different record afterwards. A record added after a seed or empty never takes the number of one from before.

## Where your data is

Everything is in one file, `data/accountable.db`, which git ignores. Accountable doesn't keep a backup, so copy this file if you want one, with Accountable stopped. Set `ACCOUNTABLE_DB_PATH` to keep it somewhere else.

The first start creates the file with the sample data. Later starts keep every change, and an emptied database stays empty. If you delete the file, the next start creates a new one with the sample data.

When an update changes the tables, Accountable updates your database the next time it starts, and keeps the records in it.

## What's done

- Plan: `docs/intent.md` updated after a scope interview.
- Design: `docs/spec.md` written and its concerns answered. `docs/TECH_STACK.md` updated to match.
- Design: three mockups of the dashboard and pipeline in `docs/mockups/`, each with a screenshot. Mockup 3 (flow-led) was chosen, and the choice is recorded in `docs/spec.md`.
- Build: `docs/plan.md` written, with eight phases.
- Build, phase 1: `npm run dev` and `npm test`, the navigation rail, the brand's fonts and colours, and an empty page for every section.
- Build, phase 2: the database with its migrations, every rule that changes data, and the API.
- Build, phase 3: the sample data, and the seed and empty commands.
- Build, phase 4: the organization, contact and deal tables, with search, sorting, paging, the status filter, and adding, editing and deleting.
- Build, phase 5: a page for each organization, contact and deal, with timelines, logging activities, follow-ups and the deal's stage bar.
- Build, phase 6: the pipeline board, with dragging by mouse and moving by keyboard. Dragging stuttered with 500 deals, so each column only draws the cards near what's in view, using TanStack Virtual (the spec allows this in 2.10).
- Build, phase 7: the dashboard, with every figure checked against the data.
- Build, phase 8: tests for speed, working offline and using the keyboard alone, then a full run-through in Chrome. `npm test` passes from a fresh copy. With the large data set, every screen opens in about half a second, and searching, sorting, paging and dropping a card take less than a tenth of a second.
- Tests: `npm test` is in `AGENTS.md`, and was checked to fail when a test in any of the three groups fails. It now also fails if a test is left marked `.only`, which would stop the others from running.
- Design: the running app was compared with mockup 3 again, at 1440 × 900 and 1280 × 720. Two things on the pipeline were put right: scrollbars no longer make the cards narrower than their headers, and late dates are in semibold. The end-to-end tests now show scrollbars, as Chrome does for people, so they catch the first one.
- Review: the branch was reviewed against `main` with `docs/REVIEW.md`, and every finding was dealt with (Review findings, below). `npm test` passes.
- Tests: the tests were widened to cover the review's findings and the same kinds of problem elsewhere in the app. That found four more, which are fixed (Found by the wider tests, below). `npm test` passes.
- Review: a second review against `main` found nothing Important, and every finding is fixed, with a test that would have caught it (Second review findings, below). Checking the rest of the app for the same kinds of problem found five more, also fixed. `npm test` passes.

## Review findings

From the review of the `mvp` branch against `main`, following `docs/REVIEW.md`. None was Important, and `npm test` passed. All of them have since been dealt with.

| # | Pass | Finding | What was done |
|---|---|---|---|
| 1 | Security | The backend didn't check which address a request was sent to. A hostile web page could use DNS rebinding (making the browser treat the page's own address as this computer) to read or delete the data through port 8000. The frontend's server on 5173 already refused such requests, and recent Chrome asks before a website reaches this computer, so it was unlikely. | Fixed. The backend now only answers requests sent to `localhost` or `127.0.0.1`, and refuses others with 400 (`backend/accountable/main.py`). Tested in `test_security.py`, for every address. |
| 2 | Plan | After a pipeline move failed to save, nothing reloaded the data, so a card whose deal had been deleted elsewhere stayed on the board. The plan's Risks table also described a different way of keeping quick moves apart from the one built, which replays unsaved moves on top of each reload. | Fixed. A failed move now reloads the lists (`frontend/src/crm/queries.ts`), and a new test in `pipeline.spec.ts` checks it. The Risks table in `docs/plan.md` now describes the way that was built and tested. |
| 3 | Bugs | `npm run seed` numbers the sample records from 1 again, so a link saved before a seed can open a different record. The comment in `backend/accountable/crm/tables.py` said numbers are never reused. | Kept as it is, because the screens and the end-to-end tests rely on the sample records having the same numbers every time. The comment now says so, and so does Commands above. |
| 4 | Nit | The follow-ups panel's overdue count wasn't formatted like every other count, so 1,000 would show as 1000. | Fixed. |
| 5 | Nit | The browser's check for a duplicate organization name compared upper and lower case differently from the backend, so "Straße" and "STRASSE" got past it and were only refused when saved. It also changed with the computer's language. | Fixed, with a test in `schemas.test.ts`. |
| 6 | Nit | The organization form called each field's props `control`, a name the other forms use for something else. | Fixed: it's `props`, as in the other forms. |
| 7 | Nit | The tables move back from a page left empty by a delete by setting state while drawing. | No change needed. A closer look showed this is the way React's documentation recommends, and it doesn't show anything twice. An effect would show the empty page first. A comment in `DataTable.tsx` now says why. |
| 8 | Nit | When the backend refused a field that isn't on the form, such as the contact an activity is logged on, the form showed only "Some of the details need another look" and dropped the backend's own message. | Fixed. Such messages now show above the buttons in the backend's words, with tests in `RecordDialog.test.tsx`. |

## Found by the wider tests

The tests were then widened to cover each finding above, and the same kinds of problem in the rest of the app. Each new test was checked to fail without its fix.

| # | Like | Problem | What was done |
|---|---|---|---|
| 1 | Finding 2 | Only a failed pipeline move reloaded the data. A failed edit, delete, stage change, follow-up tick or logged activity reloaded nothing, so a record deleted in another tab stayed on screen, and the pickers still offered it. A change can also fail because of a record it links to, such as the contact an activity is logged on. | Fixed. Any change that fails now reloads all four lists (`frontend/src/crm/queries.ts`), so a deleted record's page says Not found and its row, entry or option goes. A dialog that was open stays open over that, on a record's page as in a table, with what was typed and the message saying why, until it's closed. Tested in `queries.test.tsx` for every kind of change, and in `elsewhere.spec.ts` on the screens. |
| 2 | Finding 5 | Searching in the tables changed case in the computer's language, so on a computer set to Turkish "india" didn't find "INDIA". It also didn't find "Straße" from "strasse". The duplicate-name check still disagreed with the backend about "ẞ" and the dotless "ı". | Fixed. Search and the duplicate-name check now use one function, `folded` in `frontend/src/lib/search.ts`, which agrees with Python's casefold. `frontend/src/lib/sameNames.json` holds groups of names that count as the same, and both the browser's tests and the backend's check them, so the two can't drift apart. |
| 3 | Finding 4 | The tables that stand in for the two dashboard charts for screen readers, and the won-and-lost chart's axis, wrote counts without commas. | Fixed. `DashboardPage.test.tsx` draws the dashboard with counts in the thousands and checks that nothing on it, or read out from it, has a figure without commas. |
| 4 | Finding 1 | Vite's proxy changed the name a request was sent to, so the backend's check never applied to requests that came through port 5173. Only Vite's own check stopped DNS rebinding there. | Fixed. The proxy now passes the name on unchanged, so both refuse such requests (`frontend/vite.config.ts`). `security.spec.ts` checks both running servers. |

Tests that found nothing wrong, and keep it that way:

- **Other sites:** every address refuses requests sent to another name. A change sent the way any web page can send one without asking the browser first (as a form, or as plain text) is refused, because the backend only takes JSON. No other site is ever allowed to read the answers. All in `test_security.py`, which goes through every address, so one added later is checked too.
- **Record numbers:** a deleted record's number is never used again, for all four kinds of record. Seed and the end-to-end tests' reset number the sample records from 1, and a record added after a seed, empty or reset gets a number never used before.
- **Tables:** moving back from a page that has gone never draws that page empty, even for a moment, which is why finding 7 needed no change.

## Second review findings

From a second review of the `mvp` branch against `main`, following `docs/REVIEW.md`, after the fixes above. None was Important, and `npm test` passed. All of them are now fixed.

| # | Pass | Finding | What was done |
|---|---|---|---|
| 1 | Plan | `docs/plan.md` didn't mention what the first review added: the backend's check of the address a request was sent to (`backend/accountable/main.py`), the test files `test_security.py`, `security.spec.ts`, `elsewhere.spec.ts`, `queries.test.tsx`, `RecordDialog.test.tsx` and `DashboardPage.test.tsx`, or their helpers `e2e/ports.ts`, `frontend/src/lib/testLanguage.ts` and `frontend/src/lib/sameNames.json`. | Fixed. `docs/plan.md` now has all of these, with what each test proves, and what the first review added to older tests. A new test, `test_plan.py`, fails if Proof leaves out a test file or names one that's gone, or if the plan leaves out a test helper. |
| 2 | Nit | With some follow-ups overdue, the dashboard's line wrote the number due today without commas, as in "and 1000 due today". `DashboardPage.test.tsx` missed it because nothing in it was due today. | Fixed (`frontend/src/crm/logic/messages.ts`). `DashboardPage.test.tsx` now has 1,200 follow-ups due today, and `messages.test.ts` checks every wording of the line with counts in the thousands. |
| 3 | Nit | The flow band said "No deals yet. Add an organization…" when there were deals, but none open and none won or lost in the last 12 months. | Fixed. It now says "No deals yet" only when there are none, and otherwise "No open deals, and none won or lost in the last 12 months", with a link to the pipeline (`FlowBand.tsx`). Tested in `DashboardPage.test.tsx`, which also checks that both charts' messages are true then. |
| 4 | Nit | The test switch only checked that `ACCOUNTABLE_DB_PATH` was set, not that it pointed somewhere other than `data/accountable.db`, as phase 3 of the plan says (`backend/accountable/core/settings.py`). It would take a deliberate setting to reach it. | Fixed. The test switch now refuses that file however its path is written: with `..`, as a relative path, in another case on Windows, or as another name for the same file. Tested in `test_start_and_cli.py`. |
| 5 | Nit | An activity logged through the API with `done` true and no follow-up date was saved as done (`backend/accountable/crm/activities.py`). An edit that left it without a date cleared done, but one that added a date didn't, so the new follow-up started as done and never showed on the dashboard. The app's own forms never send this. | Fixed. Logging and editing now share one rule: done is only kept with a follow-up date. Tested in `test_activities.py`. |

### Found by checking the rest of the app

Each finding above was then looked for in the rest of the app.

| # | Like | Problem | What was done |
|---|---|---|---|
| 1 | Finding 1 | The plan had also left out three test files from the build itself, `records.test.ts`, `rows.test.ts` and `focus.test.tsx`, and the helpers `testSetup.ts` and `testData.ts`. `test_plan.py` found them. | Fixed. `docs/plan.md` names them. |
| 2 | Finding 2 | What a screen reader hears while a card is moved, such as "place 1234 in Won", had no commas in the place. | Fixed. The wording is now `placeName` in `messages.ts`, tested in `messages.test.ts`. |
| 3 | Finding 2 | "How long ago" had no commas in its count, so an activity dated 1,000 years ago showed as "1000 years ago". It only matters for a date typed in by mistake. | Fixed (`frontend/src/lib/dates.ts`), tested in `dates.test.ts`. |
| 4 | Finding 2 | The message when a migration breaks links between records had no commas, and said "1 links". | Fixed (`backend/accountable/core/db.py`), tested in `test_migrations.py`. |
| 5 | Finding 4 | The backend's tests only kept away from `data/accountable.db` because each test that runs seed or empty set its own database path. One that forgot would have used the real data. | Fixed. `conftest.py` now gives every backend test a database of its own, and a test checks it. |

Checked, with nothing wrong:

- **Empty messages:** every other one says what's true. The tables and timelines say "yet" only when there are no records, and the pipeline only when there are no deals at all. The revenue chart and the won-and-lost chart say what they leave out.
- **Rules that apply both when a record is added and when it's edited:** a deal added at Won or Lost keeps a close date given with it, as the spec's "defaults to" allows, and the deal form never sends one. The sample data only marks a follow-up done when it has a date, which `test_sample_data.py` already checks.

The new frontend tests and `test_plan.py` were checked to fail without their fixes. The other new backend tests weren't checked that way, because doing so meant running the tests with the guard on the real database switched off.

## Not checked

Accountable has only been run on Windows. It's written to work on Mac and Linux too, but nobody has tried it there yet.

## Ideas for later

- **Log activity:** what was typed in a contact's or deal's "Log activity" form is lost if that contact or deal is deleted elsewhere, because the page changes to "Not found".
- **Editing an activity:** an activity's edit dialog closes, losing what was typed, if the organization, contact or deal whose page it's on is deleted elsewhere, because the timeline goes with the page.
- **A very large move index:** a move sent straight to the API with an index of 2^63 or more fails with a 500 error instead of putting the card last, as `docs/plan.md` says it should (`backend/accountable/crm/schemas.py`, `backend/accountable/crm/deals.py`). The app never sends one.
- **Extreme times:** an activity time sent straight to the API near year 1 or 9999 with a time zone offset, such as `9999-12-31T23:00:00-05:00`, fails with a 500 error instead of a 422 message, because changing it to UTC overflows (`backend/accountable/core/db.py`). The app's forms always send UTC, so they can't send one.
- **Server errors:** when the backend fails with a 500 error, the browser says "Accountable isn't answering. Check that it's still running", though it did answer (`frontend/src/lib/api.ts`).
