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

## Not checked

Accountable has only been run on Windows. It's written to work on Mac and Linux too, but nobody has tried it there yet.
