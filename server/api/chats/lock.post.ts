import { createHash } from 'node:crypto'
import db from '../../utils/db'

function hashPassword(pass: string) {
  return createHash('sha256').update(pass).digest('hex')
}

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const chatId = Number(body?.chatId)
  const password = body?.password?.trim()

  if (!chatId || !password) {
    throw createError({ statusCode: 400, statusMessage: 'Нужен ID чата и пароль' })
  }

  db.prepare('UPDATE chats SET password_hash = ? WHERE id = ?').run(
    hashPassword(password),
    chatId
  )

  return { ok: true }
})
