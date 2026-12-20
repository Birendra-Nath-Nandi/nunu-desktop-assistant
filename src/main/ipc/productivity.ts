import { ipcMain } from 'electron'
import { IPC } from '@shared/api'
import type { Achievements } from '../services/achievements-service'
import type { ProductivityService } from '../services/productivity-service'

function isBoundedString(value: unknown, minLength: number, maxLength: number): value is string {
  return (
    typeof value === 'string' && value.length >= minLength && value.length <= maxLength
  )
}

function isId(value: unknown): value is string {
  return isBoundedString(value, 1, 100)
}

function isOptionalQuery(value: unknown): value is string | undefined {
  return value === undefined || (typeof value === 'string' && value.length <= 200)
}

export function registerProductivityIpc({
  service,
  achievements,
}: {
  service: ProductivityService
  achievements: Achievements
}): void {
  ipcMain.handle(IPC.NOTES_LIST, (_event, query: unknown) => {
    if (!isOptionalQuery(query)) throw new Error('Invalid input.')
    return service.listNotes(query)
  })

  ipcMain.handle(IPC.NOTES_CREATE, (_event, body: unknown) => {
    if (!isBoundedString(body, 1, 2000)) throw new Error('Invalid input.')
    const note = service.createNote(body)
    achievements.unlock('first-note')
    achievements.bumpStat('notesCreated')
    return note
  })

  ipcMain.handle(IPC.NOTES_REMOVE, (_event, id: unknown) => {
    if (!isId(id)) throw new Error('Invalid input.')
    service.removeNote(id)
  })

  ipcMain.handle(IPC.TODOS_LIST, () => service.listTodos())

  ipcMain.handle(IPC.TODOS_ADD, (_event, title: unknown) => {
    if (!isBoundedString(title, 1, 200)) throw new Error('Invalid input.')
    return service.addTodo(title)
  })

  ipcMain.handle(IPC.TODOS_SET_DONE, (_event, id: unknown, done: unknown) => {
    if (!isId(id) || typeof done !== 'boolean') throw new Error('Invalid input.')
    return service.setTodoDone(id, done)
  })

  ipcMain.handle(IPC.TODOS_REMOVE, (_event, id: unknown) => {
    if (!isId(id)) throw new Error('Invalid input.')
    service.removeTodo(id)
  })

  ipcMain.handle(IPC.MEMORIES_LIST, () => service.listMemories())

  ipcMain.handle(IPC.MEMORIES_ADD, (_event, fact: unknown) => {
    if (!isBoundedString(fact, 1, 500)) throw new Error('Invalid input.')
    return service.addMemory(fact)
  })

  ipcMain.handle(IPC.MEMORIES_REMOVE, (_event, id: unknown) => {
    if (!isId(id)) throw new Error('Invalid input.')
    service.removeMemory(id)
  })

  ipcMain.handle(IPC.REMINDERS_LIST, () => service.listReminders())

  ipcMain.handle(IPC.REMINDERS_CANCEL, (_event, id: unknown) => {
    if (!isId(id)) throw new Error('Invalid input.')
    service.cancelReminder(id)
  })
}
