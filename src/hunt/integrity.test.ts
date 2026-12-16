// The data checks the bug hunt runs after every random session.
import { expect, it } from 'vitest'
import { sampleData } from '../pms/sample'
import { problems } from './integrity'

it('catches a subtask whose parent is missing, in another project or itself a subtask', () => {
  const db = sampleData()
  expect(problems(db)).toEqual([])
  const [a, b] = db.tasks.filter((t) => !t.parentId)
  const other = db.tasks.find((t) => !t.parentId && t.projectId !== a!.projectId)!
  db.tasks.push(
    { ...b!, id: 'x1', name: 'orphan', projectId: a!.projectId, parentId: 'gone' },
    { ...b!, id: 'x2', name: 'stray', projectId: other.projectId, parentId: a!.id },
    { ...b!, id: 'x3', name: 'base', projectId: a!.projectId, parentId: a!.id },
    { ...b!, id: 'x4', name: 'deep', projectId: a!.projectId, parentId: 'x3' },
  )
  const found = problems(db).join('\n')
  expect(found).toContain('subtask without its parent task: orphan')
  expect(found).toContain('subtask in another project than its parent: stray')
  expect(found).toContain('subtask of a subtask: deep')
  expect(found).not.toContain('base')
})
