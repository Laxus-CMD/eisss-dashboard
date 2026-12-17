// The 201 file: what the Employee Information Sheet and the Personal Data Sheet (Form A) ask for.
// Name, position, email and phone stay on the Employee record the projects use, so nobody is typed in twice.
import type { Employee, Id } from '../model'

export const EMPLOYMENT = ['Regular', 'Probationary', 'Contractual', 'Project-based'] as const
export type Employment = (typeof EMPLOYMENT)[number]
export const STATUSES = ['Active', 'On leave', 'Left'] as const
export type WorkStatus = (typeof STATUSES)[number]
export const GENDERS = ['Female', 'Male'] as const
export const CIVIL = ['Single', 'Married', 'Widowed', 'Separated'] as const
/** The levels of Form A, lowest first. */
export const LEVELS = ['Primary', 'Secondary', 'Vocational', 'Tertiary', 'Graduate'] as const
export type Level = (typeof LEVELS)[number]

export interface Education { level: Level; school: string; course: string; year: string }
/** Dates stay as people write them, such as 2019 or 06/2019, because few remember the day. */
export interface WorkHistory { id: Id; company: string; address: string; position: string; from: string; to: string; reason: string }
export interface Training { id: Id; title: string; by: string; date: string }

export const PAPERS = [
  { id: 'eis', name: 'Signed Employee Information Sheet' },
  { id: 'pds', name: 'Signed Personal Data Sheet (Form A)' },
  { id: 'diploma', name: 'Photocopy of diploma or certificate' },
  { id: 'photo', name: 'ID photo' },
] as const
export type PaperId = (typeof PAPERS)[number]['id']

export interface HrFile {
  id: Id
  employeeId: Id
  number: string
  middleName: string
  suffix: string
  /** A small square JPEG as a data address, or nothing. */
  photo: string
  gender: (typeof GENDERS)[number] | ''
  birthdate: string
  birthplace: string
  civilStatus: (typeof CIVIL)[number] | ''
  spouse: string
  children: number | null
  homeAddress: string
  permanentAddress: string
  departmentId: Id
  employment: Employment | ''
  hired: string
  contractEnd: string
  status: WorkStatus
  leftOn: string
  leftReason: string
  education: Education[]
  work: WorkHistory[]
  trainings: Training[]
  /** The day each signed paper came in. */
  papers: Partial<Record<PaperId, string>>
  createdAt: string
}

/** What the printed forms say about the company. */
export interface HrForms { company: string; logo: string; docNumber: string; revision: string; effectivity: string; officer: string; rules: string[] }

/** One person's day. At most one for each person and date. A time out earlier than the time in is on the next day. */
export interface TimeEntry { id: Id; employeeId: Id; date: string; kind: 'work' | 'leave'; in: string; out: string; note: string }
/** The company's working hours. Days count from 0, which is Sunday. */
export interface HrTime { start: string; end: string; breakMinutes: number; graceMinutes: number; overtimeFrom: number; days: number[]; holidays: { date: string; name: string }[] }

/** One person as the HRIS shows them: the employee and their 201 file. `hasFile` is false until something is saved. */
export interface Person { id: Id; e: Employee; f: HrFile; hasFile: boolean }

/** Everything the employee form edits, in one flat record. */
export type Draft = Pick<Employee, 'firstName' | 'lastName' | 'position' | 'email' | 'phone'> & Omit<HrFile, 'id' | 'employeeId' | 'createdAt'>
