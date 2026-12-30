import { createHash } from 'node:crypto'
import db from '../utils/db'

function hashPassword(pass: string) {
  return createHash('sha256').update(pass).digest('hex')
}

export default defineEventHandler((event) => {
  const query = getQuery(event)
  const chatId = Number(query.chatId)
  const password = String(query.password || '')

  if (!chatId) return []

  const chat = db.prepare('SELECT password_hash FROM chats WHERE id = ?').get(chatId) as any
  if (!chat) {
    throw createError({ statusCode: 404, statusMessage: 'Чат не найден' })
  }
  if (chat.password_hash) {
    if (!password || hashPassword(password) !== chat.password_hash) {
      throw createError({ statusCode: 403, statusMessage: 'Неверный пароль' })
    }
  }

  return db
    .prepare('SELECT role, content, model FROM messages WHERE chat_id = ? ORDER BY id ASC')
    .all(chatId)
})
