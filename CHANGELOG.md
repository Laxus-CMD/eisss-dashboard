# Changelog

Every change to the EISSS dashboard. Newest first.

How it is kept: on each push to `main` a GitHub Action adds every new commit under Unreleased, sorted by its conventional commit type. The release-scribe agent rewrites those raw lines into plain patch notes. The Release workflow turns Unreleased into a version. See `docs/VERSIONS.md` for the list of versions.

## Unreleased

### Added

- The schedule, budget, workload and receivables panels moved from the Dashboard to Project Reports and Milestones and Billing. (#12) (a372c74)
- The Dashboard has two new views that show charts first. Executives and administrators get the Overview: sales, pipeline, projects and money to collect. Everyone else gets My work: their projects, what needs them and what is due next. Administrators can switch between the two. Projects now has saved views and a detail pane in place of the status menu. (#4) (449879c)
- Every page has more room and one shared look, with one color for each part of the business. The performance chart switches between sales and billing. Projects shows phases as steps, filters by class and manager and has a menu on each row. Purchasing and payment requests show how far their approval has got. (#16) (3e7e0a8)
- My work names the stage each project is in, with a note when it is late or about to start. The headline cards are smaller, and each one has a small chart of what its number is made of. (#17) (6821ace)
- Tasks is one list grouped by project, then task, then subtask. Projects are split by ID prefix and the most urgent comes first. Tasks can have subtasks. Each project shows whether it is on track, at risk or overdue, and why. One box finds a task, a person or a project, and views narrow to your work, overdue work or the next 7 days. Due dates and status change in place. A bar above the views shows how many tasks are complete. Admin Logs can load a small Tasks demo. (#19) (485b445)
- Milestones and Billing follows the live Project Milestones page: pick a project to see its value, invoiced, collected and outstanding amounts, then each milestone with its invoices. Milestones can be edited, and deleted while they have no invoices. Below it, receivables aging for all projects groups unpaid balances by days past due, with a priority and next step for each group, and lists the invoices and customers to chase first. Project Managers can now add and edit milestones. Saved data moves to version 3 to pick this up. (#20) (38f1c44)
- Both dashboard views show booked sales for all territories against target, then each territory, with its own Month, Quarter and Year switch. Roles that can open Projects also get Gross profit (invoiced less approved costs, with the margin) and Planned margin. Upcoming is now a dated timeline, and a new Recent activity card shows who changed what, limited to pages the role can open. A new Widgets tab lets each person build a board from 12 live views, saved in this browser. `npm run demo`, or `start-demo.cmd` on Windows, builds the app and opens it for a presentation, with a run sheet in docs/DEMO.md. (#21) (a710c0d)
- Pages, cards, figures and charts now move: pages fade in, cards rise in turn, numbers count up and charts grow into place. Nothing moves when the system asks for reduced motion. (#23) (81fd0b0)
- Projects can be changed from the list: priority, status and manager open a small menu on the row and save through the same checks and audit log as the form. Priority replaces Done vs plan. The Phases column is now Schedule: the current stage, the days left or how late it is, and the work done against the time used, with nothing to set up. Dropdowns opened a second time stay beside their field. (#24) (a621267)
- Tasks shows state as pictures instead of sentences: project folders in their health color, due date chips with a countdown, a strip of open work and a bar for subtasks. Tasks have descriptions. Views slide between tabs and finished tasks are struck through as they close. Reset the sample data to see the sample descriptions. (#25) (bc4c08c)
- New project has three sections in place of five steps: Project Details, Delivery Plan and Budget, open in any order without losing entries. Create checks everything at once and goes to the first field that needs attention. Budget is a ledger under a total with its CapEx and OpEx split. Lines are added in a side panel that can stay open for the next line, and in Edit each changed line shows what is pending, with undo and restore. (#26) (21be373)
- HRIS is a new page for employee records. It has an overview, an employee list and a 201 file for each person with a photo and a checklist of papers. The Employee Information Sheet and Personal Data Sheet print as PDF, filled or blank to type in, and six reports download as PDF or CSV. Import reads filled PDF forms and CSV files and shows each change before saving. Only administrators and the new Human Resources role can open it. Saved data moves to version 4 to pick this up. (#27) (e206cfe)
- HRIS has an Attendance tab. Daily has Time in and Time out for each person, with corrections and leave. Timesheet totals hours, lateness, undertime, overtime and absences for each half month or month, and prints Daily Time Records. The work schedule sets the hours, break, grace period, working days and holidays. Saved data moves to version 5 to pick this up. (#27) (4d1aaef)
- Panels, confirm boxes, the search menu and the phone menu slide or fade out when they close. Switching between the tabs of one page no longer replays the page animation, and Back returns to where the page was scrolled. A form asks before it closes with unsaved entries. Messages show above open panels. Search opens with recent pages and marks the typed letters. Press / to jump to a page's search. Scrollbars follow the theme. (#32) (ea1ffd7)

### Changed

- Long source files are split into smaller ones. Nothing changes on screen. (#14) (d5e3557)

### Fixed

- Project and phase names stay in view while you scroll the Timeline. (#13) (baa6bfa)
- Forms refuse blank dates, amounts written as text or with commas, and date ranges that end before they start. Amounts are read to the centavo. A user named on any saved record can be deactivated but not deleted. Sample projects no longer have phases that started in the future. Reset the sample data to see it. (cbc7dd3)

### Maintenance

- Open every page with full access in the smoke test (#10) (b15b6d6)
- perf: Measure the app with 2,000 projects and 5,000 cost entries (#11) (cb076a7)
- Fail when a page loads with the first screen (#15) (131bbc7)
- A nightly bug hunt uses the app at random and checks the data stays consistent. Run it with `npm run hunt`. (faa6d1a)
- The bug hunt checks that every subtask belongs to a task in the same project. (3e59899)
- pages: Deploy dashboard to GitHub Pages (2e82626)
- e2e: Audit run with no code changes (d010599)

### Other

- Add Deno workflow for linting and testing (52be4a8)
- lxc(council): Council passed: 0 critical, 0 major, 0 minor, 2 info · 4 of 4 members (f746cf6)
- lxc(checks): Tests: passed (307 passed, 0 failed) in 12.2 s · Lint: passed (0 errors, 2 warnings) in (41ac16a)
- lxc(approve): Approved by owner (8335dae)
- lxc(build): Ran the end-to-end smoke test and the full CI suite: 76/76 smoke tests, 307/307 tests ov (f956ab2)
- lxc(checks): Tests: passed (307 passed, 0 failed) in 12.4 s · Lint: passed (0 errors, 2 warnings) in (b0623c8)
- lxc(approve): Approved by owner (f65912c)
- lxc(ship): chore(e2e): no changes to ship for simple e2e test run (8e5cfa5)

## [0.3.0] - 2026-12-15

### Added

- **Breaking:** Pages now follow view permissions. The menu, page tabs and search show only what your role can open. An old link to a page you cannot open shows a short note instead. Approvers still see the lists they act on. Some sample roles now see fewer pages: for example Executive- View sees projects, tasks and reports only. (35efb6e)

### Changed

- Name lookups in tables and the approval badges stay fast as data grows. (#6) (9db527c)
- Dates across the app come from one clock. Nothing changes on screen; tests can now move the date. (#8) (5dcba95)

### Fixed

- Admin: a user editor can no longer give themselves full access. Nobody can change their own role. The last active admin cannot be demoted, deactivated or deleted. Reset sample data needs full access and is logged. (9805a6f)
- Kanban: view-only roles can no longer move tasks. (bd24d57)
- Purchasing: a purchase order can no longer be paid twice. A payment request stays within what is left on its order. An order cannot exceed its requisition and keeps its project and vendor. Edits by someone else are logged and block that person from endorsing or approving. Money fields accept centavos and refuse negatives. (75de1de)
- Documents: only the person who prepared a requisition, order, payment request or liquidation can submit it, or a user with full access. (bcc1cd7)
- Billing: new projects can get their first milestone. Draft invoices no longer take payments. Invoice numbers must be unique. The person who submitted a liquidation cannot approve it. (ea02da9)
- Projects: a budget line with spend cannot be removed. A project with linked orders, payments, liquidations or materials cannot be deleted. Budget and timeline edits now show in the audit log. (8b25420)
- Setup: deleting a cost center, account, vendor, item or employee that is still in use is blocked. (a32c7c6)
- Materials: usage is capped at what was issued. A request cannot be empty or list an item twice. (7c3def3)
- Reports: draft invoices no longer count in sales figures. The Gantt chart no longer jumps back to today while you type. (66269ac)
- Saved data now carries a version and older data is upgraded on load. Data that cannot be read is kept as a backup instead of breaking pages. You see a warning when the browser stops saving. Two open tabs no longer overwrite each other. Document numbers never repeat after a delete. (4e191c3)
- The app opens when the browser blocks storage. CSV exports can no longer run formulas in a spreadsheet. Try again recovers a page that failed to download. Messages show on every page. (225b6e0)
- The changelog now records ci and fix commits scoped to the changelog. (#2) (619fbdc)

### Maintenance

- Changelog and version log, kept by a GitHub Action and the release-scribe agent. (#1) (73ee5d6)
- Lint, tests and CI on every pull request. (#3) (f0db055)
- Smoke test that opens every page. (1b263ad)

## [0.2.0] - 2026-12-15

### Added

- PMS tabs built from the "EISSSI PMS Projects Reverse Engineering" report: projects with a five step wizard, tasks as a list, board and timeline, cost entries, purchase requisitions, purchase orders, requests for payment, cash advances, milestones and billing, materials, reports, users, roles, master data and the audit log. (9d59e1c)
- Approval inboxes with segregation of duties. Nobody approves their own work. The sidebar badges count only what the viewer can act on. (9d59e1c)
- Sample records kept in this browser until Preferences > Reset sample data. Preferences > Viewing as switches the sample user to show each role. (9d59e1c)
- Search menu on Ctrl K: jump to any page, find a project or document, or start a new one. (9d59e1c)
- Dark mode: Light, Dark or Match device. (9d59e1c)
- Design tokens for spacing, type, radius, shadow and color, with `npm run check:tokens` to keep code on the scale. (9d59e1c)
- UI audit in `docs/ui-audit.md`, with screenshots. (9d59e1c)

### Changed

- The Dashboard lists what needs you today and the state of every project, from the same records as every other tab. The separate fake dataset is gone. (9d59e1c)
- The menu is grouped by job: Sales, Projects, Finance and Admin. Pages that are views of one thing share an entry with tabs. Page addresses did not change. (9d59e1c)
- Every dropdown is the themed Picker, with search on long lists. (9d59e1c)

### Removed

- Seven dashboard components that only drew the old fake dataset. (9d59e1c)

## [0.1.0] - 2026-12-14

### Added

- First prototype: a project dashboard with completion against plan, a milestone timeline, priority, budget spend and workload, all from sample data. (01bade5)
- Territories tab: map, territory dashboard, filtered records and one pursuit. The charts are also the filters, and every choice is in the address. (01bade5)
