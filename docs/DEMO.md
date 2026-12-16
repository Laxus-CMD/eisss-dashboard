# Live demo run sheet

A walk through the prototype in about 10 minutes. Everything runs on this laptop. Nothing is sent anywhere.

## Before you start

1. Double-click `start-demo.cmd` in the project folder, or run `npm run demo` in a terminal. It builds the app and opens it at http://localhost:4173. Keep the window open while you present.
2. Open **Preferences** (bottom of the menu). Under **Viewing as**, pick **Admin Account**.
3. Under **Sample data**, press **Reset sample data** and confirm, so every earlier test change is gone.
4. Under **Viewing as**, pick **Marco Dizon** (Project Manager). The demo starts as him.
5. Set the browser zoom to 100% and close other tabs.

The sample clock is fixed at **Wednesday, September 23, 2026**, so "today", "late" and "due soon" always read the same.

## The walk-through

| Step | Where | What to show |
| --- | --- | --- |
| 1 | Dashboard › My work | Six headline cards: projects needing attention, phases complete, budget used, money to collect, gross profit and planned margin. Each links to the page behind it. |
| 2 | Dashboard › My work | My projects with the current stage and health. Needs you lists what is waiting, worst first. |
| 3 | Dashboard › My work | Upcoming as a 14-day timeline, Recent activity, and Sales by territory with its Month, Quarter and Year switch. |
| 4 | Dashboard › Widgets | Add **Team workload** with the + button, move it with the arrows, then open Dashboard and come back: the board is kept. |
| 5 | Tasks | One list by project, then task, then subtask. Type a name in the find box. Change a status from its menu and a due date in place. The bar at the top shows completion and the overdue count. |
| 6 | Milestones and Billing | Pick a project: value, invoiced, collected and outstanding, then each milestone with its invoices. Scroll to receivables aging and the risk mitigation list. |
| 7 | Territories | The map, one territory's dashboard, then a pursuit. Every choice is in the address. |
| 8 | Preferences › Viewing as **Admin Account**, then Dashboard | The Overview for management: sales, pipeline, project health, billing and the same Upcoming and Recent activity. |
| 9 | Preferences › Viewing as **Bea Navarro** (Executive- View) | Billing cards and widgets are gone. Each role sees only what it can open. |

## If something goes wrong

- A page looks odd after earlier testing: Preferences › Viewing as Admin Account › Reset sample data.
- The window says port 4173 is in use: an earlier demo is still running. Close that window and start again.
- To stop the demo, close the window that `start-demo.cmd` opened.
