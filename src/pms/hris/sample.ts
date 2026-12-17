// Invented 201 files for the sample employees. None of this is about a real person.
import { addDays, seeded, type CostCenter, type Employee, type Role, type User } from '../model'
import type { Education, Employment, HrFile, HrForms } from './types'

/** First name of each sample employee: middle name, gender, department code, employment, birthdate, date hired, contract end. */
const ROWS: Record<string, [string, 'Female' | 'Male', string, Employment, string, string, string?]> = {
  Marco: ['Santos', 'Male', 'PROJ', 'Regular', '1986-10-04', '2016-03-14'],
  Liza: ['Reyes', 'Female', 'PROJ', 'Regular', '1988-05-21', '2018-06-04'],
  Ramon: ['Cruz', 'Male', 'PROJ', 'Regular', '1974-11-30', '2009-01-12'],
  Anna: ['Lim', 'Female', "ENG'NG", 'Regular', '1994-02-11', '2021-10-11'],
  Jerome: ['Garcia', 'Male', "ENG'NG", 'Probationary', '1998-08-19', '2026-05-18'],
  Celine: ['Tan', 'Female', 'SM', 'Regular', '1992-10-15', '2019-09-30'],
  Paolo: ['Flores', 'Male', "ENG'NG", 'Regular', '1983-07-08', '2013-04-22'],
  Grace: ['Uy', 'Female', 'PROC', 'Regular', '1987-12-02', '2015-08-03'],
  Nestor: ['Ramos', 'Male', 'FIN', 'Regular', '1972-03-27', '2008-02-18'],
  Joy: ['Mercado', 'Female', 'A&C', 'Regular', '1993-06-16', '2020-10-19'],
  Arvin: ['Pascual', 'Male', 'SERV', 'Regular', '1985-01-25', '2014-07-07'],
  Bea: ['Soriano', 'Female', 'PROJ', 'Regular', '1996-09-28', '2022-03-01'],
  Carlo: ['Ilagan', 'Male', 'SERV', 'Contractual', '1999-04-09', '2026-01-19', '2026-10-16'],
  Diane: ['Velasco', 'Female', 'SERV', 'Contractual', '2001-12-13', '2026-04-06', '2026-11-08'],
  Emil: ['Cabrera', 'Male', 'SAFE', 'Project-based', '1980-06-30', '2025-11-10', '2027-03-31'],
  Faye: ['Andres', 'Female', 'PROJ', 'Contractual', '1997-10-20', '2026-02-16', '2027-02-15'],
  Gilbert: ['Roxas', 'Male', 'OPR', 'Regular', '1969-08-03', '2006-09-25'],
  Hazel: ['Chua', 'Female', 'SM', 'Regular', '1981-04-17', '2012-01-09'],
  Ines: ['Morales', 'Female', 'HR', 'Regular', '1990-03-05', '2017-11-06'],
}
const PLACES = ['Batangas', 'Quezon', 'Lucena', 'Iloilo', 'Cabanatuan', 'Naga', 'Tarlac']
const STREETS = ['Mabini', 'Rizal', 'Bonifacio', 'Luna', 'Del Pilar', 'Aguinaldo']
const TOWNS = ['Pasig City', 'Santa Rosa, Laguna', 'Imus, Cavite', 'Calamba, Laguna', 'Taguig City', 'Antipolo, Rizal']
const COLLEGES = ['Southern Plains State University', 'Pamantasan ng Silangan', 'Bayview Institute of Technology', 'San Gabriel College']
const FIRMS = [['Alon Engineering Services', 'Makati City'], ['Bakawan Power Contractors', 'Cebu City'], ['Lakas Industrial Supply', 'Valenzuela City'], ['Amihan Builders', 'Pasay City']] as const
const COURSES = [['Occupational Safety and Health, 40 hours', 'Sigla Safety Institute'], ['Electrical Safe Work Practice', 'Sigla Safety Institute'], ['Project Scheduling Basics', 'Ugnay Learning Center'], ['First Aid and CPR', 'Sigla Safety Institute'], ['Effective Supervision', 'Ugnay Learning Center']] as const
const DEGREE: Record<string, string> = {
  PROJ: 'BS Civil Engineering', "ENG'NG": 'BS Electrical Engineering', SM: 'BS Marketing', PROC: 'BS Business Administration', FIN: 'BS Accountancy', 'A&C': 'BS Accountancy',
  SERV: 'BS Industrial Technology', SAFE: 'BS Industrial Engineering', OPR: 'BS Mechanical Engineering', HR: 'BS Psychology',
}

/** Files for the sample people in this list. Anyone the sample does not know is left without one. */
export function hrSample(employees: readonly Employee[], costCenters: readonly CostCenter[]): HrFile[] {
  const r = seeded(201)
  return Object.entries(ROWS).flatMap(([first, [middleName, gender, dep, employment, birthdate, hired, contractEnd = '']], i) => {
    // Every pick happens before anyone is skipped, so a person gets the same file whoever else is on the list.
    const address = `${r.int(8, 240)} ${r.pick(STREETS)} Street, ${r.pick(TOWNS)}`, place = r.pick(PLACES), college = r.pick(COLLEGES), [firm, firmAt] = r.pick(FIRMS), [course, by] = r.pick(COURSES), kids = r.int(0, 3)
    const spouse = r.pick(gender === 'Male' ? ['Teresa', 'Elena', 'Carmela'] : ['Antonio', 'Miguel', 'Dante'])
    const e = employees.find((x) => x.firstName === first && x.email.endsWith('@eisss.example'))
    if (!e) return []
    const born = Number(birthdate.slice(0, 4)), start = Number(hired.slice(0, 4)), married = born < 1990
    // Newer people still owe some papers, so the file check has something to say.
    const thin = ['Jerome', 'Carlo', 'Diane'].includes(first), noDiploma = ['Faye', 'Bea', 'Emil'].includes(first)
    const education: Education[] = [
      { level: 'Primary', school: `${place} Central School`, course: '', year: String(born + 12) },
      { level: 'Secondary', school: `${place} National High School`, course: '', year: String(born + 16) },
      { level: 'Tertiary', school: college, course: DEGREE[dep] ?? '', year: String(born + 21) },
    ]
    return [{
      id: `hrf-${e.id}`, employeeId: e.id, number: `EMP-${String(i + 1).padStart(4, '0')}`, middleName, suffix: '', photo: '', gender, birthdate, birthplace: thin ? '' : `${place} City`,
      civilStatus: married ? 'Married' : 'Single', spouse: married ? `${spouse} ${e.lastName}` : '', children: married ? kids : 0, homeAddress: address, permanentAddress: thin ? '' : address,
      departmentId: costCenters.find((c) => c.code === dep)?.id ?? '', employment, hired, contractEnd, status: first === 'Joy' ? 'On leave' : 'Active', leftOn: '', leftReason: '',
      education: first === 'Diane' ? [] : education,
      work: start - born > 23 ? [{ id: `wrk-${e.id}`, company: firm, address: firmAt, position: e.position.replace(/^(Senior|Sr\.) /, ''), from: String(born + 22), to: String(start), reason: 'Resigned' }] : [],
      trainings: thin ? [] : [{ id: `trn-${e.id}`, title: course, by, date: String(start < 2026 ? start + 1 : start) }],
      papers: thin ? {} : { photo: addDays(hired, 2), eis: addDays(hired, 2), ...(noDiploma ? {} : { diploma: addDays(hired, 5) }), ...(employment === 'Contractual' ? { pds: addDays(hired, 2) } : {}) },
      createdAt: hired,
    } satisfies HrFile]
  })
}

export const HR_ROLE = 'Human Resources'
export const hrRole = (): Role => ({ id: 'role-hr', name: HR_ROLE, permissions: ['hris.view', 'hris.create', 'hris.edit', 'hris.delete'] })
/** The sample person who works in the HRIS, with their sign-in. */
export const hrOfficer = (lastLogin: string): { employee: Employee; user: User } => ({
  employee: { id: 'emp-ines', firstName: 'Ines', lastName: 'Valdez', position: 'HR Officer', isProjectManager: false, isProponent: false, email: 'ines.valdez@eisss.example', phone: '0917 555 0142', userId: 'usr-ines' },
  user: { id: 'usr-ines', name: 'Ines Valdez', email: 'ines.valdez@eisss.example', roleId: 'role-hr', employeeId: 'emp-ines', mustChangePassword: false, active: true, lastLogin },
})

/** The text of the two forms. The house rule is the one printed on Form A, where the second is still blank. */
export const hrFormsSample = (): HrForms => ({
  company: 'EISSS', logo: '', docNumber: 'HR-FR-02', revision: '00', effectivity: '', officer: '',
  rules: ['That all employees regardless of their employment status shall at all times demonstrates courtesy to all their supervisors and fellow-employees. In the event that there are issues that needs to be resolve, the aggrieved employee shall file a formal complaint before the Administrative Office and the same shall undergo a conciliation proceeding to determine the gravity of the offense and if found with merit, the Administrative Officer shall make his/her recommendation to the governing authorities of the company and upon its approval, the respondent shall face its corresponding sanction/s and/or consequence/s, unless ruled otherwise by the aforesaid governing authorities of the company;'],
})

export { hrTimeSample, timeSample } from './timeSample'
