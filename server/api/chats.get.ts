import db from '../utils/db'

export default defineEventHandler(() => {
  const rows = db.prepare('SELECT id, title, password_hash FROM chats ORDER BY id DESC').all() as any[]
  return rows.map((chat) => ({
    id: chat.id,
    title: chat.title,
    isLocked: Boolean(chat.password_hash)
  }))
})
