# EISSS Dashboard Prototype

A project management dashboard: one square per project, completion against plan, a milestone timeline, priority, budget spend and workload.

Everything renders from fake data in `src/data/mockData.ts`. No backend, no database. Sidebar pages other than the Dashboard and Territories are not built yet and say so.

**Territories** (`#/territories`) follows one path: map, territory dashboard, filtered records, one pursuit. The charts are also the filters, and every choice is in the address, so refresh, Back and shared links keep it.

## Stack

- React + TypeScript
- Vite (dev server + bundler)
- Tailwind CSS 3, with the same colors, type and motion as the EISSS CRM
- Recharts (monthly sales, slow deals and value history on Territories)
- lucide-react (icons)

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

- `src/App.tsx` — the page layout, grid structure, which components go where
- `src/components/` — one file per part (Sidebar, Portfolio, StatCard, ScheduleVariance, MilestoneTable, DistributionBars, BudgetBurnRate, WorkloadList)
- `src/nav.ts` — the sidebar links and which page is open. Connect a new page in `App.tsx`
- `src/components/territories/` — the Territories tab: `Territories.tsx` (overview and dashboard), `PhMap.tsx`, `charts.tsx`, `Records.tsx`, `PursuitPage.tsx`
- `src/data/salesData.ts` — fake pursuits, offers, orders, sites and monthly targets
- `src/sales.ts` — every Territories total, worked out from those records. Booked sales are Customer POs by the day received, leaving out any under review
- `src/data/philippines.ts` — island outlines from Natural Earth (public domain)
- `src/data/mockData.ts` — all the fake numbers and names, and `asOf`, the day they describe
- `tailwind.config.ts` — colors and motion
- `src/index.css` — the shared card, control and entrance classes

## Next steps if you want to take this further

- Swap `mockData.ts` for a real API call (use `useEffect` + `fetch`, or a library like TanStack Query)
- Build the sidebar pages. Links already change the address and the open page
- If you need persistence, add a backend. Node + Express with a Postgres or MySQL database is the standard combo, or Next.js if you want frontend and backend in one project
