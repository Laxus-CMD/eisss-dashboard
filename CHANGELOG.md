# Changelog

Every change to the EISSS dashboard. Newest first.

How it is kept: on each push to `main` a GitHub Action adds every new commit under Unreleased, sorted by its conventional commit type. The release-scribe agent rewrites those raw lines into plain patch notes. The Release workflow turns Unreleased into a version. See `docs/VERSIONS.md` for the list of versions.

## Unreleased

### Fixed

- changelog: Record ci and fix commits scoped to the changelog (#2) (619fbdc)

### Maintenance

- changelog: Record every change in a changelog and version log (#1) (73ee5d6)
- Add lint, tests and CI on every pull request (#3) (f0db055)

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
