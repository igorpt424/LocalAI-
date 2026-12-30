import { createHash } from 'node:crypto'
import db from '../../utils/db'

function hashPassword(pass: string) {
  return createHash('sha256').update(pass).digest('hex')
}

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const chatId = Number(body?.chatId)
  const password = String(body?.password || '')

  if (!chatId) {
    throw createError({ statusCode: 400, statusMessage: 'Нужен ID чата' })
  }

  const chat = db.prepare('SELECT password_hash FROM chats WHERE id = ?').get(chatId) as any
  if (!chat) {
    throw createError({ statusCode: 404, statusMessage: 'Чат не найден' })
  }

  if (chat.password_hash) {
    if (!password || hashPassword(password) !== chat.password_hash) {
      throw createError({ statusCode: 403, statusMessage: 'Неверный пароль' })
    }
  }

  db.prepare('DELETE FROM messages WHERE chat_id = ?').run(chatId)
  db.prepare('DELETE FROM chats WHERE id = ?').run(chatId)

  return { ok: true }
})
