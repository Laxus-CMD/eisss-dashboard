/** Loads the page code up front, so a slow machine spends that time here and not inside a test's time limit. */
export const WARM = 60_000
export const warmUp = () => Promise.all([import('../pms/Pms'), import('../components/territories/Territories'), import('../components/dashboard/Performance'), import('../components/DashboardCharts')])
