// Every tab built from the PMS reverse engineering report. Loaded on first open.
import type { ReactElement } from 'react'
import { Roles, Users } from './pages/Admin'
import { AuditLogs, Preferences } from './pages/AdminLogs'
import { ApproveCosts, CostEntries } from './pages/Costs'
import { DocList, Inbox } from './pages/Docs'
import { CashAdvances } from './pages/CashAdvances'
import { Milestones } from './pages/Milestones'
import { MaterialRequests, MaterialUsages } from './pages/Materials'
import Projects from './pages/Projects'
import { ProjectComparison, SalesReports, VarianceReports } from './pages/Reports'
import { Attendance } from './pages/hris/Attendance'
import { Documents } from './pages/hris/Documents'
import { Overview } from './pages/hris/Overview'
import { People } from './pages/hris/People'
import { MASTER_PAGES, MasterData } from './pages/Setup'
import { Gantt, Kanban, MyTasks, ProjectTasks } from './pages/Work'

const PAGES: Record<string, () => ReactElement> = {
  'My Tasks': () => <MyTasks />,
  'For Approval - Cost Entries': () => <ApproveCosts />,
  'For Approval - Purchase Requisitions': () => <Inbox kind="pr" />,
  'For Approval - Purchase Orders': () => <Inbox kind="po" />,
  'For Approval - Request for Payment': () => <Inbox kind="rfp" />,
  'Add/Edit Projects': () => <Projects />,
  'Project Tasks': () => <ProjectTasks />,
  'Cost Entries': () => <CostEntries />,
  'Purchase Requisitions': () => <DocList kind="pr" />,
  'Purchase Orders': () => <DocList kind="po" />,
  'Request for Payment': () => <DocList kind="rfp" />,
  'Cash Advances': () => <CashAdvances />,
  'Project Milestones': () => <Milestones />,
  Kanban: () => <Kanban />,
  Gantt: () => <Gantt />,
  'Material Requests': () => <MaterialRequests />,
  'Project Material Usages': () => <MaterialUsages />,
  'Project Comparison Reports': () => <ProjectComparison />,
  'Variance Reports': () => <VarianceReports />,
  'Sales Reports': () => <SalesReports />,
  HRIS: () => <Overview />,
  'Employee Records': () => <People />,
  Attendance: () => <Attendance />,
  'HR Forms and Reports': () => <Documents />,
  'Add/Edit Users': () => <Users />,
  'Roles & Permissions': () => <Roles />,
  'Audit Logs': () => <AuditLogs />,
  Preferences: () => <Preferences />,
  ...Object.fromEntries(MASTER_PAGES.map((p) => [p, () => <MasterData key={p} page={p} />])),
}

export const hasPage = (page: string) => page in PAGES

export default function Pms({ page }: { page: string }) {
  const render = PAGES[page]
  return (
    render ? render() : <p className="py-16 text-center text-mute">This page is not part of the report.</p>
  )
}
