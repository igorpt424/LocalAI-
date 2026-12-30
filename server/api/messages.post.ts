import db from '../utils/db'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)

  if (!body?.content || !body.content.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'Пустое сообщение' })
  }

  let chatId = Number(body.chatId)

  // Если чат ещё не создан в БД — создаём его автоматически
  if (!chatId) {
    const title = body.content.trim().slice(0, 40)
    const chatStmt = db.prepare('INSERT INTO chats (title) VALUES (?)')
    const chatResult = chatStmt.run(title)
    chatId = Number(chatResult.lastInsertRowid)
  }

  const msgStmt = db.prepare(
    'INSERT INTO messages (chat_id, role, content, model) VALUES (?, ?, ?, ?)'
  )
  const msgResult = msgStmt.run(
    chatId,
    body.role || 'user',
    body.content,
    body.model || ''
  )

  return {
    ok: true,
    chatId,
    messageId: Number(msgResult.lastInsertRowid)
  }
})
