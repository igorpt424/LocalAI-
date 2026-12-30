import db from '../utils/db'
export default defineEventHandler(() => {
  db.exec('DELETE FROM messages')
  return { ok: true }
})
