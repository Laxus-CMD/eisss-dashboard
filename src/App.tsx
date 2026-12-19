import { Component, lazy, Suspense, useEffect, useRef, type ReactNode } from 'react'
import CommandMenu from './components/CommandMenu'
import Toast from './components/Toast'
import Dashboard from './components/Dashboard'
import Sidebar from './components/Sidebar'
import Skeleton from './components/Skeleton'
import { nameOf, placeOf, usePage } from './nav'
import { canOpen } from './pms/access'
import { useSession } from './pms/store'
import { visited } from './recent'
import { useScrollMemory } from './scroll'

// Loaded when opened, because the chart library is large.
const Territories = lazy(() => import('./components/territories/Territories'))
// The PMS tabs share one bundle with the chart library.
const Pms = lazy(() => import('./pms/Pms'))

/** The browser could not download a page's code, for example because a new version replaced it. */
const isChunkError = (e: Error | null) => !!e && /dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk/i.test(`${e.name} ${e.message}`)

/** A page that fails to draw says so and offers a way out, instead of leaving a blank screen. */
class PageError extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) { return { error } }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div role="alert" className="surface mx-auto mt-16 max-w-md text-center">
        <h1 className="text-xl font-semibold">This page could not open</h1>
        <p className="mt-2 text-mute">Your other work is safe. Try again, or go back to the dashboard.</p>
        <div className="mt-6 flex justify-center gap-2">
          <button type="button" className="btn" onClick={() => (isChunkError(this.state.error) ? window.location.reload() : this.setState({ error: null }))}>Try again</button>
          <a className="btn-main" href="#/">Dashboard</a>
        </div>
      </div>
    )
  }
}

/** A page this role cannot open. The menu and search hide it, so this shows only for an old link or bookmark. */
const NoAccess = ({ page }: { page: string }) => (
  <div className="surface mx-auto mt-16 max-w-md text-center">
    <h1 className="text-xl font-semibold">You don't have access to {nameOf(page)}</h1>
    <p className="mt-2 text-mute">Your role does not include this page. Ask an admin if you need it, or switch the sample user in Preferences.</p>
    <a className="btn-main mt-6 inline-flex" href="#/">Dashboard</a>
  </div>
)

const Loading = ({ page }: { page: string }) => <Skeleton label={`Opening ${nameOf(page)}`} />

export default function App() {
  const page = usePage()
  const { can } = useSession()
  const main = useRef<HTMLElement>(null)
  useScrollMemory(page)
  useEffect(() => {
    document.title = `${nameOf(page)} · EISSS`
    visited(page)
  }, [page])
  // The views of one menu entry are tabs of one page: the page stays put and only what is under the tabs changes.
  const group = placeOf(page)?.entry.label ?? page
  return (
    <div className="min-h-dvh lg:flex">
      <button type="button" onClick={() => main.current?.focus()} className="btn-main no-print fixed left-3 top-3 z-50 -translate-y-16 opacity-0 transition focus:translate-y-0 focus:opacity-100">Skip to the page</button>
      <Sidebar />
      <main ref={main} tabIndex={-1} key={group} className="page-in mx-auto min-w-0 max-w-[1480px] flex-1 p-4 lg:py-8 lg:pl-4 lg:pr-8">
        <PageError key={page}>
          {!canOpen(page, can) ? <NoAccess page={page} /> : page === 'Dashboard' ? <Dashboard /> : (
            <Suspense fallback={<Loading page={page} />}>
              {page === 'Territories' ? <Territories /> : <Pms page={page} />}
            </Suspense>
          )}
        </PageError>
      </main>
      <CommandMenu />
      <Toast />
    </div>
  )
}
