# UI audit: EISSS dashboard

Audited on 2026-12-15, on the code as it stood after the dark mode and PMS tabs work. Every screen was opened in light and dark mode, at 1366 px and 390 px wide. Sizes, radii, shadows and spacing were counted in the source, not estimated. Contrast was computed from the color tokens.

## 1. Scores

From 1 (broken) to 5 (no issues found). Before → after. A screen not changed keeps one score.

| Screen | Density | Spacing | Hierarchy | Navigation | Type | Color | Data | States | Access | Consistency |
|---|---|---|---|---|---|---|---|---|---|---|
| Sidebar and top bar | 2 → 4 | 2 → 4 | 3 → 4 | 2 → 4 | 2 → 4 | 4 | n/a | 3 → 4 | 3 → 4 | 2 → 4 |
| Dashboard | 1 → 4 | 3 → 4 | 2 → 4 | 3 → 4 | 2 → 4 | 3 → 4 | 1 → 4 | 3 → 4 | 3 → 4 | 1 → 4 |
| Territories | 3 | 3 → 4 | 3 | 4 | 2 → 4 | 4 | 4 | 4 | 4 | 3 → 4 |
| My Tasks | 3 → 4 | 3 → 4 | 3 → 4 | 4 | 2 → 4 | 4 | 3 → 4 | 4 | 4 | 3 → 4 |
| Projects list | 2 → 3 | 3 → 4 | 2 → 4 | 3 → 4 | 2 → 4 | 4 | 2 → 3 | 4 | 3 → 4 | 3 → 4 |
| New Project wizard | 3 | 3 → 4 | 4 | 4 | 2 → 4 | 4 | 3 → 4 | 4 | 2 → 4 | 2 → 4 |
| Tasks: list, board, timeline | 3 → 4 | 3 → 4 | 3 → 4 | 2 → 4 | 2 → 4 | 4 | 3 → 4 | 4 | 3 → 4 | 3 → 4 |
| Cost Entries | 3 | 3 → 4 | 3 | 4 | 2 → 4 | 4 | 3 | 4 | 3 → 4 | 3 → 4 |
| Approval inboxes | 3 | 3 → 4 | 3 → 4 | 2 → 4 | 2 → 4 | 4 | 3 | 4 | 3 → 4 | 3 → 4 |
| Purchasing and payment lists | 2 → 4 | 3 → 4 | 2 → 4 | 3 → 4 | 2 → 4 | 4 | 3 | 4 | 3 → 4 | 3 → 4 |
| Record panels | 3 → 4 | 3 → 4 | 2 → 4 | 4 | 2 → 4 | 4 | 4 | 4 | 3 → 4 | 2 → 4 |
| Cash Advances | 2 → 4 | 3 → 4 | 2 → 4 | 4 | 2 → 4 | 4 | 3 | 4 | 3 → 4 | 3 → 4 |
| Milestones and Billing | 2 → 4 | 3 → 4 | 2 → 4 | 3 → 4 | 2 → 4 | 4 | 3 → 4 | 4 | 3 → 4 | 3 → 4 |
| Materials | 2 → 4 | 3 → 4 | 2 → 4 | 2 → 4 | 2 → 4 | 4 | 1 → 4 | 4 | 3 → 4 | 3 → 4 |
| Project and sales reports | 3 → 4 | 3 → 4 | 3 → 4 | 2 → 4 | 2 → 4 | 4 | 3 → 4 | 4 | 3 → 4 | 3 → 4 |
| Users and Roles | 2 → 4 | 3 → 4 | 2 → 4 | 3 → 4 | 2 → 4 | 3 → 4 | 3 | 4 | 3 → 4 | 2 → 4 |
| Master Data | 3 | 3 → 4 | 3 | 2 → 4 | 2 → 4 | 4 | 3 | 4 | 3 → 4 | 3 → 4 |
| Audit Log, Preferences | 3 | 3 → 4 | 3 | 3 → 4 | 2 → 4 | 3 → 4 | 3 | 4 | 3 → 4 | 3 → 4 |

Nothing scores 5. The three 3s left in Data (Projects list, Cost Entries, approval inboxes) need column choices: see section 4.

## 2. Findings, most severe first

Status: **Fixed** is in the code now. **Needs you** changes how a workflow behaves or adds a feature, so it waits for your answer.

| # | Screen | Issue | Severity | Fix | Effort | Status |
|---|---|---|---|---|---|---|
| 1 | Dashboard (`App.tsx` Dashboard, `components/Portfolio`, `MilestoneTable`, `StatCard`, `DistributionBars`, `BudgetBurnRate`, `WorkloadList`, `data/mockData.ts`) | Showed a second, separate fake dataset: 95 projects, "WO-2026-0128" and people who exist nowhere else. Every other page says 36 projects. "High-priority issues 0" and "Budget used 0%" had no data behind them. The "Critical" badge had no rule. Nine groups competed for attention. | High | One list, "Needs you today", built from the same records as every page. Each row links to the page that resolves it. Next to it, the project status grid from the real projects. Seven unused components deleted. | M | Fixed |
| 2 | Sidebar (`components/Sidebar.tsx`, `nav.ts`) | 33 links in six sections grouped by system (Execution, Materials with one entry) rather than by job. At 900 px the Reports and Settings sections were off screen. Approvals hid under "Notifications". Unclear labels: "Pre Data Setup", "Manage User", "Add/Edit Projects". The Approvals badge counted everyone's queue (40) while the user could act on none of it. | High | Grouped by job: (top) Dashboard, My Tasks, Approvals; Sales; Projects; Finance; Admin (folds). Sibling pages became tabs on one entry, so 19 entries show instead of 33. Plain names. Badges count only what the viewer can act on, the same as the dashboard. Page addresses are unchanged, so links and bookmarks still work. | M | Fixed |
| 3 | Every form and filter (43 native `<select>` in 10 files) | The browser's dropdown ignores the theme. It is a white system list in dark mode and looks different on every computer. 36-project lists had no search. | High | `components/Picker.tsx`: one themed dropdown with the same props as `<select>`. It searches lists of 9 or more items, supports arrows, Home, End, Enter, Escape and typing to jump, and opens in the top layer above panels. Escape closes the list, not the panel. | M | Fixed |
| 4 | Whole app (`index.css`, `tailwind.config.ts`, all components) | 15 type sizes (`text-[13px]` 97 times, 11, 12, 15, 16, 17, 21 and 28 px). 12 radii (2, 3, 4, 6, 8, 10, 12 and 16 px). Four shadows. 120 half-step gaps such as `gap-1.5` and `px-2.5`. Colors defined in two places. | High | `src/design/tokens.ts` is the only source. Tailwind now offers only those values, so an off-scale class does not exist. `npm run check:tokens` fails the build on raw values. | M | Fixed |
| 5 | PMS list pages (`pms/pages/*.tsx`, `Tile`) | 40 page-level stat tiles, four per page at equal weight. Many were decorative or wrong: "Units approved" added bolts to cable meters, "Done 8" repeated the tab beside it, and Milestones repeated the Sales Reports totals. | High | 22 removed. A tile stays only if it flags something to act on or answers the page's question. The four Roles tiles became one note that appears only when there is a gap. | S | Fixed |
| 6 | Whole app | Search matched page names only. There was no way to find a record and no quick actions. | Medium | `components/CommandMenu.tsx` (Ctrl K or the Search button) finds pages and records by number or name, and starts new records. It only offers actions the viewer's role allows. Results open the record in its panel through `?open=` and `?new=` addresses. | M | Fixed |
| 7 | Every PMS page (`pms/ui.tsx` PageHead) | Breadcrumbs were plain text, never links, and used names the menu did not ("Manage Projects", "Execution"). Headings did not match the menu: "Kanban" under Tasks, "Project Milestones" under "Milestones and Billing". | Medium | Breadcrumbs removed: with two levels and a visible active state they repeated the menu. Sibling views are tabs under the heading. Headings now come from the menu. | S | Fixed |
| 8 | Record panels (`pms/ui.tsx` Section, Sheet), Roles (`Admin.tsx`) | A bordered card inside a bordered card inside a panel. Every section had the same weight. | Medium | In a panel, sections are divided by a rule and space. Figures sit on a quiet fill. The permission groups lost their boxes. | S | Fixed |
| 9 | Tabs (`pms/ui.tsx` Tabs, `territories`) | Two tab styles (filled pill and plain) and pill toggles beside square fields. | Medium | One underlined tab style. Toggles use the shared 12 px radius. | S | Fixed |
| 10 | Whole app | Motion with no job: every card rose in a cascade on every visit, bars grew, grid cells popped and every button shrank on press. | Medium | Removed. Motion remains only where it shows where something came from: panels, menus, the phone drawer and toasts. Reduced-motion still turns everything off. | S | Fixed |
| 11 | `App.tsx` | A page that failed to draw blanked the whole app. | Medium | An error screen with "Try again" and a way back to the dashboard. | S | Fixed |
| 12 | Projects list (`Projects.tsx`) | 9 columns plus three icon buttons on every row, 108 small targets on one page. The delete icon was cut off at 1366 px. | Medium | Priority now shows only from 1536 px, so the row fits. | S | Fixed |
| 13 | Projects list (`Projects.tsx`) | Same as 12: the per-row View, Edit and Delete icons. | Medium | Open a project by clicking its row, and move Edit and Delete into its panel. This changes how people edit and delete, so it needs your yes. | S | Needs you |
| 14 | Wide tables (Projects, Cost Entries, approval inboxes, Master Data) | No way to choose columns or save a filter. | Medium | A column picker and saved views per table, kept in the browser. This is a new feature, so it waits for your yes. | M | Needs you |
| 15 | Forms (`Projects.tsx`, `Costs.tsx`, `Docs.tsx`, `Finance.tsx`) | Date and file fields still use the browser's own controls, which ignore the theme like the old dropdowns did. | Medium | A themed date picker and file field, built the same way as the dropdown. | M | Needs you |
| 16 | Tasks board (`Work.tsx` Kanban) | Cards were cut off at the right edge by a grid sizing bug. | Medium | The column now sizes to its width. | S | Fixed |
| 17 | Dropdown and search menu | The highlighted row was a 1.1:1 tint, too faint for keyboard users. | Medium | A solid bar marks the highlighted row. | S | Fixed |
| 18 | Sidebar foot | The theme switch repeated Preferences. | Low | Removed from the sidebar. Theme is in Preferences and in the search menu ("dark theme"). | S | Fixed |
| 19 | Search fields | The browser's clear button stayed white in dark mode. | Low | Hidden. Escape and backspace clear a search. | S | Fixed |
| 20 | Panel close button | 40 px, under the 44 px touch minimum. | Low | 44 px. | S | Fixed |
| 21 | Sidebar section labels | 11 px uppercase with wide letter spacing, the smallest and loudest text at once. | Low | 12 px, sentence case. | S | Fixed |
| 22 | Preferences theme cards (`Admin.tsx`) | Hard-coded colors and a split fill. | Low | Kept on purpose: each card draws the other theme. Marked `tokens-ok` so the checker allows it. | n/a | Kept |

### The "vibe coded" list

| Found | Where | Action |
|---|---|---|
| A dark hero slab, the loudest thing on screen, with an unexplained "Critical" badge | Dashboard `Portfolio` | Replaced by a plain card on real data |
| Gradients, glass, neon glows | Theme preview only (a hard split, not a gradient look) | Kept, marked |
| Emoji as icons | None found | n/a |
| Mixed icon sets | None: lucide only | n/a |
| Mixed corner radii | 12 values | Three: 4 px marks, 12 px boxes, round for dots, chips and bars |
| Mixed shadows | `shadow-sm`, `shadow`, `shadow-lg`, `shadow-2xl` | One raised shadow, for things that float: menus, panels, toasts |
| Every card at the same weight | Tile rows, nested panel cards | 22 tiles cut, panel sections unboxed |
| Stat tiles nobody acts on | 40 page tiles plus 4 dashboard tiles | 22 cut, 4 dashboard tiles cut |
| Filler data and fake charts | Dashboard mock dataset, priority chart, burn chart, workload list | Deleted |
| Purposeless animation | Card cascade, growing bars, cell pop, press shrink, page slide-in | Removed |
| Untouched default controls | `<select>` (fixed), date and file inputs (item 15), search clear button (fixed) | See items 3, 15 and 19 |

## 3. Design tokens

One file: [`src/design/tokens.ts`](../src/design/tokens.ts). `tailwind.config.ts` reads it and replaces Tailwind's defaults, so nothing else exists.

- **Spacing:** 4 px base, whole steps only (4, 8, 12, 16, 20, 24, 32 px and up).
- **Type:** one system font family. Five sizes: 12 px (meta), 14 px (body), 16 px (card titles), 20 px (figures and panel titles), 28 px (page title, once per screen). Three weights.
- **Radius:** 12 px for every box and control, 4 px for chart marks, round for dots, chips and bars.
- **Elevation:** one shadow, only for floating layers.
- **Color:** warm neutrals, one accent, and status colors used only for state. Light and dark each have their own steps. All text pairs are at least 4.5:1 and field borders at least 3.6:1 in both themes.
- **Motion:** one curve, 150 ms for small things and 260 ms for panels.

## 4. Before and after

Images are in [`docs/ui-audit/`](ui-audit/). Each shows before on the left and after on the right, at 1366 px.

- [Dashboard](ui-audit/dashboard.png), [on a phone](ui-audit/phone-dashboard.png)
- [Projects](ui-audit/projects.png)
- [Record panel](ui-audit/record-panel.png)
- [My Tasks](ui-audit/my-tasks.png)
- [Tasks, board view](ui-audit/kanban.png)
- [Cost Entries](ui-audit/cost-entries.png)
- [Roles and Permissions](ui-audit/roles.png)
- [Territories](ui-audit/territories.png)
- New pieces (after only): [dropdown](ui-audit/dropdown-light.png), [in dark mode](ui-audit/dropdown-dark.png), [long list with search](ui-audit/dropdown-long-list.png), [search menu](ui-audit/search-menu-dark.png), [phone menu](ui-audit/phone-menu.png)

## 5. Decisions, one sentence each

- The dashboard reads the same records as every page, because two numbers for one fact make both untrustworthy.
- "Needs you today" is the only list on the dashboard, because a first screen should say what to do next and link to where to do it.
- The menu is grouped by job, because people look for "where do I approve" rather than which subsystem holds it.
- Sibling pages are tabs on one menu entry, because Board and Timeline are views of the same tasks, not separate places.
- Page addresses kept their old names, so no link or bookmark breaks when a label changes.
- Breadcrumbs were removed rather than fixed, because two levels with a visible active state already tell you where you are.
- A stat tile has to flag work or answer the page's question, because a number nobody acts on is decoration.
- One radius for boxes and controls, because buttons, fields and cards side by side should read as one family.
- Shadow only on floating layers, because elevation should mean "above the page", not "a card".
- The dropdown takes the same props as `<select>`, so 43 call sites changed one word each and no behavior moved.
- Lists of nine or more get a search box, because scrolling 36 projects to find one is slower than typing three letters.
- Escape inside a dropdown closes only the dropdown, because closing the whole panel would lose unsaved work.
- Approval badges count what you can act on, because a badge for work you cannot touch is noise.
- Motion stays only where it shows origin, because everything else delays the content.
- Raw values fail `npm run check:tokens`, so the scale stays a rule rather than a suggestion.

## 6. Checks run

- `npx tsc -b`, `npm run build` and `npm run check:tokens` pass.
- 34 pages in light and dark, at 1366 px and 390 px: every page has a heading, no sideways scroll, no console errors.
- 37 scripted checks pass, covering the project wizard rules, cost approval with segregation of duties, the purchase requisition chain across four users, the audit log, Kanban moves, CSV import, theme persistence, search to a record, quick actions, and the dropdown with real key presses inside a panel.
- Tested in headless Chrome only. Not yet tried: Safari, Firefox, a real phone or a screen reader.

## 7. Review checklist

Use this on any new or changed screen.

1. **One focal point.** Squint: one thing should stand out. If a heading, a number and a button all shout, quiet two of them.
2. **One primary action.** At most one filled button per screen or panel.
3. **Seven groups or fewer.** Count the boxes, tile rows, toolbars and tables. Cut before you shrink.
4. **Every number earns its place.** If nobody acts on it or it repeats a nearby count, remove it.
5. **Tokens only.** `npm run check:tokens` passes. No raw px, hex, half steps or extra shadows.
6. **No box inside a box.** Inside a card or panel, divide with space or a rule.
7. **Menu and heading agree.** The page heading is the menu name. Two levels at most.
8. **Themed controls.** No native `<select>`. Check dark mode for any control the browser draws.
9. **States.** Loading, empty, error and success each have words, in both themes.
10. **Keyboard.** Tab reaches everything in order, the focus ring is visible, and Escape closes only the top layer.
11. **Touch.** Targets are at least 44 px below 768 px wide. No hover-only actions.
12. **Contrast.** Text at least 4.5:1, field borders and state markers at least 3:1, in both themes.
13. **Motion has a job.** It shows where something came from, or it goes.
14. **Phone width.** At 390 px nothing scrolls sideways and the main action is visible.
