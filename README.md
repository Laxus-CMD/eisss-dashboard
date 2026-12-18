# EISSS Dashboard Prototype

A project management app. The Dashboard lists what needs you today and the state of every project. Every other tab works on the same sample records.

Everything renders from fake data. No backend, no database.

**Every sidebar tab is built.** The PMS tabs (projects, tasks, Kanban, Gantt, cost entries, purchasing, payments, cash advances, milestones, materials, reports, users, roles, master data and audit logs) follow the "EISSSI PMS Projects Reverse Engineering" report: its fields, rules, workflows and roles. Where the report lists a finding with a fix, the fix is used: the server builds work order numbers, Completed needs actual end dates, nobody approves their own work, cancelling needs a reason and an overrun needs a written explanation. Changes are kept in this browser (localStorage) until **Preferences › Reset sample data**. Switch the sample user under **Preferences › Viewing as** to see what each role can do.

**Finding things.** Press Ctrl K (⌘K on a Mac), or the Search button, to jump to any page, find a project or document by number or name, or start a new one. The menu is grouped by job: Sales, Projects, Finance and Admin. Pages that are views of the same thing (Tasks: list, board, timeline) share one entry with tabs.

**Dark mode.** Light, Dark or Match device, from Preferences or the search menu. The choice is saved under `eiss-pms.theme`, the key the live PMS uses. Every color is a CSS variable with its own dark steps. Chart and map colors were checked for color-blind readers on both surfaces.

**Territories** (`#/territories`) follows one path: map, territory dashboard, filtered records, one pursuit. The charts are also the filters, and every choice is in the address, so refresh, Back and shared links keep it.

## Stack

- React + TypeScript
- Vite (dev server + bundler)
- Tailwind CSS 3, with the same colors, type and motion as the EISSS CRM
- Recharts (charts on Territories, cost entries, milestones and reports)
- lucide-react (icons)

## Live demo

The published GitHub Pages demo is at https://laxus-cmd.github.io/eisss-dashboard/.

Double-click `start-demo.cmd` (Windows) or run `npm run demo`. It builds the app and opens it at http://localhost:4173. The run sheet in [docs/DEMO.md](docs/DEMO.md) has the setup steps and a 10-minute walk-through.

## Running it

1. Make sure Node.js is installed (v18 or newer). Check with `node -v`.
2. Open this folder in VS Code.
3. Open a terminal in VS Code (Terminal > New Terminal) and run:

   ```bash
   npm install
   npm run dev
   ```

4. It'll print a local URL (usually `http://localhost:5173`). Open that in your browser.

Edit any file in `src/` and the page updates live.

## Where things live

- `src/App.tsx` — the frame: menu, the open page and the error screen
- `src/components/` — the Sidebar, the Dashboard, the dropdown, the search menu and the Territories tab
- `src/nav.ts` — the sidebar links and which page is open. Connect a new page in `App.tsx`
- `src/components/territories/` — the Territories tab: `Territories.tsx` (overview and dashboard), `PhMap.tsx`, `charts.tsx`, `Records.tsx`, `PursuitPage.tsx`
- `src/data/salesData.ts` — fake pursuits, offers, orders, sites and monthly targets
- `src/sales.ts` — every Territories total, worked out from those records. Booked sales are Customer POs by the day received, leaving out any under review
- `src/data/philippines.ts` — island outlines from Natural Earth (public domain)
- `src/pms/` — the PMS tabs. `model.ts` (data model and sample data), `rules.ts` (budget health, durations, invoice status, tax, workflows, wizard checks), `store.ts` (the in-browser copy, audit entries, the signed-in sample user), `ui.tsx` (tables, panels, fields), `pages/` (one file per area) and `Pms.tsx` (which page each link opens)
- `src/theme.ts` — the light and dark switch
- `src/data/mockData.ts` — `asOf`, the day the sample data describes, and `asOf`, the day they describe
- `src/design/tokens.ts` — the only spacing, type sizes, radii, shadow, colors and motion the app uses. `tailwind.config.ts` reads it, and `npm run check:tokens` fails on any value outside it
- `src/components/Picker.tsx` — the themed dropdown used in place of `<select>`
- `src/components/CommandMenu.tsx` — search and quick actions
- `docs/ui-audit.md` — the UI audit, its findings, before and after images, and a review checklist
- `src/index.css` — the shared card, control and panel classes

## Next steps if you want to take this further

- Swap `mockData.ts` for a real API call (use `useEffect` + `fetch`, or a library like TanStack Query)
- Replace `src/pms/store.ts` with calls to the PMS API. The data shapes in `model.ts` follow the report's tables
- If you need persistence, add a backend. Node + Express with a Postgres or MySQL database is the standard combo, or Next.js if you want frontend and backend in one project
