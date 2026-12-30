<template>
  <div class="app-container">
    <aside class="sidebar">
      <button @click="startNewChat" class="new-chat-btn">
        + Новый чат
      </button>

      <div class="chats-list">
        <div
          v-for="chat in chats"
          :key="chat.id"
          @click="selectChat(chat)"
          :class="['chat-item', { active: currentChatId === chat.id }]"
        >
          <span class="chat-title">
            {{ chat.isLocked ? '🔒 ' : '' }}{{ chat.title }}
          </span>
          <div class="chat-actions">
            <button
              v-if="!chat.isLocked"
              @click.stop="lockChat(chat)"
              title="Запаролить чат"
              class="action-btn"
            >
              🔑
            </button>
            <button
              v-else
              @click.stop="unlockChat(chat)"
              title="Снять пароль"
              class="action-btn"
            >
              🔓
            </button>
            <button
              @click.stop="deleteChat(chat)"
              title="Удалить чат"
              class="action-btn delete-btn"
            >
              🗑️
            </button>
          </div>
        </div>
      </div>
    </aside>

    <div class="layout">
      <header class="header">
        <p class="LocalAI">LocalAI🦔🦔🦔</p>
        <div class="models">
          <button 
            v-for="m in models" 
            :key="m.id" 
            @click="selectedModel = m.id"
            :class="{ active: selectedModel === m.id }"
            class="model"
          >
            {{ m.name }}
          </button>
        </div>
      </header>

      <main class="messages-list" ref="chatContainer">
        <div v-if="messages.length === 0" class="empty-state">
          Выберите модель и задайте первый вопрос 👇
        </div>

        <div 
          v-for="(msg, index) in messages" 
          :key="index" 
          :class="['bubble-row', msg.role]"
        >
          <div class="bubble">
            {{ msg.content || (isLoading && index === messages.length - 1 ? 'Думает...' : '') }}
          </div>
        </div>
      </main>

      <footer class="footer">
        <div class="chat-box">
          <input 
            type="text" 
            v-model="message" 
            @keyup.enter="sendMessage"
            placeholder="Напишите сообщение..."
            :disabled="isLoading"
            class="message"
          >
          <button @click="sendMessage" :disabled="isLoading || !message.trim()" class="send">
            {{ isLoading ? '...' : '➤' }}
          </button>
        </div>
      </footer>
    </div>
  </div>
</template>

<script lang="ts" setup>
interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

interface ChatItem {
  id: number
  title: string
  isLocked?: boolean
}

const models = [
  { id: 'ministral-3:8b', name: 'ministral-3' },
  { id: 'qwen3:8b', name: 'qwen3' },
  { id: 'qwen2.5-coder:7b', name: 'qwen2.5-coder' }
]

const selectedModel = ref('qwen3:8b')
const message = ref('')
const messages = ref<ChatMessage[]>([])
const chats = ref<ChatItem[]>([])
const currentChatId = ref<number | null>(null)
const isLoading = ref(false)
const chatContainer = ref<HTMLElement | null>(null)
const unlockedPasswords = ref<Record<number, string>>({})

function scrollToBottom() {
  nextTick(() => {
    if (chatContainer.value) {
      chatContainer.value.scrollTop = chatContainer.value.scrollHeight
    }
  })
}

onMounted(async () => {
  await loadChats()
  if (chats.value.length > 0 && !chats.value[0].isLocked) {
    await selectChat(chats.value[0])
  }
})

async function loadChats() {
  const data = await $fetch<ChatItem[]>('/api/chats')
  if (data) chats.value = data
}

async function lockChat(chat: ChatItem) {
  const pass = prompt(`Придумайте пароль для чата «${chat.title}»:`)
  if (!pass || !pass.trim()) return

  await $fetch('/api/chats/lock', {
    method: 'POST',
    body: { chatId: chat.id, password: pass.trim() }
  })

  chat.isLocked = true
  unlockedPasswords.value[chat.id] = pass.trim()
}

async function unlockChat(chat: ChatItem) {
  let password = unlockedPasswords.value[chat.id] || ''
  if (!password) {
    const entered = prompt('Введите текущий пароль для снятия защиты:')
    if (!entered) return
    password = entered
  }

  try {
    await $fetch('/api/chats/unlock', {
      method: 'POST',
      body: { chatId: chat.id, password }
    })
    chat.isLocked = false
    delete unlockedPasswords.value[chat.id]
  } catch {
    alert('Неверный пароль!')
  }
}

async function deleteChat(chat: ChatItem) {
  if (isLoading.value) return

  let password = unlockedPasswords.value[chat.id] || ''
  if (chat.isLocked && !password) {
    const entered = prompt('Чат защищён. Введите пароль для удаления:')
    if (!entered) return
    password = entered
  }

  if (!confirm(`Удалить чат «${chat.title}»?`)) return

  try {
    await $fetch('/api/chats/delete', {
      method: 'POST',
      body: { chatId: chat.id, password }
    })

    chats.value = chats.value.filter(c => c.id !== chat.id)
    delete unlockedPasswords.value[chat.id]

    if (currentChatId.value === chat.id) {
      currentChatId.value = null
      messages.value = []
    }
  } catch {
    alert('Неверный пароль!')
  }
}

async function selectChat(chat: ChatItem) {
  if (isLoading.value) return

  let password = unlockedPasswords.value[chat.id] || ''

  if (chat.isLocked && !password) {
    const entered = prompt('Введите пароль от чата:')
    if (!entered) return
    password = entered
  }

  try {
    const saved = await $fetch<ChatMessage[]>('/api/messages', {
      query: { chatId: chat.id, password }
    })
    if (chat.isLocked) {
      unlockedPasswords.value[chat.id] = password
    }
    currentChatId.value = chat.id
    messages.value = saved || []
    scrollToBottom()
  } catch {
    alert('Неверный пароль!')
  }
}

function startNewChat() {
  if (isLoading.value) return
  currentChatId.value = null
  messages.value = []
}

async function sendMessage() {
  if (!message.value.trim() || isLoading.value) return

  const promptText = message.value.trim()
  message.value = ''
  isLoading.value = true

  if (!currentChatId.value) {
    const newChat = await $fetch<ChatItem>('/api/chats', {
      method: 'POST',
      body: { title: promptText }
    })
    currentChatId.value = newChat.id
    chats.value.unshift(newChat)
  }

  messages.value.push({ role: 'user', content: promptText })
  await $fetch('/api/messages', {
    method: 'POST',
    body: { chatId: currentChatId.value, role: 'user', content: promptText, model: selectedModel.value }
  })

  messages.value.push({ role: 'assistant', content: '' })
  const assistantMsg = messages.value[messages.value.length - 1]
  scrollToBottom()

  try {
    const response = await fetch('http://localhost:11434/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: selectedModel.value,
        messages: messages.value.slice(0, -1),
        stream: true
      })
    })

    if (!response.body) throw new Error('Нет ответа от сервера')
    const reader = response.body.getReader()
    const decoder = new TextDecoder()

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      const chunk = decoder.decode(value, { stream: true })
      const lines = chunk.split('\n').filter(Boolean)

      for (const line of lines) {
        const json = JSON.parse(line)
        if (json.message?.content) {
          assistantMsg.content += json.message.content
          scrollToBottom()
        }
      }
    }

    await $fetch('/api/messages', {
      method: 'POST',
      body: {
        chatId: currentChatId.value,
        role: 'assistant',
        content: assistantMsg.content,
        model: selectedModel.value
      }
    })
  } catch (err) {
    assistantMsg.content = 'Ошибка: убедись, что Ollama запущена и настроен OLLAMA_ORIGINS=*'
    console.error(err)
  } finally {
    isLoading.value = false
  }
}
</script>

<style>
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  background-color: #131316;
  color: white;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
               "Helvetica Neue", Arial, "Noto Sans", sans-serif,
               "Apple Color Emoji", "Segoe UI Emoji";
}

.app-container {
  display: flex;
  height: 100vh;
}

.sidebar {
  width: 260px;
  background-color: #19191E;
  border-right: 1px solid #2E2E35;
  padding: 20px 14px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.new-chat-btn {
  width: 100%;
  padding: 12px;
  border-radius: 10px;
  border: 1px solid #4D6BFE;
  background-color: #4D6BFE;
  color: white;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}

.new-chat-btn:hover {
  opacity: 0.9;
}

.chats-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.chat-item {
  width: 100%;
  text-align: left;
  padding: 10px 12px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: #ccc;
  font-size: 14px;
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.chat-title {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.chat-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.action-btn {
  background: none;
  border: none;
  color: #aaa;
  cursor: pointer;
  font-size: 14px;
  opacity: 0.7;
  padding: 2px;
}

.action-btn:hover {
  opacity: 1;
}

.delete-btn:hover {
  color: #ff5c5c;
}

.chat-item:hover {
  background-color: #2E2E35;
  color: white;
}

.chat-item.active {
  background-color: #2E2E35;
  color: white;
  font-weight: 600;
}

.layout {
  flex: 1;
  display: flex;
  flex-direction: column;
  height: 100vh;
}

.header {
  padding: 24px 40px 20px 45px;
border-bottom: 1px solid #2E2E35;
}
.LocalAI {
font-size: 32px;
font-weight: bold;
margin-bottom: 14px;
}
.models {
display: flex;
gap: 12px;
}
.model {
padding: 8px 14px;
border-radius: 10px;
border: none;
background-color: #2E2E35;
color: white;
cursor: pointer;
}
.model:hover,
button.active {
background-color: #4D6BFE;
color: white;
}
.messages-list {
flex: 1;
overflow-y: auto;
padding: 36px 24px 24px 45px;
display: flex;
flex-direction: column;
gap: 18px;
max-width: 850px;
width: 100%;
margin: 0 auto;
}
.empty-state {
margin: auto;
color: #777;
font-size: 18px;
}
.bubble-row {
display: flex;
width: 100%;
}
.bubble-row.user {
justify-content: flex-end;
}
.bubble-row.assistant {
justify-content: flex-start;
}
.bubble {
max-width: 78%;
padding: 14px 18px;
border-radius: 14px;
white-space: pre-wrap;
line-height: 1.5;
font-size: 16px;
}
.bubble-row.user .bubble {
background-color: #FFFFFF;
color: #131316;
border-right: 4px solid #4D6BFE;
border-bottom-right-radius: 4px;
}
.bubble-row.assistant .bubble {
background-color: #F4F4F6;
color: #131316;
border-bottom-left-radius: 4px;
}
.footer {
padding: 12px 16px 20px;
}
.chat-box {
display: flex;
gap: 12px;
max-width: 800px;
margin: 0 auto;
padding: 12px;
background-color: #2E2E35;
border-radius: 12px;
}
.message {
flex: 1;
padding: 12px 16px;
font-size: 16px;
border-radius: 8px;
border: 1px solid #45454f;
background-color: #1e1e24;
color: white;
outline: none;
}
.send {
padding: 12px 24px;
font-size: 16px;
border-radius: 8px;
border: none;
background-color: #4D6BFE;
color: white;
cursor: pointer;
}
.chat-box .send:disabled {
opacity: 0.5;
cursor: not-allowed;
}
</style>