// All fake data: invented customers, people and amounts. Swap this out for a real API call later.
// Only facts live here. Every total on the Territories pages is worked out from these records in src/sales.ts.

export const TERRITORIES = [
  { slug: 'tl1', code: 'TL1', name: 'Luzon', monthlyTarget: 14_000_000 },
  { slug: 'tl2', code: 'TL2', name: 'Visayas', monthlyTarget: 8_000_000 },
  { slug: 'tl3', code: 'TL3', name: 'Mindanao', monthlyTarget: 6_000_000 },
] as const
export type Territory = (typeof TERRITORIES)[number]
export type Slug = Territory['slug']

/** Where each customer site is. The territory follows the place. */
export const PLACES: Record<string, { territory: Slug; lon: number; lat: number }> = {
  'Bacnotan, La Union': { territory: 'tl1', lon: 120.38, lat: 16.72 },
  'San Fernando, Pampanga': { territory: 'tl1', lon: 120.69, lat: 15.03 },
  'Subic, Zambales': { territory: 'tl1', lon: 120.32, lat: 14.86 },
  'Norzagaray, Bulacan': { territory: 'tl1', lon: 121.05, lat: 14.95 },
  'Pasig, Metro Manila': { territory: 'tl1', lon: 121.08, lat: 14.57 },
  'Calamba, Laguna': { territory: 'tl1', lon: 121.17, lat: 14.18 },
  'Calaca, Batangas': { territory: 'tl1', lon: 120.81, lat: 13.95 },
  'Legazpi, Albay': { territory: 'tl1', lon: 123.72, lat: 13.15 },
  'Narra, Palawan': { territory: 'tl1', lon: 118.42, lat: 9.3 },
  'Calbayog, Samar': { territory: 'tl2', lon: 124.62, lat: 12.08 },
  'Isabel, Leyte': { territory: 'tl2', lon: 124.47, lat: 10.95 },
  'Iloilo City': { territory: 'tl2', lon: 122.56, lat: 10.74 },
  'Bacolod, Negros Occidental': { territory: 'tl2', lon: 122.98, lat: 10.65 },
  'Toledo, Cebu': { territory: 'tl2', lon: 123.66, lat: 10.36 },
  'Mandaue, Cebu': { territory: 'tl2', lon: 123.93, lat: 10.35 },
  'Tagbilaran, Bohol': { territory: 'tl2', lon: 123.88, lat: 9.68 },
  'Surigao City': { territory: 'tl3', lon: 125.48, lat: 9.74 },
  'Butuan, Agusan del Norte': { territory: 'tl3', lon: 125.54, lat: 8.93 },
  'Cagayan de Oro': { territory: 'tl3', lon: 124.65, lat: 8.45 },
  'Iligan, Lanao del Norte': { territory: 'tl3', lon: 124.26, lat: 8.21 },
  'Valencia, Bukidnon': { territory: 'tl3', lon: 125.09, lat: 7.9 },
  'Davao City': { territory: 'tl3', lon: 125.58, lat: 7.09 },
  'Zamboanga City': { territory: 'tl3', lon: 122.09, lat: 6.96 },
  'General Santos': { territory: 'tl3', lon: 125.16, lat: 6.13 },
}

export type Stage = 'pursuit' | 'budgetary' | 'rfq' | 'po'
export const STAGES: { id: Stage; label: string }[] = [
  { id: 'pursuit', label: 'Sales Pursuit' },
  { id: 'budgetary', label: 'Budgetary' },
  { id: 'rfq', label: 'RFQ' },
  { id: 'po', label: 'Customer PO' },
]

type Day = string
type Sent = [on: Day, millions: number]
/** What was recorded about one sale. Dates without a year are in 2026. */
export interface SaleRecord {
  name: string
  account: string
  place: keyof typeof PLACES
  owner: string
  created: Day
  estimate?: Sent
  rfq?: Day
  offers?: Sent[]
  /** 'review' means the order has an open issue, so it is received but not booked. */
  pos?: [on: Day, millions: number, state?: 'review'][]
  /** More is still expected on this sale after the orders above. */
  partial?: boolean
  handoff?: Day
  lost?: [on: Day, why: string]
}

const [ANA, BEN, CARLO, DINA, EMIL, FAYE] = ['Ana Villareal', 'Ben Ocampo', 'Carlo Mercado', 'Dina Salonga', 'Emil Catacutan', 'Faye Lacson'] as const

export const sales: SaleRecord[] = [
  // ---------- Luzon
  { name: 'Raw mill fan replacement', account: 'Taal Ridge Cement', place: 'Calaca, Batangas', owner: ANA, created: '2025-09-04', estimate: ['2025-09-22', 6.2], rfq: '2025-10-20', offers: [['2025-11-04', 7.1], ['2025-12-02', 6.8]], pos: [['01-14', 6.8]], handoff: '01-22' },
  { name: 'Boiler burner management upgrade', account: 'Pampanga Valley Sugar', place: 'San Fernando, Pampanga', owner: BEN, created: '2025-10-01', rfq: '2025-11-10', offers: [['2025-11-28', 9.1]], pos: [['01-27', 9.1]], handoff: '02-05' },
  { name: 'Crusher house dust collection', account: 'Sierra Norte Cement', place: 'Norzagaray, Bulacan', owner: ANA, created: '2025-09-15', estimate: ['2025-10-08', 11.5], rfq: '2025-12-01', offers: [['2025-12-18', 12.9], ['01-20', 12.4]], pos: [['02-16', 12.4]], handoff: '02-25' },
  { name: 'Compressed air network', account: 'Pasig Flats Beverage', place: 'Pasig, Metro Manila', owner: BEN, created: '2025-12-03', estimate: ['2025-12-15', 5], rfq: '01-19', offers: [['02-02', 5.2]], pos: [['03-04', 5.2]], handoff: '03-12' },
  { name: 'Ship unloader drive retrofit', account: 'Subic Harbor Terminals', place: 'Subic, Zambales', owner: CARLO, created: '2025-10-20', rfq: '01-12', offers: [['01-30', 11.2], ['02-24', 10.6]], pos: [['03-19', 10.6]], handoff: '03-30' },
  { name: 'Kiln main drive gearbox', account: 'Taal Ridge Cement', place: 'Calaca, Batangas', owner: ANA, created: '2025-11-06', estimate: ['2025-12-10', 17.8], rfq: '02-03', offers: [['02-23', 19.6], ['03-16', 18.9]], pos: [['04-13', 18.9]], handoff: '04-24' },
  { name: 'Wastewater pump skids', account: 'Laguna Fresh Foods', place: 'Calamba, Laguna', owner: BEN, created: '02-02', rfq: '03-09', offers: [['03-24', 7.7]], pos: [['05-06', 7.7]], handoff: '05-15' },
  { name: 'Switchgear room cooling', account: 'Pasig Flats Beverage', place: 'Pasig, Metro Manila', owner: CARLO, created: '02-18', estimate: ['03-02', 4], rfq: '04-06', offers: [['04-17', 4.3]], pos: [['05-21', 4.3]], handoff: '06-01' },
  { name: 'Clinker cooler grate system', account: 'Sierra Norte Cement', place: 'Norzagaray, Bulacan', owner: ANA, created: '01-12', estimate: ['02-06', 15], rfq: '03-23', offers: [['04-10', 17.4], ['05-04', 16.2]], pos: [['06-11', 16.2]], handoff: '06-22' },
  { name: 'Packing line conveyors', account: 'La Union Agri Mills', place: 'Bacnotan, La Union', owner: CARLO, created: '03-03', rfq: '04-20', offers: [['05-08', 11.9], ['06-01', 11.5]], pos: [['07-07', 11.5]], handoff: '07-17' },
  { name: 'Geothermal brine pump overhaul', account: 'Mayon Geothermal Services', place: 'Legazpi, Albay', owner: BEN, created: '03-16', estimate: ['04-07', 6], rfq: '05-18', offers: [['06-05', 6.4]], pos: [['07-23', 6.4]], handoff: '08-03' },
  { name: 'Cold storage refrigeration', account: 'Laguna Fresh Foods', place: 'Calamba, Laguna', owner: BEN, created: '04-08', rfq: '06-01', offers: [['06-19', 8.8], ['07-10', 8.2]], pos: [['08-12', 8.2]], handoff: '08-24' },
  { name: 'Coal mill classifier upgrade', account: 'Taal Ridge Cement', place: 'Calaca, Batangas', owner: ANA, created: '04-14', estimate: ['05-11', 14], rfq: '06-29', offers: [['07-17', 23.9]], pos: [['09-03', 15.3]], partial: true },
  { name: 'ID fan and motor upgrade', account: 'Sierra Norte Cement', place: 'Norzagaray, Bulacan', owner: ANA, created: '05-05', estimate: ['05-25', 12.5], rfq: '07-13', offers: [['07-31', 13.8], ['08-21', 14.2]], pos: [['09-17', 9.6, 'review']], partial: true },
  { name: 'Cane knife and shredder drives', account: 'Pampanga Valley Sugar', place: 'San Fernando, Pampanga', owner: BEN, created: '06-02', estimate: ['06-24', 20], rfq: '08-05', offers: [['08-26', 22.6]] },
  { name: 'Quay crane electrical overhaul', account: 'Subic Harbor Terminals', place: 'Subic, Zambales', owner: CARLO, created: '05-19', rfq: '08-10', offers: [['09-01', 18.4], ['09-15', 17.7]] },
  { name: 'Line 2 cooling towers', account: 'Pasig Flats Beverage', place: 'Pasig, Metro Manila', owner: CARLO, created: '07-06', rfq: '09-08' },
  { name: 'Waste heat recovery study', account: 'Taal Ridge Cement', place: 'Calaca, Batangas', owner: ANA, created: '06-15', estimate: ['07-20', 46] },
  { name: 'Grain silo aeration', account: 'La Union Agri Mills', place: 'Bacnotan, La Union', owner: CARLO, created: '07-21', estimate: ['08-18', 7.4] },
  { name: 'Steam field separator skids', account: 'Mayon Geothermal Services', place: 'Legazpi, Albay', owner: BEN, created: '07-01', estimate: ['09-07', 12.2] },
  { name: 'Nickel jetty conveyor', account: 'Narra Bay Minerals', place: 'Narra, Palawan', owner: CARLO, created: '08-03', estimate: ['09-14', 28.5] },
  { name: 'Solar carport and storage', account: 'Laguna Fresh Foods', place: 'Calamba, Laguna', owner: BEN, created: '09-02' },
  { name: 'Packhouse fire protection', account: 'Sierra Norte Cement', place: 'Norzagaray, Bulacan', owner: ANA, created: '08-11' },
  { name: 'Process chiller replacement', account: 'Pasig Flats Beverage', place: 'Pasig, Metro Manila', owner: CARLO, created: '01-20', estimate: ['02-11', 11.2], lost: ['04-15', 'Customer chose a rental'] },
  { name: 'Rail siding weighbridge', account: 'Subic Harbor Terminals', place: 'Subic, Zambales', owner: CARLO, created: '04-21', rfq: '05-27', offers: [['06-15', 5.9]], lost: ['07-29', 'Lost on price'] },

  // ---------- Visayas
  { name: 'Fish meal plant controls', account: 'Mactan Channel Foods', place: 'Mandaue, Cebu', owner: DINA, created: '2025-09-22', rfq: '2025-11-17', offers: [['2025-12-04', 4.9]], pos: [['01-20', 4.9]], handoff: '01-30' },
  { name: 'Centrifugal drives, batch house', account: 'Negros Sweetwater Milling', place: 'Bacolod, Negros Occidental', owner: DINA, created: '2025-10-13', estimate: ['2025-11-05', 7], rfq: '2025-12-15', offers: [['01-09', 7.2]], pos: [['02-24', 7.2]], handoff: '03-06' },
  { name: 'Smelter gas cleaning fans', account: 'Isabel Copper Works', place: 'Isabel, Leyte', owner: EMIL, created: '2025-11-03', estimate: ['2025-12-01', 8.8], rfq: '01-19', offers: [['02-06', 9.9], ['02-26', 9.4]], pos: [['03-25', 9.4]], handoff: '04-08' },
  { name: 'Port lighting and feeders', account: 'Panay Gateway Port', place: 'Iloilo City', owner: DINA, created: '01-08', rfq: '02-16', offers: [['03-03', 3.8]], pos: [['04-22', 3.8]], handoff: '05-04' },
  { name: 'Concentrator slurry pumps', account: 'Toledo Ridge Mining', place: 'Toledo, Cebu', owner: EMIL, created: '2025-12-09', estimate: ['01-14', 11], rfq: '03-02', offers: [['03-20', 12.8], ['04-13', 12.1]], pos: [['05-18', 12.1]], handoff: '05-28' },
  { name: 'Canning line motor control center', account: 'Mactan Channel Foods', place: 'Mandaue, Cebu', owner: DINA, created: '02-11', rfq: '04-07', offers: [['04-24', 5.5]], pos: [['06-09', 5.5]], handoff: '06-19' },
  { name: 'Bagasse boiler ash handling', account: 'Negros Sweetwater Milling', place: 'Bacolod, Negros Occidental', owner: DINA, created: '02-25', estimate: ['03-18', 8.5], rfq: '05-11', offers: [['05-29', 8.8]], pos: [['07-15', 8.8]], handoff: '07-27' },
  { name: 'Anode slimes ventilation', account: 'Isabel Copper Works', place: 'Isabel, Leyte', owner: EMIL, created: '03-24', rfq: '06-03', offers: [['06-22', 10.9], ['07-13', 10.3]], pos: [['08-19', 10.3]], handoff: '08-31' },
  { name: 'Coco oil refinery heat exchangers', account: 'Samar Coast Oils', place: 'Calbayog, Samar', owner: EMIL, created: '05-06', rfq: '07-14', offers: [['07-30', 4.6]], pos: [['09-09', 4.6]] },
  { name: 'Tailings pump station', account: 'Toledo Ridge Mining', place: 'Toledo, Cebu', owner: EMIL, created: '06-08', estimate: ['07-02', 17], rfq: '08-17', offers: [['09-04', 18.9]] },
  { name: 'Cogeneration tie-in', account: 'Negros Sweetwater Milling', place: 'Bacolod, Negros Occidental', owner: DINA, created: '06-22', estimate: ['07-27', 24.5] },
  { name: 'Blast freezer expansion', account: 'Mactan Channel Foods', place: 'Mandaue, Cebu', owner: DINA, created: '07-13', rfq: '09-02', offers: [['09-18', 7.9]] },
  { name: 'Limestone quarry substation', account: 'Bohol Strait Aggregates', place: 'Tagbilaran, Bohol', owner: EMIL, created: '07-28', estimate: ['08-24', 9.3] },
  { name: 'Reefer yard expansion', account: 'Panay Gateway Port', place: 'Iloilo City', owner: DINA, created: '08-19' },
  { name: 'Oil mill explosion protection', account: 'Samar Coast Oils', place: 'Calbayog, Samar', owner: EMIL, created: '09-10' },
  { name: 'Barge loader rebuild', account: 'Bohol Strait Aggregates', place: 'Tagbilaran, Bohol', owner: EMIL, created: '02-09', estimate: ['03-05', 6.6], rfq: '04-13', offers: [['05-04', 7]], lost: ['06-23', 'Project cancelled by the customer'] },

  // ---------- Mindanao
  { name: 'Rolling mill lubrication system', account: 'Iligan Bay Steel', place: 'Iligan, Lanao del Norte', owner: FAYE, created: '2025-10-06', rfq: '2025-11-24', offers: [['2025-12-11', 3.1]], pos: [['01-29', 3.1]], handoff: '02-09' },
  { name: 'Pineapple cannery steam system', account: 'Bukidnon Highland Fruit', place: 'Valencia, Bukidnon', owner: FAYE, created: '2025-11-17', estimate: ['2025-12-12', 6], rfq: '01-26', offers: [['02-12', 6.6]], pos: [['03-17', 6.6]], handoff: '03-27' },
  { name: 'Tuna cold chain compressors', account: 'Sarangani Deep Catch', place: 'General Santos', owner: EMIL, created: '2025-12-01', rfq: '02-09', offers: [['02-27', 8.3], ['03-18', 7.9]], pos: [['04-28', 7.9]], handoff: '05-08' },
  { name: 'Sardine plant retort controls', account: 'Zamboanga Strait Canning', place: 'Zamboanga City', owner: EMIL, created: '02-16', rfq: '04-14', offers: [['04-30', 4.2]], pos: [['06-17', 4.2]], handoff: '06-29' },
  { name: 'Plywood dryer fans', account: 'Agusan River Timber', place: 'Butuan, Agusan del Norte', owner: FAYE, created: '03-10', estimate: ['03-27', 3.2], rfq: '05-20', offers: [['06-04', 3.4]], pos: [['07-09', 3.4]], handoff: '07-20' },
  { name: 'Reheat furnace burners', account: 'Iligan Bay Steel', place: 'Iligan, Lanao del Norte', owner: FAYE, created: '03-30', estimate: ['04-28', 12], rfq: '06-15', offers: [['07-03', 13.5], ['07-24', 12.7]], pos: [['08-26', 12.7]], handoff: '09-07' },
  { name: 'Banana packhouse conveyors', account: 'Davao Gulf Plantations', place: 'Davao City', owner: FAYE, created: '05-12', rfq: '07-20', offers: [['08-06', 2.9]], pos: [['09-11', 2.9]] },
  { name: 'Nickel ore dryer drives', account: 'Surigao Laterite Mining', place: 'Surigao City', owner: FAYE, created: '05-26', estimate: ['06-30', 30], rfq: '08-12', offers: [['09-02', 31.8]] },
  { name: 'Medium voltage drive retrofit', account: 'Iligan Bay Steel', place: 'Iligan, Lanao del Norte', owner: FAYE, created: '06-10', rfq: '07-22', offers: [['08-11', 10.7]] },
  { name: 'Biogas from pineapple waste', account: 'Bukidnon Highland Fruit', place: 'Valencia, Bukidnon', owner: FAYE, created: '06-29', estimate: ['08-04', 19.5] },
  { name: 'Container yard power upgrade', account: 'Macajalar Bay Port', place: 'Cagayan de Oro', owner: EMIL, created: '07-08', estimate: ['08-27', 14.8] },
  { name: 'Ice plant ammonia upgrade', account: 'Sarangani Deep Catch', place: 'General Santos', owner: EMIL, created: '08-05', rfq: '09-16' },
  { name: 'Overhead crane modernization', account: 'Iligan Bay Steel', place: 'Iligan, Lanao del Norte', owner: FAYE, created: '06-30' },
  { name: 'Desiccated coconut dryer', account: 'Davao Gulf Plantations', place: 'Davao City', owner: FAYE, created: '09-04' },
  { name: 'Seaweed plant boiler', account: 'Zamboanga Strait Canning', place: 'Zamboanga City', owner: EMIL, created: '01-14', estimate: ['02-10', 5.1], lost: ['05-12', 'No capital budget this year'] },
]
