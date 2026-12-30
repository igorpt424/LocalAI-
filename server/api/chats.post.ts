import db from '../utils/db'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const title = body?.title?.trim() || 'Новый чат'

  const stmt = db.prepare('INSERT INTO chats (title) VALUES (?)')
  const result = stmt.run(title)

  return {
    id: Number(result.lastInsertRowid),
    title
  }
})
